-- Test für 0011 (anonymize_leads bei offenen Leads) über execute_sql. Alles in einer Transaktion, am Ende rollback.
begin;
create temp table ids (uid uuid default gen_random_uuid());
insert into ids default values;
insert into auth.users (id, aud, role, email)
  select uid, 'authenticated', 'authenticated', '__test_offen@example.invalid' from ids;
insert into teams (id, name) values ('00000000-0000-0000-0000-00000000dddd', '__test offen');
insert into members (team_id, id, user_id, name, fk, role)
  select '00000000-0000-0000-0000-00000000dddd', 'L', uid, 'Name L', null, 'leader' from ids;

create function pg_temp.lead(i text, st text, tage int, extra jsonb default '{}') returns void language sql as $$
  insert into leads (team_id, id, owner, data, updated_at) values ('00000000-0000-0000-0000-00000000dddd', i, 'L',
    jsonb_build_object('st', st, 'vn', 'Name', 'hist', jsonb_build_array(jsonb_build_object('st', st, 'd', (current_date - tage)::text))) || extra,
    now() - make_interval(days => tage)) $$;
select pg_temp.lead('alt1', 'anfrage', 210), pg_temp.lead('alt2', 'vorqualifiziert', 210), pg_temp.lead('alt3', 'termin', 210),
       pg_temp.lead('alt4', 'beratung', 210), pg_temp.lead('alt5', 'entscheidung', 210), pg_temp.lead('alt6', 'verloren', 210),
       pg_temp.lead('neu', 'anfrage', 30), pg_temp.lead('won', 'gewonnen', 210),
       pg_temp.lead('ack', 'anfrage', 210, jsonb_build_object('ack', (current_date - 5)::text)),
       pg_temp.lead('td', 'termin', 210, jsonb_build_object('td', (current_date + 5)::text)),
       pg_temp.lead('note', 'beratung', 210), pg_temp.lead('altnote', 'beratung', 400),
       pg_temp.lead('badack', 'anfrage', 210, '{"ack":"quatsch","td":"2025-13-45"}'), pg_temp.lead('knapp', 'anfrage', 170);
-- ohne Phase und Verlauf zählt updated_at
insert into leads (team_id, id, owner, data, updated_at) values
  ('00000000-0000-0000-0000-00000000dddd', 'leeralt', 'L', '{"vn":"Name"}', now() - interval '7 months'),
  ('00000000-0000-0000-0000-00000000dddd', 'leerneu', 'L', '{"vn":"Name"}', now() - interval '1 day');
insert into lead_notes (team_id, id, lead, d, x) values
  ('00000000-0000-0000-0000-00000000dddd', 'n1', 'note', current_date - 5, 'x'),
  ('00000000-0000-0000-0000-00000000dddd', 'n2', 'altnote', current_date - 300, 'x');
select anonymize_leads();
do $$ declare k text;
begin
  foreach k in array array['alt1','alt2','alt3','alt4','alt5','alt6','altnote','badack','leeralt'] loop
    if (select data->>'vn' from leads where team_id = '00000000-0000-0000-0000-00000000dddd' and id = k) is not null then raise exception 'FAIL % nicht anonymisiert', k; end if;
  end loop;
  foreach k in array array['neu','won','ack','td','note','knapp','leerneu'] loop
    if (select data->>'vn' from leads where team_id = '00000000-0000-0000-0000-00000000dddd' and id = k) is distinct from 'Name' then raise exception 'FAIL % zu Unrecht anonymisiert', k; end if;
  end loop;
  if exists (select 1 from lead_notes where team_id = '00000000-0000-0000-0000-00000000dddd' and id = 'n2') then raise exception 'FAIL alte Notiz nicht gelöscht'; end if;
  if not exists (select 1 from lead_notes where team_id = '00000000-0000-0000-0000-00000000dddd' and id = 'n1') then raise exception 'FAIL frische Notiz gelöscht'; end if;
  if anonymize_leads() <> 0 then raise exception 'FAIL zweiter Lauf änderte etwas'; end if;
end $$;
select 'OFFENE-LEADS-TEST GRÜN' as ergebnis;
rollback;
