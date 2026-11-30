# Feature audit and image-led UX refinement (30 Nov 2026)
Baseline: main f04d665a8ac6552c435b19b92795a2d8428b8249. PR 29's quality gate passed 31 test files / 179 tests, production build, smoke, PWA budget, and Chromium guest tests at 390/768/1440 px. Database and dependency gates passed; main Vercel status success. Guest checks are not authenticated production certification.

## Hosted read-only inventory
Supabase production catalog: 21 public tables with RLS enabled; 5 trips, 12 expenses, 3 incomes, 2 Schengen stays, 3 goals, 1 relocation plan, 1 reminder settings record. Private documents and receipts buckets, 10 MiB limit. Assistant, billing and operations edge functions deployed and JWT verification enabled; their presence does not prove provider activation or successful calls. Four Community tables are absent; real meetups, RSVPs, member discovery and reporting blocked until canonical community bootstrap is applied and tested in staging then production. Do not publish fake members. No production mutation in this increment.

## Availability classification
- Available in source/guest CI: Home, navigation, Explore country selection, trip/day planning, finance views and forms, currency and compliance tools, relocation, reminders, local assistant, account/legal, PWA shell.
- Cloud schema exists but full signed-in hosted workflows unverified: profile, trips/stays/tax, expense/income/goals, finance settings, relocation and reminders, support, data sync/export, auth/reset/MFA/erasure, vault test-file uploads.
- Blocked: Community live migration.
- Intentionally limited: cloud AI gated by operator activation and verified Pro; payments not commercial-ready; reminders in-app only; vault test files only; no maps, messages, travel overlap or bank integration. Verify with authorized disposable accounts before certification.
- Deployment status alone does not confirm production commit served or browser render.

## Design changes
Five destination cards, including Barcelona (Yuanzheng Xiang) and Da Nang (Jess Silaya), and lifestyle illustration for Community (yan kolesnyk). Source pages identify free Unsplash license. Existing three photos retained. Image URLs derived from source photo links, optimized srcset and fallback; actual image delivery not verified in CI (guest browser blocks third-party network). Community lifestyle image is illustrative, not a real NomadOS event or member. Added matching trip photos, condensed nonessential copy and technical error message while preserving material legal/privacy/security limitations. No new packages, no CSP changes, no paid services and no public homepage edits. Financial surfaces use real data, not decorative stock photos. Full hosted authenticated tests and visual inspection remain necessary.
