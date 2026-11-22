# Shelv Recommendation Engine Technology and Setup

Version 1.1 | 13 October 2026 | Owner: Shelv founder

The current runtime is JavaScript in the existing Express API and React homepage, with MongoDB transactions. Redis, Python ranking, trained models and recommendation caches are not used. See event-api.md for the full implemented contract.

## Files and records

- server/services/discovery.js owns consent, feed selection, request attribution, events and bookmark cleanup.
- server/routes/discovery.js mounts authenticated routes under /api/v1.
- UserPreference holds an opaque actorId, enabled flag, explicit languages/genres, derived saved/dismissed IDs and revision.
- RecommendationSnapshot records requestId, actorId, ordered listing IDs, surface, version and one-hour expiry.
- InteractionEvent records the allowed action, actor, listing, request/rank, client/server times, fingerprint and server-derived version. Raw events have a 90-day TTL.
- client/src/core/Recommendations.jsx and recommendationEvents.js implement opt-in UI, visibility impressions and ordered retryable events.

Derived lists are capped at 1,000 saves and 1,000 dismissals. Neither emails nor addresses enter discovery records. Transactions serialize consent through the preference revision write. Existing Atlas/replica-set requirements apply.

## Live setup and API

Start the normal app; no additional recommendation service or dependency installation is required. Sign in, enable Book suggestions and interact with cards.

| Route | Contract |
| --- | --- |
| GET /api/v1/recommendation-preferences | Current enabled flag and explicit choices |
| PUT /api/v1/recommendation-preferences | enabled plus optional languages/genres, up to ten each |
| DELETE /api/v1/recommendation-preferences | Disable, clear derived/history records and rotate identity |
| GET /api/v1/recommendations?surface=home&limit=12 | Authenticated opt-in feed; limit 1–24 |
| POST /api/v1/events | impression, click, save or dismiss; no client actor/version/purchase fields |

Feed responses include requestId, algorithmVersion, experimentAssignment, generatedAt and ranked items. Save events require the listing already saved through PUT /api/user/saved-books/:id. Exact event retry returns duplicate:true; reuse with changed content returns 409. Snapshot expiry is enforced explicitly, not just by TTL.

Rate limits are process-local per authenticated user: 30 feed requests, 120 events and 20 preference writes per minute per limiter. Live feed scans 500 newest candidates, caps seller/author at three and deduplicates normalized ISBNs. Caps are fixed, not configurable via REC_* environment settings. No RECOMMENDATIONS_MODE setting is implemented.

## Offline lesson commands

```sh
npm --prefix server run learn:recommendations
npm --prefix server run learn:content
npm --prefix server run learn:profile
npm --prefix server run learn:cold-start
npm --prefix server run learn:evaluate
npm --prefix server run learn:explore
npm --prefix server run learn:feedback
```

learn:recommendations covers lessons one and two; the remaining commands cover three through eight. Fixtures in server/data/recommendations are fictional, isolated from production activity and documented separately. They demonstrate ranking concepts without a database or Python dependency.

## Verification

npm test includes discovery validation/service/client tests and lessons. TEST_MONGO_URI supplied to npm test enables both real database suites; alternatively run node --test server/test/discovery.integration.test.js with that separate URI. The suite validates durable authentication, consent, attribution, concurrent retries, save state and opt-out. It remains skipped without that URI; model doubles do not prove database serialization.

## Next implementation

Use the lessons as designs, not as measured models. First connect a tested saved-book/content ranker inside the current service, comparing with recent-api-v1. Preserve current attribution, truthful reasons and eligibility. Add Python/scikit-learn or embedding ranking only after an explicit service contract and dataset/evaluation justify it. Popularity, caches, aggregation jobs, experiment rollout, account-deletion cleanup and configurable diversity are unimplemented future work.
