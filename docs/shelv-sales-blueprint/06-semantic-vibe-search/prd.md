# Shelv Semantic Vibe Search Product Requirements

Version 1.1 | 13 October 2026 | Owner: Shelv founder

One homepage field now accepts title, author, topic and mood requests. The app integrates a separate Python retrieval project and checks real seller availability afterward. This is a locally connected experimental preview; human relevance acceptance and production deployment remain incomplete.

## Current reader experience

Exact title requests stay specific to that title. Explicit author requests use full-catalogue metadata and do not substitute semantic neighbors. Descriptive requests combine metadata matches with model candidates. Available offers appear before other matching books, preserving relative semantic order within each group. External records without a verified offer remain visible with source links; they are not purchasable until a real eligible listing exists.

Clarification handles a small explicit set of vague requests such as gen and generic book requests; it is not a general dialogue model. Explanations are deterministic metadata matches or verbatim description excerpts. Similarity does not establish absence of violence, peacefulness or factual topic coverage.

## Revised requirements

- SEM-01 Implemented preview: lexical metadata plus private semantic retrieval. This is not Atlas Search or reciprocal rank fusion. Exact requests bypass semantics; descriptive requests merge metadata before semantic candidates.
- SEM-02 Partial: available offers require current approved seller/stock and an optional New/Used condition filter. Price budgets, language/location filters and natural-language hard-filter extraction are future work.
- SEM-03 Partial: checked ISBN equivalence or administrator-reviewed identity links connect external records to seller listings. Work/edition separation and source duplicate deduplication remain future work.
- SEM-04 Implemented: source metadata and quoted descriptions provide explanations; there is no generated synopsis or per-card language-model call.
- SEM-05 Partial: title/author metadata lookup works with the Python service offline, provided the exported catalogue file exists. Descriptive fallback visibly reports metadata-only results; without matches it returns 503. Ordinary blank-query browsing remains independent.
- SEM-06 Implemented basic empty/clarification states. Saved searches and wanted requests are future work.
- SEM-07 Experimental: multilingual queries can be encoded, but Sinhala/Tamil relevance is not certified. There is no explicit language filter UI.

## Retrieval and identity flow

Export full catalogue metadata and build the Python release from the same CSV snapshot. Express searches metadata and bounded seller title/author matches; for descriptive queries it calls the private search service. A mismatched CSV hash rejects semantic results. Availability then joins source identities to current Book records and eligible sellers. Checkout repeats authoritative stock/price checks.

ISBN checks validate ISBN-10/13 checksum and canonicalize equivalent ISBNs while rejecting known language/edition conflicts. Missing ISBNs need a reviewed administrator link fingerprinted against both catalogue and listing identities. Fuzzy/title-only matching never asserts that an external source record has an available offer. Direct listing title lookup can show actual inventory independently.

## Current release evidence and gaps

Recorded local evidence on 13 October contains 12,999 catalogue records and a structural-v2 index of 7,374 candidates using pinned BAAI/bge-m3. These are source rows, not unique works. Previously recorded real requests exercised the service, API and UI. This audit reran app tests, lint and build, not the model benchmark.

The peaceful-reading query ranked Dracula first and genetics excerpts did not substantiate the requested topic. These remain quality failures. Existing inventory also lacks sufficient usable ISBN/reviewed links, leaving most external semantic matches without verified offers. See ../../vibe-search/VERIFICATION.md for exact evidence.

## Acceptance and next work

Preserve failure cases and obtain independent human development judgments on the exact catalogue snapshot. Compare metadata/semantic approaches, agree relevance and preference acceptance criteria, freeze tuning before held-out evaluation and report uncertainty. Software contract tests and vector alignment do not establish ranking quality.

Improve identity coverage through reviewed edition links; do not fabricate listings or infer availability by title. Then address reranking/preference handling, explicit filters, deduplication, query pagination and measured load performance. Existing targets such as p95 two seconds and judged NDCG/Recall are future gates, not achieved results.
