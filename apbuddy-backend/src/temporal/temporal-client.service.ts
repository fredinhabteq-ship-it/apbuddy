import { Injectable } from '@nestjs/common';
import {
  Connection,
  WorkflowClient,
  WorkflowHandleWithSignaledRunId,
} from '@temporalio/client';
import type { Workflow } from '@temporalio/common';
import { WorkflowSignalWithStartOptions } from '@temporalio/client';
import { WorkflowService } from '@temporalio/client';


/**
 * TemporalClientService wraps a {@link WorkflowClient} for convenience.
 * It exposes `signalWithStart` with strong typing and forwards access
 * to the underlying `workflowService` for low-level operations.
 */
@Injectable()
export class TemporalClientService {
  private readonly client: WorkflowClient;

  constructor(private readonly connection: Connection) {
    this.client = new WorkflowClient({
      connection,
      namespace: process.env.TEMPORAL_NAMESPACE || 'default',
    });
  }

  /** Access to the raw gRPC workflow service */
  get workflowService(): WorkflowService {
    return this.connection.workflowService;
  }

  /**
   * Start a workflow if needed and immediately send it a signal.
   */
  async signalWithStart(
    workflowId: string,
    opts: {
      workflowType: string;
      taskQueue: string;
      args?: any[];
      signal: string;
      signalArgs?: any[];
    },
  ): Promise<WorkflowHandleWithSignaledRunId<Workflow>> {
    const { workflowType, ...rest } = opts;
    return this.client.signalWithStart(workflowType, {
      workflowId,
      ...rest,
    });
  }
}
