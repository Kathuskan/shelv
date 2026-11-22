# Shelv frontend

The active React/Vite application lives in src/App.jsx and src/core. It supports sales-only browsing, profiles, seller listings, delivery checkout, order fulfillment, administration, opt-in recent-book suggestions and one unified title/author/topic/mood search field.

## Local setup

From the repository root, restore dependencies with npm --prefix client ci. Set VITE_API_URL=http://localhost:5001 in client/.env, then run npm run dev alongside npm run server. Use localhost consistently with the configured CLIENT_URL.

## Verification

npm run lint and npm run build check the frontend. npm --prefix client run test:ui is an optional fixture browser check requiring separately installed Playwright and a compatible browser; see the root README for tooling configuration.

Older src components outside App.jsx's route tree are retained legacy work. src/core/Recommendations.jsx displays recent-api-v1, not the offline personalized lessons. src/core/VibeSearch.jsx renders unified results; the server needs matching exported metadata and a configured private Python service for semantics.

See [project status](../docs/PROJECT_STATUS.md), [main setup](../README.md) and [search integration](../docs/vibe-search/README.md). No secrets belong in VITE variables or checked-in files.
