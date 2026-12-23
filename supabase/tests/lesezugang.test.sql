-- Lesezugang (0012) über execute_sql. Alles in einer Transaktion mit rollback, jede verletzte Annahme -> raise exception.
-- Team A: L (leader) -> P1 -> P2, V (viewer). Team B: fremdes Team mit X, darf V nie sehen.
begin;

create temp table ids (k text primary key, uid uuid not null default gen_random_uuid());
insert into ids (k) values ('L'), ('P1'), ('P2'), ('V'), ('X');
insert into auth.users (id, aud, role, email)
  select uid, 'authenticated', 'authenticated', '__test_' || lower(k) || '@example.invalid' from ids;
insert into teams (id, name) values ('00000000-0000-0000-0000-00000000aaaa', '__test A'), ('00000000-0000-0000-0000-00000000bbbb', '__test B');
insert into members (team_id, id, user_id, name, fk, role)
  select case k when 'X' then '00000000-0000-0000-0000-00000000bbbb' else '00000000-0000-0000-0000-00000000aaaa' end::uuid,
         k, uid, 'Name ' || k, case k when 'P1' then 'L' when 'P2' then 'P1' end,
         case k when 'L' then 'leader' when 'X' then 'leader' when 'V' then 'viewer' else 'partner' end
  from ids order by array_position(array['L', 'P1', 'P2', 'V', 'X'], k);

-- In jeder Tabelle eine Zeile für P2 (Team A) und eine für X (Team B)
create temp table wer as select * from (values ('00000000-0000-0000-0000-00000000aaaa'::uuid, 'P2'), ('00000000-0000-0000-0000-00000000bbbb'::uuid, 'X')) v(t, m);
insert into stufen (team_id, id, name) select t, 'S1', 'Stufe' from wer;
insert into entries (team_id, member, week) select t, m, 1 from wer;
insert into plans (team_id, member, week) select t, m, 1 from wer;
insert into month_plans (team_id, member, month) select t, m, '2026-12' from wer;
insert into reflections (team_id, member, week) select t, m, 1 from wer;
insert into urlaub (team_id, member, week) select t, m, 1 from wer;
insert into leads (team_id, id, owner) select t, 'l1', m from wer;
insert into lead_notes (team_id, id, lead) select t, 'n1', 'l1' from wer;
insert into mindmaps (team_id, member) select t, m from wer;
insert into tasks (team_id, id, owner) select t, 't1', m from wer;
insert into rechner (team_id, member) select t, m from wer;
insert into termine (team_id, id, von) select t, 'tm1', m from wer;

-- ===== V liest das ganze Team A, sonst nichts, und schreibt nirgends =====
select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true) from ids where k = 'V';
set local role authenticated;
do $$
declare t text; n int; col text; got text; stmt text;
begin
  if is_leader() then raise exception 'FAIL V gilt als Leitung'; end if;

  select string_agg(id, ',' order by id) into got from members;
  if got is distinct from 'L,P1,P2,V' then raise exception 'FAIL V members: %', got; end if;

  foreach t in array array['teams', 'stufen', 'entries', 'plans', 'month_plans', 'reflections', 'urlaub', 'leads', 'lead_notes', 'mindmaps'] loop
    col := case t when 'teams' then 'id' else 'team_id' end;
    execute format('select count(*) from %I', t) into n;
    if n <> 1 then raise exception 'FAIL V sieht in % % Zeilen statt 1', t, n; end if;
    execute format('select count(*) from %I where %I <> %L', t, col, '00000000-0000-0000-0000-00000000aaaa') into n;
    if n <> 0 then raise exception 'FAIL V sieht fremdes Team in %', t; end if;
  end loop;
  foreach t in array array['tasks', 'rechner', 'termine'] loop
    execute format('select count(*) from %I', t) into n;
    if n <> 0 then raise exception 'FAIL V sieht persönliche Daten in %', t; end if;
  end loop;

  -- Ändern und Löschen treffen keine einzige Zeile
  foreach t in array array['teams', 'members', 'stufen', 'entries', 'plans', 'month_plans', 'reflections', 'urlaub', 'leads', 'lead_notes', 'mindmaps', 'tasks', 'rechner', 'termine'] loop
    execute format('update %I set updated_at = now()', t);
    get diagnostics n = row_count;
    if n <> 0 then raise exception 'FAIL V ändert % Zeilen in %', n, t; end if;
    begin
      execute format('delete from %I', t);
      get diagnostics n = row_count;
      if n <> 0 then raise exception 'FAIL V löscht % Zeilen in %', n, t; end if;
    exception when insufficient_privilege then null; end;
  end loop;

  -- Einfügen scheitert, auch auf den eigenen Namen
  foreach stmt in array array[
    $q$insert into teams (id, name) values ('00000000-0000-0000-0000-00000000aaaa', 'gekapert') on conflict (id) do update set name = excluded.name$q$,
    $q$insert into members (team_id, id, name, fk, role) values ('00000000-0000-0000-0000-00000000aaaa', 'neu', 'Neu', 'L', 'partner')$q$,
    $q$insert into members (team_id, id, name, role) values ('00000000-0000-0000-0000-00000000aaaa', 'V', 'V', 'leader') on conflict (team_id, id) do update set role = excluded.role$q$,
    $q$insert into stufen (team_id, id, name) values ('00000000-0000-0000-0000-00000000aaaa', 'S9', 'x')$q$,
    $q$insert into entries (team_id, member, week) values ('00000000-0000-0000-0000-00000000aaaa', 'V', 2)$q$,
    $q$insert into entries (team_id, member, week, data) values ('00000000-0000-0000-0000-00000000aaaa', 'P2', 1, '{"ei":9}') on conflict (team_id, member, week) do update set data = excluded.data$q$,
    $q$insert into plans (team_id, member, week) values ('00000000-0000-0000-0000-00000000aaaa', 'V', 2)$q$,
    $q$insert into month_plans (team_id, member, month) values ('00000000-0000-0000-0000-00000000aaaa', 'V', '2027-01')$q$,
    $q$insert into reflections (team_id, member, week) values ('00000000-0000-0000-0000-00000000aaaa', 'V', 2)$q$,
    $q$insert into urlaub (team_id, member, week) values ('00000000-0000-0000-0000-00000000aaaa', 'V', 2)$q$,
    $q$insert into leads (team_id, id, owner) values ('00000000-0000-0000-0000-00000000aaaa', 'l9', 'V')$q$,
    $q$insert into lead_notes (team_id, id, lead) values ('00000000-0000-0000-0000-00000000aaaa', 'n9', 'l1')$q$,
    $q$insert into mindmaps (team_id, member) values ('00000000-0000-0000-0000-00000000aaaa', 'V')$q$,
    $q$insert into tasks (team_id, id, owner) values ('00000000-0000-0000-0000-00000000aaaa', 't9', 'V')$q$,
    $q$insert into rechner (team_id, member) values ('00000000-0000-0000-0000-00000000aaaa', 'V')$q$,
    $q$insert into termine (team_id, id, von) values ('00000000-0000-0000-0000-00000000aaaa', 'tm9', 'V')$q$
  ] loop
    begin
      execute stmt;
      got := 'offen';
    exception when insufficient_privilege then got := 'gesperrt'; end;
    if got <> 'gesperrt' then raise exception 'FAIL V darf: %', stmt; end if;
  end loop;

  begin
    perform termin_antwort('tm1', 'ja');
    got := 'offen';
  exception when insufficient_privilege then got := 'gesperrt'; end;
  if got <> 'gesperrt' then raise exception 'FAIL V beantwortet fremden Termin'; end if;
end $$;
reset role;

-- ===== Für alle anderen ändert sich nichts =====
select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true) from ids where k = 'L';
set local role authenticated;
do $$ declare got text; n int;
begin
  select string_agg(id, ',' order by id) into got from members;
  if got is distinct from 'L,P1,P2' then raise exception 'FAIL L members: %', got; end if; -- V taucht in der Struktur nicht auf
  update entries set data = '{"ei":5}' where member = 'P2';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FAIL L kann entries nicht mehr ändern'; end if;
  insert into plans (team_id, member, week) values ('00000000-0000-0000-0000-00000000aaaa', 'P1', 5);
  delete from plans where member = 'P1' and week = 5;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FAIL L kann plans nicht mehr löschen'; end if;
end $$;
reset role;

select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true) from ids where k = 'P1';
set local role authenticated;
do $$ declare got text; n int;
begin
  select string_agg(id, ',' order by id) into got from members;
  if got is distinct from 'P1,P2' then raise exception 'FAIL P1 members: %', got; end if;
  -- Ein Partner macht sich nicht selbst zum viewer: die Rolle bleibt still stehen
  update members set role = 'viewer', fk = null where id = 'P1';
  select role || ':' || fk into got from members where id = 'P1';
  if got is distinct from 'partner:L' then raise exception 'FAIL P1 ändert seine Rolle: %', got; end if;
  insert into tasks (team_id, id, owner) values ('00000000-0000-0000-0000-00000000aaaa', 't2', 'P1');
end $$;
reset role;

-- ===== Entzogen: aktiv = false sperrt sofort =====
update members set aktiv = false where id = 'V' and team_id = '00000000-0000-0000-0000-00000000aaaa';
select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true) from ids where k = 'V';
set local role authenticated;
do $$ declare n int;
begin
  select (select count(*) from members) + (select count(*) from entries) + (select count(*) from leads) + (select count(*) from teams) into n;
  if n <> 0 then raise exception 'FAIL entzogener V sieht noch % Zeilen', n; end if;
end $$;
reset role;

select 'LESEZUGANG-TEST GRÜN' as ergebnis;
rollback;
