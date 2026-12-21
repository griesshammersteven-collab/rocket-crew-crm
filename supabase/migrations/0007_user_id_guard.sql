-- Rocket Crew CRM Pilot: user_id nur über service_role änderbar (R27).
-- Sonst könnte der Wurzel-Leader per REST eine Mitgliederzeile auf eine fremde auth-uuid zeigen lassen
-- und über die Edge Function member-admin (reset) deren Passwort setzen.
-- INSERT durch authenticated/anon: user_id wird null. UPDATE: user_id bleibt der alte Wert.
create or replace function members_guard() returns trigger
language plpgsql set search_path = public as $$
declare keep jsonb;
begin
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'INSERT' then
      new.user_id := null;
      return new;
    end if;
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
    new.user_id := old.user_id;
  end if;
  return new;
end $$;

drop trigger members_guard on members;
create trigger members_guard before insert or update on members
  for each row execute function members_guard();
