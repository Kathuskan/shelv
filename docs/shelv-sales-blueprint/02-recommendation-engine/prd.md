# Shelv Recommendation Engine Product Requirements

Version 1.1 | 13 October 2026 | Owner: Shelv founder

The recommendation foundation is connected to the homepage. Signed-in readers can enable a recent-books feed and collect attributed suggestion activity. Personalized content ranking and evaluation have been explored in offline teaching scripts but are not the live ranking algorithm.

## Implemented experience

Guests browse without discovery tracking. Signed-in readers explicitly opt in, then see up to six suggestions with the reason Recently listed. They can refresh, save, dismiss or turn off and clear history. The ordinary catalogue remains usable if suggestions fail. Language and genre preferences can be edited through the API; a preference editor is not present in the UI.

Saving uses the core bookmark API first and records the recommendation event separately. Saved/core-bookmarked and dismissed listings are excluded. Dismissal removes its derived saved input and wins until reset. Reset clears discovery preferences/history and rotates the opaque actor ID, while keeping core bookmarks.

## Current ranking and requirements

- REC-01 Implemented: active sale listings with stock, eligible sellers and current prices; exclude the reader's own listings.
- REC-02 Partial: newest-first fallback for opted-in users. Anonymous recommendation feeds and popularity ranking are future work.
- REC-03 Implemented: truthful RECENTLY_LISTED reason. The UI does not claim learned interests.
- REC-04 Partial: cap three listings per seller/author and deduplicate nonempty normalized ISBNs. Configurable caps and full edition deduplication are future work.
- REC-05 Partial: exact language/genre filtering, saves, dismissals and reset. Condition preference and live saved-book similarity ranking are future work.
- REC-06 Implemented: server-issued request snapshots and impression/click/save/dismiss attribution with rank, version and experiment assignment.
- REC-07 Future: no Python inference is called, so an inference fallback is not yet needed. Feed errors leave normal browsing available.

The algorithm is recent-api-v1, sorted by createdAt descending then _id descending. It scans at most 500 candidates and may return fewer results after eligibility/diversity filters. No training, popularity aggregation or embedding profile currently ranks the live feed.

## Consent and events

Only authenticated opted-in users can use discovery endpoints. The server derives actor identity, algorithm version and surface. An event must match a retained snapshot, listing and rank. An impression is accepted before other actions. Exact retries deduplicate; conflicting event IDs fail. Payments and completed orders cannot be submitted as browser discovery events.

Client impressions require at least half the card visible in an active tab; direct actions ensure impression delivery first. Failed click tracking does not block navigation. There is no durable browser retry queue, so network failures can undercount analytics.

## Offline progression already implemented

Eight fictional exercises cover exposure, recency candidates, category/author similarity, saved-book profiles, cold start, Recall@3/NDCG@3, exploration and feedback. They run in memory and do not write MongoDB or train on real readers. Their relevance labels and scores are teaching examples, not evidence of production uplift. The offline feedback exercise permits explicit re-save reversal; the live service deliberately keeps dismissals until reset.

## Remaining build and acceptance

Connect evaluated content/profile ranking to the live feed using actual saved-book metadata, keep the recency baseline for comparison and preserve seller/stock/privacy constraints. Add a similar-books surface, guest behavior if required, trusted server order outcomes, normalized metadata and stronger edition identity before claiming the full original recommendation scope complete.

Evaluate real consented data with time-based splits and independently judged cases. Use relevance, coverage, seller concentration and saves/completed purchases per impression; synthetic lessons cannot satisfy the release gate. Database concurrency/opt-out persistence tests require a separate replica set and remain skipped in this review.
