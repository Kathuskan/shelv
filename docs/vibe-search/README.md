# Shelv vibe search: application integration

## Reader experience

1. The reader uses one search bar for a title, author, topic, mood, or reading preference.
2. Exact title and author lookup uses the **full catalog**, including records without descriptions. Descriptive requests combine metadata matches with semantic results from the Python service’s eligible catalog, without consulting stock.
3. Shelv checks those top results against its current seller listings.
4. The homepage shows **Available on Shelv** with listing prices and purchase links, followed by **Matches your search, currently unavailable on Shelv** with source links. Relative semantic order is retained within each group. The unified API also places available matches first. Exact-title requests stay specific to that title; unavailable matches are never replaced with unrelated suggestions.

Unavailable means **no verified, currently purchasable listing was found**. It does not prove that an unlinked listing does not exist. We never infer absence of distressing content or other mood guarantees from a similarity score. Title/author lookup works through the same search bar even when the model service is offline, provided the exported full-catalog metadata file is present and valid. A missing/malformed metadata file currently fails all nonblank unified queries; ordinary blank-query browsing remains independent.

## Ownership and pipeline

| Component | Owns | Changes when |
| --- | --- | --- |
| `shelv-vibe-search` repository | Catalog validation, structural filtering, model comparison, immutable index releases, retrieval API | Catalog text, model, or search policy changes |
| This Shelv repository | Reader UI, listing identity links, seller approval and stock checks, checkout | Marketplace behavior or live inventory changes |
| MongoDB | Seller listings, canonical ISBNs, reviewed catalog links | Sellers/admins edit listings, stock changes |

The detailed indexing/refresh/rollback workflow lives in `WORKFLOW.md` in the standalone repository. The current catalog contains 12,999 records; the structural-v2 policy yields 7,374 search candidates. Counts are measured again for every refresh. These are source records, not a fully deduplicated list of unique works.

## Unified search behavior

`GET /api/v1/search?q=...&limit=24&condition=New` is the homepage endpoint. The older `/api/v1/vibe-search` endpoint remains for compatibility. Blank queries show normal marketplace browsing; there is no separate mood-search form.

- `Roots`: if an exact catalog or seller title exists, return only that title's matches.
- `books by Agatha Christie`: explicit author lookup; do not substitute semantic neighbors when the author is missing.
- Topic/mood requests: combine related metadata matches with model-ranked results, then sort by availability. Semantic neighbors are candidates, not guaranteed relevance; the model still needs human quality evaluation.
- Explanations are deterministic: title/author match, or a short verbatim description excerpt labelled “Related by meaning.” No invented synopsis or inferred absence of violence is supplied.
- `gen`, generic “book/something”, an empty author request, and unknown very short requests receive clarification. Known short titles bypass this check. This is a small explicit rule set, **not** a general conversational ambiguity model. Users can select a suggestion or edit the same field.
- Sold-out matched active listings are “Currently unavailable.” No verified active listing is labelled “Not listed on Shelv,” with a note explaining that this means no linked listing was found; unlinked inventory may exist.
- If semantic retrieval fails but metadata matches exist, a visible notice says only title/author matches are shown. If neither is available, return the service error. Never silently claim that keyword results are semantic results.
- The condition selector filters purchasable offers, not the external books themselves. Keep otherwise relevant books visible as unavailable in the requested condition.

## Start the integration

0. Export the full catalog metadata using the **same CSV snapshot** as the embeddings:

```sh
python3 server/scripts/prepare-search-catalog.py \
  --input data/final/2026-10-12/books_final.csv \
  --output data/vibe_search/catalog-search.json
```

The output is ignored by Git and atomically replaced. Set `VIBE_CATALOG_PATH` for a different location; by default the app reads the path above. The file records the input CSV SHA-256. For deployments, confirm that this matches the ML release manifest’s `files["input.csv"]` hash. The app reloads metadata on file timestamp changes. Semantic responses include the input catalog hash; the unified endpoint rejects a mismatched snapshot. Coordinate both artifacts during releases and rollback; do not mix different catalog snapshots.

1. Build a real index in the standalone repository using `pipeline.py` or its self-contained `build_vibe_index.ipynb`. The notebook can build and export the index on Colab. Copy the release folder to the machine running the Python service.
2. Generate one service token (for example `python3 -c 'import secrets; print(secrets.token_urlsafe(32))'`). Set the **same token** in the Python process environment and in Shelv's ignored `server/.env`.
3. In the standalone repo, after installing its requirements:

```sh
export VIBE_SERVICE_TOKEN='YOUR_GENERATED_TOKEN'
python retrieval_service.py --index artifacts/releases/catalog-v1 --port 8010
```

4. Add these settings to Shelv's existing `server/.env` (keep existing settings):

```dotenv
VIBE_SEARCH_URL=http://127.0.0.1:8010
VIBE_SERVICE_TOKEN=YOUR_GENERATED_TOKEN
```

5. Once against the configured development/production database, backfill ISBN keys for existing listings:

```sh
node server/scripts/index-listing-isbns.js
```

This updates only `isbnCanonical`, using checksum-validated ISBN-10/13 normalization, then ensures the model indexes exist. It is repeatable and streams records; concurrent ISBN edits are protected by the update predicate. New and edited listings through the app calculate the canonical field automatically. Any future bulk importer must also maintain it or rerun the backfill.

6. Start/restart the app normally:

```sh
npm run server
npm run dev
```

Open the homepage and use the **Semantic book search** panel and **Find my next read** button. Without a configured/healthy Python service, the form reports unavailability; it never silently presents keyword matches as semantic results.

## API contract

`GET /api/v1/vibe-search?q=peaceful%20books&limit=12`

- Query: nonblank, max 500 characters; limit: integer 1–30.
- Public endpoint, process-local limit of 20 requests/minute/IP.
- Express calls the private Python `/search` endpoint with a 15-second timeout.
- Returns `{query,indexVersion,items,availableCount,unavailableCount}`. Each item retains `record_id`, catalog metadata, similarity, `availability`, and `listings`.
- No database write occurs during searches. Responses are not cached. Availability is recalculated on every request and checkout performs its existing validation again.
- Model failure yields 503; invalid requests yield 422. Database failure is an error, not a misleading empty availability result.
- The availability join queries matched listing IDs/canonical ISBNs. Direct title/author listing lookup is a bounded case-insensitive database query (up to 100 candidates); large inventories will need measured text-index improvements. Metadata lookup currently scans the in-memory catalog; it is not an approximate vector index. Listings must be active Sale listings and belong to an approved seller or admin. Stock > 0 is required for available offers; zero-stock matches remain visible as unavailable. Matching indexes are defined on `isbnCanonical` and `catalogRecordIds`.

## How book identity is established

Automatic: a checksum-valid ISBN-10 or ISBN-13 normalized to the same ISBN-13, with no conflicting language or edition. Publisher/source metadata can still be inaccurate; admins should investigate reported mismatches.

Without a trustworthy ISBN: an administrator reviews title, author, language, edition, and source evidence, then links the catalog record to a seller listing. **Title-only or fuzzy title matching never creates an availability claim.** Links are fingerprinted against both catalog and listing identity fields. Identity corrections invalidate links automatically, while stock/price/description edits do not. A catalog refresh must preserve IDs and never assign an old ID to a different work/edition.

Admin workflow (use an authenticated admin token in `ADMIN_TOKEN`; never commit it):

```sh
# Inspect the catalog record and compare it to the seller listing.
curl -H "Authorization: Bearer $ADMIN_TOKEN" \
  http://localhost:5001/api/v1/vibe-catalog/RECORD_ID

# Only after reviewing the identity/edition:
curl -X PUT -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"recordId":"RECORD_ID","confirmed":true}' \
  http://localhost:5001/api/v1/admin/books/LISTING_ID/catalog-match

# Undo an incorrect link:
curl -X DELETE -H "Authorization: Bearer $ADMIN_TOKEN" \
  http://localhost:5001/api/v1/admin/books/LISTING_ID/catalog-match/RECORD_ID
```

Seller forms cannot submit these trusted mapping fields. A listing can be linked to multiple source records for the same edition. Source duplicates can therefore appear more than once among results; cross-source work deduplication remains a separate data task.

## Updates, operations, and rollback

- More catalog books or changed descriptions: export new full-catalog metadata and create a new index in the ML repository from the same CSV. Verify it and evaluate its search quality before deploying. Switch the Python service to the new release directory; no app code change is required.
- New seller listing, changed stock, suspension, or archive: reflected on the next search without rebuilding embeddings. Missing-ISBN books need a reviewed link.
- Model change: rebuild all embeddings with the new model and pinned revision. Never mix vectors or models from different releases.
- Bad release: restore the matching full-catalog metadata export and restart the Python service using the previous release directory. The two snapshots must share the same input CSV hash; switching only the index can make the API reject descriptive queries. Existing catalog-link evidence remains in MongoDB. Ordinary app search is unaffected by a retrieval outage.
- Keep Python on a private network/loopback. Use TLS between hosts. The standard-library HTTP server is a small single-worker service, not a public internet edge. Apply ingress connection limits; scale with managed workers and shared API rate limiting as demand grows.
- Monitor index version/rows via authenticated `/health`, search errors and latency, missing-link counts, and judged relevance. Avoid logging raw reader queries or tokens by default.

## What has and has not been verified

Tests cover ISBN equivalence, bad ISBNs, identity conflicts, stale reviewed links, approved sellers, archived/zero-stock listings, ranking before availability, request validation, live stock refresh, and service outages. Python tests use deterministic synthetic vectors to verify build/serve contracts and failed-release isolation; these do **not** measure semantic relevance.

The local integration was exercised with the real `catalog-v1-bge-m3` release on 13 October 2026 (Sri Lanka time). No model is certified best yet; the previous human evaluation contained too many unknown judgments. Do not claim production relevance from passing software tests. See [local verification and quality findings](VERIFICATION.md).

```sh
node --test server/test/vibe-search.test.js
npm test
npm run build
npm run lint
```

Recorded local verification (see VERIFICATION.md; separate from the source audit): full metadata export contains 12,999 records; the verified index contains 7,374 vectors. All 53 runnable server tests and 21 Python tests pass; two database integration tests are skipped. Frontend build and lint pass. Eight real API queries passed operational checks, but observed relevance failures keep this an experimental preview.

Use `http://localhost:5173` for the local browser preview when `CLIENT_URL` is configured to that origin. The local verification API does not start the background notification worker. Restart through the normal app entry point for normal application operation.
