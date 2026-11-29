-- Opt-in MFA: factor ownership is checked against Auth, never editable metadata.
-- Narrow definer lookup is necessary because auth.mfa_factors is not readable by clients.
create function nomados_private.mfa_session_allowed() returns boolean
language sql stable security definer set search_path='' as $$
 select (select auth.uid()) is not null and
 (coalesce((select auth.jwt())->>'aal','aal1')='aal2' or not exists(
  select 1 from auth.mfa_factors where user_id=(select auth.uid()) and status='verified'
 ));
$$;
revoke all on function nomados_private.mfa_session_allowed() from public,anon,authenticated;
grant usage on schema nomados_private to authenticated;
grant execute on function nomados_private.mfa_session_allowed() to authenticated;
create function public.nomados_mfa_session_allowed() returns boolean
language sql stable security invoker set search_path='' as $$
 select nomados_private.mfa_session_allowed();
$$;
revoke all on function public.nomados_mfa_session_allowed() from public,anon,authenticated;
grant execute on function public.nomados_mfa_session_allowed() to authenticated;
create policy require_opted_in_mfa on public.profiles as restrictive for all to authenticated using ((select nomados_private.mfa_session_allowed())) with check ((select nomados_private.mfa_session_allowed()));
create policy require_opted_in_mfa on public.trips as restrictive for all to authenticated using ((select nomados_private.mfa_session_allowed())) with check ((select nomados_private.mfa_session_allowed()));
create policy require_opted_in_mfa on public.schengen_stays as restrictive for all to authenticated using ((select nomados_private.mfa_session_allowed())) with check ((select nomados_private.mfa_session_allowed()));
create policy require_opted_in_mfa on public.expenses as restrictive for all to authenticated using ((select nomados_private.mfa_session_allowed())) with check ((select nomados_private.mfa_session_allowed()));
create policy require_opted_in_mfa on public.income_streams as restrictive for all to authenticated using ((select nomados_private.mfa_session_allowed())) with check ((select nomados_private.mfa_session_allowed()));
create policy require_opted_in_mfa on public.financial_goals as restrictive for all to authenticated using ((select nomados_private.mfa_session_allowed())) with check ((select nomados_private.mfa_session_allowed()));
create policy require_opted_in_mfa on public.tax_presence as restrictive for all to authenticated using ((select nomados_private.mfa_session_allowed())) with check ((select nomados_private.mfa_session_allowed()));
create policy require_opted_in_mfa on public.relocation_plans as restrictive for all to authenticated using ((select nomados_private.mfa_session_allowed())) with check ((select nomados_private.mfa_session_allowed()));
create policy require_opted_in_mfa on public.finance_settings as restrictive for all to authenticated using ((select nomados_private.mfa_session_allowed())) with check ((select nomados_private.mfa_session_allowed()));
create policy require_opted_in_mfa on public.vault_documents as restrictive for all to authenticated using ((select nomados_private.mfa_session_allowed())) with check ((select nomados_private.mfa_session_allowed()));
create policy require_opted_in_mfa on public.reminder_settings as restrictive for all to authenticated using ((select nomados_private.mfa_session_allowed())) with check ((select nomados_private.mfa_session_allowed()));
create policy require_opted_in_mfa on public.account_deletion_requests as restrictive for all to authenticated using ((select nomados_private.mfa_session_allowed())) with check ((select nomados_private.mfa_session_allowed()));
create policy nomados_mfa_objects on storage.objects as restrictive for all to authenticated
 using (bucket_id not in ('documents','receipts') or (select nomados_private.mfa_session_allowed()))
 with check (bucket_id not in ('documents','receipts') or (select nomados_private.mfa_session_allowed()));
