-- Test für 0009 (ping, anonymize_leads) über execute_sql. Alles in einer Transaktion, am Ende rollback.
begin;
create temp table ids (uid uuid default gen_random_uuid());
insert into ids default values;
insert into auth.users (id, aud, role, email)
  select uid, 'authenticated', 'authenticated', '__test_jobs@example.invalid' from ids;
insert into teams (id, name) values ('00000000-0000-0000-0000-00000000dddd', '__test jobs');
insert into members (team_id, id, user_id, name, fk, role)
  select '00000000-0000-0000-0000-00000000dddd', 'L', uid, 'Name L', null, 'leader' from ids;

insert into leads (team_id, id, owner, data, updated_at) values
  ('00000000-0000-0000-0000-00000000dddd', 'alt', 'L',
   json_build_object('st','verloren','q','Empfehlung','vn','Max','nn','Muster','tel','1','mail','a@b.de','plz','95460','nt','geheim','anl',5,
     'hist', json_build_array(json_build_object('st','anfrage','d',(current_date - 400)::text), json_build_object('st','verloren','d',(current_date - 210)::text)))::jsonb,
   now() - interval '7 months'),
  ('00000000-0000-0000-0000-00000000dddd', 'neu', 'L',
   json_build_object('st','verloren','q','Empfehlung','vn','Eva','nn','Neu','hist', json_build_array(json_build_object('st','verloren','d',(current_date - 1)::text)))::jsonb,
   now() - interval '1 day'),
  ('00000000-0000-0000-0000-00000000dddd', 'won', 'L',
   json_build_object('st','gewonnen','q','Empfehlung','vn','Gina','nn','Gewinn','hist', json_build_array(json_build_object('st','gewonnen','d',(current_date - 300)::text)))::jsonb,
   now() - interval '10 months');
-- kaputte/fehlende hist-Daten, andere Stufen
insert into leads (team_id, id, owner, data, updated_at) values
  ('00000000-0000-0000-0000-00000000dddd', 'bad1', 'L', '{"st":"verloren","q":"A","vn":"B1","hist":[{"st":"x","d":"2025-13-45"}]}', now() - interval '7 months'),
  ('00000000-0000-0000-0000-00000000dddd', 'bad2', 'L', '{"st":"verloren","q":"A","vn":"B2","hist":[{"d":"2025-01-01garbage"},"text",null]}', now() - interval '7 months'),
  ('00000000-0000-0000-0000-00000000dddd', 'bad3', 'L', '{"st":"verloren","q":"A","vn":"B3","anon":"kaputt","hist":"kein array"}', now() - interval '7 months'),
  ('00000000-0000-0000-0000-00000000dddd', 'ner', 'L', '{"st":"nerreicht","q":"A","vn":"N"}', now() - interval '7 months'),
  ('00000000-0000-0000-0000-00000000dddd', 'nos', 'L', '{"st":"noshow","q":"A","vn":"S","hist":[]}', now() - interval '7 months'),
  ('00000000-0000-0000-0000-00000000dddd', 'badneu', 'L', '{"st":"verloren","q":"A","vn":"BN","hist":[{"d":"2025-13-45"}]}', now() - interval '1 day');
insert into lead_notes (team_id, id, lead, x) values
  ('00000000-0000-0000-0000-00000000dddd', 'n1', 'alt', 'x'),
  ('00000000-0000-0000-0000-00000000dddd', 'n2', 'neu', 'y'),
  ('00000000-0000-0000-0000-00000000dddd', 'n3', 'won', 'z'),
  ('00000000-0000-0000-0000-00000000dddd', 'n4', 'bad1', 'x');

select anonymize_leads();

do $$ declare k text; n int;
begin
  foreach k in array array['bad1','bad2','bad3','ner','nos'] loop
    if (select data->>'vn' from leads where id = k and team_id = '00000000-0000-0000-0000-00000000dddd') is not null
       or (select data->>'q' from leads where id = k and team_id = '00000000-0000-0000-0000-00000000dddd') <> 'A'
       or (select data->>'anon' from leads where id = k and team_id = '00000000-0000-0000-0000-00000000dddd') <> 'true'
    then raise exception 'FAIL % nicht anonymisiert', k; end if;
  end loop;
  if (select data->>'vn' from leads where id = 'badneu' and team_id = '00000000-0000-0000-0000-00000000dddd') <> 'BN' then
    raise exception 'FAIL badneu (updated_at gestern) anonymisiert'; end if;
  if exists (select 1 from lead_notes where lead = 'bad1' and team_id = '00000000-0000-0000-0000-00000000dddd') then raise exception 'FAIL Notiz bad1'; end if;
  -- Idempotenz: zweiter Lauf ändert nichts
  n := anonymize_leads();
  if n <> 0 then raise exception 'FAIL zweiter Lauf änderte % Zeilen', n; end if;
end $$;

do $$ declare d jsonb;
begin
  select data into d from leads where id = 'alt';
  if d->>'vn' is not null or d->>'nn' is not null or d->>'tel' is not null or d->>'mail' is not null
     or d->>'plz' is not null or d->>'nt' is not null then raise exception 'FAIL alt nicht anonymisiert: %', d; end if;
  if d->>'q' is distinct from 'Empfehlung' or d->>'st' is distinct from 'verloren' or (d->>'anon')::boolean is not true
     or (d->>'anl') is distinct from '5' or jsonb_array_length(d->'hist') <> 2 then raise exception 'FAIL alt Rest: %', d; end if;
  if exists (select 1 from lead_notes where lead = 'alt') then raise exception 'FAIL Notizen alt nicht gelöscht'; end if;
  select data into d from leads where id = 'neu';
  if d->>'vn' is distinct from 'Eva' or d ? 'anon' or not exists (select 1 from lead_notes where lead = 'neu') then raise exception 'FAIL neu verändert: %', d; end if;
  select data into d from leads where id = 'won';
  if d->>'vn' is distinct from 'Gina' or d ? 'anon' or not exists (select 1 from lead_notes where lead = 'won') then raise exception 'FAIL won verändert: %', d; end if;
end $$;

-- anon: ping ja, anonymize_leads nein
set local role anon;
do $$ begin
  if ping() <> 1 then raise exception 'FAIL ping'; end if;
  begin perform anonymize_leads(); raise exception 'FAIL anon darf anonymize_leads';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role authenticated;
do $$ begin
  begin perform anonymize_leads(); raise exception 'FAIL authenticated darf anonymize_leads';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
  if not exists (select 1 from cron.job where jobname = 'anonymize_leads' and schedule = '0 3 * * *') then raise exception 'FAIL cron-Job fehlt'; end if;
end $$;
select 'JOBS-TEST GRÜN' as ergebnis;
rollback;
