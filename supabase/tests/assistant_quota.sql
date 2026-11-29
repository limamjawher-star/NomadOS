\set ON_ERROR_STOP on
begin;
set local role authenticated;
do $$ begin
 begin perform public.reserve_ai_request('00000000-0000-4000-8000-000000000001'); raise exception 'client quota access'; exception when insufficient_privilege then null; end;
 begin perform 1 from public.ai_request_counters; raise exception 'client counter access'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role anon;
do $$ begin
 begin perform public.reserve_ai_request('00000000-0000-4000-8000-000000000001'); raise exception 'anonymous quota access'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role service_role;
do $$ declare u uuid:='00000000-0000-4000-8000-000000000001'; begin
 if public.reserve_ai_request(null) then raise exception 'null identity'; end if;
 for i in 1..3 loop if not public.reserve_ai_request(u) then raise exception 'valid reservation denied'; end if; end loop;
 if public.reserve_ai_request(u) then raise exception 'daily limit exceeded'; end if;
 if (select requests from public.ai_request_counters where scope='global')<>3 then raise exception 'wrong global usage'; end if;
 if not public.reserve_ai_request('00000000-0000-4000-8000-000000000002') then raise exception 'independent user denied'; end if;
 update public.ai_request_counters set requests=100 where scope='global';
 if public.reserve_ai_request('00000000-0000-4000-8000-000000000003') then raise exception 'monthly limit exceeded'; end if;
end $$;
rollback;
