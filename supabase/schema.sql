-- Run once in the Supabase SQL editor.
-- The app signs in anonymously and uses the anon key. Never put the service role key in the app.
-- Also turn on Authentication → Providers → Anonymous sign-ins.

-- Invite lookup. A joiner is not a member yet, so RLS would hide this code if it lived only in sync_records.
create table public.trips (
  id uuid primary key,
  invite_code text not null unique,
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now()
);

create table public.trip_members (
  trip_id uuid not null references public.trips (id) on delete cascade,
  user_id uuid not null references auth.users (id),
  display_name text not null,
  primary key (trip_id, user_id)
);

create index trip_members_user_id on public.trip_members (user_id);

create table public.sync_records (
  id uuid primary key,
  trip_id uuid not null references public.trips (id) on delete cascade,
  kind text not null,
  data jsonb not null,
  updated_at timestamptz not null,
  deleted boolean not null default false
);

create index sync_records_trip_updated on public.sync_records (trip_id, updated_at);

alter table public.trips enable row level security;
alter table public.trip_members enable row level security;
alter table public.sync_records enable row level security;

-- trips has no policies: the anon key cannot read invite codes. The functions below can.

-- Members of the trip can sync. Organizer-only vault text is the exception: only the
-- person who created the trip can read or write those rows, matching the on-phone vault screen.
create or replace function public.member_can_sync(target_trip uuid, kind text, data jsonb)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    exists (
      select 1 from public.trip_members m
      where m.trip_id = target_trip and m.user_id = auth.uid()
    )
    and (
      kind is distinct from 'vault_item'
      or coalesce(data->>'visibility', 'all') is distinct from 'organizer'
      or exists (
        select 1 from public.trips t
        where t.id = target_trip and t.created_by = auth.uid()
      )
    );
$$;

revoke all on function public.member_can_sync(uuid, text, jsonb) from public, anon;
grant execute on function public.member_can_sync(uuid, text, jsonb) to authenticated;

create policy trip_members_select_own
  on public.trip_members
  for select
  to authenticated
  using (user_id = auth.uid());

create policy sync_records_select_member
  on public.sync_records
  for select
  to authenticated
  using (public.member_can_sync(trip_id, kind, data));

create policy sync_records_insert_member
  on public.sync_records
  for insert
  to authenticated
  with check (public.member_can_sync(trip_id, kind, data));

create policy sync_records_update_member
  on public.sync_records
  for update
  to authenticated
  using (public.member_can_sync(trip_id, kind, data))
  with check (public.member_can_sync(trip_id, kind, data));

create or replace function public.create_trip(trip_id uuid, invite_code text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Sign in before creating a trip';
  end if;
  if invite_code !~ '^[A-Z0-9]{6}$' then
    raise exception 'Invite code must be 6 letters or digits';
  end if;
  insert into public.trips (id, invite_code, created_by)
  values (trip_id, invite_code, uid)
  on conflict (id) do nothing;
  insert into public.trip_members (trip_id, user_id, display_name)
  values (trip_id, uid, '')
  on conflict (trip_id, user_id) do nothing;
  return trip_id;
end;
$$;

create or replace function public.join_trip(code text, display_name text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  found uuid;
  clean_code text := upper(trim(code));
  clean_name text := trim(display_name);
begin
  if uid is null then
    raise exception 'Sign in before joining a trip';
  end if;
  if clean_code !~ '^[A-Z0-9]{6}$' then
    raise exception 'Use 6 letters or digits';
  end if;
  if char_length(clean_name) < 1 or char_length(clean_name) > 60 then
    raise exception 'Enter a name';
  end if;
  select id into found from public.trips where invite_code = clean_code;
  if found is null then
    raise exception 'That code is not on the server yet';
  end if;
  insert into public.trip_members (trip_id, user_id, display_name)
  values (found, uid, clean_name)
  on conflict (trip_id, user_id) do update set display_name = excluded.display_name;
  return found;
end;
$$;

revoke all on function public.create_trip(uuid, text) from public, anon;
revoke all on function public.join_trip(text, text) from public, anon;
grant execute on function public.create_trip(uuid, text) to authenticated;
grant execute on function public.join_trip(text, text) to authenticated;

grant select, insert, update on public.sync_records to authenticated;
grant select on public.trip_members to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'sync_records'
  ) then
    alter publication supabase_realtime add table public.sync_records;
  end if;
end $$;
