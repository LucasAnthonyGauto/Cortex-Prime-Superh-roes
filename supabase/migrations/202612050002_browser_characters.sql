begin;

alter table public.campaign_characters add column browser_sheet boolean not null default false;
create unique index campaign_browser_sheet_owner_idx
  on public.campaign_characters (owner_id) where browser_sheet;

-- Browser sessions can only write through the single-sheet function below.
create policy "Browser sessions cannot insert directly" on public.campaign_characters
  as restrictive for insert to authenticated
  with check ((select auth.jwt()->>'is_anonymous') is distinct from 'true');

create policy "Browser sessions cannot update directly" on public.campaign_characters
  as restrictive for update to authenticated
  using ((select auth.jwt()->>'is_anonymous') is distinct from 'true')
  with check ((select auth.jwt()->>'is_anonymous') is distinct from 'true');

create function public.save_browser_character(p_document jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  browser_user uuid := auth.uid();
begin
  if browser_user is null or auth.jwt()->>'is_anonymous' is distinct from 'true' then
    raise exception 'Only a browser session can write a browser character' using errcode = '42501';
  end if;
  if p_document is null or not p_document @> '{"schemaVersion":2}'::jsonb
    or octet_length(p_document::text) > 1048576 then
    raise exception 'Invalid character document' using errcode = '22023';
  end if;

  insert into public.campaign_members (user_id, role)
    values (browser_user, 'player')
    on conflict (user_id) do nothing;

  insert into public.campaign_characters (owner_id, document, browser_sheet)
    values (browser_user, p_document, true)
    on conflict (owner_id) where browser_sheet
    do update set document = excluded.document;
end;
$$;

revoke all on function public.save_browser_character(jsonb) from public, anon, authenticated;
grant execute on function public.save_browser_character(jsonb) to authenticated;

commit;
