# NomadOS hosted database

Provisioned with owner approval at a quoted additional project cost of $0/month, subject to plan limits.

- Project: NomadOS, Europe (Ireland), PostgreSQL 17, active and healthy.
- API URL: https://xsqvfymsajjudbncezbn.supabase.co
- Installed migration: `20261129103245` / `nomados_canonical_baseline`, derived from [canonical.sql](../supabase/bootstrap/canonical.sql) at commit `2a1673edfb9fa4ab342d375fa697db3861f8b854` (managed migration runner handles transaction).
- Live catalog checks: seven app tables, all RLS enabled, three policies each; no anonymous SELECT or authenticated hard DELETE. Six integrity triggers. Two private buckets (documents, receipts), 10 MiB, PDF/JPEG/PNG, four authenticated storage policies.
- Security advisor: no findings at verification time. Performance advisor: six unused-index INFO findings expected on the new database; retain owner indexes for scoped queries.
- Hosted two-account SQL fixture test was blocked by a security control; hosted auth, Data API, storage upload and signed URL verification remain pending. PostgreSQL CI ownership tests passed before provisioning. Do not use real sensitive documents until integration testing is complete.

## Hosting connection (pending)
In Vercel project settings, set `VITE_SUPABASE_URL` to the API URL above and `VITE_SUPABASE_ANON_KEY` to the project's modern publishable API key, then redeploy the frontend. Do not commit keys or use a secret/service-role key. Configure Supabase Auth site URL and approved redirect URLs for the actual deployed site. Verify email/password auth and two-account isolation, storage API and offline sync. No legacy migrations should be applied to this project. No changes were made to unrelated Supabase projects.
