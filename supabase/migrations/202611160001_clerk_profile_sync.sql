begin;

alter table public.profiles
  add column clerk_updated_at_ms bigint,
  add column clerk_event_at_ms bigint;

create or replace function public.apply_clerk_profile_event(
  p_event_id text,
  p_event_type text,
  p_event_timestamp_ms bigint,
  p_clerk_user_id text,
  p_profile_id uuid,
  p_display_name text,
  p_avatar_url text,
  p_source_updated_at_ms bigint,
  p_deleted boolean
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  event_inserted integer;
  profile_changed integer;
  outcome text;
begin
  insert into public.webhook_events (
    provider,
    idempotency_key,
    event_type,
    metadata,
    status
  ) values (
    'clerk',
    p_event_id,
    p_event_type,
    jsonb_build_object('clerk_user_id', p_clerk_user_id),
    'processing'
  )
  on conflict (idempotency_key) do nothing;

  get diagnostics event_inserted = row_count;
  if event_inserted = 0 then
    return 'duplicate';
  end if;

  if p_deleted then
    update public.profiles
    set
      deleted_at = to_timestamp(p_event_timestamp_ms / 1000.0),
      clerk_event_at_ms = p_event_timestamp_ms,
      updated_at = now()
    where clerk_user_id = p_clerk_user_id
      and coalesce(clerk_event_at_ms, -1) <= p_event_timestamp_ms;

    get diagnostics profile_changed = row_count;
    outcome := case when profile_changed = 1 then 'deleted' else 'stale' end;
  else
    insert into public.profiles (
      id,
      clerk_user_id,
      display_name,
      avatar_url,
      clerk_updated_at_ms,
      clerk_event_at_ms
    ) values (
      p_profile_id,
      p_clerk_user_id,
      p_display_name,
      p_avatar_url,
      coalesce(p_source_updated_at_ms, p_event_timestamp_ms),
      p_event_timestamp_ms
    )
    on conflict (clerk_user_id) do update
    set
      display_name = excluded.display_name,
      avatar_url = excluded.avatar_url,
      clerk_updated_at_ms = excluded.clerk_updated_at_ms,
      clerk_event_at_ms = excluded.clerk_event_at_ms,
      updated_at = now()
    where public.profiles.deleted_at is null
      and coalesce(public.profiles.clerk_updated_at_ms, -1) <= excluded.clerk_updated_at_ms
      and coalesce(public.profiles.clerk_event_at_ms, -1) <= excluded.clerk_event_at_ms;

    get diagnostics profile_changed = row_count;
    outcome := case when profile_changed = 1 then 'upserted' else 'stale' end;
  end if;

  update public.webhook_events
  set
    status = 'processed',
    processed_at = now(),
    metadata = metadata || jsonb_build_object('outcome', outcome)
  where provider = 'clerk'
    and idempotency_key = p_event_id;

  return outcome;
end;
$$;

revoke all on function public.apply_clerk_profile_event(
  text, text, bigint, text, uuid, text, text, bigint, boolean
) from public, anon, authenticated;

grant execute on function public.apply_clerk_profile_event(
  text, text, bigint, text, uuid, text, text, bigint, boolean
) to service_role;

commit;
