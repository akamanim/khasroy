-- Existing accounts start with their regular outfit. The private table's
-- existing RLS and service-role grants apply to these columns as well.
alter table public.sky_accounts
  add column owned_skins smallint[] not null default '{}',
  add column skin smallint not null default 0,
  add constraint sky_accounts_owned_skins_check check (
    coalesce(array_ndims(owned_skins), 1) = 1
    and owned_skins <@ array[1,2,3,4]::smallint[]
    and cardinality(owned_skins) <= 4
  ),
  add constraint sky_accounts_skin_check check (
    skin = 0 or (skin = any(owned_skins)) is true
  );
