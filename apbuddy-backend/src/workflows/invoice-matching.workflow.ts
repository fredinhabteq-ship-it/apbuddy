import { proxyActivities, defineSignal, sleep, log } from '@temporalio/workflow';
import { makeSafeHandler } from './utils/safe-handler';

/* ---------------------- Signals ---------------------------- */
export type InvoiceCreatedEvent = {
  invoiceId: number;
  companyId: number;
  matchingLevel: 1 | 2 | 3;
  /**
   * Header-level purchase order numbers (may be multiple)
   */
  purchaseOrderNumbers: string[];
};

export const invoiceCreated =
  defineSignal<[InvoiceCreatedEvent]>('invoiceCreated');
export const purchaseOrderImported = defineSignal<[string]>(
  'purchaseOrderImported',
); // arg: purchase order number
export const receivingFileImported = defineSignal<[number]>(
  'receivingFileImported',
); // arg: receivingFileId
// Signal to indicate matching tolerances or config changed; workflow should refresh thresholds.
export const tolerancesUpdated = defineSignal<[]>('tolerancesUpdated');
/**
 * Signal emitted when a previously-pending vendor gets approved.  Matching can
 * only proceed once the vendor is trustworthy.
 */
export const vendorApproved = defineSignal<[]>('vendorApproved');
/**
 * External cancellation – e.g. invoice withdrawn/voided.
 */
export const cancelInvoice = defineSignal<[]>('cancelInvoice');
/**
 * Signal to indicate invoice has passed tolerance checks and is ready for matching.
 */
export const invoiceProcessed = defineSignal<[]>('invoiceProcessed');

/* ---------------------- Activities ------------------------- */

const {
  runMatching,
  flagNeedsReview,
  refreshMatchingThresholds,
  getWaitTimeoutConfig,
} = proxyActivities<{
  runMatching: (
    invoiceId: number,
    matchingLevel: 1 | 2 | 3,
  ) => Promise<boolean>; // true = matched
  flagNeedsReview: (invoiceId: number) => Promise<void>;
  refreshMatchingThresholds: (companyId: number) => Promise<void>;
  getWaitTimeoutConfig: (
    companyId: number,
  ) => Promise<{ poTimeoutMs: number; rfTimeoutMs: number }>;
}>({
  startToCloseTimeout: '1 minute',
  retry: {
    maximumAttempts: 3,
    initialInterval: '5s',
  },
});

/* ---------------------- Workflow --------------------------- */

export async function InvoiceMatchingWorkflow(): Promise<void> {
  // 1. Wait for invoice creation signal (carries matchingLevel)
  let finished = false;
  const safeHandler = makeSafeHandler(() => finished);

  const created = new Promise<InvoiceCreatedEvent>((resolve) => {
    safeHandler(invoiceCreated, resolve);
  });
  const { invoiceId, companyId, matchingLevel, purchaseOrderNumbers } =
    await created;

  /* Cancellation gate: on cancel signal, flag for review and terminate */
  let cancelled = false;
  safeHandler(cancelInvoice, async () => {
    cancelled = true;
    await flagNeedsReview(invoiceId);
    finished = true;
  });

  // Level 1: immediate manual review, no automated matching
  if (matchingLevel === 1) {
    await flagNeedsReview(invoiceId);
    finished = true;
    return;
  }

  /* -----------------------------------------------------------
   * STEP 2 – Preconditions before matching can start
   * -----------------------------------------------------------
   * We must wait for
   *   a) the invoice to be fully processed (tolerances applied)
   *   b) the vendor to be approved (if vendor is still pending)
   * Both conditions are satisfied by their respective signals.  We wait for
   * whichever of them is received last.
   */

  const processedPromise = new Promise<void>((resolve) => {
    safeHandler(invoiceProcessed, resolve);
  });

  const vendorApprovedPromise = new Promise<void>((resolve) => {
    safeHandler(vendorApproved, resolve);
  });

  // If vendor was already approved at the time of workflow start the signal
  // may never come – therefore we race with a 0-ms resolved promise that can
  // be overridden by an actual signal.
  const vendorGate: Promise<void> = Promise.race([
    vendorApprovedPromise,
    sleep(0),
  ]);

  await Promise.all([processedPromise, vendorGate]);

  if (cancelled) return;

  // Load company-specific waiting timeouts
  const { poTimeoutMs, rfTimeoutMs } = await getWaitTimeoutConfig(companyId);

  // react to tolerance-update signals anytime
  safeHandler(tolerancesUpdated, async () => {
    // fire-and-forget activity to update cached thresholds server-side
    try {
      await refreshMatchingThresholds(companyId);
    } catch (err) {
      // log but don't fail workflow
      log.warn('Failed to refresh thresholds', { err });
    }
  });
  // -----------------------------------------------------------
  // STEP 3 – Handle zero-PO or wait for Purchase Orders (mandatory)
  // -----------------------------------------------------------
  if (!purchaseOrderNumbers || purchaseOrderNumbers.length === 0) {
    // No POs on invoice → flag for review
    await flagNeedsReview(invoiceId);
    return;
  }

  // Wait for all required POs to be imported
  const poPromises = purchaseOrderNumbers.map(
    (poNum) =>
      new Promise<void>((resolve) => {
        safeHandler(purchaseOrderImported, (poNumber: string) => {
          if (poNumber === poNum) resolve();
        });
      }),
  );

  // For level-3 we will concurrently wait for Receiving File as well – but the
  // PO is required for any matching level ≥2.

  const poTimedResult = await Promise.race([
    Promise.all(poPromises).then(() => true),
    sleep(poTimeoutMs).then(() => false),
  ]);

  if (!poTimedResult) {
    await flagNeedsReview(invoiceId);
    return;
  }

  // -----------------------------------------------------------
  // Level-3 logic: requires Receiving File in addition to PO
  // -----------------------------------------------------------
  if (matchingLevel === 3) {
    // Need Receiving File in addition to the already-imported PO. Wait for both
    // concurrently but bail out after timeout.
    const rfArrived = new Promise<void>((resolve) =>
      safeHandler(receivingFileImported, () => resolve()),
    );
    // Wait for both the POs (poPromises) and the receiving file signal
    const allArrived = Promise.all([...poPromises, rfArrived]);
    const bothInTime = await Promise.race([
      allArrived.then(() => true),
      sleep(rfTimeoutMs).then(() => false),
    ]);

    if (!bothInTime) {
      await flagNeedsReview(invoiceId);
      finished = true;
      return;
    }

    try {
      const threeWaySuccess = await runMatching(invoiceId, 3);
      if (!threeWaySuccess) {
        await flagNeedsReview(invoiceId);
      }
    } catch (err) {
      await flagNeedsReview(invoiceId);
    }
    finished = true;
    return;
  }

  // Level 2: attempt two-way matching
  try {
    const twoWaySuccess = await runMatching(invoiceId, 2);
    if (!twoWaySuccess) {
      await flagNeedsReview(invoiceId);
    }
    finished = true;
  } catch (err) {
    await flagNeedsReview(invoiceId);
  }
}
