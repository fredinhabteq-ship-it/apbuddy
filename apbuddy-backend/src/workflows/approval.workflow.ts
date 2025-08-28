import {
  proxyActivities,
  defineSignal,
  sleep,
  setHandler,
} from '@temporalio/workflow';
import { makeSafeHandler } from './utils/safe-handler';

/**
 * Signal to initiate the approval workflow for an invoice.
 */
export const startApproval =
  defineSignal<[{ companyId: number; invoiceId: number }]>('startApproval');
/**
 * Signal sent when an approver submits approval or rejection.
 */
export const approvalResponse =
  defineSignal<[{ approverId: number; approved: boolean }]>('approvalResponse');
/**
 * External signal when the invoice is denied during finance review or edit.
 */
export const invoiceDenied = defineSignal<[]>('invoiceDenied');
/**
 * Cancellation signal (invoice withdrawn/voided)
 */
export const cancelInvoice = defineSignal<[]>('cancelInvoice');

/* ---------------------- Query Definitions ----------------- */
import { defineQuery } from '@temporalio/workflow';

// Returns current approval status
export interface ApprovalStatus {
  pending: number[]; // approverIds still pending
  approved: number[];
  denied: number[];
}

export const approvalStatusQuery =
  defineQuery<ApprovalStatus>('approvalStatus');

/* ---------------------- Activities ------------------------- */
type ApprovalEntry = { approverId: number; sequenceOrder?: number };
const {
  fetchMatrix,
  createApprovals,
  sendApprovalRequest,
  recordApprovalResponse,
  finalizeApproval,
  getReminderConfig,
  sendReminder,
  sendEscalation,
} = proxyActivities<{
  fetchMatrix: (
    companyId: number,
    invoiceId: number,
  ) => Promise<{ mode: 'SEQUENTIAL' | 'PARALLEL'; entries: ApprovalEntry[] }>;
  createApprovals: (
    companyId: number,
    invoiceId: number,
  ) => Promise<void>;
  sendApprovalRequest: (invoiceId: number, approverId: number) => Promise<void>;
  recordApprovalResponse: (
    invoiceId: number,
    approverId: number,
    approved: boolean,
  ) => Promise<void>;
  finalizeApproval: (invoiceId: number, approved: boolean) => Promise<void>;
  getReminderConfig: (companyId: number) => Promise<{
    reminderDelayMs: number;
    maxReminders: number;
    escalationDelayMs: number;
    autoAction: 'NONE' | 'APPROVE' | 'DENY';
  }>;
  sendReminder: (
    invoiceId: number,
    approverId: number,
    attempt: number,
  ) => Promise<void>;
  sendEscalation: (invoiceId: number, approverId: number) => Promise<void>;
}>({
  startToCloseTimeout: '1 hour',
  retry: {
    maximumAttempts: 3,
    initialInterval: '10s',
  },
});

/**
 * Workflow to orchestrate invoice approvals via Temporal.
 */
export async function ApprovalWorkflow(): Promise<void> {
  // 1. Wait for start signal with company and invoice IDs
  let finished = false;
  const safeHandler = makeSafeHandler(() => finished);

  const init = new Promise<{ companyId: number; invoiceId: number }>(
    (resolve) => {
      safeHandler(startApproval, resolve);
    },
  );
  const { companyId, invoiceId } = await init;

  // Load reminder / escalation configuration once
  const reminderCfg = await getReminderConfig(companyId);

  /* ---------------------------------------------------------
   * Runtime state / helpers
   * --------------------------------------------------------- */
  const approved: Set<number> = new Set();
  const denied: Set<number> = new Set();
  let cancelled = false;
  let expectedApprovers: Set<number> = new Set();

  // Cancellation & denial signals just flip flags; workflow concludes later.
  safeHandler(cancelInvoice, () => {
    cancelled = true;
  });

  safeHandler(invoiceDenied, () => {
    // Mark as denied; we treat it similarly to a negative approval from any approver
    cancelled = true;
  });

  // Expose progress through query handler
  setHandler(
    approvalStatusQuery,
    () =>
      ({
        pending: Array.from(expectedApprovers).filter(
          (id) => !approved.has(id) && !denied.has(id),
        ),
        approved: Array.from(approved),
        denied: Array.from(denied),
      }) as ApprovalStatus,
  );

  // 2. Fetch approval matrix (mode and eligible entries)
  const { mode, entries } = await fetchMatrix(companyId, invoiceId);

  expectedApprovers = new Set(entries.map((e) => e.approverId));
  if (entries.length === 0) {
    // No approvers configured: auto-approve
    await finalizeApproval(invoiceId, true);
    return;
  }

  // 3. Create Approval records
  await createApprovals(companyId, invoiceId);

  // 4. Dispatch requests and await responses
  if (mode === 'SEQUENTIAL') {
    // Handle approvals one-by-one
    const sorted = entries
      .slice()
      .sort((a, b) => (a.sequenceOrder ?? 0) - (b.sequenceOrder ?? 0));
    for (const { approverId } of sorted) {
      if (cancelled) break;
      await sendApprovalRequest(invoiceId, approverId);

      let resp: { approverId: number; approved: boolean } | null = null;
      let reminders = 0;
      while (!resp && !cancelled) {
        // Wait for either a response or reminder timeout
        const responsePromise = new Promise<{
          approverId: number;
          approved: boolean;
        }>((resolve) => {
          safeHandler(approvalResponse, resolve);
        });

        const race = await Promise.race([
          responsePromise,
          sleep(reminderCfg.reminderDelayMs),
        ]);

        if (race && (race as any).approverId !== undefined) {
          resp = race as any;
          break;
        }

        // Timer fired – send reminder
        reminders += 1;
        if (reminders <= reminderCfg.maxReminders) {
          await sendReminder(invoiceId, approverId, reminders);
        }

        if (reminders >= reminderCfg.maxReminders) {
          // Escalate after extra delay
          await sleep(reminderCfg.escalationDelayMs);
          if (!resp && !cancelled) {
            await sendEscalation(invoiceId, approverId);
            if (reminderCfg.autoAction === 'APPROVE') {
              resp = { approverId, approved: true };
            } else if (reminderCfg.autoAction === 'DENY') {
              resp = { approverId, approved: false };
            } else {
              // leave pending, but break to prevent infinite loop
              cancelled = true;
            }
          }
        }
      }

      if (cancelled || !resp) break;

      await recordApprovalResponse(invoiceId, resp.approverId, resp.approved);
      (resp.approved ? approved : denied).add(resp.approverId);
      if (!resp.approved) {
        cancelled = true;
        break;
      }
    }
    await finalizeApproval(invoiceId, !cancelled);
    finished = true;
    return;
  }

  // PARALLEL mode: send all, then collect responses
  for (const { approverId } of entries) {
    await sendApprovalRequest(invoiceId, approverId);
  }
  const pending = new Set(expectedApprovers);

  while (pending.size > 0 && !cancelled) {
    const resp = await new Promise<{ approverId: number; approved: boolean }>(
      (resolve) => {
        safeHandler(approvalResponse, resolve);
      },
    );
    if (
      !expectedApprovers.has(resp.approverId) ||
      !pending.has(resp.approverId)
    )
      continue;
    await recordApprovalResponse(invoiceId, resp.approverId, resp.approved);
    if (resp.approved) {
      approved.add(resp.approverId);
    } else {
      denied.add(resp.approverId);
      cancelled = true;
    }
    pending.delete(resp.approverId);
  }

  await finalizeApproval(invoiceId, !cancelled);
  finished = true;
}
