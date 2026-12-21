-- Rocket Crew CRM Pilot: Formatprüfung für IDs (R32) und RPC termin_neue_zeit (R28).

-- ---------- R32: zweite Verteidigungslinie gegen eingeschleuste IDs ----------
-- Alle IDs und Mitglieder-Verweise: ^[A-Za-z0-9_-]{1,80}$ (NULL erlaubt, wo die Spalte nullable ist).
create function ids_ok(a text[]) returns boolean
language sql immutable parallel safe set search_path = public as $$
  select not exists (select 1 from unnest(a) x where x is null or x !~ '^[A-Za-z0-9_-]{1,80}$');
$$;

do $$
declare c record;
begin
  for c in select * from (values
    ('members','id'),('members','fk'),
    ('stufen','id'),
    ('entries','member'),('plans','member'),('month_plans','member'),('reflections','member'),
    ('urlaub','member'),('mindmaps','member'),('rechner','member'),
    ('leads','id'),('leads','owner'),('leads','pt'),
    ('lead_notes','id'),('lead_notes','lead'),('lead_notes','by'),
    ('tasks','id'),('tasks','owner'),
    ('termine','id'),('termine','von')
  ) v(t, col) loop
    execute format('alter table %I add constraint %I check (%I ~ %L) not valid',
      c.t, 'chk_' || c.t || '_' || c.col, c.col, '^[A-Za-z0-9_-]{1,80}$');
    execute format('alter table %I validate constraint %I', c.t, 'chk_' || c.t || '_' || c.col);
  end loop;
end $$;

alter table termine add constraint chk_termine_an check (ids_ok(an)) not valid;
alter table termine validate constraint chk_termine_an;

alter table lead_notes add constraint chk_lead_notes_t
  check (t is null or t = '' or t ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$') not valid;
alter table lead_notes validate constraint chk_lead_notes_t;

-- ---------- R28: Ersteller setzt Terminantworten zurück ("neue Zeit") ----------
-- Alle Eingeladenen (außer dem Ersteller) auf 'offen', Gegenvorschläge leeren, atomar.
create function termin_neue_zeit(id text) returns void
language plpgsql security definer set search_path = public as $$
declare m record;
begin
  select * into m from me();
  if m.id is null then raise exception 'Kein aktives Mitglied' using errcode = '42501'; end if;
  update termine t
     set answers = jsonb_set(
           jsonb_set(t.answers, '{r}',
             coalesce((select jsonb_object_agg(k, 'offen') from unnest(t.an) k where k <> m.id), '{}'::jsonb)
             || coalesce((select jsonb_object_agg(key, value) from jsonb_each(t.answers->'r') where key = m.id), '{}'::jsonb)),
           '{vs}', '{}'::jsonb),
         updated_at = now()
   where t.team_id = m.team_id and t.id = termin_neue_zeit.id and t.von = m.id;
  if not found then raise exception 'Termin nicht gefunden' using errcode = '42501'; end if;
end $$;

revoke execute on function termin_neue_zeit(text), ids_ok(text[]) from public, anon;
grant execute on function termin_neue_zeit(text), ids_ok(text[]) to authenticated;
