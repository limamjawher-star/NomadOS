-- Deletion REQUESTS only. No user or file deletion is performed here.
create table public.account_deletion_requests (
 user_id uuid primary key references auth.users(id) on delete cascade,
 requested_at timestamptz not null default now(),
 status text not null default 'pending' check(status in ('pending','reviewing'))
);
alter table public.account_deletion_requests enable row level security;
revoke all on public.account_deletion_requests from public,anon,authenticated;
grant select,delete on public.account_deletion_requests to authenticated;
grant insert(user_id) on public.account_deletion_requests to authenticated;
create policy deletion_read on public.account_deletion_requests for select to authenticated using ((select auth.uid())=user_id);
create policy deletion_request on public.account_deletion_requests for insert to authenticated with check ((select auth.uid())=user_id and status='pending');
create policy deletion_cancel on public.account_deletion_requests for delete to authenticated using ((select auth.uid())=user_id and status='pending');
