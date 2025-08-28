# AP Buddy Backend API
AP Buddy is an automated Accounts Payable (AP) platform that processes vendor invoices received via email. It securely ingests emails, extracts invoice data using Google Document AI, and manages review and approval workflows. The system leverages a NestJS backend, Prisma for database migrations, Cloud SQL (MySQL), Google Cloud Storage, Pub/Sub, and real-time updates via SSE.

## Table of Contents
1. [Features](#features)
2. [Architecture](#architecture)
3. [Organization & Company Model](#organization--company-model)
4. [Getting Started](#getting-started)
   - [Prerequisites](#prerequisites)
   - [Installation](#installation)
   - [Configuration](#configuration)
   - [Running Locally](#running-locally)
5. [Testing](#testing)
6. [Deployment](#deployment)
7. [API Reference](#api-reference)
8. [User Roles](#user-roles)

## Features
- Secure Mailgun inbound webhook with HMAC signature validation
- PDF attachment filtering (only PDF ≤ 20 MB) and spam-score checks
- Pub/Sub event publishing for downstream processing
- Google Document AI integration for accurate invoice data extraction
- Automatic tolerance-based matching against Purchase Orders (exact code and fuzzy methods)
- AI-assisted line-item matching with multi-stage strategy (exact code, fuzzy descriptions, embeddings, and optional LLM fallback)
- Schema migrations executed via Prisma during deployment
- Manual review and correction workflow with role-based approvals (AP Staff & Approver)
- Self-service Vendor Portal for onboarding via magic link
- Optional two-factor authentication using TOTP
- Real-time UI updates using Server-Sent Events (SSE)
- Monitoring with Prometheus metrics and health checks
- Distributed tracing using OpenTelemetry (NestJS, HTTP, Express)
- Infrastructure managed with Terraform (Cloud Run, Cloud SQL, Pub/Sub)

## Architecture
```text
[ Internet ]
      |
  [ Mailgun ]
      |
  [ Email Ingress (Go, Cloud Run) ]
      |-- stores .eml, PDFs to GCS
      |-- publishes metadata to Pub/Sub
      |
  [ NestJS Backend (Cloud Run) ]
      |-- subscribes to Pub/Sub
      |-- calls Document AI
      |-- persists Invoice, Items to Cloud SQL
      |
  [ Nuxt3 Frontend (Cloud Run) ]
      |-- review & approval UI
      |-- real-time updates via SSE
      |
  [ Cloud SQL (MySQL) ]  [ GCS Bucket ]  [ Pub/Sub Topic ]
```

## Organization & Company Model

AP Buddy uses a hierarchical company structure. A `Company` may reference an
`organizationId` that points to another `Company`. When `isOrganization` is set,
the company acts as the organization. Each new client receives one top‑level
company flagged `isOrganization` with its `organizationId` equal to its own ID.
Child companies can then be created under that organization and inherit default
settings and vendor data.
These defaults are governed by a cascading [Vendor Policy](docs/CONFIGURATION.md#vendor-policy).

## ERP CSV Ingestion Pipeline (SFTP Events)

- Clients upload ERP CSV exports (purchase orders, receiving files, vendor master files) via SFTP into company-scoped folders in a GCS bucket:
  - `gs://<bucket>/<companyId>/purchase-orders/*.csv`
  - `gs://<bucket>/<companyId>/receiving-files/*.csv`
  - `gs://<bucket>/<companyId>/vendor-master-files/*.csv`
- GCS publishes object finalize events to the `sftp-events` Pub/Sub topic.
- **SftpEventsHandler** (inside the `PubSubModule`) handles the push, extracting `companyId`, `fileType`, and `gcsUri`.
- **BaseFileIngestService**:
  1. Downloads CSV from GCS.
  2. Parses via `csv-parse`, skips empty lines.
  3. Applies per-client column mappings to normalize headers.
  4. Splits rows by ERP Vendor ID.
  5. Creates a `Document` record per vendor & file for auditing and status tracking.
  6. Dispatches normalized records to the appropriate `FileIngestStrategy`:
     - **PurchaseOrdersStrategy** → populates `PurchaseOrder` & `PurchaseOrderItem`.
     - **ReceivingFilesStrategy** → populates `ReceivingFile` & `ReceivingFileItem`.
     - **VendorMasterFilesStrategy** → upserts `Vendor` (status `Approved`), emitting `vendorApproved` event.
    
 See complete documentation on [Files and Document handling](https://github.com/apbuddy/apbuddy-backend/blob/main/src/common/file-ingest/README.md)

## Vendor Onboarding and Pending Content

- Vendors start as `Pending` (auto-added on first sight).
- The `vendor-master-files` import promotes them to `Approved` and emits `vendorApproved`.
- **PendingContentWorkflow** listens for vendor events:
  - On `vendorApproved`: reloads and replays any pending `Document` for that vendor.
  - On `vendorDenied`: archives documents (`status=Archived`) for audit.

New invoices that reference an unknown vendor automatically create a vendor record
with `Pending` status. AP staff can vet the vendor using `POST /vendors/:vendorId/approve`
or `POST /vendors/:vendorId/deny`. Each action persists a vendor event in Outbox,
allowing Pub/Sub and Temporal to maintain a complete audit trail.
Approvers can view their pending vendor approvals via `GET /vendors/approvals`.

Invoices belonging to a pending vendor are also held in the `InvoiceMatchingWorkflow`
until the workflow receives the `vendorApproved` signal. This ensures matching
only proceeds once the vendor is vetted. Should a vendor be denied, the workflow
receives a cancellation signal and the documents are archived via the
`PendingContentWorkflow`.

This design keeps untrusted data in limbo and automates release once vendors are vetted.

## Invoice Matching Queue

- On invoice ingestion, the system emits an `invoiceProcessed` event after tolerance checks.
- **MatchingProcessor** listens for `invoiceProcessed` and performs line-item matching across:
  1. Invoice items
  2. Corresponding Purchase Order items
  3. Corresponding Receiving File items
-- Matching uses:
  - Exact code matching (productCode/SKU) with quantity & price tolerances
  - Fuzzy description matching (`string-similarity`, threshold ~0.8)
  - Quantity and price tolerances per vendor (percentage or absolute)
  - Embedding-based semantic matching (cosine threshold ~0.5)
  - Optional LLM fallback for complex edge cases
- Full matches clear `needsReview` and emit `invoiceMatched`; partial matches remain in review.

## Approval Workflow

- Handle approvals via the Temporal-based `ApprovalWorkflow` (see `src/workflows/approval.workflow.ts`).
- Workflow awaits a `startApproval` signal with `[companyId, invoiceId]`, then invokes the `processApprovals` activity.
- Activities enqueue approval records according to the company’s approval matrix and update the invoice status to `Pending`.
- For full details and configuration options, see `docs/APPROVAL_WORKFLOW.md`.

## Getting Started

### Prerequisites
- Node.js ≥ 24
- pnpm (or npm/yarn)
- Docker (for container builds)
- Google Cloud project with:
  - Secret Manager, Cloud Run, Cloud SQL, Pub/Sub, Storage permissions
  - Service account JSON credentials

### Installation
```bash
# Clone the repo
git clone https://github.com/apbuddy/apbuddy-backend.git
cd apbuddy-backend

# Install dependencies
pnpm install

# Generate Prisma client and apply migrations
pnpm run generate
pnpm run migrate
```

### Configuration
1. Copy `.env.example` to `.env` and set your values:
   ```dotenv
   # Server
   PORT=8080
   ALLOWED_ORIGINS=http://localhost:3000

   # Authentication
   JWT_SECRET=change-me
   HASHING_SALT_ROUNDS=12

   # Pub/Sub Microservice
   GCP_PROJECT_ID=your-gcp-project-id
   PUBSUB_TOPICS=invoices-topic
   PUBSUB_SUBSCRIPTIONS_PREFIX=apbuddy

   # Document AI
   GCP_DOC_AI_PROCESSOR=projects/.../locations/.../processors/...

   # Database
   DATABASE_URL=mysql://user:pass@host:3306/apbuddy

   # Throttling
   THROTTLE_TTL=60
   THROTTLE_LIMIT=100
   ```
2. See [docs/CONFIGURATION.md](docs/CONFIGURATION.md) for tolerance, vendor, and authentication options.
2. Ensure `GOOGLE_APPLICATION_CREDENTIALS` is set or credentials JSON is loaded via Secret Manager.

### Running Locally
```bash
# Start NestJS in watch mode
pnpm run start:dev
```

### Temporal Server (Local Development)

To run a local Temporal server for development:

1. Enable Temporal in your `.env`:

```dotenv
TEMPORAL_ENABLED=true
```

2. Start the Temporal service:

```bash
docker-compose up -d temporal
```

3. Run the worker:

```bash
pnpm run worker
```

## Testing
```bash
# Unit tests
pnpm run test

# E2E tests
pnpm run test:e2e

# Coverage report
pnpm run test:cov
```

## Deployment
AP Buddy services are packaged as Docker images and deployed to Cloud Run. CI/CD pipelines handle the build process, image pushing, and deployment, including running Prisma migrations prior to service update.

## API Reference
The backend exposes a Swagger-based OpenAPI specification. When running locally,
visit `http://localhost:8080/api` for the interactive Swagger UI or access the
raw spec at `http://localhost:8080/api-json`.
To generate a static JSON specification file run `pnpm openapi`; the output will
be written to `docs/openapi.json`.

### `GET /users/roles`

Returns the list of roles that can be assigned to users. The response now excludes the `SystemAdmin` and `SystemOperator` roles.

### Authentication

`POST /users/sign-in` returns a JWT in an `auth_token` cookie. The cookie is marked `HttpOnly` so frontend code cannot read it directly. Browsers automatically send the cookie with each request.

`GET /users/me` reads that cookie and returns the current user plus CASL rules if the token is valid.

`POST /users/logout` clears the cookie to end the session.

## User Roles

| Role | Description |
| --- | --- |
| SystemAdmin | Global administrator with unrestricted access across all clients. |
| OrganizationAdmin | Manages any company within their organization. |
| SystemOperator | Reserved account for internal automation tasks. |
| CompanyAdmin | Administer a single company. |
| APSupervisor | Oversees AP staff and daily operations. |
| APStaff | Standard accounts payable user. |
| InvoiceApprover | Approves invoices during the workflow. |
| PaymentApprover | Authorizes payments. |
| Vendor | Vendor self‑service user. |
| Auditor | Read‑only audit access. |

The `prisma/seed.ts` script creates a `system@apbuddy` user with the
`SystemOperator` role. This account powers background jobs and should not be
removed or assigned to normal users.

## Migrating to CASL Permissions

The project now uses a CASL-based permission model. Abilities are defined per
role and checked by a global `AccessGuard`. Replace any uses of the old
`@Roles` decorator with `@UseAbility` specifying the required action and
subject. JWT payloads still include the user's roles and company memberships so
abilities can be built for each request.


## Resources
- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).
