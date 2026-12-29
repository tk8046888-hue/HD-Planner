-- Run as database owner in a new Supabase project.
create table if not exists public.bloom_planners (
  owner_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  revision bigint not null default 1 check (revision > 0),
  payload text not null check (octet_length(payload) <= 8388608)
);
alter table public.bloom_planners enable row level security;
revoke all on public.bloom_planners from public, anon, authenticated;
grant select on public.bloom_planners to authenticated;
drop policy if exists read_own_planner on public.bloom_planners;
create policy read_own_planner on public.bloom_planners for select to authenticated
using (owner_id = (select auth.uid()));

-- Only this function can write. The caller must match the authenticated account.
create or replace function public.bloom_save(expected bigint, body text, account uuid)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := auth.uid();
  saved bigint;
begin
  if caller is null or caller is distinct from account then raise exception 'Authentication required'; end if;
  if expected = 0 then
    insert into public.bloom_planners(owner_id, payload) values(caller,body)
      on conflict (owner_id) do nothing returning revision into saved;
  else
    update public.bloom_planners set payload=body, revision=revision+1
      where owner_id=caller and revision=expected returning revision into saved;
  end if;
  return saved; -- null means the caller must resolve a conflict
end
$$;
revoke all on function public.bloom_save(bigint,text,uuid) from public, anon;
grant execute on function public.bloom_save(bigint,text,uuid) to authenticated;

