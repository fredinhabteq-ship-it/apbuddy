import { TemporalSignalListener } from '@/common/pubsub/temporal-signal.listener';
import { ConfigService } from '@nestjs/config';
import { TemporalClientService } from '@/temporal/temporal-client.service';
import { VendorPortalEventsService } from '@/vendors/vendor-portal-events.service';

describe('TemporalSignalListener vendorApprovalSubmitted', () => {
  it('signals VendorOnboardingWorkflow', async () => {
    const signalWithStart = jest.fn().mockResolvedValue(undefined);
    const conn = { workflowService: {}, signalWithStart } as unknown as TemporalClientService;
    const cfg = { get: jest.fn() } as unknown as ConfigService;
    const events = { handleSelfSubmittedProfile: jest.fn() } as unknown as VendorPortalEventsService;
    const listener = new TemporalSignalListener(cfg, conn, events);
    await (listener as any).routeEvent({
      aggregate: 'Vendor',
      eventType: 'vendorApprovalSubmitted',
      payload: { companyId: 1, vendorId: 2, approverId: 3, approved: true },
    });
    expect(signalWithStart).toHaveBeenCalledWith('vendor-1-2', {
      taskQueue: 'vendor-onboarding',
      workflowType: 'VendorOnboardingWorkflow',
      args: [],
      signal: 'vendorApprovalSubmitted',
      signalArgs: [
        { companyId: 1, vendorId: 2, approverId: 3, approved: true },
      ],
    });
  });

  it('routes vendorSelfSubmittedProfile to notification service', async () => {
    const signalWithStart = jest.fn();
    const conn = { workflowService: {}, signalWithStart } as unknown as TemporalClientService;
    const cfg = { get: jest.fn() } as unknown as ConfigService;
    const events = { handleSelfSubmittedProfile: jest.fn() } as unknown as VendorPortalEventsService;
    const listener = new TemporalSignalListener(cfg, conn, events);
    await (listener as any).routeEvent({
      aggregate: 'Vendor',
      eventType: 'vendorSelfSubmittedProfile',
      payload: { companyId: 5, vendorId: 6 },
    });
    expect(events.handleSelfSubmittedProfile).toHaveBeenCalledWith({ companyId: 5, vendorId: 6 });
  });
});

describe('TemporalSignalListener apSupervisorAdded', () => {
  it('broadcasts to vendor workflows', async () => {
    const signalWithStart = jest.fn().mockResolvedValue(undefined);
    const listWorkflowExecutions = jest
      .fn()
      .mockResolvedValue({
        executions: [
          { execution: { workflowId: 'vendor-1-10' } },
          { execution: { workflowId: 'vendor-2-5' } },
        ],
        nextPageToken: undefined,
      });
    const conn = {
      workflowService: { listWorkflowExecutions },
      signalWithStart,
    } as unknown as TemporalClientService;
    const cfg = { get: jest.fn() } as unknown as ConfigService;
    const events = { handleSelfSubmittedProfile: jest.fn() } as unknown as VendorPortalEventsService;
    const listener = new TemporalSignalListener(cfg, conn, events);
    await (listener as any).routeEvent({
      aggregate: 'Ap',
      eventType: 'apSupervisorAdded',
      payload: { companyId: 1, userId: 7 },
    });
    expect(signalWithStart).toHaveBeenCalledWith('vendor-1-10', {
      taskQueue: 'vendor-onboarding',
      workflowType: 'VendorOnboardingWorkflow',
      args: [],
      signal: 'apSupervisorAdded',
      signalArgs: [7],
    });
    expect(signalWithStart).toHaveBeenCalledTimes(1);
  });
});
