# NOMADOS — CHANGE MANIFEST & GITHUB HANDOVER

- **Repository**: `https://github.com/limamjawher-star/NomadOS` (`main`)
- **GitHub Baseline Commit**: `323604c5a10df2bdcda92354a8df0d0a2b1201a2`
- **Transfer Artifacts**:
  - `NomadOS_Final_Stabilization_Source.zip` — Complete sanitized source tree (221 application/config files + this manifest + unified patch)
  - `NomadOS_Final_Stabilization.patch` — Unified `git apply`-verified patch against `323604c5a10df2bdcda92354a8df0d0a2b1201a2` (`829177` bytes, SHA-256: `028bd70cb583efc309626db2b435dba563721af8e08c63adc63c6b2956c260a8`)
  - `NOMADOS_CHANGE_MANIFEST.md` — This file
- **Summary of Exact File Changes vs. Baseline `323604c5`** (excluding `.gitignore`d `dev-dist/`, `node_modules/`, `dist/`, `build-server/`):
  - Baseline tracked files compared: **274**
  - Current exported source files: **221**
  - **Created**: `11` files
  - **Modified**: `26` files
  - **Deleted**: `64` files (MUST be removed on GitHub if integrating via ZIP extraction)
  - **Commercial/Paid Services Activated**: None (0)
  - **Production Migrations Executed**: None (0)
  - **Original Homepage (`src/app/LandingPage.tsx` + 4 dependencies)**: 100% unchanged (byte-for-byte identical)

---

## 1. Created Files (11)

| File Path | Size (B) | SHA-256 | Reason |
| --- | ---: | --- | --- |
| `docs/account-erasure-runbook.md` | 9508 | `e7eafe5157cb899cdf366d8bebb96990a9e27b8cf2677353671eafe2c7c30f83` | 11-stage operator-reviewed account erasure runbook, 18-table ON DELETE CASCADE matrix, mandatory Storage-before-Auth deletion order, PITR disclosure, and staging dry-run procedure (no live erasure executed). |
| `docs/security-hardening.md` | 4746 | `2a5df28bd6eec15638257b68c998ea34225804621a9d076d9f0b7c50df2a10df` | Documents automated CORS/CSP hardening plus manual Supabase Dashboard security checklist (leaked password protection, Auth redirect URLs, MFA/confirmation rules, rate limits, keeping commercial flags OFF). |
| `src/components/modals/ConfirmDialog.tsx` | 2719 | `9901d5ca2c4cc0c851a639239d9365265251ee0e9136b198d437a4dcc3bb672c` | Accessible alertdialog confirmation modal using useDialogFocus (focus trap, Escape cancel, focus return, busy lock) replacing all native window.alert/window.confirm calls. |
| `src/features/account/edgeCors.test.ts` | 2988 | `0422efb3e65f60f504f830e1dbdcf63d0bff5435e6a2967c43742490a15a3cfd` | Unit tests (5 tests) verifying Edge Function CORS allowlist, Vary: Origin, 403 rejection of disallowed origins, preflight OPTIONS, and NOMADOS_ALLOWED_ORIGINS parsing. |
| `src/features/auth/profileSync.test.ts` | 5123 | `67dc54b2e5d1683deb912d90df513a1486c857c9df04d7521a30f3dc8e81788b` | Unit tests (7 tests) verifying client-side idempotent public.profiles sync, anonymous-user exclusion, display-name splitting, and safe currency/timezone normalization. |
| `src/features/auth/profileSync.ts` | 5164 | `1ab3848254459dac0a512277cf1689cd161d9b23bee517ff5b9259b7adb45b71` | Idempotent client helper ensuring authenticated non-anonymous users have a public.profiles row and syncing profile preferences without touching auth metadata or privileges. |
| `src/features/documents/vaultService.test.ts` | 7768 | `387c4681b5c96d5d6518aa7ee3e744f998d0193b65d01ff574aa255ea98e6527` | Unit tests (7 tests) verifying Document Vault primary-key keyset pagination under server row caps, owner/order checks, duplicate-submission lock, failed-upload rollback, and recoverPendingDocument. |
| `src/services/syncService.test.ts` | 12083 | `a9ab2b4f999818baece2a2962ee48aea6dc6d44918b115d9066a0d899743319f` | Integration tests (5 tests) verifying offline queue/reconnect push-pull, mid-sync session-expiration state transitions, stale-write conflict resolution, concurrent updateGoal transactions, and paginated 13-table cloud export. |
| `supabase/bootstrap/profiles_sync.sql` | 10479 | `306aa8bfbc8c458341991002ff86fa388b4b60ae056a216d34bf3e4320639efc` | Additive SQL migration (NOT applied to production): enforces public.profiles immutability, adds narrow SECURITY DEFINER auth.users insert trigger, idempotently backfills missing profiles, and updates operations_console customers join. |
| `supabase/functions/_shared/cors.ts` | 2573 | `9a29d1a4aa7705bd1b3777159b67de989a9f6f08472a567f79058617c7bb0a25` | Shared strict CORS origin allowlist helper for authenticated Edge Functions (removes wildcard *, sets Vary: Origin, blocks disallowed browser origins with HTTP 403). |
| `supabase/tests/profiles_sync.sql` | 4946 | `4f55bbbe21439aa17dd9471a3e927fa0343e7eaaf03f711f13730fd4145166a6` | PostgreSQL regression test verifying profile trigger creation, immutability, idempotent backfill preserving existing values, operations_console customer counts & live-only subscriptions, MFA policy, and anon denial. |

---

## 2. Modified Files (26)

| File Path | Size (B) | Baseline SHA-256 (16c) | New SHA-256 | Reason |
| --- | ---: | --- | --- | --- |
| `.github/workflows/auth-integration.yml` | 3670 | `7c696135d5c103fd` | `4e74bff8f45915306c7d55dc16d5849fbe8ebcf46431e435eb87c57c77d5dea5` | Applies supabase/bootstrap/profiles_sync.sql in CI auth-integration job prior to running scripts/verify-auth-isolation.mjs. |
| `.github/workflows/database.yml` | 4198 | `49d19ed90201a7e7` | `ff0c5640ae57bbdb2bfbfdc9579d13250fc449e8e41c7323ef0ea2ae76850e17` | Adds supabase/bootstrap/profiles_sync.sql and supabase/tests/profiles_sync.sql to the Postgres 17 database quality gate. |
| `package-lock.json` | 213621 | `17f167245c3f8c56` | `b70ca71ab630b82e8e92f06a70659b6e80d41aa50e3ed46775b922ad280d3a70` | Restored from baseline 323604c5 and cleanly regenerated via npm install --package-lock-only after removing 9 unused dependencies (591 -> 462 installed packages; 0 prod vulnerabilities). |
| `package.json` | 1355 | `04726f8964773a62` | `f633795720100d43bbe415f486e6d9589a8237fd7fc2d5900333ec549b8106e5` | Removed 9 verified unused dependencies (8 runtime + 1 devDependency) without altering build scripts or active runtime packages. |
| `scripts/verify-auth-isolation.mjs` | 11655 | `3ad66a413a059515` | `b5e2bdb26414bbc0a607a43533d19b9df1cca75e9eb3229f848df348d290e580` | Added owner and cross-account isolation verification assertions for public.profiles alongside existing table checks. |
| `src/app/App.tsx` | 23170 | `3073124df6c7f714` | `18baa7101cb6c3a5bef5f5beb0de693ab2b581f5c3ab1e6d57b404ce83f0684d` | Replaced native window.alert/window.confirm with ConfirmDialog/inline feedback; lazy-loaded HomeDashboard, OnboardingModal, PricingModal, AuthModal, RecoveryScreen, MfaChallenge, and AccountSetup behind Suspense. |
| `src/features/account/AdminWorkspace.tsx` | 9552 | `d134eae6fe8e82a5` | `b762bad3c5a313f070f8f78a1852b740babbfedc3ea4da569991d5a1a6c5ecd6` | Replaced native window.confirm with accessible ConfirmDialog. |
| `src/features/auth/AccountSecurity.tsx` | 3072 | `eff8f5ef6fe5ace5` | `9c8668a8e9826348709eaf4280daf036e693d65ad8a49fc872766ed82600b805` | Replaced native window.confirm with accessible ConfirmDialog. |
| `src/features/auth/AuthContext.tsx` | 6455 | `efedf6307ed6d3e9` | `83ba670b841dbd6774915b40eb2223c4f8e557b9ed9bdb50f926964cd703a697` | Wired best-effort idempotent ensureProfileRecord on verified session establishment and syncProfileRecord when saving user preferences. |
| `src/features/auth/MfaSettings.tsx` | 4575 | `abab44948a190535` | `ea344b3bd2c7add2980c17fb1de93db571e1378226e7f1033b341ad273c90635` | Replaced native window.confirm with accessible ConfirmDialog. |
| `src/features/documents/DocumentVault.tsx` | 13665 | `4d1ef9be9eb86dec` | `38f45821a2bd635285b501063f78e2e0160448e935b00ea81896f557c739b669` | Added Recover button for pending vault records, distinct loading/error/empty/info banners, and replaced native window.confirm with ConfirmDialog. |
| `src/features/documents/vaultService.ts` | 9013 | `acaf5e49373912dd` | `af4e6265ce7383f1163b33bab8c8af0521b68437162a67c825557066a6d00899` | Upgraded to primary-key keyset pagination until empty page, strict owner/duplicate/order checks, in-flight upload lock, storage-verified rollback, single ready retry, and recoverPendingDocument. |
| `src/features/finance/FinancePlanningPanel.tsx` | 6443 | `26d6ff0bacdbd97e` | `da05fe93fe96ff7a862e903e56b5db6e5485c2018bee984f0195ca4b10f026fc` | Replaced native window.confirm on settings reload with accessible ConfirmDialog. |
| `src/features/life/RelocationWorkspace.tsx` | 12190 | `82cb71c5590ca8f2` | `5353344ca0ed9b51169d51aa7a5acc890fc063b73fbbb081b44a8d6b12d0feb4` | Replaced native window.confirm with accessible ConfirmDialog. |
| `src/features/notifications/NotificationCenter.tsx` | 7560 | `e4e565e67aeb60ec` | `54caa5194996cb26d56ef86244f3abf6b25b14a3215fa888ca9f6e52da4df190` | Replaced native window.confirm with accessible ConfirmDialog. |
| `src/features/notifications/SyncReview.tsx` | 4646 | `eae8b9fae07a0520` | `4ce20c5cbc3c2202c9c96a7747cfb03b5aaad98d8b697d15e6b9b71aefd089e9` | Replaced native window.confirm with accessible ConfirmDialog. |
| `src/features/profile/ProfileTab.tsx` | 25898 | `92034f5e3f63119a` | `182a96aa4aeacbedd4c2806ffa8d96eb01a82a453af94d445741c11808bd288e` | Replaced native window.alert/window.confirm with accessible ConfirmDialog and inline status feedback. |
| `src/features/pwa/InstallPanel.tsx` | 2798 | `517713879f02e4dc` | `c0880e1082c063598267471e7f9ab7004cbd27313f5c6832c5ee2911d71ac15c` | Replaced native window.confirm in UpdateBanner with accessible ConfirmDialog. |
| `src/features/pwa/PageBoundary.tsx` | 1321 | `fb1efb2915c7cf71` | `417963277a89b5396125d4c969c5bde213ed9b556ee9e922a054f82b75c9b173` | Replaced native window.confirm in error boundary reload action with accessible ConfirmDialog. |
| `src/services/syncService.ts` | 8971 | `de7e4762ba6ffde5` | `dfef77c9bba77382b398dd80bf1a423b27e7065329c5eed3690f3c5c1e37202a` | Fixed mid-sync active(userId) expiration state leak (transitions to attention/offline instead of stalling in syncing) and enforced per-row monotonic keyset validation in pull(). |
| `supabase/functions/nomados-assistant/index.ts` | 4589 | `698180342937ba81` | `977471b54d7716a838d0dc8b02fd8dfc1586176eab01e1b83b05c9f654397938` | Switched from wildcard CORS to strict ../_shared/cors.ts handleCors allowlist. |
| `supabase/functions/nomados-billing/index.ts` | 3911 | `f73c9aebad677fc0` | `4d8b72bdfd5e6bce49c646b3709396610feaf26b2e0cfd640913e1f8d8dc6288` | Switched from wildcard CORS to strict ../_shared/cors.ts handleCors allowlist. |
| `supabase/functions/nomados-operations/index.ts` | 2342 | `a646ea7b25d62f27` | `544fd87506dfa47bc1841c7265a29c83345ac59bfd9fff0b283bfb4afa99ecec` | Switched from wildcard CORS to strict ../_shared/cors.ts handleCors allowlist. |
| `supabase/functions/nomados-sandbox-billing/index.ts` | 8337 | `8195856e5fce4212` | `a389086238cb4e4a11971f88fc174e53cef43fc5d38e8c83baecc65aa893743c` | Switched from wildcard CORS to strict ../_shared/cors.ts handleCors allowlist (do NOT deploy or activate in production). |
| `vercel.json` | 1493 | `48adc1d7399467f2` | `6174db7e870ea2b2631fcd6404ad3029a27ddb7ce66bbc91bb9217330517c262` | Tightened Content-Security-Policy (script-src self, frame-ancestors none, object-src none, explicit img/font/style/connect allowlists preserving LandingPage, CountryFlag, Google Fonts, blob exports, and Supabase). |
| `vite.config.ts` | 2426 | `c20b938d5489a162` | `0c5dd4feb7df325bbd93f0c31590f2348aa94ba5f451d3e1fbe33990fcd538fe` | Added vendor manualChunks (vendor-react, vendor-supabase, vendor-dexie, vendor-icons, vendor-dates) eliminating the Rollup >500 kB chunk warning. |

---

## 3. Deleted Files (64) — MUST BE REMOVED ON GITHUB

> **Integration Warning**: Extracting `NomadOS_Final_Stabilization_Source.zip` over an existing checkout will **not** delete obsolete files automatically. Either apply `NomadOS_Final_Stabilization.patch` with `git apply` (recommended — handles all creations, modifications, and deletions atomically) or run the `git rm` block below after extracting the ZIP.

| Deleted File Path | Baseline SHA-256 (16c) | Reason |
| --- | --- | --- |
| `bun.lock` | `bee702d2f6fbe374` | Standardized repository on npm (package-lock.json); removed conflicting Bun lockfile. |
| `fix_finance_dupes.cjs` | `7fed82a697f4d9eb` | Removed legacy one-off migration/codemod script from repository root (unreferenced by build, tests, or CI). |
| `fix_imports.cjs` | `40b30544359ab772` | Removed legacy one-off migration/codemod script from repository root (unreferenced by build, tests, or CI). |
| `fix_remaining.cjs` | `8877908d8c01206e` | Removed legacy one-off migration/codemod script from repository root (unreferenced by build, tests, or CI). |
| `fix_tax_imports.cjs` | `127d1286cd5965bd` | Removed legacy one-off migration/codemod script from repository root (unreferenced by build, tests, or CI). |
| `generate_home_dashboard.cjs` | `bb05ce332e21a78b` | Removed legacy one-off migration/codemod script from repository root (unreferenced by build, tests, or CI). |
| `generate_home_dashboard2.cjs` | `57ee8211a1089004` | Removed legacy one-off migration/codemod script from repository root (unreferenced by build, tests, or CI). |
| `remove_sync.cjs` | `1f4ba7a9b9f34578` | Removed legacy one-off migration/codemod script from repository root (unreferenced by build, tests, or CI). |
| `rewrite_app.cjs` | `6897c813107db8e3` | Removed legacy one-off migration/codemod script from repository root (unreferenced by build, tests, or CI). |
| `rewrite_auth_modal.cjs` | `a70d76837e4b7209` | Removed legacy one-off migration/codemod script from repository root (unreferenced by build, tests, or CI). |
| `rewrite_dashboard.cjs` | `cb483898ce5051cb` | Removed legacy one-off migration/codemod script from repository root (unreferenced by build, tests, or CI). |
| `rewrite_travel.cjs` | `f1cbef4859e9e62e` | Removed legacy one-off migration/codemod script from repository root (unreferenced by build, tests, or CI). |
| `src/components/layout/Header.tsx` | `02424a0704b517d0` | Removed verified dead/unreachable source file (0 static or dynamic imports from src/main.tsx, server.ts, scripts/, or any test file). |
| `src/components/modals/WorkSpotDetailModal.tsx` | `a791512f7b42edaf` | Removed verified dead/unreachable source file (0 static or dynamic imports from src/main.tsx, server.ts, scripts/, or any test file). |
| `src/components/ui/PWAInstallButton.tsx` | `84a775b7c5cb0bc5` | Removed verified dead/unreachable source file (0 static or dynamic imports from src/main.tsx, server.ts, scripts/, or any test file). |
| `src/data/workSpotsData.ts` | `2b7a8b05711d5a51` | Removed verified dead/unreachable source file (0 static or dynamic imports from src/main.tsx, server.ts, scripts/, or any test file). |
| `src/features/community/NomadLiveRadar.tsx` | `c236d5611525bf95` | Removed verified dead/unreachable source file (0 static or dynamic imports from src/main.tsx, server.ts, scripts/, or any test file). |
| `src/features/dashboard/TimezoneMatrix.tsx` | `6b9e8092cfdd974a` | Removed verified dead/unreachable source file (0 static or dynamic imports from src/main.tsx, server.ts, scripts/, or any test file). |
| `src/features/dashboard/components/AttentionModule.tsx` | `4ece894b7a0dca11` | Removed verified dead/unreachable source file (0 static or dynamic imports from src/main.tsx, server.ts, scripts/, or any test file). |
| `src/features/dashboard/components/DashboardHeader.tsx` | `842533d1ba736324` | Removed verified dead/unreachable source file (0 static or dynamic imports from src/main.tsx, server.ts, scripts/, or any test file). |
| `src/features/dashboard/components/FinancialStatusCard.tsx` | `1cd95bb6b3cb37e9` | Removed verified dead/unreachable source file (0 static or dynamic imports from src/main.tsx, server.ts, scripts/, or any test file). |
| `src/features/dashboard/components/RecommendationCard.tsx` | `2422d30462091448` | Removed verified dead/unreachable source file (0 static or dynamic imports from src/main.tsx, server.ts, scripts/, or any test file). |
| `src/features/dashboard/components/SchengenStatusCard.tsx` | `17ec7f52d28aec66` | Removed verified dead/unreachable source file (0 static or dynamic imports from src/main.tsx, server.ts, scripts/, or any test file). |
| `src/features/dashboard/components/UpcomingTimeline.tsx` | `253b40c8d669acb3` | Removed verified dead/unreachable source file (0 static or dynamic imports from src/main.tsx, server.ts, scripts/, or any test file). |
| `src/features/dashboard/components/WorkIntelligenceCard.tsx` | `48cc19deed91d0ca` | Removed verified dead/unreachable source file (0 static or dynamic imports from src/main.tsx, server.ts, scripts/, or any test file). |
| `src/features/documents/NomadVault.tsx` | `c5d70fdac632d46b` | Removed verified dead/unreachable source file (0 static or dynamic imports from src/main.tsx, server.ts, scripts/, or any test file). |
| `src/features/explore/GoogleNomadMap.tsx` | `7f55c31f082f40eb` | Removed verified dead/unreachable source file (0 static or dynamic imports from src/main.tsx, server.ts, scripts/, or any test file). |
| `src/features/finance/ExpenseBurnRate.tsx` | `228e72acc183be02` | Removed verified dead/unreachable source file (0 static or dynamic imports from src/main.tsx, server.ts, scripts/, or any test file). |
| `src/features/intelligence/components/DailyBrief.tsx` | `0ed66a679178255e` | Removed verified dead/unreachable source file (0 static or dynamic imports from src/main.tsx, server.ts, scripts/, or any test file). |
| `src/features/intelligence/components/NomadScorePanel.tsx` | `eed092d97531c3ae` | Removed verified dead/unreachable source file (0 static or dynamic imports from src/main.tsx, server.ts, scripts/, or any test file). |
| `src/features/intelligence/components/ai/RouteOptimizer.tsx` | `1e2110f59f6e3366` | Removed verified dead/unreachable source file (0 static or dynamic imports from src/main.tsx, server.ts, scripts/, or any test file). |
| `src/features/intelligence/engine/DecisionEngine.ts` | `7b1a1c9a996dc542` | Removed verified dead/unreachable source file (0 static or dynamic imports from src/main.tsx, server.ts, scripts/, or any test file). |
| `src/features/intelligence/engine/DestinationScorer.ts` | `60ed4e2abe0a10f4` | Removed verified dead/unreachable source file (0 static or dynamic imports from src/main.tsx, server.ts, scripts/, or any test file). |
| `src/features/intelligence/engine/FinanceSimulations.ts` | `8e8ff3c6c1001b3f` | Removed verified dead/unreachable source file (0 static or dynamic imports from src/main.tsx, server.ts, scripts/, or any test file). |
| `src/features/intelligence/engine/RouteEngine.ts` | `cab10eb15490bb12` | Removed verified dead/unreachable source file (0 static or dynamic imports from src/main.tsx, server.ts, scripts/, or any test file). |
| `src/features/intelligence/engine/ScoreCalculator.ts` | `042b67177069ba0a` | Removed verified dead/unreachable source file (0 static or dynamic imports from src/main.tsx, server.ts, scripts/, or any test file). |
| `src/features/intelligence/engine/contextBuilder.ts` | `52509cab8c8cf675` | Removed verified dead/unreachable source file (0 static or dynamic imports from src/main.tsx, server.ts, scripts/, or any test file). |
| `src/features/intelligence/rules/FinanceRules.ts` | `cf31c7ebcad246e7` | Removed verified dead/unreachable source file (0 static or dynamic imports from src/main.tsx, server.ts, scripts/, or any test file). |
| `src/features/intelligence/services/aiService.ts` | `4ebcb3666f875892` | Removed verified dead/unreachable source file (0 static or dynamic imports from src/main.tsx, server.ts, scripts/, or any test file). |
| `src/features/life/LifeAbroadPanel.tsx` | `bf47324ac1480bf8` | Removed verified dead/unreachable source file (0 static or dynamic imports from src/main.tsx, server.ts, scripts/, or any test file). |
| `src/features/schengen/SchengenTracker.tsx` | `9183b9b9cc2b9a92` | Removed verified dead/unreachable source file (0 static or dynamic imports from src/main.tsx, server.ts, scripts/, or any test file). |
| `src/features/tax/TaxPresenceTracker.tsx` | `b8afa8ad47e2a4d6` | Removed verified dead/unreachable source file (0 static or dynamic imports from src/main.tsx, server.ts, scripts/, or any test file). |
| `src/features/travel/ItineraryPlanner.tsx` | `5c3e1597b561d951` | Removed verified dead/unreachable source file (0 static or dynamic imports from src/main.tsx, server.ts, scripts/, or any test file). |
| `src/features/workspots/NearbyWorkSpots.tsx` | `edfae981e298a9a5` | Removed verified dead/unreachable source file (0 static or dynamic imports from src/main.tsx, server.ts, scripts/, or any test file). |
| `src/hooks/usePWAInstall.ts` | `b168ed0ac5c216c5` | Removed verified dead/unreachable source file (0 static or dynamic imports from src/main.tsx, server.ts, scripts/, or any test file). |
| `src/schema/validation.ts` | `8e9069526b0bd62f` | Removed verified dead/unreachable source file (0 static or dynamic imports from src/main.tsx, server.ts, scripts/, or any test file). |
| `src/services/migrationService.ts` | `7a63c33aacecced6` | Removed verified dead/unreachable source file (0 static or dynamic imports from src/main.tsx, server.ts, scripts/, or any test file). |
| `src/services/storageService.ts` | `3f9008f8cee27998` | Removed verified dead/unreachable source file (0 static or dynamic imports from src/main.tsx, server.ts, scripts/, or any test file). |
| `src/services/tripsService.ts` | `3483cf4fc28d9b6b` | Removed verified dead/unreachable source file (0 static or dynamic imports from src/main.tsx, server.ts, scripts/, or any test file). |
| `src/stores/useUIStore.ts` | `1333fffe46b85fee` | Removed verified dead/unreachable source file (0 static or dynamic imports from src/main.tsx, server.ts, scripts/, or any test file). |
| `src/utils/formatters.ts` | `6fde9bc2dd78310b` | Removed verified dead/unreachable source file (0 static or dynamic imports from src/main.tsx, server.ts, scripts/, or any test file). |
| `src/utils/geoUtils.ts` | `f90fc316107b9c44` | Removed verified dead/unreachable source file (0 static or dynamic imports from src/main.tsx, server.ts, scripts/, or any test file). |
| `src/utils/taxCalculator.ts` | `36810cec7ad9b680` | Removed verified dead/unreachable source file (0 static or dynamic imports from src/main.tsx, server.ts, scripts/, or any test file). |
| `src/utils/tripCalculator.ts` | `9534e9f6954260f9` | Removed verified dead/unreachable source file (0 static or dynamic imports from src/main.tsx, server.ts, scripts/, or any test file). |
| `test_dexie_bridge.cjs` | `354032bb957972f5` | Removed legacy one-off migration/codemod script from repository root (unreferenced by build, tests, or CI). |
| `update_explore.cjs` | `737faf85279eeec6` | Removed legacy one-off migration/codemod script from repository root (unreferenced by build, tests, or CI). |
| `update_finance.cjs` | `88082562d5317372` | Removed legacy one-off migration/codemod script from repository root (unreferenced by build, tests, or CI). |
| `update_finance_badge.cjs` | `6afaebbd33234342` | Removed legacy one-off migration/codemod script from repository root (unreferenced by build, tests, or CI). |
| `update_finance_calc.cjs` | `9d5a287511b475be` | Removed legacy one-off migration/codemod script from repository root (unreferenced by build, tests, or CI). |
| `update_multistop.cjs` | `832c20a16d1818c6` | Removed legacy one-off migration/codemod script from repository root (unreferenced by build, tests, or CI). |
| `update_radar.cjs` | `49fbaeeb4d65a0b6` | Removed legacy one-off migration/codemod script from repository root (unreferenced by build, tests, or CI). |
| `update_tax.cjs` | `dfa528d7d0c60130` | Removed legacy one-off migration/codemod script from repository root (unreferenced by build, tests, or CI). |
| `update_travel.cjs` | `7925d3c26fe06060` | Removed legacy one-off migration/codemod script from repository root (unreferenced by build, tests, or CI). |
| `wait.sh` | `da60fd1ab87c94ca` | Removed legacy temporary helper script not referenced by any workflow, package script, or source file. |

### Explicit `git rm` Command (Only Needed If Integrating Via ZIP Instead of Patch)

```bash
git rm --ignore-unmatch \
  bun.lock \
  fix_finance_dupes.cjs \
  fix_imports.cjs \
  fix_remaining.cjs \
  fix_tax_imports.cjs \
  generate_home_dashboard.cjs \
  generate_home_dashboard2.cjs \
  remove_sync.cjs \
  rewrite_app.cjs \
  rewrite_auth_modal.cjs \
  rewrite_dashboard.cjs \
  rewrite_travel.cjs \
  src/components/layout/Header.tsx \
  src/components/modals/WorkSpotDetailModal.tsx \
  src/components/ui/PWAInstallButton.tsx \
  src/data/workSpotsData.ts \
  src/features/community/NomadLiveRadar.tsx \
  src/features/dashboard/TimezoneMatrix.tsx \
  src/features/dashboard/components/AttentionModule.tsx \
  src/features/dashboard/components/DashboardHeader.tsx \
  src/features/dashboard/components/FinancialStatusCard.tsx \
  src/features/dashboard/components/RecommendationCard.tsx \
  src/features/dashboard/components/SchengenStatusCard.tsx \
  src/features/dashboard/components/UpcomingTimeline.tsx \
  src/features/dashboard/components/WorkIntelligenceCard.tsx \
  src/features/documents/NomadVault.tsx \
  src/features/explore/GoogleNomadMap.tsx \
  src/features/finance/ExpenseBurnRate.tsx \
  src/features/intelligence/components/DailyBrief.tsx \
  src/features/intelligence/components/NomadScorePanel.tsx \
  src/features/intelligence/components/ai/RouteOptimizer.tsx \
  src/features/intelligence/engine/DecisionEngine.ts \
  src/features/intelligence/engine/DestinationScorer.ts \
  src/features/intelligence/engine/FinanceSimulations.ts \
  src/features/intelligence/engine/RouteEngine.ts \
  src/features/intelligence/engine/ScoreCalculator.ts \
  src/features/intelligence/engine/contextBuilder.ts \
  src/features/intelligence/rules/FinanceRules.ts \
  src/features/intelligence/services/aiService.ts \
  src/features/life/LifeAbroadPanel.tsx \
  src/features/schengen/SchengenTracker.tsx \
  src/features/tax/TaxPresenceTracker.tsx \
  src/features/travel/ItineraryPlanner.tsx \
  src/features/workspots/NearbyWorkSpots.tsx \
  src/hooks/usePWAInstall.ts \
  src/schema/validation.ts \
  src/services/migrationService.ts \
  src/services/storageService.ts \
  src/services/tripsService.ts \
  src/stores/useUIStore.ts \
  src/utils/formatters.ts \
  src/utils/geoUtils.ts \
  src/utils/taxCalculator.ts \
  src/utils/tripCalculator.ts \
  test_dexie_bridge.cjs \
  update_explore.cjs \
  update_finance.cjs \
  update_finance_badge.cjs \
  update_finance_calc.cjs \
  update_multistop.cjs \
  update_radar.cjs \
  update_tax.cjs \
  update_travel.cjs \
  wait.sh
```

> Also remove the 6 emptied directories if still present locally: `src/features/dashboard/components`, `src/features/intelligence/services`, `src/features/schengen`, `src/features/workspots`, `src/hooks`, `src/schema`. Note: `dev-dist/` is already listed in `.gitignore` and excluded from the export archive.

---

## 4. Dependencies Removed & Updated

### Removed Dependencies (`package.json`)

| Package | Section | Previous Spec | Reason |
| --- | --- | --- | --- |
| `@google/genai` | `dependencies` | `^2.21.0` | Unused client SDK; AI calls are server-side via Edge Function and AI remains disabled during stabilization. |
| `@vis.gl/react-google-maps` | `dependencies` | `^1.10.0` | Only imported by dead/deleted src/features/explore/GoogleNomadMap.tsx. |
| `clsx` | `dependencies` | `^2.1.1` | Zero imports across active src/, scripts/, and tests. |
| `cors` | `dependencies` | `^2.8.6` | Zero imports in server.ts or active codebase. |
| `motion` | `dependencies` | `^12.4.7` | Zero imports across active src/ components. |
| `react-markdown` | `dependencies` | `^10.1.0` | Zero imports across active src/ components. |
| `tailwind-merge` | `dependencies` | `^3.0.1` | Zero imports across active src/ components. |
| `zod` | `dependencies` | `^4.6.1` | Only imported by dead/deleted src/schema/validation.ts. |
| `@types/cors` | `devDependencies` | `^2.8.19` | Type declarations for removed unused cors package. |

### Added / Updated Dependencies

- **Added dependencies**: None (`0`).
- **Updated dependency ranges in `package.json`**: None (`0`).
- **Lockfile (`package-lock.json`)**: Restored from baseline `323604c5`, pruned cleanly via `npm install --package-lock-only` (no `--force`), verified with `npm ci` (**591 -> 462** installed packages, **-129 packages**, **0 production vulnerabilities**, **4 moderate dev-only** inside `workbox-build`/`vite-plugin-pwa`).

---

## 5. Database Migrations, Edge Functions, Configuration & Tests

### 5.1 Database Migration Order, Prerequisites & Rollback

- **New additive migration**: `supabase/bootstrap/profiles_sync.sql` (**NOT applied to production**).
- **New PostgreSQL regression test**: `supabase/tests/profiles_sync.sql`.
- **Exact cumulative bootstrap order (fresh database / CI)**:
  1. `supabase/bootstrap/canonical.sql`
  2. `supabase/bootstrap/relocation.sql`
  3. `supabase/bootstrap/finance_vault.sql`
  4. `supabase/bootstrap/assistant_quota.sql`
  5. `supabase/bootstrap/reminders.sql`
  6. `supabase/bootstrap/billing.sql`
  7. `supabase/bootstrap/account_requests.sql`
  8. `supabase/bootstrap/mfa_protection.sql`
  9. `supabase/bootstrap/commercial_operations.sql`
  10. `supabase/bootstrap/sandbox_checkout.sql`
  11. `supabase/bootstrap/admin_lifecycle.sql`
  12. **`supabase/bootstrap/profiles_sync.sql`** *(NEW — must run AFTER `canonical.sql`, `mfa_protection.sql`, `commercial_operations.sql`, and `admin_lifecycle.sql`)*
- **Prerequisites on an existing staging/production database**:
  - Confirm `public.profiles`, `public.billing_subscriptions`, `public.operations_admins`, `public.support_tickets`, `public.account_deletion_requests`, `public.deletion_reviews`, `public.operations_audit`, and schema `nomados_private` already exist (from steps 1–11).
  - Run first on **staging** (or via GitHub Actions `database.yml` on Postgres 17) and verify with `supabase/tests/profiles_sync.sql` before considering production.
- **Rollback considerations for `profiles_sync.sql`**:
  - The migration runs in a single `begin; ... commit;` transaction; if any statement fails, Postgres rolls back automatically.
  - To revert triggers after a successful apply without deleting any user data:
    ```sql
    drop trigger if exists nomados_sync_profile_on_auth_user_created on auth.users;
    drop function if exists nomados_private.sync_profile_for_auth_user();
    drop trigger if exists enforce_profile_integrity on public.profiles;
    drop function if exists nomados_private.enforce_profile_integrity();
    ```
  - To restore the previous `public.operations_console` definition, re-apply the `create or replace function public.operations_console(...)` block from `supabase/bootstrap/admin_lifecycle.sql`. Backfilled `public.profiles` rows are safe minimal `(id, created_at)` records and should **not** be bulk-deleted on rollback.

### 5.2 Changed Edge Functions

- **Shared module added**: `supabase/functions/_shared/cors.ts`
- **Updated functions**:
  - `supabase/functions/nomados-assistant/index.ts` (keep AI disabled unless explicitly approved)
  - `supabase/functions/nomados-billing/index.ts` (keep live billing disabled unless explicitly approved)
  - `supabase/functions/nomados-operations/index.ts`
  - `supabase/functions/nomados-sandbox-billing/index.ts` (**DO NOT deploy or activate** in production)
- **Unchanged**: `supabase/functions/nomados-billing-webhook/index.ts` (server-to-server webhook; intentionally CORS-free).
- **Deployment requirement**: Deploy **only via Supabase CLI from the repository root** (`supabase functions deploy <fn-name>`) so relative imports to `../_shared/cors.ts` are bundled. Do **not** copy-paste single files into the Dashboard editor. Do **not** deploy `nomados-sandbox-billing`.

### 5.3 Changed Configuration & CI Files

- `vercel.json` — Tightened Content-Security-Policy.
- `vite.config.ts` — Vendor chunk splitting (`manualChunks`).
- `package.json` & `package-lock.json` — Removed 9 unused deps; npm lockfile standardized.
- `.github/workflows/database.yml` — Runs `profiles_sync.sql` + `supabase/tests/profiles_sync.sql`.
- `.github/workflows/auth-integration.yml` — Applies `profiles_sync.sql` before `scripts/verify-auth-isolation.mjs`.
- `scripts/verify-auth-isolation.mjs` — Added `public.profiles` owner/foreign isolation checks.

### 5.4 Added / Updated Automated Tests

- `src/features/auth/profileSync.test.ts` (NEW — 7 Vitest tests, **LOCAL PASS**)
- `src/features/documents/vaultService.test.ts` (NEW — 7 Vitest tests, **LOCAL PASS**)
- `src/services/syncService.test.ts` (NEW — 5 Vitest tests, **LOCAL PASS**)
- `src/features/account/edgeCors.test.ts` (NEW — 5 Vitest tests, **LOCAL PASS**)
- `supabase/tests/profiles_sync.sql` (NEW — PostgreSQL regression test, **NOT RUN locally — awaiting CI/staging**)
- `scripts/verify-auth-isolation.mjs` (UPDATED — live Supabase auth isolation, **NOT RUN locally — awaiting CI/staging**)

---

## 6. Security Review Checklist Before Deployment (Honest Pre-Production Audit)

None of the items below are claimed as production-verified; each must be reviewed and tested by ChatGPT / operator on CI and staging before production rollout:

1. **Profile creation trigger & idempotent backfill (`supabase/bootstrap/profiles_sync.sql`)**:
   - `nomados_private.sync_profile_for_auth_user()` runs `AFTER INSERT ON auth.users`, skips `is_anonymous = 'true'`, and executes `INSERT INTO public.profiles(id, created_at) ... ON CONFLICT (id) DO NOTHING`.
   - **Review item**: Confirm on staging whether `auth.users` contains soft-deleted (`deleted_at IS NOT NULL`) or unconfirmed accounts that should be excluded from the backfill filter (currently filters `coalesce(u.is_anonymous, false) = false`). Also verify the Supabase `postgres` role has permission to create triggers on `auth.users` in the target project.
2. **Administrative customer totals accuracy (`operations_console`)**:
   - `overview.profiles` returns `count(*) from public.profiles`, whereas `customers` returns `public.profiles FULL OUTER JOIN (live billing_subscriptions)`.
   - **Review item**: After backfill + trigger, both align for all eligible users; verify on staging that no orphaned live `billing_subscriptions` row exists without a matching `public.profiles` row (otherwise `customers` could list 1 more row than `overview.profiles`).
3. **Profile sync cannot overwrite existing user preferences (`profileSync.ts` + `profiles_sync.sql`)**:
   - SQL trigger and backfill write only `(id, created_at)` with `ON CONFLICT DO NOTHING` and never touch existing `public.profiles` columns or `auth.users.raw_user_meta_data`.
   - Client `ensureProfileRecord()` uses `ignoreDuplicates: true`; `syncProfileRecord()` updates only `first_name`, `last_name`, `preferred_currency`, `timezone`.
   - **Review item**: Confirm in staging that `AuthContext.savePreferences()` always passes the full normalized preference set so partial updates cannot clear `first_name`/`last_name` or currency/timezone.
4. **Interrupted uploads: missing object vs. transient network/permission failure (`vaultService.ts`)**:
   - `storageObjectExists()` calls `bucket().list(owner + '/vault', { search: fileName, limit: 100 })` and **throws** if `list.error` is present. Both failed-upload rollback (`uploadDocument`) and `recoverPendingDocument()` catch/propagate that error and **refuse to delete metadata** when Storage verification fails.
   - **Review item**: Confirm Supabase Storage RLS policies grant `authenticated` users `SELECT` (`list`) permission on `storage.objects` under `<uid>/vault/*` (not only `INSERT`/`DELETE`); otherwise `storageObjectExists` will fail with a permission error and block recovery/delete confirmation.
5. **CORS allowlist scope (`supabase/functions/_shared/cors.ts`)**:
   - **IMPORTANT REVIEW FLAG**: Line 44 currently allows any HTTPS hostname matching `/^[a-z0-9-]+\.run\.app$/i` to support Google AI Studio preview URLs (`ais-dev-*.run.app` / `ais-pre-*.run.app`). Because third-party Cloud Run apps also use `*.run.app`, **tighten or remove that regex before production deployment** (prefer exact origins in `DEFAULT_ORIGINS` + explicit `NOMADOS_ALLOWED_ORIGINS` secret in Supabase Edge Function secrets).
6. **Tightened CSP vs. homepage assets, previews, and PWA (`vercel.json`)**:
   - `script-src 'self'`, `worker-src 'self'`, `manifest-src 'self'`, `frame-ancestors 'none'`, `img-src 'self' data: blob: https://flagcdn.com https://images.unsplash.com`, `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com`, `font-src 'self' https://fonts.gstatic.com data:`, `connect-src 'self' https://*.supabase.co`.
   - **Review item**: Verify in a live browser on Vercel preview & production (and via `scripts/verify-hosted-public.mjs` + `scripts/browser-pwa.mjs`) that Service Worker registration, Workbox precache, Google Fonts, `CountryFlag`, `LandingPage` photography, and CSV/JSON `blob:` downloads operate with zero CSP console violations.
7. **Shared Edge Function imports during deployment**:
   - All 4 browser-facing functions import `../_shared/cors.ts`. Verify deployment uses Supabase CLI (`supabase functions deploy <name>`) from repo root so `_shared/cors.ts` is bundled, and verify `nomados-sandbox-billing` is **NOT** deployed.
8. **Preservation of existing RLS and MFA protections**:
   - `profiles_sync.sql` does not drop or alter any RLS or `mfa_protection.sql` restrictive policies. `sync_profile_for_auth_user()` is narrow `SECURITY DEFINER` with `set search_path = ''`, revoked from `public, anon, authenticated`. `operations_console()` remains `SECURITY INVOKER`, granted solely to `service_role`.
   - **Review item**: Confirm via GitHub Actions `database.yml` (`ownership.sql`, `mfa_protection.sql`, `admin_lifecycle.sql`, `profiles_sync.sql`) and `auth-integration.yml` (`verify-auth-isolation.mjs`) before production rollout.

---

## 7. Protected Original Homepage Checksums (Byte-for-Byte Unchanged)

| Protected File | SHA-1 (Baseline == Current) | SHA-256 (Baseline == Current) |
| --- | --- | --- |
| `src/app/LandingPage.tsx` | `a0749747dcb36017a78f2a8c6702a9a8f46bda90` | `b7e36048a2b891936ec5703d4e5fc1966c04e98f9d41d04669590e19904c3ff4` |
| `src/features/travel/DayItineraryView.tsx` | `cc4b08b1bd20fbf61fa1383fdddcca889b6981d1` | `d33ca374c87c3f55db59c60616d5ecff0a6b0b8e2694545bf1b94f4f6f858c71` |
| `src/features/travel/MultiStopTripView.tsx` | `c2c9a1ead33a2a2b6cf050d2fbe5094eb3c308d6` | `8c1730615e9d76fb035ab340d8c5beab1fe7fc4fafd9ab81c967e1315bb0b094` |
| `src/components/feedback/SmartAlertsCarousel.tsx` | `5034e65a0eb23f56eaccb856c48c2b99565361db` | `ef519ea28250a0bf52e873128dffa5a28817ebf8b1f4946a8bd09d90bf17fadd` |
| `src/components/ui/CountryFlag.tsx` | `3ec373411290f4816c17c00ad9942785a4eba52d` | `9bd56dc2f6cb9a69079bfe648d440962b2257d86a3d3684bc2beaeef659c8596` |

---

## 8. Local Verification Evidence vs. Unverified / Production Checks

### Locally Verified (Container: Node `v22.23.5`, npm `10.9.9`)
- **Vitest automated test suite (`npm run test:ci`)**: **PASS — 27 test files, 163/163 tests passed**.
- **TypeScript check (`npm run lint`)**: **PASS — 0 errors** (`tsc --noEmit && tsc --noEmit -p tsconfig.server.json`).
- **Production build (`npm run build`)**: **PASS — 0 Rollup chunk warnings** (`vite build` + PWA SW + `esbuild server.ts` -> `build-server/server.mjs` 1.5 kB).
- **Production server smoke test (`npm run test:smoke`)**: **PASS** (`Production smoke checks passed`).
- **PWA bundle budget (`node scripts/check-pwa.mjs`)**: **PASS** (`initialJsGzipBytes`: `231,598 B` vs `243,906 B` baseline [-5.0%]; `totalJsGzipBytes`: `350,893 B`; `dynamicEntries`: `21`; PWA precache `1,568.24 KiB` vs `1,584.11 KiB`; largest chunk `vendor-react` `328.33 kB` raw / `99.77 kB` gzip vs `876.45 kB` / `243.91 kB` baseline; app entry `index-*.js` `112.65 kB` / `32.76 kB` [-87.1%]).
- **Native dialog audit**: **PASS — 0 matches** (`window.alert` / `window.confirm` / `window.prompt` across `src/`).
- **Dependency audit (`npm audit --omit=dev`)**: **PASS — 0 production vulnerabilities** (`npm audit` all: 4 moderate dev-only inside `workbox-build`/`vite-plugin-pwa`, 0 critical/high/low).
- **Secret scan across exported files**: **PASS — 0 credential/token/key matches**; no `.env` files included (only `.env.example`).
- **Unified patch verification (`git apply --check` + `git apply` on clean baseline `323604c5`)**: **PASS — 100% byte-for-byte match**.

### NOT RUN Locally (Requires GitHub Actions CI / Staging / Production)
- `supabase/tests/*.sql` (including `supabase/tests/profiles_sync.sql`) on PostgreSQL 17 — **NOT RUN locally**.
- `scripts/verify-auth-isolation.mjs` against live Supabase Auth/PostgREST — **NOT RUN locally**.
- `scripts/browser-pwa.mjs` and `scripts/verify-hosted-public.mjs` with Playwright Chromium — **NOT RUN locally**.
- Node 24 runtime verification (`.nvmrc` targets Node 24; local container is Node `22.23.5`) — **NOT RUN locally**.
- Live Supabase Storage upload/recovery/delete and live Edge Function CORS preflight tests — **NOT RUN locally**.

---

## 9. How to Transfer to GitHub Cleanly

### Option A (Recommended — Atomic & Preserves Exact Deletions): Apply Unified Patch
```bash
git checkout main && git pull
git rev-parse HEAD  # verify 323604c5a10df2bdcda92354a8df0d0a2b1201a2
git checkout -b stabilization/final-handover
git apply --check NomadOS_Final_Stabilization.patch
git apply NomadOS_Final_Stabilization.patch
npm ci && npm run lint && npm run test:ci && npm run build && npm run test:smoke
```

### Option B: Extract Full ZIP Archive + Remove Deleted Files
1. Extract `NomadOS_Final_Stabilization_Source.zip` over a clean branch created from `323604c5a10df2bdcda92354a8df0d0a2b1201a2`.
2. Run the `git rm --ignore-unmatch ...` command from Section 3 so all 64 obsolete files are removed.
3. Remove `NomadOS_Final_Stabilization.patch` before committing if you do not want the patch file tracked in git (keep or move `NOMADOS_CHANGE_MANIFEST.md` as desired).
4. Run `npm ci && npm run lint && npm run test:ci && npm run build && npm run test:smoke` and push the branch to open a PR.
