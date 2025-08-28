# Matching Engine Overview

This document summarizes how AP Buddy automatically matches invoices to purchase orders and receiving files. It ties together the line‐item engine, tolerance checks and blanket PO handling.

## End‑to‑End Strategy

1. **Invoice Matching Workflow** gathers the invoice, linked purchase orders and, for three‑way matching, receiving files. It then invokes the `MatchingProcessor`.
2. **MatchingProcessor** loads the context, builds candidate lists with available quantities and calls the `LineItemMatchingEngine` for each invoice line.
3. The engine applies the layered matching strategy described in [LINE_ITEM_MATCHING.md](./LINE_ITEM_MATCHING.md) and returns the best candidate per line.
4. Quantities are decremented so the same PO or receiving line cannot be matched twice unless enough quantity remains.
5. Match reports are persisted and invoices that fail to fully match are flagged for manual approval.

Matching levels:
- **Level 1 – Manual**: no automatic matching, invoice immediately requires review.
- **Level 2 – Two‑way**: invoice lines are matched only against purchase order lines.
- **Level 3 – Three‑way**: purchase orders are matched first and receiving file lines are then checked for the same invoice lines.

## Tolerance Hierarchy

Numeric tolerances gate every candidate before any text comparison:

1. **Vendor Overrides** – if a vendor specifies `toleranceType` and `toleranceValue`, that value becomes the minimum allowed difference for totals.
2. **Company Configuration** – per‑company thresholds in `CompanyConfig` control price, quantity, line total and invoice total tolerances. Tiers can override the default price percentage for different unit‑price bands.
3. **Environment Defaults** – if no company configuration exists, environment variables provide fallback values.

The line item engine enforces:
- Unit price difference ≤ `max(PRICE_TOLERANCE_ABS, PRICE_TOLERANCE_PCT%)`
- Quantity within `OVER_RECEIVED_PCT` and `UNDER_RECEIVED_PCT`
- Line totals within `LINE_TOTAL_TOLERANCE`

`InvoiceToleranceService` additionally checks the invoice total and date difference (`DATE_TOLERANCE_DAYS`). Candidates failing any numeric check are discarded before fuzzy, embedding or LLM matching occurs.

## Blanket Purchase Order Allocation

When a purchase order has `poType = 'BLANKET'`, a single invoice line may draw quantity from multiple schedule lines. The `allocateBlanketLines` helper consumes schedule or receipt lines in `requiredDate` order until the requested quantity is fulfilled or available quantity is exhausted. Each release must pass the same price tolerance check as a normal line; if a release violates tolerance, the remaining quantity is left unmatched. Any unmet quantity or price variance results in a partial match and the invoice is sent for manual review.


