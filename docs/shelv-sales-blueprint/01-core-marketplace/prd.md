# Shelv Sales Marketplace Product Requirements

Version 1.1 | 13 October 2026 | Owner: Shelv founder

The implemented sales core supports delivery of new and used books in Sri Lanka with LKR prices. Rental checkout and pickup checkout are excluded. This document records current requirements and the remaining release gaps.

## Roles and scope

Guests browse available listings. Signed-in buyers save books, enter delivery addresses, order and review delivered purchases. Approved sellers and administrators publish listings and manage fulfillment. Administrators approve or restrict sellers, archive listings and resolve disputes.

One order contains one listing from one seller, quantity 1–20. Explicit stock is supported for new and used listings; heterogeneous used copies need separate offers. There is no multi-seller cart, automatic overseas shipping or automated settlement.

## Functional requirements and implementation

- MKT-01 Identity: local registration/login, bcrypt passwords, password recovery, JWT authentication and optional Google OAuth are implemented. Ordinary buyer signup issues a token without mandatory email verification; seller applications use email OTP and independent admin approval. Google-linked identities use Google's verified email. Universal buyer email verification and account linking are backlog.
- MKT-02 Catalogue: Book currently combines listing and metadata: title, author, category, description, ISBN, language, edition, condition, condition notes, dispatch location, stock, price and delivery fee. Canonical ISBNs and reviewed source links support search. Separate work/edition records, structured publisher/year/format and condition grades are backlog.
- MKT-03 Listings: approved sellers can create/update/archive allowed fields with version checks; images are uploaded through Cloudinary. Trusted catalogue mappings are administrator-only.
- MKT-04 Discovery: ordinary browse is paginated at 24 per page with title/author keyword search and New/Used filtering. Unified search handles explicit queries and retains unavailable external records. Price, language and location UI filters are not implemented.
- MKT-05 Checkout: server-priced quote, expected-total check, recipient/address capture, optional saved address, immutable order snapshot and idempotency key are implemented. The delivery fee is fixed per order; no platform fee is currently calculated.
- MKT-06 Inventory: sellable Book.stock is reduced when an order is created, inside the same transaction. Card orders have a 60-minute payment reservation; cancellation/expiry restores it once. A new Stripe session must start with more than 31 minutes remaining. COD orders do not auto-expire.
- MKT-07 Payment: COD and gated Stripe hosted Checkout are implemented. Signed webhook/reconciliation checks amount, currency and order identity. Return navigation is not payment confirmation.
- MKT-08 Delivery: seller preparation, courier dispatch, buyer receipt and separate COD cash collection are implemented. Courier name and tracking number are required; an optional tracking link must be HTTPS. Courier booking and labels remain manual.
- MKT-09 Reviews: one buyer rating/comment per delivered order. Separate seller-service ratings, review reporting/moderation and edit history are backlog.
- MKT-10 Administration: seller decisions, listing archiving, order access, dispute resolution, returned-stock decisions and cash-refund reference recording are implemented. A full operator audit log, payment discrepancy dashboard and settlement ledger are backlog.

## State and money rules

Order states: awaiting_payment, placed, confirmed, dispatched, delivered, cancelled, expired, disputed and returned. Payment states: due, not_due, pending, paid, collected, refund_pending and refunded. These state names match the schema; older handed_over/completed/ready labels were planning terminology.

Listing price and deliveryFee are stored as LKR major-unit numbers. Checkout validates/converts them into integer minor units; order unitPriceMinor, subtotalMinor, deliveryMinor and totalMinor are immutable. A separate Reservation or PaymentAttempt collection is not used.

Pre-dispatch cancellation restores stock once. Paid cancellation queues a full Stripe refund. Late payment after cancellation/expiry queues a refund rather than allocating fresh inventory. Partial refunds are not supported. Administrators may resolve a dispute as returned or delivered; returned stock is relisted only with an explicit restock decision. Manual cash refunds require a recorded reference.

## Addresses and privacy

An order snapshots recipient, phone, line1, optional line2, city, district, postalCode, country and instructions. Country is Sri Lanka. Buyer, seller and administrator may access that order's address; unrelated users cannot. Profile edits do not rewrite placed orders. Discovery events and public vectors exclude contact/payment data.

## Migration and operations

The active route tree is sales-only. Legacy frontend files remain outside it; old backend routers return a retirement response if mounted. migrate:sales provides dry-run and explicit apply modes, archives rentals and backfills sales defaults without converting rentals into sales. Operators must review real stock and delivery fees after migration.

The in-process worker reconciles card sessions, releases unpaid expired stock, retries refunds and sends MongoDB Notification tasks every 30 seconds. This is a single-instance pilot design. No leased multi-worker queue, settlement accounting or automatic courier integration exists.

## Acceptance and outstanding verification

Logic tests cover stored totals, order/address access, dispatch roles, cancellation/restock, duplicate payment, late-payment refunds, COD collection and disputes. HTTP/transaction integration against a real separate replica set remains skipped in the 13 October review. The frontend build and lint pass; live Stripe payment/refund, email, Cloudinary, Google console configuration and production deployment are not reverified here.

Before paid public launch, run concurrency and gateway sandbox flows, finalize provider eligibility and settlement, verify notification delivery and operational refund handling, and test deployed authentication and backups. Passing fixtures alone does not establish production readiness.
