# Local search verification — 13 October 2026

## Outcome

The real model index, private retrieval service, Shelv API, and single search bar are connected locally. This is an **experimental preview**, not an accepted production relevance release.

## Reproducible artifacts

- ML release: `shelv-vibe-search/artifacts/releases/catalog-v1-bge-m3`.
- Model: `BAAI/bge-m3`, revision `5617a9f61b028005a4858fdac845db406aefb181`.
- Exact input SHA-256: `346a5c9fe5f82df738e17b1423f0f2231dc4d5aaa02da5685fb24987aaa73103`.
- Full catalog: 12,999 records. Structural-v2 index: 7,374 rows × 1,024 dimensions, normalized float32 vectors.
- The release manifest records package versions, source hashes and artifact checksums. `pipeline.py verify` passed after the real build. Encoding took approximately six minutes; this excludes downloading and loading the model.
- Local evidence, intentionally excluded from Git: `data/vibe_search/live-verification-2026-10-13.json` and `data/vibe_search/vector-alignment-2026-10-13.json`.

## Observed API results

These are individual sequential smoke timings, not a load test or latency percentile. The first semantic request includes warm-up. Inventory can change after this check.

| Query | HTTP | Time | Available / unavailable | Finding |
| --- | --- | --- | --- | --- |
| Roots | 200 | 233 ms | 0 / 1 | Exact title only |
| books by Agatha Christie | 200 | 200 ms | 0 / 1 | Author metadata result |
| gen | 200 | 232 ms | 0 / 0 | Clarification offered |
| The Secret Garden | 200 | 526 ms | 1 / 1 | Existing demo listing first; separate unlinked catalog edition retained |
| I need a book read peacefully | 200 | 2,865 ms | 0 / 5 | Real semantic results, but Dracula ranked first |
| A comforting story about friendship | 200 | 547 ms | 0 / 5 | Real semantic results; relevance ungraded |
| An easy book about genetics | 200 | 1,297 ms | 0 / 5 | Retrieved excerpts did not substantiate genetics relevance |
| அமைதியாக படிக்க ஒரு புத்தகம் வேண்டும் | 200 | 475 ms | 0 / 5 | Tamil query processed; relevance ungraded |

Three sampled short indexed texts each retrieved their own record first with cosine similarity approximately 1.0. This supports correct alignment for those samples; it does not establish general ranking quality.

## What prevents production acceptance

The peaceful-reading result is a concrete warning: Dracula's stored description discusses darkness and fear. Another returned description warns that it may affect a reader's state of mind. Similarity alone does not enforce a peaceful-reading preference. The genetics results also lack supporting topic evidence in the returned excerpts. No threshold, manual boost, invented label or special-case exclusion was added to hide these failures.

The current seller inventory has no usable ISBN keys or reviewed catalog links from the earlier backfill. Consequently, these semantic candidates have no verified available offers. Direct listing title lookup can still show real stock. An administrator must verify edition identity before linking catalog records; this check created no fabricated inventory or links.

Next relevance work: preserve these failure cases, create a fresh blind comparison on this exact catalog snapshot, obtain human development grades, and evaluate any proposed reranker or preference handling against all queries. Freeze the selected approach before held-out evaluation. Agree on acceptance criteria before promoting this preview. Existing human grades remain unchanged.

## Software checks

- Server: 53 passed, 2 skipped database integration tests, 0 failed with local port access.
- Python: all 21 tests passed. Synthetic-vector tests verify contracts, not relevance.
- Frontend: production build and lint passed.
- Browser: one search field, prominent semantic-search panel, ambiguous-query clarification, available/unavailable title results, and 24 real semantic results for the peaceful-reading request observed.

## Restart this local setup

In `shelv-vibe-search`, the downloaded cache and ignored `.env` are already configured:

```sh
HF_HOME=.cache/huggingface HF_HUB_OFFLINE=1 .venv/bin/python retrieval_service.py \
  --index artifacts/releases/catalog-v1-bge-m3
```

`HF_HUB_OFFLINE=1` is suitable for this populated cache; omit it on a new machine until the pinned model has downloaded. Run Shelv's API and client in separate terminals as documented in the integration README. Keep the service token private. For this verification the API ran without its background notification worker. Nothing was publicly deployed or pushed.
