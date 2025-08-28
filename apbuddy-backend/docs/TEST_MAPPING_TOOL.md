# Column-Mapping Quick-Test CLI

File: `test-mapping.ts`

This micro-tool lets you exercise the `ColumnMappingEngine` from your shell without spinning up the full backend. It's designed for quick testing of column header mappings.

You can use it in two main modes:
1.  **Single Header Mode:** Test a specific header string against a file type.
2.  **CSV File Mode:** Test all headers from a provided CSV file against a file type.

In both modes, you need to specify:
- The **file type** (e.g., `purchase_order`, `invoice`) using the `--type` flag.
- *(Optional)* The **embedding provider** to use (e.g., `gemini`, `vertex`, `openai`, `cohere`, `noop`) via the `--provider` flag. Defaults to `gemini`.

The tool will output the suggested canonical field match, the method used (exact, fuzzy, embedding, or none), its confidence score, and other relevant details depending on the mode.

---

## Installation / Prerequisites

The script uses `ts-node` which is already a dev-dependency. Nothing to build.

### Make sure credentials are set

The tool can leverage various embedding providers. Ensure the necessary environment variables are set for the provider you intend to use:

| Provider         | Env needed                                                                                                |
| ---------------- | --------------------------------------------------------------------------------------------------------- |
| Gemini *(default)* | `GEMINI_API_KEY` (and optional `GEMINI_EMBEDDING_MODEL`)                                                    |
| Vertex           | `VERTEX_EMBEDDINGS_ENDPOINT` (full resource name or publisher model name) **and** ADC credentials (e.g., `gcloud auth application-default login` or service-account) |
| OpenAI           | `OPENAI_API_KEY` (and optional `OPENAI_EMBEDDING_MODEL`)                                                    |
| Cohere           | `COHERE_API_KEY` (and optional `COHERE_EMBEDDING_MODEL`)                                                    |
| Noop             | None – returns zero vectors, useful for offline tests or isolating fuzzy matching.                        |

Refer to the main `src/common/file-ingest/EMBEDDINGS_GUIDE.md` for more details on provider configuration.

---

## Usage

The tool can be invoked directly using `ts-node` or via the `pnpm mapping:test` script defined in `package.json`.

### 1. Single Header Mode

Test a single header string.

**General Form:**
```bash
# Using pnpm script
pnpm mapping:test --type <fileType> "<headerString>" [--provider <providerName>]

# Direct execution
# ts-node --require tsconfig-paths/register test-mapping.ts --type <fileType> "<headerString>" [--provider <providerName>]
```

**Examples:**
```bash
# Default provider (Gemini)
pnpm mapping:test --type purchase_order "po number"

# Specify OpenAI provider
pnpm mapping:test --type invoice "Vendor Name" --provider openai
```

### 2. CSV File Mode

Test all headers from the first line of a CSV file.

**General Form:**
```bash
# Using pnpm script
pnpm mapping:test --type <fileType> --csv <filePathToCsv> [--provider <providerName>]

# Direct execution
# ts-node --require tsconfig-paths/register test-mapping.ts --type <fileType> --csv <filePathToCsv> [--provider <providerName>]
```

**Examples:**
```bash
# Default provider (Gemini)
pnpm mapping:test --type invoice --csv ./sample-invoices.csv

# Specify Vertex provider (ensure VERTEX_EMBEDDINGS_ENDPOINT is set)
pnpm mapping:test --type purchase_order --csv ./po_export.csv --provider vertex
```

### Arguments

*   `--type <fileType>`: **Required.** Specifies the type of file the headers belong to (e.g., `invoice`, `purchase_order`). This determines which set of canonical fields and synonyms are used for mapping.
*   `"<headerString>"`: (Positional) Used in single header mode. The header string to test. Must be enclosed in quotes if it contains spaces.
*   `--csv <filePathToCsv>`: Used in CSV file mode. The path to a CSV file. The tool will extract headers from the first line of this file.
*   `--provider <providerName>`: Optional. Specifies the embedding provider to use. Defaults to `gemini`.
    *   Supported providers: `gemini`, `vertex`, `openai`, `cohere`, `noop`.

### File Type Values (`--type`)

All `FileType` enum values are accepted. The input is case-insensitive, and hyphens or spaces are normalized to underscores (e.g., "purchase-order" becomes "purchase_order"). Common examples:

*   `purchase_order`
*   `receiving_file`
*   `vendor_master_file`
*   `invoice`
*   `invoice_export`
*   `payment_check_export`
*   ... and others defined in `src/core/file-type.ts`.

---

## Sample Output

### Single Header Mode Output

Provides a detailed breakdown of the mapping process for the single header.
```bash
$ pnpm mapping:test --type purchase_order "po number"

🔍 Testing Header Mapping
------------------------------------
Input Header:  "po number"
File Type: purchase_order
Embed. Provider: gemini
Stages Run:      Exact, Fuzzy, Embeddings
------------------------------------
✨ Stage-by-Stage Breakdown
  🎯 Exact Match:     (none)
  🤔 Fuzzy Match:     purchase_order_number (Confidence: 0.889)
  💡 Embedding Match: purchase_order_number (Confidence: 0.943)
------------------------------------
🏆 Final Mapping Result
"po number" ──► "purchase_order_number" (Confidence: 0.943 via embedding) 🎯
------------------------------------

📊 Top 5 Candidates (from embedding method):
1. purchase_order_number       0.943
2. item_id                     0.112
3. description                 0.098
4. vendor_id                   0.075
5. total_amount                0.060
```

### CSV File Mode Output

Displays a summary table for all headers in the CSV file.
```bash
$ pnpm mapping:test --type invoice --csv ./sample-data/invoice_sample.csv

🔍 Testing Header Mapping from CSV
------------------------------------
CSV File:        ./sample-data/invoice_sample.csv
File Type:       invoice
Embed. Provider: gemini
------------------------------------

vendor_name      | invoice_id       | total_amount     | due_date         | line_item/description | line_item/quantity | line_item/unit_price | line_item/amount
0.95 (exact)     | 1.00 (exact)     | 0.88 (fuzzy)     | 0.92 (fuzzy)     | 0.75 (fuzzy)          | 0.90 (exact)       | 0.85 (fuzzy)         | 0.98 (exact)
Supplier Name    | Invoice Number   | Total            | Payment Due Date | Item Description      | Qty                | Price                | Line Total
-----------------+------------------+------------------+------------------+-----------------------+--------------------+----------------------+-----------------
ACME Corp        | INV-001          | 150.00           | 2023-12-31       | Widget A              | 2                  | 50.00                | 100.00
Beta Solutions   | INV-002          | 275.50           | 2024-01-15       | Service B             | 1                  | 275.50               | 275.50
Gamma Inc.       | INV-003          | 99.99            | 2024-01-20       | Gadget C              | 10                 | 9.99                 | 99.90
```

---

Happy mapping! For deeper inspection, you can examine the `test-mapping.ts` script itself – it directly calls `ColumnMappingEngine.suggestMapping()` and formats the output.
