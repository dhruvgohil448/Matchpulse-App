create table if not exists public.match_records (
  public_id text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.tournament_records (
  id text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.app_meta (
  key text primary key,
  value text not null
);

create index if not exists match_records_updated_at on public.match_records(updated_at desc);
create index if not exists tournament_records_updated_at on public.tournament_records(updated_at desc);

alter table public.match_records enable row level security;
alter table public.tournament_records enable row level security;
alter table public.app_meta enable row level security;

revoke all on public.match_records from anon, authenticated;
revoke all on public.tournament_records from anon, authenticated;
revoke all on public.app_meta from anon, authenticated;
grant select, insert, update, delete on public.match_records to service_role;
grant select, insert, update, delete on public.tournament_records to service_role;
grant select, insert, update, delete on public.app_meta to service_role;

create or replace function public.save_matchpulse_state(p_matches jsonb, p_tournaments jsonb)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if jsonb_typeof(p_matches) <> 'array' or jsonb_typeof(p_tournaments) <> 'array' then
    raise exception 'invalid_matchpulse_state';
  end if;

  delete from public.match_records;
  delete from public.tournament_records;

  insert into public.match_records (public_id, payload, updated_at)
  select item->>'publicId', item, now()
  from jsonb_array_elements(p_matches) as match_item(item);

  insert into public.tournament_records (id, payload, updated_at)
  select item->>'id', item, now()
  from jsonb_array_elements(p_tournaments) as tournament_item(item);

  insert into public.app_meta (key, value)
  values ('initialized', '1')
  on conflict (key) do update set value = excluded.value;
end;
$$;

revoke all on function public.save_matchpulse_state(jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.save_matchpulse_state(jsonb, jsonb) to service_role;
