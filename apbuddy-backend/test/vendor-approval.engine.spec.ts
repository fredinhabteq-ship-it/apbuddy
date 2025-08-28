import { VendorApprovalEngine } from '@/vendors/vendor-approval.engine';
import { DomainEventBus } from '@/common/events/domain-event.bus';

describe('VendorApprovalEngine', () => {
  let engine: VendorApprovalEngine;
  let bus: DomainEventBus;

  beforeEach(() => {
    bus = new DomainEventBus({ enqueue: jest.fn() } as any);
    jest.spyOn(bus, 'emit').mockImplementation(() => true);
    engine = new VendorApprovalEngine(bus);
    jest.clearAllMocks();
  });

  it('createApprovals is a no-op', async () => {
    await engine.createApprovals();
    expect(bus.emit).not.toHaveBeenCalled();
  });

  it('emits approval event on approve', async () => {
    await engine.recordDecision(5, 6, 'approve');
    expect(bus.emit).toHaveBeenCalledWith('vendorApprovalSubmitted', {
      vendorId: 5,
      approverId: 6,
      approved: true,
    });
  });

  it('emits denial event on reject', async () => {
    await engine.recordDecision(7, 8, 'reject');
    expect(bus.emit).toHaveBeenCalledWith('vendorApprovalSubmitted', {
      vendorId: 7,
      approverId: 8,
      approved: false,
    });
  });
});
