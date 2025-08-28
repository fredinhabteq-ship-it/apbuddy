# Vendor Matrix

The Vendor Matrix defines which internal users must approve new vendors before they can transact with a company. Each entry references a company user (usually assigned the **Vendor Validator** role). Approvals occur after an AP Supervisor signs off. An AP Supervisor is any user in the same company with the `APSupervisor` role.

## Managing Approvers

Vendor matrices are managed per company. Use the `/vendor-matrix/{companyId}` endpoints to list or create matrices and `/vendor-matrix/{companyId}/{id}` to update or delete them. Set the `isDefault` flag to automatically apply the matrix whenever a new vendor is created. Approvers are stored as `VendorMatrixEntry` rows.

Only one matrix per company can be marked as default. A unique index on `(companyId, isDefault)` enforces this rule and the service automatically clears the flag on other matrices when a new default is saved.

## Relation to Onboarding Workflow

`VendorOnboardingWorkflow` loads the company's default Vendor Matrix when a pending vendor is detected. After the AP Supervisor approves, all matrix approvers are notified in parallel and their responses recorded as `VendorApproval` entries. Any rejection halts onboarding; only unanimous approval marks the vendor `Approved` and releases held documents.

