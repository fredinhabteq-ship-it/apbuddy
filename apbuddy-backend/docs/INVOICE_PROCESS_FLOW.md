# Invoice Processing and Approval Flow

This document details the end-to-end flow of an invoice in AP Buddy, from ingestion through matching and approval, including the key endpoints, services, and workflows involved.  For a visual walkthrough of the matching portion see [INVOICE_MATCHING_WORKFLOW](./INVOICE_MATCHING_WORKFLOW.md).

```text
1) Incoming Email Submission
   [Mailgun] --> [Email Ingress (Go) on Cloud Run]
       * Stores .eml and attachments to GCS
       * Publishes metadata to Pub/Sub topic "incoming-email"

2) NestJS Pub/Sub Receiver
   HTTP POST /pubsub/process (PubSubController)
       --> IncomingEmailHandler.handle(payload)
           --> InvoiceDocumentAiService.processDocument({ companyId, vendorId?, gcsUri })
               1. Extract invoice data via Document AI
               2. Resolve vendor (tax ID, name matching)
               3. Persist Invoice and InvoiceItem records in DB
               4. DomainEventBus.emit('invoiceCreated', { invoiceId, companyId, matchingLevel })
                   --> writes Outbox row
               5. Apply tolerance rules (InvoiceToleranceService)
               6. DomainEventBus.emit('invoiceProcessed', { invoiceId, companyId })
                   --> writes Outbox row

3) Temporal Signal Listener (NestJS)
   Subscribes to Pub/Sub push from Outbox Publisher via subscription "outbox-events"
   On each message:
     • invoiceCreated         --> signalWithStart(invoice-<id>, InvoiceMatchingWorkflow, signal='invoiceCreated', args=[payload])
     • invoiceProcessed       --> signal(invoice-<id>, InvoiceMatchingWorkflow, signal='invoiceProcessed')
     • purchaseOrderImported  --> signal(invoice-<id>, InvoiceMatchingWorkflow, signal='purchaseOrderImported', args=[poNumber])
     • receivingFileImported  --> signal(invoice-<id>, InvoiceMatchingWorkflow, signal='receivingFileImported', args=[receivingFileId])
     • invoiceNeedsApproval   --> signalWithStart(invoice-<id>, ApprovalWorkflow, signal='startApproval', args=[payload])
     • approvalSubmitted      --> signal(invoice-<id>, ApprovalWorkflow, signal='approvalResponse', args=[payload])
    • invoiceDenied          --> signal(invoice-<id>, InvoiceMatchingWorkflow, signal='cancelInvoice') and signal(invoice-<id>, ApprovalWorkflow, signal='invoiceDenied')

4) Invoice Matching Workflow (Temporal)
   Workflow: InvoiceMatchingWorkflow
     a. Wait for signal 'invoiceCreated' → receive { invoiceId, matchingLevel }
     b. If matchingLevel == 1:
          • call activity flagNeedsReview(invoiceId)
          • exit
     c. Wait for signal 'invoiceProcessed'
    d. Gather Purchase Orders
         • if invoice has no purchaseOrderNumbers → flagNeedsReview & exit
         • wait for 'purchaseOrderImported' (string PO number) for each required PO or timeout (30d)
             - if any missing → flagNeedsReview & exit
    e. If matchingLevel == 3:
         • wait for 'receivingFileImported' in addition to purchase orders (timeout 30d)
         • runMatching(invoiceId, 2)  // pre-check two-way but continue
         • runMatching(invoiceId, 3) → if fail flagNeedsReview
     f. If matchingLevel == 2:
          • runMatching(invoiceId, 2) → if fail flagNeedsReview
     g. runMatching activities:
          • MatchingActivities.runMatching → MatchingProcessor.attemptMatch
          • On success: clear needsReview, DomainEventBus.emit('invoiceMatched')
          • On failure: set needsReview, DomainEventBus.emit('invoiceNeedsApproval')

5) Approval Workflow (Temporal)
   Workflow: ApprovalWorkflow
     a. Wait for signal 'startApproval' → receive { companyId, invoiceId }
     b. Activity fetchMatrix(companyId, invoiceId)
          • loads default InvoiceApprovalMatrix (or parent)
          • filters entries by clearance >= invoice.total
     c. Activity createApprovals(invoiceId, entries)
          • inserts Approval records (status=Pending)
     d. Depending on mode (SEQUENTIAL or PARALLEL):
          - SEQUENTIAL:
              for each entry:
                • sendApprovalRequest(invoiceId, approverId)
                • wait for signal 'approvalResponse' matching approverId
                • recordApprovalResponse(invoiceId, approverId, approved)
                • if rejected → finalizeApproval(invoiceId, false); exit
              finalizeApproval(invoiceId, true)
          - PARALLEL:
              • sendApprovalRequest for all approvers
              • collect approvalResponse signals until all respond
              • record each response
              • finalizeApproval(invoiceId, finalResult)

6) Approval Callback Endpoint
   POST /invoices/:invoiceId/approvals/:approverId/respond
     { approved: boolean }
   --> ApprovalController.respond()
       • DomainEventBus.emit('approvalSubmitted', { invoiceId, approverId, approved })
       • writes Outbox row

7) Finalization
     • finalizeApproval(activity) updates Invoice.status (Approved/Rejected), clears needsReview, and on rejection marks pending approvals Rejected
     • (Optional) DomainEventBus.emit('invoiceApproved' or custom) to trigger downstream actions
8) Invoice Cancellation Endpoint
   POST /invoices/:id/cancel
     • InvoicesController.cancelInvoice() → InvoicesService.cancelInvoice()
       • DomainEventBus.emit('invoiceDenied') and emit('cancelInvoice')
       • pushes SSE "cancel" event to InvoiceStreamService
```

This ASCII flow illustrates how invoices traverse from ingestion, through automated matching, into human-in-the-loop approval, with durable orchestration by Temporal and a transactional Outbox for reliable event delivery.

For details on how new vendors are vetted before matching can proceed, see [VENDOR_ONBOARDING](./VENDOR_ONBOARDING.md).
