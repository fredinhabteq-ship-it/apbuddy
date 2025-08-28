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
    sleep: jest.fn((ms: number) => new Promise(res => setTimeout(res, ms))),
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

const waitTick = () => new Promise(process.nextTick);

describe('VendorOnboardingWorkflow', () => {
  let sendApprovalRequest: jest.Mock;
  let emitVendorDenied: jest.Mock;
  let emitVendorApproved: jest.Mock;
  let signalPendingContentWorkflow: jest.Mock;
  let wf: any;
  let vendorPending: any;
  let vendorApprovalSubmitted: any;
  let apSupervisorAdded: any;
  let mock: any;

  beforeEach(() => {
    jest.resetModules();
    sendApprovalRequest = jest.fn().mockResolvedValue(undefined);
    emitVendorDenied = jest.fn().mockResolvedValue(undefined);
    emitVendorApproved = jest.fn().mockResolvedValue(undefined);
    signalPendingContentWorkflow = jest.fn().mockResolvedValue(undefined);
    mock = require('@temporalio/workflow').__temporalMock;
    mock.reset();
    mock.setActivities({
      ofacCheck: jest.fn(),
      validateTinEin: jest.fn(),
      verifyAch: jest.fn(),
      emitVendorApproved,
      emitVendorDenied,
      signalPendingContentWorkflow,
      getVendorMatrix: jest.fn().mockResolvedValue([2, 3]),
      createVendorApprovals: jest.fn(),
      getApSupervisorIds: jest.fn().mockResolvedValue([1]),
      sendApprovalRequest,
      recordVendorApproval: jest.fn(),
      setVendorStatus: jest.fn(),
    });
    wf = require('@/workflows/vendor-onboarding.workflow');
    ({ vendorPending, vendorApprovalSubmitted, apSupervisorAdded } = wf);
  });

  afterEach(() => {
    mock.reset();
    jest.clearAllMocks();
  });

  it('requires supervisor approval before notifying others', async () => {
    const promise = wf.VendorOnboardingWorkflow();
    await waitTick();
    mock.trigger(vendorPending, { companyId: 10, vendorId: 20 });
    await waitTick();
    expect(sendApprovalRequest).toHaveBeenCalledTimes(1);
    expect(sendApprovalRequest).toHaveBeenCalledWith(20, 1);
    mock.trigger(vendorApprovalSubmitted, { approverId: 1, approved: true });
    await waitTick();
    expect(sendApprovalRequest).toHaveBeenCalledWith(20, 2);
    expect(sendApprovalRequest).toHaveBeenCalledWith(20, 3);
    mock.trigger(vendorApprovalSubmitted, { approverId: 2, approved: true });
    await waitTick();
    mock.trigger(vendorApprovalSubmitted, { approverId: 3, approved: true });
    await waitTick();
    await promise;
  });

  it('emits denied when supervisor rejects', async () => {
    const promise = wf.VendorOnboardingWorkflow();
    await waitTick();
    mock.trigger(vendorPending, { companyId: 10, vendorId: 30 });
    await waitTick();
    mock.trigger(vendorApprovalSubmitted, { approverId: 1, approved: false });
    await waitTick();
    await promise;
    expect(emitVendorDenied).toHaveBeenCalledWith(10, 30, { userId: 1 });
  });

  it('emits denied when a matrix approver rejects', async () => {
    const promise = wf.VendorOnboardingWorkflow();
    await waitTick();
    mock.trigger(vendorPending, { companyId: 10, vendorId: 40 });
    await waitTick();
    mock.trigger(vendorApprovalSubmitted, { approverId: 1, approved: true });
    await waitTick();
    mock.trigger(vendorApprovalSubmitted, { approverId: 2, approved: false });
    await waitTick();
    await promise;
    expect(emitVendorDenied).toHaveBeenCalledWith(10, 40, { userId: 2 });
  });

  it('emits approved and signals pending content when everyone approves', async () => {
    const promise = wf.VendorOnboardingWorkflow();
    await waitTick();
    mock.trigger(vendorPending, { companyId: 10, vendorId: 50 });
    await waitTick();
    mock.trigger(vendorApprovalSubmitted, { approverId: 1, approved: true });
    await waitTick();
    mock.trigger(vendorApprovalSubmitted, { approverId: 2, approved: true });
    await waitTick();
    mock.trigger(vendorApprovalSubmitted, { approverId: 3, approved: true });
    await waitTick();
    await promise;
    expect(emitVendorApproved).toHaveBeenCalledWith(10, 50, {});
    expect(signalPendingContentWorkflow).toHaveBeenCalledWith(10, 50);
  });

  it('waits for supervisor when none exist', async () => {
    const prisma = { vendorApproval: { createMany: jest.fn() } };
    mock.reset();
    jest.resetModules();
    mock = require('@temporalio/workflow').__temporalMock;
    const activities = new (require('@/workflows/activities/vendor.activities').VendorActivities)(
      {} as any,
      prisma as any,
      {} as any,
      {} as any,
    );
    mock.setActivities({
      ofacCheck: jest.fn(),
      validateTinEin: jest.fn(),
      verifyAch: jest.fn(),
      emitVendorApproved,
      emitVendorDenied,
      signalPendingContentWorkflow,
      getVendorMatrix: jest.fn().mockResolvedValue([2, 3]),
      createVendorApprovals: activities.createVendorApprovals.bind(activities),
      getApSupervisorIds: jest.fn().mockResolvedValue([]),
      sendApprovalRequest,
      recordVendorApproval: jest.fn(),
      setVendorStatus: jest.fn(),
    });
    const wfReloaded = require('@/workflows/vendor-onboarding.workflow');
    ({ vendorPending, vendorApprovalSubmitted, apSupervisorAdded } = wfReloaded);

    const promise = wfReloaded.VendorOnboardingWorkflow();
    await waitTick();
    mock.trigger(vendorPending, { companyId: 10, vendorId: 60 });
    await waitTick();
    expect(prisma.vendorApproval.createMany).not.toHaveBeenCalled();
    expect(sendApprovalRequest).not.toHaveBeenCalled();

    mock.trigger(apSupervisorAdded, 1);
    await waitTick();
    expect(prisma.vendorApproval.createMany).toHaveBeenCalledWith({
      data: [
        { vendorId: 60, approverId: 1, status: 'Pending' },
        { vendorId: 60, approverId: 2, status: 'Pending' },
        { vendorId: 60, approverId: 3, status: 'Pending' },
      ],
    });
    mock.trigger(vendorApprovalSubmitted, { approverId: 1, approved: true });
    await waitTick();
    mock.trigger(vendorApprovalSubmitted, { approverId: 2, approved: true });
    await waitTick();
    mock.trigger(vendorApprovalSubmitted, { approverId: 3, approved: true });
    await waitTick();
    await promise;
    expect(emitVendorApproved).toHaveBeenCalledWith(10, 60, {});
  });
});

