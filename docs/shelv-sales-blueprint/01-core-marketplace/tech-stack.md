# Shelv Sales Marketplace Technology and Setup

Version 1.1 | 13 October 2026 | Owner: Shelv founder

Run this component in the existing React/Express app with MongoDB transactions. AI is optional. The following paths and commands match current source code.

## Dependencies and layout

React Router and the shared Axios client drive active screens in client/src/core. Express 4 uses server/lib/validation.js for allowlists and validation, Mongoose for transactions, bcryptjs for passwords and Passport for Google OAuth. Authentication uses bearer JWT in localStorage, not cookie sessions. Server services separate order lifecycle, gateway and worker behavior; proposed server/modules folders do not exist.

## Setup

1. Restore client/server dependencies and configure the environment as documented in the whole-app guide.
2. Use Atlas or a MongoDB replica set; startup rejects standalone MongoDB because orders/discovery use transactions.
3. Start npm run server and npm run dev in separate terminals.
4. Register the intended admin and grant its role with npm --prefix server run admin -- account@example.com. There is no checked-in admin password.
5. Configure email and Cloudinary, verify a seller application and approve it through administration.
6. Optionally preview npm --prefix server run seed:demo, then pass -- --apply to create development accounts/listings. Generated credentials are ignored in server/.demo-credentials.json.
7. Inspect npm --prefix server run migrate:sales before deliberately applying with -- --apply to a backed-up database. Scripts admin, seed:demo and migrate:sales now exist; reconcile:payments does not.

## Implemented API

| Method and path | Responsibility |
| --- | --- |
| POST /api/auth/register and /api/auth/login | Local account and bearer token |
| GET /api/auth/me | Current authorized user |
| POST /api/auth/send-otp and /api/auth/verify-otp | Seller email verification |
| POST /api/auth/forgot-password and /api/auth/reset-password | Password recovery |
| GET /api/books and /api/books/:id | Public sale browse and details |
| POST /api/books; PUT /api/books/:id; DELETE /api/books/:id | Approved seller listing operations |
| GET /api/seller/books and /api/seller/books/:id | Owner listing management |
| PUT /api/user/profile; POST /api/user/profile-photo | Profile/address/photo |
| GET /api/user/saved-books; PUT/DELETE /api/user/saved-books/:id | Core bookmarks |
| POST /api/orders/quote and /api/orders | Server quotation and idempotent purchase |
| GET /api/orders and /api/orders/:id | Authorized buyer/seller/admin orders |
| POST /api/orders/:id/pay | Hosted card checkout |
| POST /api/orders/:id/actions | Confirm, dispatch, deliver, collect, cancel, dispute, resolve and cash-refund actions |
| POST /api/orders/:id/reviews | One buyer review after delivery |
| POST /api/webhook | Raw-body Stripe signature verification |
| PUT /api/admin/users/:id; GET /api/admin/users | Seller/admin management; GET list is /api/admin/users |
| GET /api/admin/books; DELETE /api/admin/books/:id | Listing moderation |

Core routes remain /api, while newer discovery/search routes use /api/v1. There is no /api/v1/listings replacement. Errors use message and appropriate HTTP status, not a universal requestId/fieldErrors contract. Order creation requires an Idempotency-Key; listing edits require the existing version contract.

## Stock and payment algorithm

Within one transaction, verify seller/stock, lock the seller and reduce Book.stock, then create Order with request fingerprint and immutable snapshots. The stockReleased guard ensures cancellation or expiry restores quantity once. Stripe session/refund IDs and state live on Order. Card stock is held for 60 minutes; a newly created session requires more than 31 minutes remaining. COD remains placed until handled or cancelled.

Enable card checkout only with CARD_PAYMENTS_ENABLED=true, STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET. Set webhook to BACKEND_URL/api/webhook for checkout.session.completed and checkout.session.async_payment_succeeded. Use hosted redirects; VITE_STRIPE_PK is unused. Gateway methods are create, retrieve, verify, refund and retrieveRefund. PayHere and PAYMENT_PROVIDER=mock are not runtime integrations; tests inject fixture gateways.

The worker performs reconciliation every 30 seconds. Refund status becomes refunded only after provider success. Seller settlement is not automated; no commissions, transfers or payout ledger exist.

## Uploads and email

Book uploads allow up to five JPEG/PNG/WebP images at 5 MB each; profile upload allows one at 5 MB. MIME/format checks exist; decoded-image validation, stored Cloudinary public IDs and orphan cleanup remain backlog. Public covers use Cloudinary width/quality/format delivery transformations.

Email uses EMAIL_USER and EMAIL_PASS. Seller OTPs are hashed, expire after ten minutes and have attempt/resend limits. Reset links expire after thirty minutes. Notification emails are retried; orders remain the authoritative status.

## Verification and release

Use npm test, npm run lint and npm run build. Both order/discovery database suites run with explicit TEST_MONGO_URI supplied to npm test; they create/drop only unique test databases. npm --prefix server run test:integration runs the order suite only. Optional Playwright fixture checks live in client/scripts/check-ui.cjs and require external browser tooling.

The 13 October review passed frontend checks and 53 server tests, with two database suites skipped. Fixture gateways and signature tests do not prove live payment/refund behavior. Add real transaction tests, deployed OAuth checks, shared rate limits, readiness monitoring, restoration and settlement procedures before a paid public rollout.
