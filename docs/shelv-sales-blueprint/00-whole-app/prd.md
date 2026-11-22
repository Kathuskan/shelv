# Shelv Whole Application Product Requirements

Version 1.1 | 13 October 2026 | Owner: Shelv founder

Shelv is a responsive marketplace for selling new and used physical books in Sri Lanka, priced in LKR. The sales core is implemented, the recommendation foundation is connected, and unified semantic search is a local experimental preview. Rentals are excluded. This document separates current behavior from future requirements; implemented does not mean accepted for live commerce.

## Current component status

| Component | Current implementation | Remaining scope |
| --- | --- | --- |
| Core marketplace | Accounts, seller approval, listings, saved books, delivery addresses, COD, Stripe adapter, orders, dispatch, reviews and disputes | Real database integration, gateway sandbox verification, settlement and production operations |
| Recommendations | Opt-in authenticated recent feed, preferences, snapshots, attributed events, save/dismiss and reset | Live personalized ranking, similar-book surface, guest feeds, trusted outcome aggregation and real evaluation |
| Semantic search | One title/author/topic/mood search field, private Python retrieval, live availability join, reviewed links | Human relevance acceptance, identity coverage, stronger filters and deployment |
| Librarian assistant | Specification only | Approved policy corpus, cited retrieval and authorized read-only tools |
| Summaries and sentiment | Specification only | Permitted sources, source-grounded generation and eligible review aggregation |
| Pricing predictor | Specification only | Mature clean sales history, comparables, training and evaluation |
| Vision auto-lister | Specification only | Photo extraction, editable drafts and mandatory seller confirmation |

## Product decisions

- One seller and one listing per order, quantity 1–20; both new and used listings have explicit stock. Differently conditioned copies should be separate listings.
- Delivery is the implemented fulfillment method. Buyers provide recipient, phone, address, city, district, postal code and instructions. Sellers arrange a courier and record dispatch and tracking. Pickup is not an implemented checkout option.
- The seller sets a fixed per-order delivery fee. The server calculates LKR totals; there is no distance pricing or automated courier booking.
- COD is available; Stripe hosted card checkout is enabled only when configured. Seller settlement is manual and has no payout ledger or transfers implementation.
- Manual listing, ordinary browsing and checkout work without AI. Unified title/author search also requires the exported catalogue file even when the Python model is offline.
- English is the interface language. Metadata and queries can contain other languages, but multilingual relevance has not passed independent language-specific acceptance.

## Current customer journeys

1. A guest browses available listings or searches the combined external catalogue and seller inventory. Search distinguishes available offers from relevant records with no verified offer.
2. A buyer signs in, selects quantity, reviews the server quotation, provides a delivery address and chooses COD or configured card checkout.
3. The API snapshots item, amount and address and reduces sellable stock transactionally. Card orders expire after 60 minutes; expiry/cancellation restores stock once.
4. A signed webhook or server reconciliation confirms card payment. The seller prepares and dispatches a payable order; the buyer confirms delivery. COD cash collection is recorded separately by the seller.
5. A delivered buyer can review once. Pre-dispatch cancellation and post-dispatch disputes follow actor-restricted transitions. Administrators resolve disputes and record manual cash refunds.
6. Signed-in readers explicitly enable suggestions. Displayed cards produce attributed impressions; save and dismiss affect exclusions. The live feed remains newest-first.

## Data and service ownership

Express and MongoDB own identity, listings, inventory, money and order permissions. Current models are User, Book, Order, Review, Notification, UserPreference, RecommendationSnapshot and InteractionEvent. Book combines seller listing and bibliographic metadata. BookWork, BookEdition, separate PaymentAttempt/Reservation/Settlement and a general domain-event outbox are future designs, not existing collections.

The Node process starts a 30-second payment/refund/notification worker. Notification records are transactionally created email tasks, not a general AI event bus. Redis, BullMQ and a shared FastAPI enrichment service are not installed.

The separate shelv-vibe-search repository owns versioned catalogue indexing, embeddings, evaluations and a private Python HTTP retrieval service. Express calls it using a server-only token, then checks current seller eligibility and stock. Canonical ISBNs or administrator-reviewed identity links join source records to offers. Private addresses and payment details are not embedded.

## Revised build sequence

1. Verify and harden the implemented sales core using a separate replica-set test database and gateway sandbox; settle courier, refund and payout operations.
2. Preserve the connected recommendation foundation. Connect saved-book/content ranking to the live feed after evaluating it against the current recency baseline.
3. Improve and evaluate the existing semantic preview and catalogue identity links before promoting it. Search was built before the originally proposed shared AI service and summaries.
4. Add the Librarian using published policies and strictly authorized read-only order tools. Choose its enrichment/runtime infrastructure explicitly; the search service is not a general chatbot service.
5. Add source-grounded overviews and vision listing drafts after source permissions, versioning, job handling and review gates exist.
6. Add richer personalization and review sentiment when genuine data supports evaluation; train pricing last using mature completed-sale outcomes.

Folder numbers identify scopes, not mandatory chronological order. No calendar or measured uplift is promised.

## Release requirements and gaps

- Sale-only inventory, server totals, transactional stock, request idempotency and restricted address access are implemented and covered by automated logic tests. Real MongoDB concurrency suites remain unexecuted in this review.
- Card return navigation is never proof of payment. Late payment on cancelled/expired orders queues a refund rather than reviving fulfillment.
- Recommendation consent is checked by the server; opt-out deletes events/snapshots and clears derived preferences while preserving core bookmarks.
- Search descriptions are quoted as evidence; similarity does not prove a mood or topic claim. The local peaceful-reading and genetics failures remain open.
- Cookie-session migration, full audit logging, backup restoration, payout accounting, shared rate limits and leased multi-instance jobs remain backlog.
- Performance numbers in older component plans are targets, not measured service levels. Sequential smoke timings are not load tests.

## Verification and next decisions

On 13 October 2026, npm test passed 53 tests with two database integration suites skipped; frontend lint and build passed. This review did not perform live payments, refunds, email delivery, courier booking, production deployment or database migration. Previously recorded real-model search evidence is in docs/vibe-search/VERIFICATION.md and is not a new model-quality acceptance.

Before live commerce, decide provider eligibility, seller settlement, cancellation/return policy, support ownership and retention. Read ../../PROJECT_STATUS.md for the audit and the component setup guides for actual commands.
