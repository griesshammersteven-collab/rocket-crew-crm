-- Rocket Crew CRM Pilot: RLS-Nachbesserung 2.

-- A) leads: pt-Partner darf Leads seiner Führungskraft-Kette (owner upline) speichern.
--    Geschwister-Listen bleiben geschützt.
drop policy leads_insert on leads;
drop policy leads_update on leads;
create policy leads_insert on leads for insert to authenticated
  with check ((in_tree(team_id, owner)
               and ((team_id, owner) in (select * from me())
                    or (team_id, pt) in (select * from me())
                    or (is_leader() and team_id = (select team_id from me()))))
              or ((team_id, pt) in (select * from me())
                  and (team_id, owner) in (select c.team_id, c.id from members_chain() c)));
create policy leads_update on leads for update to authenticated
  using ((team_id, owner) in (select * from me())
         or (team_id, pt) in (select * from me())
         or (is_leader() and team_id = (select team_id from me())))
  with check ((in_tree(team_id, owner)
               and ((team_id, owner) in (select * from me())
                    or (team_id, pt) in (select * from me())
                    or (is_leader() and team_id = (select team_id from me()))))
              or ((team_id, pt) in (select * from me())
                  and (team_id, owner) in (select c.team_id, c.id from members_chain() c)));

-- B) Eigene Zeile (auch Leader): nur prefs, name, mail, updated_at änderbar.
--    Struktur (fk, role, aktiv, …) ändert nur die Führungskraft an Zeilen in ihrem Baum.
create or replace function members_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') then
    if old.user_id = auth.uid() then
      new := jsonb_populate_record(old, jsonb_build_object(
        'prefs', new.prefs, 'name', new.name, 'mail', new.mail, 'updated_at', new.updated_at));
    elsif not is_leader() then
      new := jsonb_populate_record(old, jsonb_build_object('prefs', new.prefs, 'updated_at', new.updated_at));
    end if;
  end if;
  return new;
end $$;
