import { proxyActivities, defineSignal } from '@temporalio/workflow';
import { makeSafeHandler } from './utils/safe-handler';
import type { PendingDocumentInfo } from './activities/pending-content.activities';

export const vendorApproved =
  defineSignal<[{ companyId: number; vendorId: number }]>('vendorApproved');
export const vendorDenied =
  defineSignal<[{ companyId: number; vendorId: number }]>('vendorDenied');

const { fetchPendingDocs, ingestFile, archiveVendorDocs } = proxyActivities<{
  fetchPendingDocs: (
    companyId: number,
    vendorId: number,
  ) => Promise<PendingDocumentInfo[]>;
  ingestFile: (
    companyId: number,
    fileType: string,
    filePath: string,
  ) => Promise<void>;
  archiveVendorDocs: (companyId: number, vendorId: number) => Promise<void>;
}>({
  startToCloseTimeout: '1 minute',
  retry: { maximumAttempts: 3, initialInterval: '5s' },
});

export async function PendingContentWorkflow(): Promise<void> {
  let finished = false;
  const safeHandler = makeSafeHandler(() => finished);

  const approved = new Promise<{ companyId: number; vendorId: number }>(
    (res) => {
      safeHandler(vendorApproved, res);
    },
  );
  const denied = new Promise<{ companyId: number; vendorId: number }>((res) => {
    safeHandler(vendorDenied, res);
  });

  const { companyId, vendorId, action } = await Promise.race([
    approved.then((p) => ({ ...p, action: 'approved' as const })),
    denied.then((p) => ({ ...p, action: 'denied' as const })),
  ]);

  if (action === 'approved') {
    const docs = await fetchPendingDocs(companyId, vendorId);
    for (const doc of docs) {
      await ingestFile(companyId, doc.fileType, doc.filePath);
    }
  } else {
    await archiveVendorDocs(companyId, vendorId);
  }

  finished = true;
}
