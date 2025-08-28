import { proxyActivities, defineSignal } from '@temporalio/workflow';
import { makeSafeHandler } from './utils/safe-handler';

/* ---------------------- Signals ---------------------------- */
export const vendorPending =
  defineSignal<[{ companyId: number; vendorId: number }]>('vendorPending');
export const vendorApprovalSubmitted = defineSignal<[
  { approverId: number; approved: boolean },
]>('vendorApprovalSubmitted');
export const apSupervisorAdded = defineSignal<[number]>('apSupervisorAdded');

/* ---------------------- Activities ------------------------- */
const {
  ofacCheck,
  validateTinEin,
  verifyAch,
  emitVendorApproved,
  emitVendorDenied,
  signalPendingContentWorkflow,
  getVendorMatrix,
  createVendorApprovals,
  getApSupervisorIds,
  sendApprovalRequest,
  recordVendorApproval,
  setVendorStatus,
} = proxyActivities<{
  ofacCheck: (companyId: number, vendorId: number) => Promise<void>;
  validateTinEin: (companyId: number, vendorId: number) => Promise<void>;
  verifyAch: (companyId: number, vendorId: number) => Promise<void>;
  emitVendorApproved: (
    companyId: number,
    vendorId: number,
    context?: { userId?: number },
  ) => Promise<void>;
  emitVendorDenied: (
    companyId: number,
    vendorId: number,
    context?: { userId?: number },
  ) => Promise<void>;
  signalPendingContentWorkflow: (
    companyId: number,
    vendorId: number,
  ) => Promise<void>;
  getVendorMatrix: (companyId: number) => Promise<number[]>;
  getApSupervisorIds: (companyId: number) => Promise<number[]>;
  createVendorApprovals: (vendorId: number, approverIds: number[]) => Promise<void>;
  sendApprovalRequest: (
    vendorId: number,
    approverId: number,
  ) => Promise<void>;
  recordVendorApproval: (
    vendorId: number,
    approverId: number,
    approved: boolean,
  ) => Promise<void>;
  setVendorStatus: (vendorId: number, status: 'Approved' | 'Disabled') => Promise<void>;
}>({
  startToCloseTimeout: '5 minutes',
  retry: {
    maximumAttempts: 3,
    initialInterval: '5s',
  },
});

/* ---------------------- Workflow --------------------------- */

export async function VendorOnboardingWorkflow(): Promise<void> {
  let finished = false;
  const safeHandler = makeSafeHandler(() => finished);

  const init = new Promise<{ companyId: number; vendorId: number }>(
    (resolve) => {
      safeHandler(vendorPending, resolve);
    },
  );
  const { companyId, vendorId } = await init;

  // Run basic validations (stubbed activities)
  await ofacCheck(companyId, vendorId);
  await validateTinEin(companyId, vendorId);
  await verifyAch(companyId, vendorId);

  const approverIds = await getVendorMatrix(companyId);
  const supervisorIds = await getApSupervisorIds(companyId);
  let supervisorId = supervisorIds[0];

  while (!supervisorId) {
    supervisorId = await new Promise<number>((resolve) => {
      safeHandler(apSupervisorAdded, resolve);
    });
  }

  await createVendorApprovals(vendorId, [supervisorId, ...approverIds]);

  let cancelled = false;

  // ----- AP supervisor review first -----
  if (supervisorId) {
    await sendApprovalRequest(vendorId, supervisorId);
    const resp = await new Promise<{ approverId: number; approved: boolean }>(r => {
      safeHandler(vendorApprovalSubmitted, r);
    });
    if (resp.approverId === supervisorId) {
      await recordVendorApproval(vendorId, supervisorId, resp.approved);
      if (!resp.approved) {
        await setVendorStatus(vendorId, 'Disabled');
        await emitVendorDenied(companyId, vendorId, { userId: supervisorId });
        cancelled = true;
      }
    }
  }

  // ----- Remaining approvers in parallel -----
  if (!cancelled && approverIds.length) {
    approverIds.forEach((id) => sendApprovalRequest(vendorId, id));
    const pending = new Set(approverIds);
    while (pending.size && !cancelled) {
      const resp = await new Promise<{ approverId: number; approved: boolean }>(r => {
        safeHandler(vendorApprovalSubmitted, r);
      });
      if (!pending.has(resp.approverId)) continue;
      await recordVendorApproval(vendorId, resp.approverId, resp.approved);
      pending.delete(resp.approverId);
      if (!resp.approved) {
        await setVendorStatus(vendorId, 'Disabled');
        await emitVendorDenied(companyId, vendorId, { userId: resp.approverId });
        cancelled = true;
      }
    }
  }

  if (!cancelled) {
    await setVendorStatus(vendorId, 'Approved');
    await emitVendorApproved(companyId, vendorId, {});
    await signalPendingContentWorkflow(companyId, vendorId);
  }

  finished = true;
}
