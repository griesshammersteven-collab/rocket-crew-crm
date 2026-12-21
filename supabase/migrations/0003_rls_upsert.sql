-- Rocket Crew CRM Pilot: RLS-Nachbesserung für Upserts (PostgREST = INSERT … ON CONFLICT DO UPDATE).
-- Postgres prüft die INSERT-Policy auch, wenn der Konflikt zum UPDATE wird.

-- members: jeder darf die eigene Zeile "einfügen" (praktisch nur als Upsert, die Zeile existiert schon).
-- Deckt auch den Wurzel-Leader ab (fk null).
create policy members_upsert_self on members for insert to authenticated
  with check ((team_id, id) in (select * from me()));

-- Nicht-Leader: alle Spalten außer prefs/updated_at bleiben stillschweigend beim alten Wert.
-- So blockiert ein veralteter Ganzzeilen-Upsert (z. B. alte stufe) die Warteschlange nicht,
-- und fk/team_id/role/aktiv/user_id sind für Partner unveränderlich.
create or replace function members_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') and not is_leader() then
    new := jsonb_populate_record(old, jsonb_build_object('prefs', new.prefs, 'updated_at', new.updated_at));
  end if;
  return new;
end $$;

-- teams: Upsert der Einstellungen durch den Leader des eigenen Teams.
create policy teams_insert on teams for insert to authenticated
  with check (id = (select team_id from me()) and is_leader());

-- leads: lesen wie bisher; schreiben nur, wenn owner in meinem Baum liegt.
drop policy leads_all on leads;
create policy leads_read on leads for select to authenticated
  using ((team_id, owner) in (select * from me())
         or (team_id, pt) in (select * from me())
         or (is_leader() and team_id = (select team_id from me())));
create policy leads_insert on leads for insert to authenticated
  with check (in_tree(team_id, owner)
              and ((team_id, owner) in (select * from me())
                   or (team_id, pt) in (select * from me())
                   or (is_leader() and team_id = (select team_id from me()))));
create policy leads_update on leads for update to authenticated
  using ((team_id, owner) in (select * from me())
         or (team_id, pt) in (select * from me())
         or (is_leader() and team_id = (select team_id from me())))
  with check (in_tree(team_id, owner)
              and ((team_id, owner) in (select * from me())
                   or (team_id, pt) in (select * from me())
                   or (is_leader() and team_id = (select team_id from me()))));
create policy leads_delete on leads for delete to authenticated
  using ((team_id, owner) in (select * from me())
         or (team_id, pt) in (select * from me())
         or (is_leader() and team_id = (select team_id from me())));

-- anon bekommt auch auf künftige Objekte in public keine Rechte.
alter default privileges for role postgres in schema public revoke all on tables from anon;
alter default privileges for role postgres in schema public revoke all on sequences from anon;
alter default privileges for role postgres in schema public revoke all on functions from anon;
