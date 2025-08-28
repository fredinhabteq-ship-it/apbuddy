jest.mock('@temporalio/workflow', () => {
  const handlers = new Map<any, Array<(...args: any[]) => void>>();
  let activities: any = {};
  return {
    defineSignal: (name?: string) => name ?? Symbol(),
    setHandler: jest.fn((sig: any, fn: (...args: any[]) => void) => {
      const arr = handlers.get(sig) ?? [];
      arr.push(fn);
      handlers.set(sig, arr);
    }),
    sleep: jest.fn((ms: number) => new Promise((res) => setTimeout(res, ms))),
    proxyActivities: jest.fn(() => activities),
    __temporalMock: {
      trigger: (sig: any, ...args: any[]) => {
        const arr = handlers.get(sig) || [];
        for (const fn of arr) fn(...args);
      },
      setActivities: (a: any) => {
        activities = a;
      },
      reset: () => {
        handlers.clear();
        activities = {};
      },
    },
  };
});

const flushPromises = () => new Promise(process.nextTick);

// Test suite for InvoiceMatchingWorkflow

describe('InvoiceMatchingWorkflow', () => {
  let runMatching: jest.Mock;
  let flagNeedsReview: jest.Mock;
  let refresh: jest.Mock;
  let wf: any;
  let invoiceCreated: any;
  let purchaseOrderImported: any;
  let receivingFileImported: any;
  let invoiceProcessed: any;
  let vendorApproved: any;
  let tolerancesUpdated: any;
  let mock: any;

  beforeEach(() => {
    jest.resetModules();
    runMatching = jest.fn().mockResolvedValue(true);
    flagNeedsReview = jest.fn().mockResolvedValue(undefined);
    refresh = jest.fn();
    mock = require('@temporalio/workflow').__temporalMock;
    mock.reset();
    mock.setActivities({
      runMatching,
      flagNeedsReview,
      refreshMatchingThresholds: refresh,
      getWaitTimeoutConfig: jest
        .fn()
        .mockResolvedValue({ poTimeoutMs: 1, rfTimeoutMs: 1 }),
    });
    wf = require('@/workflows/invoice-matching.workflow');
    ({
      invoiceCreated,
      purchaseOrderImported,
      invoiceProcessed,
      vendorApproved,
      tolerancesUpdated,
      receivingFileImported,
    } = wf);
  });

  afterEach(() => {
    mock.reset();
    jest.clearAllMocks();
  });

  it('waits for multiple purchase orders before matching', async () => {
    const promise = wf.InvoiceMatchingWorkflow();
    await flushPromises();
    mock.trigger(invoiceCreated, {
      invoiceId: 5,
      companyId: 1,
      matchingLevel: 2,
      purchaseOrderNumbers: ['PO1', 'PO2'],
    });
    await flushPromises();
    mock.trigger(invoiceProcessed);
    mock.trigger(vendorApproved);
    await flushPromises();
    mock.trigger(purchaseOrderImported, 'PO1');
    await flushPromises();
    expect(runMatching).not.toHaveBeenCalled();
    mock.trigger(purchaseOrderImported, 'PO2');
    await flushPromises();
    await promise;
    expect(runMatching).toHaveBeenCalledWith(5, 2);
    expect(flagNeedsReview).not.toHaveBeenCalled();
  });

  it('flags manual review when invoice has no purchase orders', async () => {
    const promise = wf.InvoiceMatchingWorkflow();
    await flushPromises();
    mock.trigger(invoiceCreated, {
      invoiceId: 9,
      companyId: 1,
      matchingLevel: 2,
      purchaseOrderNumbers: [],
    });
    await flushPromises();
    mock.trigger(invoiceProcessed);
    mock.trigger(vendorApproved);
    await flushPromises();
    await promise;
    expect(flagNeedsReview).toHaveBeenCalledWith(9);
    expect(runMatching).not.toHaveBeenCalled();
  });

  it('refreshes cached thresholds on tolerancesUpdated signal', async () => {
    const promise = wf.InvoiceMatchingWorkflow();
    await flushPromises();
    mock.trigger(invoiceCreated, {
      invoiceId: 7,
      companyId: 3,
      matchingLevel: 2,
      purchaseOrderNumbers: ['PO1'],
    });
    await flushPromises();
    mock.trigger(invoiceProcessed);
    mock.trigger(vendorApproved);
    await flushPromises();
    mock.trigger(tolerancesUpdated);
    await flushPromises();
    mock.trigger(purchaseOrderImported, 'PO1');
    await flushPromises();
    await promise;
    expect(refresh).toHaveBeenCalledWith(3);
  });

  it('requires receiving file for level 3 matching', async () => {
    const promise = wf.InvoiceMatchingWorkflow();
    await flushPromises();
    mock.trigger(invoiceCreated, {
      invoiceId: 11,
      companyId: 1,
      matchingLevel: 3,
      purchaseOrderNumbers: ['PO1'],
    });
    await flushPromises();
    mock.trigger(invoiceProcessed);
    mock.trigger(vendorApproved);
    await flushPromises();
    mock.trigger(purchaseOrderImported, 'PO1');
    await flushPromises();
    expect(runMatching).not.toHaveBeenCalled();
    mock.trigger(receivingFileImported, 99);
    await flushPromises();
    await promise;
    expect(runMatching).toHaveBeenCalledTimes(1);
    expect(runMatching).toHaveBeenCalledWith(11, 3);
  });
});
