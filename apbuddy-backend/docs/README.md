# Documentation Overview

This folder contains design notes and reference guides for the AP Buddy backend. Below is a short summary of each document.

- [**APPROVAL_WORKFLOW.md**](./APPROVAL_WORKFLOW.md) – Outline of the Temporal workflow that coordinates invoice approvals and signals used to start or cancel approval.
- [**CONFIGURATION.md**](./CONFIGURATION.md) – Lists runtime configuration options such as tolerance thresholds stored in `CompanyConfig` and the related API endpoints.
- [**EMBEDDINGS_GUIDE.md**](./EMBEDDINGS_GUIDE.md) – Describes the pluggable embeddings layer, available providers, and how to configure them.
- [**INVOICE_PROCESS_FLOW.md**](./INVOICE_PROCESS_FLOW.md) – Step-by-step walkthrough of how an invoice is ingested, matched and approved within the system.
- [**INVOICE_MATCHING_WORKFLOW.md**](./INVOICE_MATCHING_WORKFLOW.md) – Mermaid diagrams detailing the Temporal workflow that drives two‑ and three‑way matching.
- [**LINE_ITEM_MATCHING.md**](./LINE_ITEM_MATCHING.md) – Details the layered strategy for matching invoice lines to purchase orders or receiving items.
- [**matching-engine.md**](./matching-engine.md) – Overview of the end‑to‑end matching processor, tolerance hierarchy and blanket PO handling.
- [**VENDOR_ONBOARDING.md**](./VENDOR_ONBOARDING.md) – How pending vendors are approved or denied and how the Temporal workflow releases documents.
- [**VENDOR_MATRIX.md**](./VENDOR_MATRIX.md) – Setup of vendor approver lists used during onboarding.
- [**RBAC.md**](./RBAC.md) – Matrix of user interactions and the role-based access controls enforced for each action.
- [**TEMPORAL.md**](./TEMPORAL.md) – Notes on the event-driven architecture built on Transactional Outbox and Temporal.io.
- [**TEST_MAPPING_TOOL.md**](./TEST_MAPPING_TOOL.md) – Guide to the CLI tool for quickly testing column mappings from the shell.
- [**TWO_FACTOR_AUTH.md**](./TWO_FACTOR_AUTH.md) – Enabling TOTP-based two-factor authentication.
