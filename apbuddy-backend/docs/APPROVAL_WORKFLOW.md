# Approval Workflow

This document describes how invoice approvals are handled via Temporal.

## Signals
-- `startApproval` (@param {companyId, invoiceId})
-- `invoiceDenied` (no args)
  - External signal to cancel approval (e.g., invoice withdrawn/voided)
-- `cancelInvoice` (no args)
  - Alias for `invoiceDenied` in approval workflow context
  - Initiates the workflow instance for a specific invoice.

## Activities
- `processApprovals(companyId, invoiceId)`
  - Fetches the default `InvoiceApprovalMatrix` (falls back to parent company).
  - Filters approvers whose `clearance >= invoice.totalAmount`.
  - If `mode = SEQUENTIAL`, sends approval email to each approver in ascending clearance until approval is granted.
  - If `mode = PARALLEL`, sends approval emails to all approvers concurrently and awaits all approvals.

## Workflow: `ApprovalWorkflow`
1. Wait for `startApproval` signal with `[companyId, invoiceId]`.
2. Call `processApprovals` activity.
3. End workflow when activity completes (invoice is approved or set to review).

```mermaid
flowchart TD
    A[startApproval signal] --> B{mode}
    B -->|SEQUENTIAL| C[send & await each approver]
    B -->|PARALLEL| D[send to all approvers]
    C --> E[finalizeApproval]
    D --> E
    F[invoiceDenied/cancelInvoice] --> E
    E --> G[end workflow]
```

## Task Queue
- `invoice-approval`

Configure the following env vars in `.env` or Cloud Run:
- `LLM_MATCHING_ENDPOINT`: Vertex AI endpoint to enable LLM fallback

Ensure your email service routes approval links back into your backend (e.g., via REST) that sends a Temporal signal to record approvals.
