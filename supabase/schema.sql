-- Run once in the Supabase SQL editor before deploying. No browser access.
create table if not exists public.tripsplit_state (
  id text primary key check (id = 'main'),
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.tripsplit_state enable row level security;
revoke all on public.tripsplit_state from public, anon, authenticated;
grant select, insert, update on public.tripsplit_state to service_role;

-- The row lock taken by INSERT ... ON CONFLICT DO UPDATE makes this comparison
-- atomic across independent Vercel instances. Stale snapshots cannot overwrite.
create or replace function public.tripsplit_guard_revision()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if (new.data->>'_revision')::bigint is distinct from
       coalesce((old.data->>'_revision')::bigint, 0) + 1 then
      raise exception using errcode = 'PT409', message = 'TripSplit stale snapshot';
    end if;
  elsif (new.data->>'_revision')::bigint is distinct from 1::bigint then
    raise exception using errcode = 'PT409', message = 'TripSplit invalid initial revision';
  end if;
  return new;
end;
$$;
drop trigger if exists tripsplit_revision on public.tripsplit_state;
create trigger tripsplit_revision before update on public.tripsplit_state
for each row execute function public.tripsplit_guard_revision();
drop trigger if exists tripsplit_initial_revision on public.tripsplit_state;
create trigger tripsplit_initial_revision after insert on public.tripsplit_state
for each row execute function public.tripsplit_guard_revision();
