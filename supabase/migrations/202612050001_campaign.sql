begin;

create table public.campaign_members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null check (role in ('player', 'admin'))
);

create table public.campaign_characters (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.campaign_members (user_id),
  document jsonb not null check (
    jsonb_typeof(document) = 'object'
    and document ? 'schemaVersion'
    and document->>'schemaVersion' = '2'
    and octet_length(document::text) <= 1048576
  ),
  name text generated always as (document->>'name') stored,
  player_name text generated always as (document->>'playerName') stored,
  revision integer not null default 0 check (revision >= 0),
  updated_at timestamptz not null default now()
);

create index campaign_characters_owner_idx on public.campaign_characters (owner_id);

alter table public.campaign_members enable row level security;
alter table public.campaign_characters enable row level security;
revoke all on public.campaign_members, public.campaign_characters from public, anon, authenticated;
grant select on public.campaign_members, public.campaign_characters to authenticated;
grant insert (document), update (document, revision) on public.campaign_characters to authenticated;

create policy "Read own membership" on public.campaign_members for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Members read own characters and admins read all" on public.campaign_characters for select to authenticated
  using (exists (
    select from public.campaign_members m
    where m.user_id = (select auth.uid())
      and (m.user_id = campaign_characters.owner_id or m.role = 'admin')
  ));

create policy "Members create their own characters" on public.campaign_characters for insert to authenticated
  with check (
    owner_id = (select auth.uid()) and exists (
      select from public.campaign_members m where m.user_id = (select auth.uid())
    )
  );

create policy "Members update only their own characters" on public.campaign_characters for update to authenticated
  using (
    owner_id = (select auth.uid()) and exists (
      select from public.campaign_members m where m.user_id = (select auth.uid())
    )
  )
  with check (owner_id = (select auth.uid()));

create function public.mark_campaign_character_update() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.revision := old.revision + 1;
  new.updated_at := now();
  return new;
end;
$$;

create trigger campaign_character_updated before update on public.campaign_characters
  for each row execute function public.mark_campaign_character_update();

commit;
