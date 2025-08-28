import { TemporalClientService } from './temporal-client.service';
import { WorkflowClient } from '@temporalio/client';
import type { Connection } from '@temporalio/client';

jest.mock('@temporalio/client', () => ({ WorkflowClient: jest.fn() }));

describe('TemporalClientService', () => {
  it('delegates signalWithStart to WorkflowClient', async () => {
    const signalWithStart = jest.fn();
    (WorkflowClient as unknown as jest.Mock).mockImplementation(() => ({ signalWithStart }));
    const conn = { workflowService: {} } as unknown as Connection;
    const svc = new TemporalClientService(conn);

    await svc.signalWithStart('wf-1', {
      workflowType: 'TestWorkflow',
      taskQueue: 'q',
      args: [],
      signal: 'sig',
      signalArgs: [1],
    });

    expect(signalWithStart).toHaveBeenCalledWith('TestWorkflow', {
      workflowId: 'wf-1',
      taskQueue: 'q',
      args: [],
      signal: 'sig',
      signalArgs: [1],
    });
  });

  it('exposes workflowService from connection', () => {
    const conn = { workflowService: { ping: jest.fn() } } as unknown as Connection;
    const svc = new TemporalClientService(conn);
    expect(svc.workflowService).toBe(conn.workflowService);
  });
});
