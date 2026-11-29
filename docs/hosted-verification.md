# Hosted verification and release testing
Baseline main 7643191dda560a6f85a325461e8047dc4652fa8c. PR 24 merged: all three CI gates passed; npm production audit zero, full tree four moderate build-tool findings and zero high/critical. No runtime changes or homepage changes in this increment.

## Public deployment
User-confirmed URL https://nomad-os-pi.vercel.app. Direct Vercel inspection has previously returned not found; a public fetch from this environment did not succeed. The manual/PR hosted smoke workflow tests public HTTP routes, headers, same-origin asset hashes, manifest, service worker, legal page and guest browser at 390/1440px. All browser network requests restricted to same-origin GET/HEAD; no secrets, authentication, real data or mutations. Public asset evidence does not certify the deployed Git commit. Record Vercel production deployment SHA from dashboard and match main; do not infer from page content. If inaccessible or protected, stop and obtain correct deployment access; no bypass.

## Isolated integration
The disposable local stack now applies the full canonical bootstrap sequence and exercises real authenticated API access, two sessions on same account, stale conditional writes, revision mismatch, support ownership and daily quota, privileged endpoint denial and existing storage/MFA checks. Uses fixture-only accounts and removes disposable stack. These API tests do not test the authenticated browser or actual IndexedDB sync engine end to end, nor prove hosted behavior. Do not run the fixture script against the NomadOS production project.

## Hosted release gates
- Confirm Vercel production SHA, env configuration without revealing secrets, and public smoke; inspect actual mobile and desktop views.
- Establish two explicitly authorized disposable test accounts in an isolated hosted test project (no live customer data). Test sign-in/out, email confirmation and reset, MFA enrollment/challenge, account switch, no cross-account data and session revocation. SMTP still deferred.
- In two authenticated browsers, create synthetic trip, expense, goal and settings; disconnect one, add pending local change, reconnect, verify server acknowledgement and conflict review. Verify pagination and export, support and operator roles. Do not silently overwrite conflicts. Test actual cache behavior on shared device.
- Test synthetic private files, ownership, cleanup, actual erasure process and backup/retention with explicit approval. No real identity documents or destructive production operations.
- Check real provider sandbox only when configured and approved; no live checkout or paid service activation. Complete final product blockers and legal signoff before commercial release.
- Capture evidence by commit, environment, device and test; classify PASS, FAIL or NOT RUN. Guest smoke and database catalog are not authenticated hosted certification.
