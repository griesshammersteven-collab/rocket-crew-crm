-- Rocket Crew CRM Pilot: Rollen schärfen (R21, R22).

-- R21: Leader ist nur der Wurzel-Leader des Teams (role leader und keine Führungskraft).
-- Unter-Leader behalten in_tree-Rechte für ihren Unterbaum, aber keine Team-Rechte.
create or replace function is_leader() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from members m
                 where m.user_id = auth.uid() and m.aktiv and m.role = 'leader' and m.fk is null);
$$;

-- R22: eigene Zeile: name, mail, prefs, verd, folge_soll, folge_ist für alle;
-- stufe, ziel_e nur für den Wurzel-Leader; fk, role, aktiv, team_id, user_id nie (still alter Wert).
create or replace function members_guard() returns trigger
language plpgsql set search_path = public as $$
declare keep jsonb;
begin
  if current_user in ('authenticated', 'anon') then
    if old.user_id = auth.uid() then
      keep := jsonb_build_object('prefs', new.prefs, 'name', new.name, 'mail', new.mail,
        'verd', new.verd, 'folge_soll', new.folge_soll, 'folge_ist', new.folge_ist,
        'updated_at', new.updated_at);
      if is_leader() then
        keep := keep || jsonb_build_object('stufe', new.stufe, 'ziel_e', new.ziel_e);
      end if;
      new := jsonb_populate_record(old, keep);
    elsif not is_leader() then
      new := jsonb_populate_record(old, jsonb_build_object('prefs', new.prefs, 'updated_at', new.updated_at));
    end if;
  end if;
  return new;
end $$;
