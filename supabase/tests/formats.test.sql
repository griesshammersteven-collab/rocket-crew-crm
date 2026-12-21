-- Test für 0008 (ID-Formate, termin_neue_zeit) über execute_sql. Alles in einer Transaktion, am Ende rollback.
begin;
create temp table ids (k text primary key, uid uuid not null default gen_random_uuid());
insert into ids (k) values ('L'), ('P1'), ('P2');
insert into auth.users (id, aud, role, email)
  select uid, 'authenticated', 'authenticated', '__test_' || lower(k) || '@example.invalid' from ids;
insert into teams (id, name) values ('00000000-0000-0000-0000-00000000cccc', '__test formats');
insert into members (team_id, id, user_id, name, fk, role)
  select '00000000-0000-0000-0000-00000000cccc', k, uid, 'Name ' || k,
         case k when 'L' then null else 'L' end, case k when 'L' then 'leader' else 'partner' end
  from ids order by k = 'L' desc, k;
insert into termine (team_id, id, von, an, answers) values
  ('00000000-0000-0000-0000-00000000cccc', 'tm1', 'L', '{P1,P2}',
   '{"r":{"L":"ja","P1":"ja","P2":"nein"},"vs":{"P2":{"d":"2027-01-05","s":600}}}');

-- Formate (als Besitzer: Constraints gelten für alle)
do $$ begin
  begin
    insert into tasks (team_id, id, owner, t) values ('00000000-0000-0000-0000-00000000cccc', 'x"><img src=x>', 'L', 'x');
    raise exception 'FAIL Task-ID mit HTML akzeptiert';
  exception when check_violation then null; end;
  begin
    insert into termine (team_id, id, von, an) values ('00000000-0000-0000-0000-00000000cccc', 'tm9', 'L', array['P1', 'a"b']);
    raise exception 'FAIL an-Element mit Anführungszeichen akzeptiert';
  exception when check_violation then null; end;
  begin
    insert into leads (team_id, id, owner) values ('00000000-0000-0000-0000-00000000cccc', repeat('a', 81), 'L');
    raise exception 'FAIL 81 Zeichen akzeptiert';
  exception when check_violation then null; end;
  insert into leads (team_id, id, owner) values ('00000000-0000-0000-0000-00000000cccc', 'l1', 'L');
  begin
    insert into lead_notes (team_id, id, lead, t) values ('00000000-0000-0000-0000-00000000cccc', 'n1', 'l1', '25:00');
    raise exception 'FAIL Uhrzeit 25:00 akzeptiert';
  exception when check_violation then null; end;
  insert into lead_notes (team_id, id, lead, t) values ('00000000-0000-0000-0000-00000000cccc', 'n2', 'l1', '09:30');
  insert into lead_notes (team_id, id, lead, t) values ('00000000-0000-0000-0000-00000000cccc', 'n3', 'l1', '');
  insert into lead_notes (team_id, id, lead) values ('00000000-0000-0000-0000-00000000cccc', 'n4', 'l1');
  insert into tasks (team_id, id, owner, t) values
    ('00000000-0000-0000-0000-00000000cccc', '3f2b8c1e-9d4a-4c1b-8e7f-0a1b2c3d4e5f', 'L', 'uuid-ID ok');
end $$;

-- Eingeladener ruft termin_neue_zeit -> abgelehnt
select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true) from ids where k = 'P1';
set local role authenticated;
do $$ begin
  begin
    perform termin_neue_zeit('tm1');
    raise exception 'FAIL Eingeladener setzt Termin zurück';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

-- Ersteller
select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true) from ids where k = 'L';
set local role authenticated;
do $$ begin perform termin_neue_zeit('tm1'); end $$;
reset role;
do $$ declare a jsonb;
begin
  select answers into a from termine where id = 'tm1';
  if a->'r' is distinct from '{"L":"ja","P1":"offen","P2":"offen"}'::jsonb or a->'vs' is distinct from '{}'::jsonb then
    raise exception 'FAIL neue Zeit: %', a;
  end if;
end $$;

-- anon darf nicht
set local role anon;
do $$ begin
  begin perform termin_neue_zeit('tm1'); raise exception 'FAIL anon';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
select 'FORMATS-TEST GRÜN' as ergebnis;
rollback;
