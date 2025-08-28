import { Injectable, Logger } from '@nestjs/common';
import { PubSub, Topic, Message, StatusError } from '@google-cloud/pubsub';
import { ConfigService } from '@nestjs/config';
import { TemporalClientService } from '@/temporal/temporal-client.service';
import { VendorPortalEventsService } from '@/vendors/vendor-portal-events.service';

@Injectable()
export class TemporalSignalListener {
  private readonly logger = new Logger(TemporalSignalListener.name);

  constructor(
    private readonly config: ConfigService,
    // Injected via TemporalModule; stub when disabled
    private readonly temporal: TemporalClientService,
    private readonly vendorEvents: VendorPortalEventsService,
  ) {
    if (
      this.config.get<string>('TEMPORAL_ENABLED') === 'true' &&
      this.config.get<string>('SKIP_GCP') !== 'true'
    ) {
      this.subscribe();
    }
  }

  private async subscribe() {
    const topicName = this.config.get<string>('OUTBOX_PUBSUB_TOPIC')!;
    const subName = `${topicName}-sub`;
    const pubsub = new PubSub();
    let sub = pubsub.subscription(subName);

    const messageHandler = async (msg: Message) => {
      try {
        const evt = JSON.parse(msg.data.toString());
        await this.routeEvent(evt);
        msg.ack();
      } catch (err) {
        this.logger.error('Failed to handle outbox event', err);
        msg.nack();
      }
    };

    sub.on('error', async (e: StatusError) => {
      // Resource Not Found
      if (e.code === 5) {
        this.logger.log('Subscription not found, creating it');
        await pubsub.createSubscription(topicName, subName);

        // Refresh our subscriber object and re-attach the message handler.
        sub = pubsub.subscription(subName);
        sub.on('message', messageHandler);
      }
    });

    sub.on('message', messageHandler);

    this.logger.log(`TemporalSignalListener subscribed to ${subName}`);
  }

  private async routeEvent(evt: any) {
    const client = this.temporal.workflowService; // stub if disabled
    if (!client) return;

    const { aggregate, eventType, payload } = evt;

    // Vendor lifecycle events
    if (aggregate === 'Vendor') {
      if (eventType === 'vendorApprovalSubmitted') {
        const workflowId = `vendor-${payload.companyId}-${payload.vendorId}`;
        await this.temporal.signalWithStart(workflowId, {
          taskQueue: 'vendor-onboarding',
          workflowType: 'VendorOnboardingWorkflow',
          args: [],
          signal: 'vendorApprovalSubmitted',
          signalArgs: [payload],
        });
        return;
      }
      if (eventType === 'vendorSelfSubmittedProfile') {
        await this.vendorEvents.handleSelfSubmittedProfile(payload);
        return;
      }
      if (eventType === 'vendorApproved' || eventType === 'vendorDenied') {
        const workflowId = `vendor-${payload.companyId}-${payload.vendorId}`;
        await this.temporal.signalWithStart(workflowId, {
          taskQueue: 'pending-content',
          workflowType: 'PendingContentWorkflow',
          args: [],
          signal: eventType,
          signalArgs: [payload],
        });
        return;
      }
    }

    // Handle approval responses (aggregate may be 'Approval')
    if (eventType === 'approvalSubmitted') {
      const workflowId = `invoice-${payload.invoiceId}`;
      await this.temporal.signalWithStart(workflowId, {
        taskQueue: 'invoice-approval',
        workflowType: 'ApprovalWorkflow',
        args: [],
        signal: 'approvalResponse',
        signalArgs: [payload],
      });
      return;
    }

    if (eventType === 'apSupervisorAdded') {
      const namespace = this.config.get<string>('TEMPORAL_NAMESPACE', 'default');
      const resp = await this.temporal.workflowService.listWorkflowExecutions({
        namespace,
        query: "WorkflowType='VendorOnboardingWorkflow'",
      });
      for (const wf of resp.executions ?? []) {
        const id = wf.execution?.workflowId;
        if (id && id.startsWith(`vendor-${payload.companyId}-`)) {
          await this.temporal.signalWithStart(id, {
            taskQueue: 'vendor-onboarding',
            workflowType: 'VendorOnboardingWorkflow',
            args: [],
            signal: 'apSupervisorAdded',
            signalArgs: [payload.userId],
          });
        }
      }
      return;
    }
    // Invoice-related events
    if (aggregate !== 'Invoice') return;

    const workflowId = `invoice-${payload.invoiceId}`;

    // Route invoice-related events into Temporal workflows
    if (eventType === 'invoiceCreated') {
      // Start or signal matching workflow with creation payload (carries matchingLevel)
      await this.temporal.signalWithStart(workflowId, {
        taskQueue: 'invoice-matching',
        workflowType: 'InvoiceMatchingWorkflow',
        args: [],
        signal: 'invoiceCreated',
        signalArgs: [payload],
      });
      return;
    }
    if (eventType === 'invoiceProcessed') {
      // Signal matching workflow to begin matching after tolerance checks
      await this.temporal.signalWithStart(workflowId, {
        taskQueue: 'invoice-matching',
        workflowType: 'InvoiceMatchingWorkflow',
        args: [],
        signal: 'invoiceProcessed',
        signalArgs: [],
      });
      return;
    }
    if (eventType === 'tolerancesUpdated') {
      await this.temporal.signalWithStart(workflowId, {
        taskQueue: 'invoice-matching',
        workflowType: 'InvoiceMatchingWorkflow',
        args: [],
        signal: 'tolerancesUpdated',
        signalArgs: [],
      });
      return;
    }
    if (eventType === 'vendorPending') {
      const vendorWfId = `vendor-${payload.companyId}-${payload.vendorId}`;
      await this.temporal.signalWithStart(vendorWfId, {
        taskQueue: 'vendor-onboarding',
        workflowType: 'VendorOnboardingWorkflow',
        args: [],
        signal: 'vendorPending',
        signalArgs: [payload],
      });
      return;
    }
    if (eventType === 'vendorApproved') {
      await this.temporal.signalWithStart(workflowId, {
        taskQueue: 'invoice-matching',
        workflowType: 'InvoiceMatchingWorkflow',
        args: [],
        signal: 'vendorApproved',
        signalArgs: [],
      });
      return;
    }
    if (eventType === 'purchaseOrderImported') {
      // Signal matching workflow of specific purchase order import (2-way/3-way)
      await this.temporal.signalWithStart(workflowId, {
        taskQueue: 'invoice-matching',
        workflowType: 'InvoiceMatchingWorkflow',
        args: [],
        signal: 'purchaseOrderImported',
        signalArgs: [payload.purchaseOrderNumber],
      });
      return;
    }
    if (eventType === 'receivingFileImported') {
      // Signal matching workflow receiving file import (3-way)
      await this.temporal.signalWithStart(workflowId, {
        taskQueue: 'invoice-matching',
        workflowType: 'InvoiceMatchingWorkflow',
        args: [],
        signal: 'receivingFileImported',
        signalArgs: [payload.receivingFileId ?? payload],
      });
      return;
    }
    if (eventType === 'invoiceNeedsApproval') {
      // Signal or start approval workflow
      await this.temporal.signalWithStart(workflowId, {
        taskQueue: 'invoice-approval',
        workflowType: 'ApprovalWorkflow',
        args: [],
        signal: 'startApproval',
        signalArgs: [payload],
      });
      return;
    }
    // Handle invoice cancellation or denial: signal both matching and approval workflows
    if (eventType === 'invoiceDenied' || eventType === 'cancelInvoice') {
      // Cancel matching workflow
      await this.temporal.signalWithStart(workflowId, {
        taskQueue: 'invoice-matching',
        workflowType: 'InvoiceMatchingWorkflow',
        args: [],
        signal: 'cancelInvoice',
        signalArgs: [],
      });
      // Cancel approval workflow
      await this.temporal.signalWithStart(workflowId, {
        taskQueue: 'invoice-approval',
        workflowType: 'ApprovalWorkflow',
        args: [],
        signal: 'invoiceDenied',
        signalArgs: [],
      });
      return;
    }
  }
}
