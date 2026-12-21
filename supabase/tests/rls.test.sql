-- RLS-Test über execute_sql. Alles in einer Transaktion, am Ende rollback:
-- Testteam und Test-Logins verschwinden immer. Jede verletzte Annahme -> raise exception.
-- Struktur: L (leader) -> P1 -> P2 ; L -> P3 (Geschwister von P1) ; L -> G (Unter-Leader)
begin;

create temp table ids (k text primary key, uid uuid not null default gen_random_uuid());
insert into ids (k) values ('L'), ('P1'), ('P2'), ('P3'), ('G');
insert into auth.users (id, aud, role, email)
  select uid, 'authenticated', 'authenticated', '__test_' || lower(k) || '@example.invalid' from ids;

insert into teams (id, name) values ('00000000-0000-0000-0000-00000000aaaa', '__test team');
insert into members (team_id, id, user_id, name, fk, role)
  select '00000000-0000-0000-0000-00000000aaaa', k, uid, 'Name ' || k,
         case k when 'P1' then 'L' when 'P2' then 'P1' when 'P3' then 'L' when 'G' then 'L' end,
         case when k in ('L', 'G') then 'leader' else 'partner' end
  from ids order by k = 'L' desc, k;
update members set stufe = 'S2' where id = 'P2';  -- Leader hat stufe geändert, P2 hält noch S1
insert into entries (team_id, member, week) select '00000000-0000-0000-0000-00000000aaaa', k, 1 from ids where k <> 'G';
insert into tasks (team_id, id, owner, t) values
  ('00000000-0000-0000-0000-00000000aaaa', 't1', 'P1', 'Aufgabe P1'),
  ('00000000-0000-0000-0000-00000000aaaa', 't2', 'P2', 'Aufgabe P2');
insert into leads (team_id, id, owner) values ('00000000-0000-0000-0000-00000000aaaa', 'l1', 'P1');
insert into leads (team_id, id, owner, pt) values ('00000000-0000-0000-0000-00000000aaaa', 'l4', 'L', 'P1');
insert into leads (team_id, id, owner) values ('00000000-0000-0000-0000-00000000aaaa', 'l5', 'G');
insert into termine (team_id, id, von, an) values ('00000000-0000-0000-0000-00000000aaaa', 'tm1', 'P1', '{P2}');

-- ===== P1 =====
select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true) from ids where k = 'P1';
set local role authenticated;
do $$ declare got text;
begin
  select string_agg(member, ',' order by member) into got from entries;
  if got is distinct from 'P1,P2' then raise exception 'FAIL P1 entries: %', got; end if;

  begin
    insert into plans (team_id, member, week) values ('00000000-0000-0000-0000-00000000aaaa', 'P3', 1)
      on conflict (team_id, member, week) do update set data = excluded.data;
    raise exception 'FAIL P1 darf plans für P3 schreiben';
  exception when insufficient_privilege then null; end;

  insert into plans (team_id, member, week) values ('00000000-0000-0000-0000-00000000aaaa', 'P2', 1)
    on conflict (team_id, member, week) do update set data = excluded.data;

  select string_agg(id, ',' order by id) into got from members_public;
  if got is distinct from 'L,P1' then raise exception 'FAIL P1 members_public: %', got; end if;

  begin
    update termine set answers = '{"r":{"P1":"ja"}}';
    raise exception 'FAIL P1 schreibt answers direkt';
  exception when insufficient_privilege then null; end;
  perform termin_antwort('tm1', 'ja');

  begin
    insert into leads (team_id, id, owner, pt) values ('00000000-0000-0000-0000-00000000aaaa', 'l2', 'P3', 'P1')
      on conflict (team_id, id) do update set owner = excluded.owner, pt = excluded.pt;
    raise exception 'FAIL P1 legt Lead bei Geschwister P3 ab';
  exception when insufficient_privilege then null; end;

  -- pt-Partner speichert Lead der Führungskraft (0004)
  insert into leads (team_id, id, owner, pt, data) values ('00000000-0000-0000-0000-00000000aaaa', 'l4', 'L', 'P1', '{"s":1}')
    on conflict (team_id, id) do update set owner = excluded.owner, pt = excluded.pt, data = excluded.data;
  begin
    insert into leads (team_id, id, owner, pt) values ('00000000-0000-0000-0000-00000000aaaa', 'l4', 'P3', 'P1')
      on conflict (team_id, id) do update set owner = excluded.owner, pt = excluded.pt;
    raise exception 'FAIL pt-Partner verschiebt Lead zu Geschwister P3';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

-- ===== P2 =====
select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true) from ids where k = 'P2';
set local role authenticated;
do $$ declare got text; n int;
begin
  select string_agg(id, ',' order by id) into got from tasks;
  if got is distinct from 't2' then raise exception 'FAIL P2 tasks: %', got; end if;

  select count(*) into n from termine where id = 'tm1';
  if n <> 1 then raise exception 'FAIL P2 sieht Einladung nicht'; end if;
  perform termin_antwort('tm1', 'nein');
  perform termin_gegenvorschlag('tm1', '2027-01-05', 600);
  update termine set data = '{"x":1}' where id = 'tm1';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL P2 ändert fremden Termin'; end if;

  select count(*) into n from leads;
  if n <> 0 then raise exception 'FAIL P2 sieht Lead von P1'; end if;

  update members set prefs = '{"stil":"dunkel"}' where id = 'P2';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FAIL P2 darf eigene prefs nicht ändern'; end if;
  -- eigener Name ist änderbar (0004)
  update members set name = 'Neuer Name' where id = 'P2';
  select name into got from members where id = 'P2';
  if got <> 'Neuer Name' then raise exception 'FAIL P2 kann eigenen Namen nicht ändern: %', got; end if;
  -- eigenes Verdienstziel und Folge-Werte ja, stufe nein (0005)
  update members set verd = 5, folge_soll = 3, folge_ist = 2, stufe = 'S9' where id = 'P2';
  select verd || '/' || folge_soll || '/' || folge_ist || '/' || stufe into got from members where id = 'P2';
  if got is distinct from '5/3/2/S2' then raise exception 'FAIL P2 eigene Werte: %', got; end if;

  -- Upsert wie PostgREST: eigene Zeile, veraltete stufe, fk-Versuch -> nur prefs ändert sich
  insert into members (team_id, id, name, role, stufe, fk, prefs)
    values ('00000000-0000-0000-0000-00000000aaaa', 'P2', 'Name P2', 'leader', 'S1', 'L', '{"stil":"hell"}')
    on conflict (team_id, id) do update set name = excluded.name, role = excluded.role,
      stufe = excluded.stufe, fk = excluded.fk, prefs = excluded.prefs;
  select stufe || '/' || fk || '/' || role || '/' || (prefs->>'stil') into got from members where id = 'P2';
  if got is distinct from 'S2/P1/partner/hell' then raise exception 'FAIL P2 upsert eigene Zeile: %', got; end if;

  begin
    insert into teams (id, name, settings) values ('00000000-0000-0000-0000-00000000aaaa', '__test team', '{"x":1}')
      on conflict (id) do update set settings = excluded.settings;
    raise exception 'FAIL Partner darf teams upserten';
  exception when insufficient_privilege then null; end;
  update teams set settings = '{"p":1}';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL Partner ändert teams.settings'; end if;

  -- Partner: neues Mitglied per Upsert -> abgelehnt (0006)
  begin
    insert into members (team_id, id, name, role, fk) values ('00000000-0000-0000-0000-00000000aaaa', 'N2', 'Neu 2', 'partner', 'P2')
      on conflict (team_id, id) do update set name = excluded.name;
    raise exception 'FAIL Partner legt Mitglied an';
  exception when insufficient_privilege then null; end;
  -- Partner: neue eigene Zeilen per Upsert (0006)
  insert into entries (team_id, member, week, data) values ('00000000-0000-0000-0000-00000000aaaa', 'P2', 2, '{}')
    on conflict (team_id, member, week) do update set data = excluded.data;
  insert into tasks (team_id, id, owner, t) values ('00000000-0000-0000-0000-00000000aaaa', 't4', 'P2', 'neu')
    on conflict (team_id, id) do update set t = excluded.t;
  insert into mindmaps (team_id, member) values ('00000000-0000-0000-0000-00000000aaaa', 'P2')
    on conflict (team_id, member) do update set cats = excluded.cats;
  insert into rechner (team_id, member) values ('00000000-0000-0000-0000-00000000aaaa', 'P2')
    on conflict (team_id, member) do update set rows = excluded.rows;
end $$;
reset role;

-- ===== P3 =====
select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true) from ids where k = 'P3';
set local role authenticated;
do $$ declare got text; n int;
begin
  select string_agg(name, ',' order by name) into got from members_public;
  if got is distinct from 'Name L,Name P3' then raise exception 'FAIL P3 members_public: %', got; end if;
  select string_agg(id, ',' order by id) into got from members;
  if got is distinct from 'P3' then raise exception 'FAIL P3 members: %', got; end if;
  select count(*) into n from termine;
  if n <> 0 then raise exception 'FAIL P3 sieht fremden Termin'; end if;
  begin
    perform termin_antwort('tm1', 'ja');
    raise exception 'FAIL P3 antwortet auf fremden Termin';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

-- ===== L =====
select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true) from ids where k = 'L';
set local role authenticated;
do $$ declare got text; n int;
begin
  insert into plans (team_id, member, week, data) values ('00000000-0000-0000-0000-00000000aaaa', 'P2', 1, '{"a":1}')
    on conflict (team_id, member, week) do update set data = excluded.data;
  select string_agg(member, ',' order by member) into got from entries where week = 1;
  if got is distinct from 'L,P1,P2,P3' then raise exception 'FAIL L entries: %', got; end if;
  select count(*) into n from leads;
  if n <> 3 then raise exception 'FAIL L sieht Team-Leads nicht: %', n; end if;
  select count(*) into n from tasks;
  if n <> 0 then raise exception 'FAIL L sieht fremde tasks'; end if;
  update members set name = 'Neu P2' where id = 'P2';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FAIL L darf Partner nicht ändern'; end if;

  -- Wurzel-Leader (fk null) upsertet eigene Zeile
  insert into members (team_id, id, name, role, prefs)
    values ('00000000-0000-0000-0000-00000000aaaa', 'L', 'Name L', 'leader', '{"stil":"gold"}')
    on conflict (team_id, id) do update set name = excluded.name, role = excluded.role, prefs = excluded.prefs;
  select prefs->>'stil' into got from members where id = 'L';
  if got is distinct from 'gold' then raise exception 'FAIL L upsert eigene Zeile: %', got; end if;

  insert into teams (id, name, settings) values ('00000000-0000-0000-0000-00000000aaaa', '__test team', '{"x":1}')
    on conflict (id) do update set settings = excluded.settings;
  select settings->>'x' into got from teams;
  if got is distinct from '1' then raise exception 'FAIL L teams upsert: %', got; end if;

  insert into leads (team_id, id, owner) values ('00000000-0000-0000-0000-00000000aaaa', 'l3', 'P2')
    on conflict (team_id, id) do update set owner = excluded.owner;

  update teams set settings = '{"y":2}' where id = '00000000-0000-0000-0000-00000000aaaa';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FAIL L update teams.settings'; end if;

  -- Wurzel-Leader kann eigene Rolle nicht ändern
  update members set role = 'partner', aktiv = false where id = 'L';
  select role || '/' || aktiv into got from members where id = 'L';
  if got is distinct from 'leader/true' then raise exception 'FAIL L ändert eigene Struktur: %', got; end if;
  -- Wurzel-Leader darf eigene stufe und verd ändern (0005)
  update members set stufe = 'S5', verd = 9 where id = 'L';
  select stufe || '/' || verd into got from members where id = 'L';
  if got is distinct from 'S5/9' then raise exception 'FAIL L eigene stufe/verd: %', got; end if;

  -- Wurzel-Leader: neues Mitglied per Upsert (0006, R26)
  insert into members (team_id, id, name, role, fk) values ('00000000-0000-0000-0000-00000000aaaa', 'N1', 'Neu 1', 'partner', 'P1')
    on conflict (team_id, id) do update set name = excluded.name, fk = excluded.fk;
  select fk into got from members where id = 'N1';
  if got is distinct from 'P1' then raise exception 'FAIL L legt Mitglied per Upsert an: %', got; end if;
  -- neue Zeilen per Upsert in allen Datentabellen (0006)
  insert into entries (team_id, member, week, data) values ('00000000-0000-0000-0000-00000000aaaa', 'L', 2, '{}')
    on conflict (team_id, member, week) do update set data = excluded.data;
  insert into plans (team_id, member, week, data) values ('00000000-0000-0000-0000-00000000aaaa', 'P3', 2, '{}')
    on conflict (team_id, member, week) do update set data = excluded.data;
  insert into month_plans (team_id, member, month, data) values ('00000000-0000-0000-0000-00000000aaaa', 'P2', '2027-01', '{}')
    on conflict (team_id, member, month) do update set data = excluded.data;
  insert into reflections (team_id, member, week, text) values ('00000000-0000-0000-0000-00000000aaaa', 'P1', 2, 'gut')
    on conflict (team_id, member, week) do update set text = excluded.text;
  insert into urlaub (team_id, member, week) values ('00000000-0000-0000-0000-00000000aaaa', 'P3', 2)
    on conflict (team_id, member, week) do update set updated_at = excluded.updated_at;
  insert into stufen (team_id, id, name, ord) values ('00000000-0000-0000-0000-00000000aaaa', 's1', 'Stufe 1', 1)
    on conflict (team_id, id) do update set name = excluded.name;
  insert into lead_notes (team_id, id, lead, "by", x) values ('00000000-0000-0000-0000-00000000aaaa', 'n1', 'l3', 'L', 'Notiz')
    on conflict (team_id, id) do update set x = excluded.x;
  insert into tasks (team_id, id, owner, t) values ('00000000-0000-0000-0000-00000000aaaa', 't3', 'L', 'neu')
    on conflict (team_id, id) do update set t = excluded.t;
  insert into termine (team_id, id, von, an, data) values ('00000000-0000-0000-0000-00000000aaaa', 'tm2', 'L', '{P1}', '{}')
    on conflict (team_id, id) do update set an = excluded.an, data = excluded.data;
  insert into mindmaps (team_id, member) values ('00000000-0000-0000-0000-00000000aaaa', 'L')
    on conflict (team_id, member) do update set cats = excluded.cats;
  insert into rechner (team_id, member) values ('00000000-0000-0000-0000-00000000aaaa', 'L')
    on conflict (team_id, member) do update set rows = excluded.rows;
  select count(*) into n from (
    select 1 from entries where member = 'L' and week = 2 union all
    select 1 from plans where member = 'P3' and week = 2 union all
    select 1 from month_plans where member = 'P2' union all
    select 1 from reflections where member = 'P1' and week = 2 union all
    select 1 from urlaub where member = 'P3' and week = 2 union all
    select 1 from stufen where id = 's1' union all
    select 1 from lead_notes where id = 'n1' union all
    select 1 from tasks where id = 't3' union all
    select 1 from termine where id = 'tm2' union all
    select 1 from mindmaps where member = 'L' union all
    select 1 from rechner where member = 'L') x;
  if n <> 11 then raise exception 'FAIL L neue Zeilen per Upsert: %', n; end if;
end $$;
reset role;

-- ===== G: Unter-Leader darf sich nicht von der Kette lösen (0004) =====
select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true) from ids where k = 'G';
set local role authenticated;
do $$ declare got text; n int;
begin
  update members set fk = null, role = 'partner', aktiv = false, name = 'G neu' where id = 'G';
  select coalesce(fk, '-') || '/' || role || '/' || aktiv || '/' || name into got from members where id = 'G';
  if got is distinct from 'L/leader/true/G neu' then raise exception 'FAIL G löst sich von Kette: %', got; end if;
  insert into members (team_id, id, name, role, fk) values ('00000000-0000-0000-0000-00000000aaaa', 'G', 'G neu', 'partner', null)
    on conflict (team_id, id) do update set role = excluded.role, fk = excluded.fk;
  select coalesce(fk, '-') || '/' || role into got from members where id = 'G';
  if got is distinct from 'L/leader' then raise exception 'FAIL G upsert Struktur: %', got; end if;

  -- Unter-Leader (role leader, fk gesetzt) hat keine Team-Rechte (0005)
  update teams set settings = '{"g":1}';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL G ändert teams.settings'; end if;
  begin
    insert into stufen (team_id, id, name) values ('00000000-0000-0000-0000-00000000aaaa', 'sx', 'X');
    raise exception 'FAIL G schreibt stufen';
  exception when insufficient_privilege then null; end;
  select string_agg(id, ',' order by id) into got from leads;
  if got is distinct from 'l5' then raise exception 'FAIL G sieht Leads außerhalb eigener: %', got; end if;
end $$;
reset role;

-- ===== L: user_id nur über service_role (0007, R27) =====
-- echte, noch unverknüpfte auth-uuid (FK + unique user_id)
insert into auth.users (id, aud, role, email)
  values ('00000000-0000-0000-0000-0000000000ee', 'authenticated', 'authenticated', '__test_orphan@example.invalid');
select set_config('t.other', '00000000-0000-0000-0000-0000000000ee', true);
select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true) from ids where k = 'L';
set local role authenticated;
do $$ declare u uuid; before_u uuid;
begin
  select user_id into before_u from members where id = 'P2';
  update members set user_id = current_setting('t.other')::uuid where id = 'P2';
  select user_id into u from members where id = 'P2';
  if u is distinct from before_u then raise exception 'FAIL L ändert user_id per update'; end if;
  insert into members (team_id, id, name, role, fk, user_id)
    values ('00000000-0000-0000-0000-00000000aaaa', 'P2', 'x', 'partner', 'P1', current_setting('t.other')::uuid)
    on conflict (team_id, id) do update set user_id = excluded.user_id, name = excluded.name;
  select user_id into u from members where id = 'P2';
  if u is distinct from before_u then raise exception 'FAIL L ändert user_id per upsert'; end if;
  insert into members (team_id, id, name, role, fk, user_id)
    values ('00000000-0000-0000-0000-00000000aaaa', 'PX', 'neu', 'partner', 'L', current_setting('t.other')::uuid);
  select user_id into u from members where id = 'PX';
  if u is not null then raise exception 'FAIL L insert mit user_id: %', u; end if;
end $$;
reset role;

-- ===== anon =====
set local role anon;
do $$ begin
  begin
    perform 1 from entries;
    raise exception 'FAIL anon liest entries';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

-- ===== inaktiv: P3 sieht nichts mehr =====
update members set aktiv = false where id = 'P3' and team_id = '00000000-0000-0000-0000-00000000aaaa';
select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true) from ids where k = 'P3';
set local role authenticated;
do $$ declare n int;
begin
  select count(*) into n from entries;
  if n <> 0 then raise exception 'FAIL inaktiver P3 sieht entries'; end if;
end $$;
reset role;

-- Antworten stehen korrekt in answers (als postgres geprüft)
do $$ declare a jsonb;
begin
  select answers into a from termine where id = 'tm1' and team_id = '00000000-0000-0000-0000-00000000aaaa';
  if a->'r' is distinct from '{"P1":"ja","P2":"nein"}'::jsonb
     or a->'vs'->'P2' is distinct from '{"d":"2027-01-05","s":600}'::jsonb then
    raise exception 'FAIL answers: %', a;
  end if;
end $$;

select 'RLS-TEST GRÜN' as ergebnis;
rollback;
