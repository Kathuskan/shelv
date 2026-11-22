# Shelv Semantic Vibe Search Technology and Setup

Version 1.1 | 13 October 2026 | Owner: Shelv founder

The current integration uses a separate shelv-vibe-search Python repository with Sentence Transformers and NumPy. Its private standard-library HTTP server serves one versioned release. Atlas Vector Search, OpenAI embeddings, Redis queues and FastAPI are not used by this preview.

## Ownership and files

This app owns server/routes/vibeSearch.js, server/services/vibeSearch.js, server/services/unifiedSearch.js, client/src/core/VibeSearch.jsx, metadata export and ISBN backfill. MongoDB Book owns seller stock, canonical ISBN and reviewed links. The separate Python project owns pipeline.py, retrieval_service.py, model comparison, immutable releases and evaluation. Neither repo grants Python commerce-write authority.

The recorded release is catalog-v1-bge-m3, using BAAI/bge-m3 revision 5617a9f61b028005a4858fdac845db406aefb181. Model/dimensions/token policy and checksums come from its manifest. Never mix releases or catalogue snapshots.

## Setup

Follow ../../vibe-search/README.md for the complete runnable guide. Export metadata from the same CSV used by the Python index:

```sh
python3 server/scripts/prepare-search-catalog.py   --input <catalogue.csv> --output data/vibe_search/catalog-search.json
```

Build/verify a real release using the standalone repository's pipeline or notebook, install its dependencies in its own environment and start:

```sh
python retrieval_service.py --index artifacts/releases/catalog-v1-bge-m3 --port 8010
```

The command runs in the separate repository, not this app. Configure the same private VIBE_SERVICE_TOKEN in Python and server/.env, and VIBE_SEARCH_URL=http://127.0.0.1:8010 in Shelv. Python requires a token of at least 32 characters. Optional VIBE_CATALOG_PATH overrides the app's default ignored metadata JSON. Once deliberately against the intended database, node server/scripts/index-listing-isbns.js backfills canonical ISBNs without changing prices/stock. Start npm run server and npm run dev.

No SEMANTIC_SEARCH_ENABLED, CATALOG_VECTOR_INDEX, SEARCH_QUERY_CACHE_SECONDS or /internal/search contract is implemented. Configured URLs/tokens and valid artifacts control availability.

## Public and administrator API

GET /api/v1/search?q=...&limit=24&condition=New is the homepage route. q is 1–500 characters, limit 1–30, condition empty/New/Used. Response includes query, indexVersion when semantic retrieval is used, notice, items, clarification and available/unavailable counts. No cursor, parsed budget or appliedFilters field exists.

GET /api/v1/vibe-search remains a compatibility semantic route. Public routes allow 20 requests/minute/IP through process-local limiters. Express calls Python POST /search with bearer token and a 15-second timeout, then validates and joins results. Searches do not write the database or cache responses.

Administrators may inspect GET /api/v1/vibe-catalog/:recordId and confirm PUT /api/v1/admin/books/:id/catalog-match with recordId and confirmed:true. DELETE /api/v1/admin/books/:id/catalog-match/:recordId removes a link. No dedicated catalogue-link review UI is implemented; use authenticated API calls after manual identity review.

## Current retrieval behavior and limits

Metadata is an in-memory catalogue scan refreshed on file timestamp changes; missing/malformed metadata produces 503 even for an exact query. Local listing title/author lookup is case-insensitive and capped at 100 rows. Semantic ranking occurs before inventory joining; unified output places available results first and keeps unavailable candidates. Condition filters offers, not the existence of external books.

Exact title/author paths avoid model calls. On a descriptive service failure, existing metadata matches are returned with a visible notice; otherwise 503 is returned. Query interpretation is a small explicit rule set. No general budget parser, price/language hard filters, ANN index, RRF, query cache or semantic pagination exists.

## Refresh and rollback

Catalogue changes require a metadata export and Python index from the same CSV hash. Build a new immutable release, verify it, evaluate quality and coordinate deployment of both artifacts. Rollback restores the matching metadata export and previous Python release together. Switching only the model while leaving mismatched metadata causes the API hash check to reject semantics.

Stock, seller restriction and listing archive changes take effect on the next join without rebuilding vectors. Reviewed links expire after relevant identity/source changes, not after stock/price changes. Canonical ISBN backfill must also be maintained by any bulk importer.

Keep Python on loopback/private networking; use TLS between hosts. The server is serial and has no production ingress or automatic scaling. Search quality, latency, errors, index version and missing-link coverage need monitoring. Avoid recording raw queries/tokens unnecessarily.

## Verification and future requirements

App tests exercise identity matching, stock refresh, seller eligibility, stale links, exact lookup, clarification, conditions, snapshot mismatch and retrieval failure. On 13 October the app suite passed 53 tests with two unrelated real database suites skipped; lint/build passed. Earlier Python and real-index checks are documented in ../../vibe-search/VERIFICATION.md and were not rerun as part of this audit.

Observed relevance failures block production acceptance. Add human held-out evaluation, edition deduplication, stronger filters, measured load tests and inventory-link coverage before rollout. Introducing Atlas/FastAPI/shared AI infrastructure later is a separate decision, not a prerequisite to start this implementation.
