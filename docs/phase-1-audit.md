# Phase 1 — Stabilization and release gates

Baseline: 4e2e6030592836d87deacd35614e5bc11364fada.

## Architecture
Retain React, TypeScript, Vite, Tailwind, Zustand, Dexie and Supabase. Keep Poppins, orange/white identity and existing UX. Use npm/package-lock as canonical, Node 24, and a single Node service serving browser assets from dist and the server bundle from build-server. Vercel SPA configuration is a static preview only.

## Findings and gates
- Separate public frontend and backend build outputs; fix Express 5 named wildcard, explicit production mode and PORT.
- AI has no verified auth or quotas: disabled until Phase 2; unknown API requests return JSON 404.
- Empty Supabase env config may fail initialization: implement explicit demo and cloud configuration states.
- App Dexie reads and sync writes omit account filtering; global Zustand state risks cross-account data exposure. Verify two-account isolation before real data.
- Legacy automatic import can transfer sample or previous-account data; replace with opt-in verified import.
- Conflicting initial schemas, missing profile fields, sync races and soft-delete visibility need non-destructive reconciliation.
- Client-side Pro flag is not billing; implement server entitlements later.
- Divergent Schengen calculations need one tested authoritative engine; tax thresholds are indicators only.
- Route costs and community demo records are not verified live data.
- Development service worker disabled and generated outputs ignored. Existing tracked scripts, migrations and lockfiles retained pending reference review.
- Existing three test files and added smoke tests require CI execution; no production security certification.

## Validation
Run npm ci, npm run lint, npm run test:ci, npm run build, npm run test:smoke. Inspect CI before merge. Smoke tests verify HTTP wiring, not browser, auth, cloud sync, or privacy. No live database changes or production deployment. Phase 2 must address auth, account isolation, migration and sync before accepting personal data. AI remains disabled until secured.
