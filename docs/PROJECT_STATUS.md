# Shelv implementation review

Reviewed 13 October 2026, Asia/Colombo. This review covers the active React route tree, Express routes/services, database models, worker, discovery lessons, search integration and project specifications. The separate Python retrieval entry point was inspected read-only. No application code, database records, secrets or live service configuration were changed by this review.

## Where the project is now

Shelv has an implemented sales marketplace, a connected recommendation foundation and an experimental local semantic-search integration. It is beyond the original planning stage, but live commerce and search relevance have not passed all release gates. The remaining four AI components are designs only.

| Area | What exists | What is not yet established |
| --- | --- | --- |
| Accounts | Registration/login, password recovery, profiles, saved addresses, Google OAuth code, seller OTP and approval | Mandatory buyer email verification, password/Google account linking, cookie-session migration, deployed OAuth validation |
| Listings | New/Used sales, metadata, stock, condition notes, images, fixed delivery fee, owner version checks, archiving | Shared work/edition catalogue, structured condition grades, richer browse filters, bulk-import tooling |
| Orders | Server quote, idempotent create, address/item/amount snapshots, transactionally reduced stock | Real database concurrency verification in this review, multi-item/multi-seller basket |
| Payments | COD and configured hosted Stripe checkout, signature verification, reconciliation and full refunds | Live gateway/merchant eligibility verification, partial refunds, commissions and seller payout ledger/transfers |
| Delivery | Seller confirmation/dispatch with courier and tracking, buyer receipt, separate COD collection | Courier booking, shipping labels, distance-based rates or pickup checkout |
| Administration | Seller decisions, listing moderation, order/dispute access, return/restock and cash-refund recording | Comprehensive audit log, dedicated payment discrepancy/settlement dashboard |
| Reviews | One buyer rating/comment per delivered order | Separate seller-service ratings, moderation/reporting and review edit history |
| Recommendations | Live opt-in recent feed, snapshots/events, consent/reset, save/dismiss, preferences API | Live personalized model/content ranking, product-page similar books, guest feed and popularity/outcome aggregation |
| Recommendation learning | Eight offline lessons through similarity, profiles, evaluation, exploration and feedback | Genuine user/model-quality evidence; these fixtures are fictional |
| Search | Unified homepage query, title/author lookup, Python semantic candidates, availability join, reviewed identity links | Accepted relevance, broad inventory links, price/language/location constraints, pagination and production deployment |
| Librarian, summaries/sentiment, pricing, vision | Separate PRDs and proposed stack guides | Runtime implementations and evaluations |

## What was built so far

The active application was consolidated into sales-only routes and shared API access. The core now persists orders and immutable delivery snapshots instead of treating a payment redirect as an order. It enforces seller eligibility, server prices, atomic stock changes and actor-specific fulfillment/dispute transitions. Demo tooling creates repeatable development accounts and listings with ignored generated credentials. The custom shelf symbol is combined with the Shelv wordmark.

Discovery progressed from isolated fictional exercises to MongoDB-backed preferences, snapshots and event ingestion, then to a React opt-in homepage section. Its current algorithm is recent-api-v1. Save/dismiss signals change exclusions and derived inputs; they do not yet change similarity scores in the live feed. Language/genre choice editing is API-only. The complete personalized-learning exercises are distinct from the production feed.

Search progressed from an offline keyword exercise to an external versioned semantic pipeline and private retrieval service, then to a single homepage search field. Full-catalogue metadata supports exact title/author lookup even for records outside the embedding candidate subset. Checked ISBNs or reviewed identity links connect external results to real offers. Source records without verified offers remain visible and clearly unavailable.

## Deviations from the original blueprint

| Original design | Current behavior | Documentation decision |
| --- | --- | --- |
| Pickup first | Delivery address and seller-managed courier dispatch | Document delivery as current scope |
| Proposed 15-minute reserve | 60-minute card hold; new session needs more than 31 minutes remaining | Match actual service timing |
| Separate work/edition/listing and payment entities | Book combines metadata/listing; Order holds reservation/payment state | Keep separation as backlog |
| Cookie sessions and Zod | localStorage bearer JWT and custom validation | Describe current auth; cookie migration remains future |
| /api/v1/listings/orders migration | Commerce is /api; discovery/search are /api/v1 | Publish actual routes |
| Redis/BullMQ/general domain outbox/shared FastAPI | In-process Node payment/email worker and separate private Python HTTP search | Remove these as current setup prerequisites |
| Atlas vectors and hosted 1536-dimensional embeddings | Versioned local Sentence Transformers/NumPy release using pinned BAAI/bge-m3 | Replace search setup and ownership |
| Summaries before semantic search | Semantic preview was connected first | Update build order |
| Popular/content live recommendation feeds | Live newest-first baseline; content/profile lessons are offline | Mark recommendation scope partial accurately |
| Only available semantic results | Relevant external records stay visible without purchasable offers | Document availability grouping and identity meaning |
| Price/language natural-language filters and rank fusion | Condition offer filter and small explicit intent rules; metadata-plus-semantic merge | Keep stronger constraints/ranking as future scope |

## Verification performed in this review

- npm test: 53 passed, 2 skipped, 0 failed. The initial sandbox run blocked local HTTP fixture ports; rerunning with port permission passed those tests.
- npm run lint: passed.
- npm run build: passed, 103 modules transformed.
- Two real MongoDB integration suites were skipped because TEST_MONGO_URI was not provided. Model doubles and HTTP fixtures do not prove real transactional concurrency or consent serialization.
- No live payment/refund, email delivery, image upload, OAuth provider configuration, courier booking, database migration, model retraining or production deployment was performed.
- Previously recorded real-index evidence is retained in [search verification](vibe-search/VERIFICATION.md). Its 21 Python tests and real API/UI smoke results are earlier evidence, not rerun results from this review.

## Weaknesses and release gaps

1. **Search relevance:** prior real smoke checks returned Dracula for peaceful reading and weakly supported genetics results. Passing software tests or vector alignment does not establish user relevance. Preserve these failures for development and held-out evaluation.
2. **Catalogue identity:** prior verification found no useful ISBN/reviewed links in current inventory. Semantic results therefore often have no verified offer despite possible unlinked listings. Manual reviewed links or reliable ISBN metadata are needed; do not infer external edition availability by title alone.
3. **Search availability:** unified search loads the exported catalogue before local lookup. Missing/malformed metadata breaks explicit search, including title/author searches; blank-query marketplace browsing still works. Python outage fallback and metadata-file outage are different cases. Restoring a previous index also requires its matching metadata snapshot.
4. **Recommendation completeness:** the live feed is recency-based. Personalized saved-book ranking, similar-books UI, guest suggestions, popularity and trusted order-outcome analytics are not wired. UI event delivery has no durable retry queue and can undercount exposure.
5. **Verification:** real MongoDB suites and deployed service flows remain unverified here. The optional browser runner uses fixtures and needs separately installed browser tooling; it was not rerun in this audit.
6. **Security and authentication:** bearer tokens remain in localStorage; ordinary buyer signup does not require verified email. Password/Google account linking is deliberately absent. Revisit session handling, account verification and production hardening before a broader launch.
7. **Operations:** rate limits are process-local; the worker has no distributed lease. /api/health is liveness only. Settlement accounting, backup restoration, observability and a full administrator audit trail remain gaps. Avoid treating a multi-instance deployment as ready.
8. **Media and scale:** uploads have MIME/format/size limits but no complete decoded-image/orphan-cleanup workflow. Search scans metadata in memory, direct listing matching is capped at 100 rows, recommendation candidates at 500, and admin lists at 500. Measure behavior before scaling these bounds.

## Recommended next work

1. Run both database suites on a dedicated replica set, then verify gateway sandbox and deployed auth/email/media flows. Finalize settlement, refunds and delivery operations before paid public launch.
2. Improve reviewed catalogue links and semantic relevance on the existing snapshot. Use independent human judgments, preserve failures, freeze tuning before held-out evaluation and measure load separately from smoke latency.
3. Connect saved-book/content ranking to the live recommendation service and compare with recent-api-v1. Keep consent, attribution, current-stock checks and truthful explanation codes.
4. Build the Librarian after publishing approved policies, using citations and existing authorized read-only order access. Choose any new shared AI/jobs infrastructure explicitly rather than assuming it exists.
5. Add source-grounded summaries and vision drafts, then review sentiment/richer personalization with genuine evidence. Pricing prediction remains last because it needs mature clean sale outcomes.

## Documents updated

The whole-app, core, recommendation and semantic PRD/stack pairs now describe actual behavior and remaining scope. The four unbuilt component pairs retain their future requirements with explicit implementation-status notes and delivery terminology. Their Word counterparts are synchronized. The blueprint index, root/frontend readmes, discovery lesson overview and search rollback guide now point to current status. Historical verification records and fictional lesson data remain intact.

Existing uncommitted search work was reviewed and preserved. This task does not publish, commit or push changes.
