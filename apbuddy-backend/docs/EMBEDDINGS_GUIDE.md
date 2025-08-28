# AP Buddy Embeddings Guide

This doc explains how our **pluggable embeddings layer** works, which providers are supported, and how to configure each.

Current providers
• **Gemini** – default (`text-embedding-004` or `embedding-001`)
• **Vertex AI Publisher models** – `textembedding-gecko@001`, `e5-small-v2`, etc. (no endpoint fees)
• **Vertex AI Custom endpoint** – any model you deploy yourself (e5-base, fine-tuned Gecko, …)
• **OpenAI** – `text-embedding-3-small` or any compatible model
• **Cohere** – `embed-english-v3.0`, multilingual, …
• **Local MiniLM** – downloads `intfloat/e5-small-v2` on first use (no API key)
• **Noop** – test stub (all-zero vectors)

All drivers implement `EmbeddingsProvider` and are wrapped by `CachedEmbeddingsProvider` which adds:
• in-process cache  • batching  • concurrency limit  • Prometheus counters (`apbuddy_embedding_*`)

## Quick start (Gemini default)

```
.env
GEMINI_API_KEY=AIza…        # Service account key or user API key
# optional override (defaults to embedding-001 if omitted)
GEMINI_EMBEDDING_MODEL=text-embedding-004
# leave EMBEDDINGS_PROVIDER unset (defaults to gemini)
```

## Line-item matching integration

Our line-item matching engine also leverages this embeddings layer to semantically match invoice lines against PO/receiving-file items.  
When fuzzy similarity falls below the configured threshold, embeddings are used to compute cosine similarity on line descriptions.
See [Line Item Matching Engine](./LINE_ITEM_MATCHING.md) for details.

## Switching providers

Set `EMBEDDINGS_PROVIDER` and the matching creds.

| Provider value | Required env vars | Notes |
|----------------|------------------|-------|
| `gemini` *(default)* | `GEMINI_API_KEY`  
_optional_ `GEMINI_EMBEDDING_MODEL` | Calls Generative Language API `/embedText` (serverless). |
| `vertex` | `VERTEX_EMBEDDINGS_ENDPOINT` **OR** (recommended) use a *publisher* model name.  
ADC credentials via Cloud-Run service account (role `aiplatform.user`). | For custom endpoints you’ll pay replica fees; publisher models are serverless. |
| `openai` | `OPENAI_API_KEY`  
_optional_ `OPENAI_EMBEDDING_MODEL` | Uses `/v1/embeddings`. |
| `cohere` | `COHERE_API_KEY`
_optional_ `COHERE_EMBEDDING_MODEL` | Uses `/v1/embed`. |
| `local` / `minilm` | *(none)* | Runs `intfloat/e5-small-v2` locally via `@xenova/transformers`. |
| `noop` / `disabled` | *(none)* | Returns zero-vectors – handy for offline tests. |

### Example – Vertex publisher model (no endpoint)

```
EMBEDDINGS_PROVIDER=vertex
VERTEX_EMBEDDINGS_ENDPOINT=projects/PROJECT/locations/us-central1/publishers/google/models/textembedding-gecko@001
```

### Example – OpenAI

```
EMBEDDINGS_PROVIDER=openai
OPENAI_API_KEY=sk-…
OPENAI_EMBEDDING_MODEL=text-embedding-3-small
```

## How it flows in code

1. `FileIngestModule` reads `EMBEDDINGS_PROVIDER`, instantiates the matching concrete provider.  
2. Provider is wrapped in `CachedEmbeddingsProvider` (respecting `EMBEDDINGS_BATCH_SIZE` & `EMBEDDINGS_CONCURRENCY`).  
3. The composite is exported under the DI token `EMBEDDINGS`.  
4. `ColumnMappingEngine` injects that token and calls `embedMany()` when fuzzy/string similarity isn’t confident.

## Tuning knobs

| ENV | Default | Description |
|-----|---------|-------------|
| `EMBEDDINGS_BATCH_SIZE` | `100` | Max texts per outbound call. |
| `EMBEDDINGS_CONCURRENCY` | `5` | Max simultaneous calls per pod. |

## Cost & accuracy hints

• Gemini `text-embedding-004` usually beats Gecko on synonymy, small phrases, and multilingual—recommended baseline.  
• Vertex publisher `e5-small-v2` is cheapest; good for obvious matches.  
• Vertex custom `e5-large-v2` or fine-tuned Gecko gives best accuracy but adds replica cost.  
• Accuracy differences on 2–3-word headers are subtle—run an A/B using the mapping API’s confidence scores. Example: *“Supplier Company”* should map well to the canonical *`vendor_name`*.

---

Happy embedding! 🎉
