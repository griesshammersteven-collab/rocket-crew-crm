-- namensliste_dazu und mindmaps_keep (0013) über execute_sql. Eine Transaktion mit rollback, jede verletzte Annahme -> raise exception.
-- Team A: L (Gruppenleitung) -> P1 -> P2, G (Unter-Leiter) unter L, P3 unter G, V (viewer). Team B: X.
begin;
create temp table ids (k text primary key, uid uuid not null default gen_random_uuid());
insert into ids (k) values ('L'), ('P1'), ('P2'), ('G'), ('P3'), ('V'), ('X');
insert into auth.users (id, aud, role, email)
  select uid, 'authenticated', 'authenticated', '__test_' || lower(k) || '@example.invalid' from ids;
insert into teams (id, name) values ('00000000-0000-0000-0000-00000000aaaa', '__test A'), ('00000000-0000-0000-0000-00000000bbbb', '__test B');
insert into members (team_id, id, user_id, name, fk, role)
  select case k when 'X' then '00000000-0000-0000-0000-00000000bbbb' else '00000000-0000-0000-0000-00000000aaaa' end::uuid, k, uid, 'Name ' || k,
         case k when 'P1' then 'L' when 'P2' then 'P1' when 'G' then 'L' when 'P3' then 'G' end,
         case when k in ('L', 'G', 'X') then 'leader' when k = 'V' then 'viewer' else 'partner' end
  from ids order by array_position(array['L', 'P1', 'P2', 'G', 'P3', 'V', 'X'], k);
insert into mindmaps (team_id, member, cats, items) values ('00000000-0000-0000-0000-00000000aaaa', 'P1',
  '[{"k":"fam","t":"Familie"}]', '[{"id":"a1","cat":"fam","n":"Anna Alt","tel":"0911","nt":"Notiz","st":"idee"}]');

-- ===== Gesperrt für alle außer der Gruppenleitung, und nur im eigenen Team =====
create temp table versuche (k text, ziel text);
insert into versuche values ('P1', 'P2'), ('P1', 'P1'), ('P1', 'L'), ('G', 'P3'), ('V', 'P1'), ('X', 'P1'), ('L', 'L'), ('L', 'X'), ('L', 'V'), ('L', null), ('L', 'gibtsnicht');
grant select on versuche, ids to authenticated;
do $$ declare v record; got text;
begin
  for v in select * from versuche loop
    perform set_config('request.jwt.claims', json_build_object('sub', (select uid from ids where k = v.k), 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin perform namensliste_dazu(v.ziel, array['Eindringling']); got := 'offen';
    exception when insufficient_privilege then got := 'gesperrt'; end;
    reset role;
    if got <> 'gesperrt' then raise exception 'FAIL % trägt bei % ein', v.k, v.ziel; end if;
  end loop;
  if exists (select 1 from mindmaps where items::text like '%Eindringling%') then raise exception 'FAIL Eindringling gespeichert'; end if;
end $$;

-- ===== Die Gruppenleitung fügt hinzu, Vorhandenes bleibt unverändert =====
select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true) from ids where k = 'L';
set local role authenticated;
do $$ declare r jsonb; n int;
begin
  r := namensliste_dazu('P1', array['  Berta   Neu ', 'anna alt', 'BERTA NEU', '', null, repeat('x', 200)]);
  if jsonb_array_length(r->'items') <> 3 then raise exception 'FAIL Anzahl: %', r; end if;
  if r->'items'->0 <> '{"id":"a1","cat":"fam","n":"Anna Alt","tel":"0911","nt":"Notiz","st":"idee"}'::jsonb then raise exception 'FAIL Vorhandenes verändert: %', r->'items'->0; end if;
  if r->'items'->1->>'n' <> 'Berta Neu' or r->'items'->1->>'cat' <> 'wp' then raise exception 'FAIL neuer Eintrag: %', r->'items'->1; end if;
  if length(r->'items'->2->>'n') <> 80 then raise exception 'FAIL Länge nicht begrenzt'; end if;
  if r->'cats' <> '[{"k":"fam","t":"Familie"},{"k":"wp","t":"Aus dem Wochenplan"}]'::jsonb then raise exception 'FAIL Kreise: %', r->'cats'; end if;
  r := namensliste_dazu('P2', array['Erster Name']); -- P2 hatte noch keine Liste
  if jsonb_array_length(r->'cats') <> 7 or jsonb_array_length(r->'items') <> 1 then raise exception 'FAIL neue Liste: %', r; end if;
  begin perform namensliste_dazu('P1', '{}'); raise exception 'FAIL leere Liste angenommen'; exception when invalid_parameter_value then null; end;
  begin perform namensliste_dazu('P1', array_fill('x'::text, array[51])); raise exception 'FAIL 51 Namen angenommen'; exception when invalid_parameter_value then null; end;
  -- Direkt ändern oder löschen geht weiterhin nicht
  update mindmaps set items = '[]' where member = 'P1'; get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL L ändert die Liste von P1 direkt'; end if;
  delete from mindmaps where member = 'P1'; get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL L löscht die Liste von P1'; end if;
end $$;
reset role;

-- ===== Alter Tab des Partners löscht nichts, nach dem Laden gehört ihm der Eintrag =====
select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true) from ids where k = 'P1';
set local role authenticated;
do $$ declare i jsonb; c jsonb;
begin
  insert into mindmaps (team_id, member, cats, items) values ('00000000-0000-0000-0000-00000000aaaa', 'P1', '[{"k":"fam","t":"Familie"}]', '[{"id":"b2","cat":"fam","n":"Clara","st":"idee"}]')
    on conflict (team_id, member) do update set cats = excluded.cats, items = excluded.items;
  select items, cats into i, c from mindmaps where member = 'P1';
  if jsonb_array_length(i) <> 3 or i::text not like '%Berta Neu%' or i::text like '%Anna Alt%' then raise exception 'FAIL alter Tab: %', i; end if;
  if not c @> '[{"k":"wp"}]' then raise exception 'FAIL Kreis fehlt: %', c; end if;
  -- geladen: die App schreibt ohne vl zurück
  update mindmaps set items = (select jsonb_agg(x - 'vl') from jsonb_array_elements(items) x) where member = 'P1';
  select items into i from mindmaps where member = 'P1';
  if i::text like '%"vl"%' or jsonb_array_length(i) <> 3 then raise exception 'FAIL Bestätigung: %', i; end if;
  update mindmaps set items = '[]' where member = 'P1';
  select items into i from mindmaps where member = 'P1';
  if i <> '[]' then raise exception 'FAIL Partner kann nicht mehr löschen: %', i; end if;
end $$;
reset role;

select 'NAMEN-TEST GRÜN' as ergebnis;
rollback;
