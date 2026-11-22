# Shelv Whole Application Technology and Setup

Version 1.1 | 13 October 2026 | Owner: Shelv founder

This guide describes the running implementation. Future component guides label proposed infrastructure explicitly. The original Atlas-vector, Redis/BullMQ, shared FastAPI and hosted-embedding architecture has not been built; semantic retrieval currently runs in a separate Python repository.

## Implemented stack

| Layer | Current choice |
| --- | --- |
| Browser | React 19, Vite 7, Tailwind 4, React Router 7 and Axios |
| Business API | Node.js, Express 4, Mongoose 8 and custom validation helpers |
| Database | MongoDB Atlas or replica set, required for transactions |
| Authentication | bcryptjs, seven-day HS256 bearer JWT, tokenVersion revocation, optional Passport Google OAuth |
| Payments | Stripe hosted Checkout and signed webhook adapter; COD; server-side card feature gate |
| Background work | In-process Node worker every 30 seconds and MongoDB Notification tasks |
| Media and email | Cloudinary, Multer, Nodemailer Gmail transport |
| Recommendations | JavaScript recency feed, MongoDB preferences/snapshots/events and offline teaching lessons |
| Semantic retrieval | Separate Python project, Sentence Transformers, NumPy and private standard-library HTTP server |
| Quality | node:test, ESLint, Vite build; optional Playwright fixture runner |

Use Node 22 or newer for the documented local setup and preserve the committed npm lockfiles. Use the separate search project's dependency/runtime instructions for Python; this app has no ai-service environment. Package ranges alone do not identify exact installed versions.

## Current layout and connections

```text
client/src/App.jsx            active routes and branding
client/src/core/              sales, recommendations and search UI
server/app.js                 HTTP business app
server/routes/                discovery and search routers
server/services/              orders, gateway, worker, discovery and search
server/models/                authoritative and discovery records
server/scripts/               migration, administration, seed and lessons
shelv-vibe-search/             separate repository and Python environment
```

Browser -> Express -> MongoDB owns the commercial flow. Express -> private Python search returns source candidates -> Express joins current seller offers -> browser displays available and unavailable groups. Checkout validates the selected listing again. The existing Node worker reconciles payments/refunds and email; it does not process AI jobs.

## Start the app

```sh
npm --prefix server ci
npm --prefix client ci
npm run server
npm run dev
```

Run API and frontend in separate terminals. Restore server/.env and client/.env from placeholder examples without overwriting existing secrets. server/index.js anchors environment loading to its own directory, connects to MongoDB, verifies transaction support, initializes model indexes and starts the worker.

```dotenv
# server/.env
PORT=5001
NODE_ENV=development
CLIENT_URL=http://localhost:5173
BACKEND_URL=http://localhost:5001
MONGO_URI=<Atlas or replica-set URI with intended database path>
JWT_SECRET=<at least 32 random characters>
CARD_PAYMENTS_ENABLED=false
STRIPE_SECRET_KEY=<server-only key when configured>
STRIPE_WEBHOOK_SECRET=<server-only signing secret>
CLOUDINARY_CLOUD_NAME=<cloud name>
CLOUDINARY_API_KEY=<server key>
CLOUDINARY_API_SECRET=<server secret>
EMAIL_USER=<sender account>
EMAIL_PASS=<sender application password>
GOOGLE_CLIENT_ID=<optional web client ID>
GOOGLE_CLIENT_SECRET=<optional matching secret>
VIBE_SEARCH_URL=http://127.0.0.1:8010
VIBE_SERVICE_TOKEN=<same private token as Python, at least 32 characters>
# Optional override; default is data/vibe_search/catalog-search.json
VIBE_CATALOG_PATH=<absolute catalogue metadata path>

# client/.env
VITE_API_URL=http://localhost:5001
```

Only VITE_API_URL belongs in public browser configuration. Do not copy credentials or live addresses into docs. A Mongo URI without a database path selects test; accounts live in users. There is no universal admin password. Register an account then use npm --prefix server run admin -- account@example.com, or inspect the local ignored demo credential file after an explicit seed.

## Search setup

Follow ../../vibe-search/README.md for metadata export, the separate index build, matching service tokens, ISBN backfill and administrator identity links. The metadata JSON and Python index must come from the same CSV hash. Keep datasets, model caches, archives and secrets outside Git. The preview uses BAAI/bge-m3 in a pinned versioned release, not hosted OpenAI embeddings or Atlas Vector Search.

## Authentication and health boundaries

The frontend stores its bearer token in localStorage. Password reset invalidates older token versions. There is no server Session collection or implemented cookie-session/CSRF migration. OAuth alone uses an HTTP-only state cookie; a password-only account with the same email is deliberately not silently linked.

GET /api/health is a simple liveness response; it is not a database readiness probe. Deployed origins need deliberate CORS and HTTPS settings and frontend SPA route rewrites. No production deployment was verified in this audit.

## Verification

```sh
npm test
npm run lint
npm run build
```

Current result: 53 passed, 2 skipped, 0 failed with permission to open local fixture ports. Both real database suites require TEST_MONGO_URI. To run all server tests against a separate test replica set, set TEST_MONGO_URI for npm test; test:integration runs only orders.integration.test.js. Tests do not load live server secrets and create/drop unique test databases.

The optional client/scripts/check-ui.cjs requires separately installed Playwright/browser tooling. It is not evidence of a live payment or independently judged search quality. Previously recorded Python tests and real-model smoke results are in ../../vibe-search/VERIFICATION.md; this review did not retrain or regrade the model.

## Future infrastructure

Redis/BullMQ, a general transactional domain outbox, shared FastAPI modules, Zod, Vitest/Supertest, cookie sessions, Atlas search, model registry and hosted text/vision providers remain options for later work. Environment names and commands in future component guides are proposals until their modules exist. Do not install those services just to run the current core.

Before scaling, add shared rate limiting, leased jobs, structured monitoring, database readiness, restoration verification and payout reconciliation. Keep AI failure independent from commerce, and version search metadata and model artifacts together for rollback.
