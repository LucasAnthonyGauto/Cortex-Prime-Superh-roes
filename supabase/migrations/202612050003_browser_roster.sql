begin;

alter table public.campaign_characters add column browser_slot smallint;
update public.campaign_characters set browser_slot = 1 where browser_sheet;
alter table public.campaign_characters add constraint campaign_character_slot_range check (
  (browser_sheet and browser_slot is not null and browser_slot between 1 and 10)
  or (not browser_sheet and browser_slot is null)
);

drop index public.campaign_browser_sheet_owner_idx;
create unique index campaign_browser_sheet_slot_idx
  on public.campaign_characters (owner_id, browser_slot) where browser_sheet;

create function public.save_browser_character_slot(p_slot integer, p_document jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  browser_user uuid := auth.uid();
begin
  if browser_user is null or auth.jwt()->>'is_anonymous' is distinct from 'true' then
    raise exception 'Only a browser session can write a browser character' using errcode = '42501';
  end if;
  if p_slot is null or p_slot not between 1 and 10 then
    raise exception 'Browser character slot must be between 1 and 10' using errcode = '22023';
  end if;
  if p_document is null or not p_document @> '{"schemaVersion":2}'::jsonb
    or octet_length(p_document::text) > 1048576 then
    raise exception 'Invalid character document' using errcode = '22023';
  end if;

  insert into public.campaign_members (user_id, role)
    values (browser_user, 'player')
    on conflict (user_id) do nothing;

  insert into public.campaign_characters (owner_id, document, browser_sheet, browser_slot)
    values (browser_user, p_document, true, p_slot)
    on conflict (owner_id, browser_slot) where browser_sheet
    do update set document = excluded.document;
end;
$$;

revoke all on function public.save_browser_character_slot(integer, jsonb) from public, anon, authenticated;
grant execute on function public.save_browser_character_slot(integer, jsonb) to authenticated;

-- Previously published clients keep saving the first character.
create or replace function public.save_browser_character(p_document jsonb) returns void
language sql security definer set search_path = '' as $$
  select public.save_browser_character_slot(1, p_document);
$$;

commit;
