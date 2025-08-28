# Vendor Onboarding Workflow

This document summarizes how newly discovered vendors are vetted and how pending documents are released once approval is granted.

## Overview

1. **Pending vendor creation** – When an invoice references a vendor that does not exist for the company, `VendorResolverService` creates a new `Vendor` record with status `Pending` and emits a `vendorPending` event. The event is stored in the `Outbox` table and later published to Pub/Sub.
2. **VendorOnboardingWorkflow** – The Temporal listener starts `VendorOnboardingWorkflow` on the `vendor-onboarding` task queue. The workflow performs basic checks (OFAC, TIN/EIN, ACH) via `VendorActivities`, loads the company's `VendorMatrix` and records pending approvals.
3. **AP Supervisor review** – A supervisor (any user with the `APSupervisor` role for the same company) must approve first. If none exist the workflow waits until one is added before recording approvals. If a supervisor rejects, the vendor is denied.
4. **Parallel approvers** – Once the supervisor approves, the remaining approvers from the Vendor Matrix are notified in parallel. Every participant must respond “approve.” Any rejection denies the vendor.
5. **Approval events** – Each decision sends a `vendorApprovalSubmitted` outbox message which signals `VendorOnboardingWorkflow` to record the response.
6. **Outcome** – When all approvers give the green light the vendor status becomes `Approved` and `PendingContentWorkflow` is signaled to release held documents. Rejection at any stage sets the status to `Disabled` and archives the documents.

## Vendor Portal

1. AP clicks **Invite vendor** which sends a magic link email (JWT, expiration controlled by `INVITE_TOKEN_TTL_HOURS`, 48-hour default). If the vendor record lacks an email address the endpoint returns **HTTP 400**.
2. Vendor completes a secure form (name, address, contact, W‑9 upload, preferred currency).
3. On submission the vendor profile is updated and the vendor status becomes `AwaitingBank` when ACH is required or `InReview` for check‑only vendors.
4. A `vendorSelfSubmittedProfile` event is written to Outbox for auditing.
5. A kiosk-style `User` is created with role `Vendor` tied to the provided email. The account is limited to portal actions only.
6. A scheduled job (`VendorInviteCleanupJob`) runs nightly to remove expired invite tokens so old links cannot be used.

Set `VENDOR_PORTAL_BASE_URL` to configure the hostname used in invite links.

All vendor events travel through Outbox → Pub/Sub → Temporal so the complete lifecycle is auditable.
