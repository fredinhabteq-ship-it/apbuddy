# Invoice Matching Workflow

This page details how the `InvoiceMatchingWorkflow` orchestrates purchase order and receiving file imports before invoking the matching engine.  It expands on the high level process in [INVOICE_PROCESS_FLOW](./INVOICE_PROCESS_FLOW.md).

## Overview Sequence

```mermaid
%%{init: { "sequence": { "fontSize": 20 } } }%%
sequenceDiagram
    participant Mailgun
    participant Ingress as "Email Ingress"
    participant NestJS
    participant Outbox as "Outbox & Pub/Sub"
    participant Temporal
    participant WF as "InvoiceMatchingWorkflow"
    participant Processor as "MatchingProcessor"
    participant Events as "DomainEventBus"
    participant Approval as "ApprovalWorkflow"

    Mailgun->>Ingress: Send vendor email
    Ingress->>NestJS: Pub/Sub message with metadata
    NestJS->>Events: invoiceCreated + invoiceProcessed
    Events->>Outbox: persist events
    Outbox->>Temporal: push events to listener
    Temporal->>WF: signal(invoiceCreated / invoiceProcessed)
    WF->>Processor: runMatching(level 2/3)
    Processor-->>Events: invoiceMatched / invoiceNeedsApproval
    Events->>WF: (optional) purchaseOrderImported / receivingFileImported
    Events->>Approval: startApproval if needs review
```

## Workflow Details

```mermaid
flowchart TD
    A[Await invoiceCreated] --> B{matchingLevel}
    B -->|1| ReviewShared[flagNeedsReview + end]
    B -->|2 or 3| C[Wait invoiceProcessed & vendorApproved]
    C --> D{PO numbers?}
    D -->|none| ReviewShared
    D -->|present| E[Wait for purchaseOrderImported signals with timeout]
    E -->|timeout| ReviewShared
    E -->|received| F{matchingLevel}
    F -->|3| G[Wait receivingFileImported with timeout]
    G -->|timeout| ReviewShared
    G -->|received| H[runMatching level 3]
    F -->|2| I[runMatching level 2]
    H --> J{success?}
    I --> J
    J -->|yes| Done[matching complete]
    J -->|no| ReviewShared
    classDef red fill:#ffdddd;
    class ReviewShared red
```

A failure at any step flags the invoice for manual review which ultimately triggers the [ApprovalWorkflow](./APPROVAL_WORKFLOW.md).
