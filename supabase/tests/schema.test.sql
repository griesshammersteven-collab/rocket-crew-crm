-- Wirft eine Exception, wenn eine erwartete Tabelle/Spalte fehlt oder RLS aus ist.
do $$
declare
  exp jsonb := '{
    "teams":["id","name","settings","updated_at"],
    "members":["team_id","id","user_id","name","mail","stufe","fk","role","aktiv","seit","ziel_e","verd","folge_soll","folge_ist","prefs","updated_at"],
    "stufen":["team_id","id","ord","name","ziel","eur","erf","dif","updated_at"],
    "entries":["team_id","member","week","data","updated_at"],
    "plans":["team_id","member","week","data","updated_at"],
    "month_plans":["team_id","member","month","data","updated_at"],
    "reflections":["team_id","member","week","text","updated_at"],
    "urlaub":["team_id","member","week","updated_at"],
    "leads":["team_id","id","owner","pt","data","updated_at"],
    "lead_notes":["team_id","id","lead","by","d","t","x","updated_at"],
    "tasks":["team_id","id","owner","t","d","done","updated_at"],
    "termine":["team_id","id","von","an","data","notes","answers","updated_at"],
    "mindmaps":["team_id","member","cats","items","updated_at"],
    "rechner":["team_id","member","rows","updated_at"]
  }';
  t text; c text; missing text := '';
begin
  for t in select jsonb_object_keys(exp) loop
    for c in select jsonb_array_elements_text(exp->t) loop
      if not exists (select 1 from information_schema.columns
                     where table_schema='public' and table_name=t and column_name=c) then
        missing := missing || t || '.' || c || ' ';
      end if;
    end loop;
    if not exists (select 1 from pg_class k join pg_namespace n on n.oid=k.relnamespace
                   where n.nspname='public' and k.relname=t and k.relrowsecurity) then
      missing := missing || t || '(RLS aus) ';
    end if;
  end loop;
  if missing <> '' then raise exception 'Schema unvollständig: %', missing; end if;
  raise notice 'Schema OK';
end $$;
