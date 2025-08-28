# Line Item Matching Engine

This engine matches invoice line items against purchase order or receiving file items using a layered strategy. For the overall processor flow and tolerance hierarchy see [matching-engine.md](./matching-engine.md).

1. Hard Numeric Tolerance Gate
   - Each candidate line is first checked against **quantity** and **unit-price** tolerances before *any* text comparison happens.
  - Tolerances are configurable per-vendor / per-company:
    - `PRICE_TOLERANCE_PCT` (default `±2 %`)
    - `PRICE_TOLERANCE_ABS` (default `$0.10`)
    - `QTY_TOLERANCE_PCT` (default `±5 %`)
    - `PRICE_TOLERANCE_TIERS` (e.g. `0-1000:5,1000-10000:3,10000-:1`)
    - `LINE_TOTAL_TOLERANCE` (default `2 %`)
    - `INVOICE_TOTAL_TOLERANCE` (default `2 %`)
    - `OVER_RECEIVED_PCT` / `UNDER_RECEIVED_PCT` (default `0`)
    - `DATE_TOLERANCE_DAYS` (default `0`)
   - A candidate failing either tolerance is **discarded** and never reaches later stages or the LLM.

2. Exact Code Match
   - If both invoice and candidate have a `productCode` and the codes match exactly **and** the numeric tolerances passed, the line is matched with confidence `1`.

3. Fuzzy Description Match
   - Dice-Coefficient similarity on normalised descriptions.
   - Accepts the best candidate when `similarity ≥ FUZZY_THRESHOLD` (default `0.8`).

4. Embedding Match
   - Runs when no fuzzy match is found.
   - Uses text embeddings + cosine similarity ≥ `EMBED_SIMILARITY_THRESHOLD` (default `0.85`).

5. LLM Fallback
   - Runs only if a Vertex AI LLM endpoint is configured **and** at least one candidate passed numeric tolerances.
   - Prompt same as before; accepts when `score ≥ OVERALL_MIN_CONFIDENCE_SCORE` (default `0.7`).

3. Embedding-Based Fallback
   - Runs when the fuzzy stage does not yield a match.
   - Fetches text embeddings (via `EmbeddingsProvider`) for descriptions.
   - Matches via highest cosine similarity ≥ `EMBED_SIMILARITY_THRESHOLD` (default `0.85`).

4. LLM (Generative) Fallback
   - If embedding fallback cannot find a confident match and env var `LLM_MATCHING_ENDPOINT` is set.
   - Calls Google Vertex AI LLM endpoint with a prompt listing the invoice item and candidate items.
   - Expects a JSON response `{ "matchIndex": <index> | -1, "confidence": <0.0-1.0> }`.
   - Accepts match if `confidence` ≥ `OVERALL_MIN_CONFIDENCE_SCORE` (default `0.7`).

Any item without a confident match at above steps is flagged as 'none' and triggers manual review.

### Blanket Purchase Orders

When a purchase order has `poType = 'BLANKET'`, an invoice line may be split across multiple schedule lines. Schedule lines are consumed in `requiredDate` order and each portion is logged via `LineConsumption`. The unit price of every release is validated using the normal price tolerance rules. If any release exceeds the allowed variance, the remaining quantity is left unmatched. Likewise, if the total available quantity is insufficient, the unmatched remainder triggers manual review.

## Usage

Inject `LineItemMatchingEngine` (from `@/accounts-payable/matching/line-item-matching.engine`) and call:
```ts
const matched = await engine.matchAll(
  invoiceLines,
  purchaseOrderLines,
  receivingFileLines,  // or undefined for two-way only
  toleranceType,
  toleranceValue,
  matchingLevel  // 2 or 3
);
```
Returns `true` if all lines matched; `false` otherwise.

Or match individually:
```ts
const result = await engine.matchOne(invoiceLine, candidates, new Map());
console.log(result.method, result.score, result.candidateIndex);
```

## Configuration

ENV Variables:
- FUZZY_THRESHOLD – min Dice similarity (default `0.8`)
- TOKEN_SET_THRESHOLD – min token-set ratio (default `0.8`)
- EMBED_SIMILARITY_THRESHOLD – min cosine similarity (default `0.85`)
- OVERALL_MIN_CONFIDENCE_SCORE – minimum confidence accepted from LLM (default `0.7`)
- PRICE_TOLERANCE_PCT / PRICE_TOLERANCE_ABS / QTY_TOLERANCE_PCT – numeric tolerances
- PRICE_TOLERANCE_TIERS – tiered price bands overriding PRICE_TOLERANCE_PCT
- LINE_TOTAL_TOLERANCE / INVOICE_TOTAL_TOLERANCE – total checks
- OVER_RECEIVED_PCT / UNDER_RECEIVED_PCT – quantity bounds
- DATE_TOLERANCE_DAYS – allowed invoice vs PO date difference
- LLM_MATCHING_ENDPOINT – Vertex AI endpoint to enable LLM fallback
