# Event-Driven Workflow Architecture

This document tracks the migration to a durable, event-driven orchestration
based on **Transactional Outbox + Pub/Sub** and **Temporal.io**.

```mermaid
flowchart LR
    A[Domain events\nOutbox table] --> B[Pub/Sub topics]
    B --> C[Temporal Signal Listener]
    C --> D[Workflows]
    D --> E[Activities & Services]
```

## 1 Transactional Outbox

All domain changes now write an `Outbox` record inside the same DB
transaction:

| Column      | Purpose                               |
| ----------- | ------------------------------------- |
| id          | Autoincrement primary key             |
| aggregate   | Invoice, PurchaseOrder, …             |
| eventType   | invoiceCreated, purchaseOrderImported |
| payload     | JSON body of the event                |
| createdAt   | When row inserted                     |
| publishedAt | Set by publisher after Pub/Sub ACK    |

The `purchaseOrderImported` event carries the purchase order **number** as its payload:

```json
{ "purchaseOrderNumber": "PO-123" }
```

The Temporal listener forwards this as the `purchaseOrderImported(poNumber: string)` signal to `InvoiceMatchingWorkflow`.

The `vendorApproved` and `vendorDenied` events include the ID and GCS path of
the vendor master document along with an optional `userId` identifying who
approved or denied the vendor:

```json
{
  "companyId": 1,
  "vendorId": 5,
  "documentId": 42,
  "gcsUri": "gs://bucket/vendor.csv",
  "userId": 7
}
```

### Publishing worker

`src/outbox-publisher.ts` runs as a Cloud Run Job / GKE CronJob every few
seconds. It:

1. Selects `Outbox` rows where `publishedAt IS NULL`.
2. Publishes each row to a Pub/Sub topic named after `eventType`.
3. Sets `publishedAt` so the row is not re-sent.

The worker is **idempotent** – if Pub/Sub publish fails, the row remains
un-acknowledged and will be retried on the next run.

### Building and deploying the outbox publisher

A Dockerfile `Dockerfile.outbox-publisher` is provided to build a standalone container:

```bash
docker build -f Dockerfile.outbox-publisher -t gcr.io/${PROJECT_ID}/outbox-publisher:$TAG .
docker push gcr.io/${PROJECT_ID}/outbox-publisher:$TAG
```

To deploy as a Cloud Run job:

```bash
gcloud run jobs replace outbox-publisher \
  --image gcr.io/${PROJECT_ID}/outbox-publisher:$TAG \
  --region=${REGION} \
  --set-env-vars=OUTBOX_PUBSUB_TOPIC=outbox-events,DATABASE_URL=${DATABASE_URL}
```

To execute the job immediately:

```bash
gcloud run jobs execute outbox-publisher --region=${REGION}
```

To schedule recurring execution (e.g., every minute) via Cloud Scheduler:

```bash
gcloud scheduler jobs create pubsub outbox-publisher-schedule \
  --schedule="*/1 * * * *" \
  --time-zone="UTC" \
  --topic=projects/${PROJECT_ID}/topics/cloud-run-run-jobs-queue \
  --message-body='{"jobName":"outbox-publisher","location":"${REGION}"}'
```

### Vendor invite cleanup job

`VendorInviteCleanupJob` runs nightly inside the main application using
`@nestjs/schedule`. It deletes expired vendor invite tokens and logs the number
removed.

## 2 DomainEventBus

`DomainEventBus` replaces in-memory emitters. Calling `emit()` now:

1. Persists the event in Outbox via `OutboxService`.
2. Emits locally for unit tests.

Local listeners therefore keep working while cross-service delivery gains
at-least-once guarantees.

## 2.5 Local Temporal Setup

For local development, you can spin up the open-source Temporal server via Docker Compose:

```bash
docker-compose up -d temporal
```

This exposes the Temporal gRPC endpoint on localhost:7233. In your `.env`, set:

```dotenv
TEMPORAL_ENABLED=false   # or leave unset to use stub in NestJS
# For a real worker against OSS:
TEMPORAL_ENABLED=true
TEMPORAL_ADDRESS=localhost:7233
TEMPORAL_NAMESPACE=default
```

## 3 Temporal workflows

- InvoiceMatchingWorkflow – drives invoice through 1/2/3-way matching. It
  listens for the `purchaseOrderImported` signal with a PO number string. When
  multiple POs are referenced, the workflow waits for each number; if none are
  present it flags the invoice for review.
- ApprovalWorkflow – multi-level approval chain.

Both workflows are signalled by the Pub/Sub consumer fed by outbox
messages. The full state-machine guarantees automatic retries and rich
observability via the Temporal Web UI.

### Signal overview

**InvoiceMatchingWorkflow**

- `invoiceCreated` – start or signal the workflow with invoice metadata
- `invoiceProcessed` – invoice passed tolerance checks
- `purchaseOrderImported` – a referenced PO was imported
- `receivingFileImported` – receiving file was imported (level 3)
- `vendorApproved` – vendor moved from pending to approved
- `cancelInvoice` – invoice withdrawn or denied

**ApprovalWorkflow**

- `startApproval` – initiate approvals for an invoice
- `approvalResponse` – approver submitted a decision
- `invoiceDenied` – invoice was manually denied
- `cancelInvoice` – external cancellation

### High-level steps

**InvoiceMatchingWorkflow**

1. Wait for `invoiceCreated`.
2. After `invoiceProcessed` and (optionally) `vendorApproved`, gather the
   required purchase orders.
3. For level 3 invoices also await a receiving file.
4. Run matching activities; on failure emit `invoiceNeedsApproval`.

**ApprovalWorkflow**

1. Wait for `startApproval`.
2. Fetch the approval matrix and create `Approval` records.
3. Send requests and collect `approvalResponse` signals (sequential or
   parallel).
4. Finalize the invoice when responses are complete or when cancelled.

## 4 Temporal Cloud Configuration

When deploying to Temporal Cloud (e.g., Cloud Run), set these environment variables:

- TEMPORAL_ENABLED=true
- TEMPORAL_ADDRESS=<grpc-endpoint> # e.g. abc123.us-west-2.aws.temporal.cloud:7233
- TEMPORAL_NAMESPACE=<namespace> # your Temporal Cloud Namespace
- TEMPORAL_TOKEN=<api-token> # your Temporal Cloud API Key
- TEMPORAL_TLS_CA_PATH=<path-to-ca-cert> # optional custom CA bundle PEM

## 5 Approval Workflow

The ApprovalWorkflow handles manual approvals when auto-matching is not possible:

1. The system emits an `invoiceNeedsApproval` event when a match fails.
2. `TemporalSignalListener` signals (or starts) `ApprovalWorkflow` on the `invoice-approval` taskQueue with `startApproval`.
3. `ApprovalWorkflow` calls the `processApprovals` activity to:
   - Fetch the default InvoiceApprovalMatrix (or inherit parent’s default)
   - Determine approvers based on clearance and mode (SEQUENTIAL or PARALLEL)
   - Queue approvals and send notification emails
   - Await responses per the configured mode

Refer to docs/APPROVAL_WORKFLOW.md for full workflow details.

## 6 Workflow simulator REPL

Use `pnpm workflow:repl` to launch a Node REPL with helper functions for rapid
testing. The script connects to your database and Temporal Cloud using the same
environment variables as the application.

Example session:

```bash
pnpm workflow:repl
> const c = await createTestCompany()
> const u = await createTestUser(c.id, 'CompanyAdmin')
> const po = await createTestPurchaseOrder(c.id, 1)
> const inv = await createTestInvoice(c.id, 1, po.purchaseOrderNumber)
> await startInvoiceMatching(inv.id, c.id, 2, [po.purchaseOrderNumber])
```

For quicker demos you can run prebuilt flows:

- `await demoInvoiceMatchingFlow()` – create company, vendor, PO and invoice and start matching.
- `await demoInvoiceApprovalFlow()` – create company, vendor and invoice then initiate approval.
- `await demoVendorOnboardingFlow()` – create company and vendor then simulate onboarding and approval.

### Required environment variables

Set these variables to connect to Temporal Cloud:

- `TEMPORAL_ENABLED=true`
- `TEMPORAL_ADDRESS=<grpc-endpoint>`
- `TEMPORAL_NAMESPACE=<namespace>`
- `TEMPORAL_TOKEN=<api-token>`
- `TEMPORAL_TLS_CA_PATH=<path-to-ca-cert>` (optional)

### Data fixture templates

Helper functions accept an optional object to override the defaults used when
creating companies, vendors, POs, and invoices.

```ts
const invoice = await createTestInvoice(company.id, vendor.id, {
  totalAmount: 500,
});
```

### Web interface

With the Nest app running, visit `/simulator` to trigger the demo scenarios from
a browser. Static assets are served at `/simulator/static`.
