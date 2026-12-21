-- Rocket Crew CRM Pilot: Zugriffsregeln über die Struktur (fk-Baum).
-- Grundsatz: ein Partner sieht nur sich und seinen Unterbaum. anon sieht nichts.

-- ---------- Hilfsfunktionen ----------
-- Alle security definer: laufen als Tabellenbesitzer, umgehen RLS auf members,
-- damit Policies auf members sich nicht selbst rekursiv aufrufen.

create function me() returns table(team_id uuid, id text)
language sql stable security definer set search_path = public as $$
  select m.team_id, m.id from members m where m.user_id = auth.uid() and m.aktiv;
$$;

-- ponytail: rekursive CTE pro Zeile, für Pilot-Teamgrößen (Dutzende) ok.
-- Bei großen Teams: Unterbaum einmal pro Abfrage als Menge holen.
create function in_tree(t uuid, target text) returns boolean
language sql stable security definer set search_path = public as $$
  with recursive tree(id) as (
    select m.id from me() m where m.team_id = t
    union  -- union statt union all: bricht bei fk-Zyklen ab
    select c.id from members c join tree on c.fk = tree.id where c.team_id = t
  )
  select exists (select 1 from tree where tree.id = target);
$$;

create function is_leader() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from members m
                 where m.user_id = auth.uid() and m.aktiv and m.role = 'leader');
$$;

-- Führungskraft-Kette (ich, meine fk, deren fk, ...) nur mit team_id, id, name.
create function members_chain() returns table(team_id uuid, id text, name text)
language sql stable security definer set search_path = public as $$
  with recursive chain(team_id, id, name, fk) as (
    select m.team_id, m.id, m.name, m.fk from members m
      join me() i on i.team_id = m.team_id and i.id = m.id
    union
    select p.team_id, p.id, p.name, p.fk from members p
      join chain c on p.team_id = c.team_id and p.id = c.fk
  )
  select chain.team_id, chain.id, chain.name from chain;
$$;

-- security_invoker: die View selbst hat keine Rechte über den Aufrufer hinaus,
-- nur die definer-Funktion liest members, und die gibt drei Spalten der Kette.
create view members_public with (security_invoker = true) as
  select * from members_chain();

-- ---------- Grundrechte ----------
revoke all on all tables in schema public from anon;
revoke all on members_public from anon;
grant select on members_public to authenticated;

-- termine.answers schreibt nur die RPC. Spaltenrechte statt Trigger:
-- wirkt für jeden Client-Schreibweg (insert, update, upsert), ohne Sonderfall-Logik.
revoke insert, update on termine from authenticated;
grant insert (team_id, id, von, an, data, notes, updated_at) on termine to authenticated;
grant update (team_id, id, von, an, data, notes, updated_at) on termine to authenticated;

-- ---------- teams ----------
create policy teams_read on teams for select to authenticated
  using (id = (select team_id from me()));
create policy teams_write on teams for update to authenticated
  using (id = (select team_id from me()) and is_leader())
  with check (id = (select team_id from me()) and is_leader());

-- ---------- members ----------
create policy members_read on members for select to authenticated
  using (in_tree(team_id, id));
create policy members_insert on members for insert to authenticated
  with check (is_leader() and team_id = (select team_id from me()) and in_tree(team_id, fk));
create policy members_update on members for update to authenticated
  using ((is_leader() and in_tree(team_id, id)) or user_id = auth.uid())
  with check ((is_leader() and in_tree(team_id, id) and (fk is null or in_tree(team_id, fk)))
              or user_id = auth.uid());
create policy members_delete on members for delete to authenticated
  using (is_leader() and in_tree(team_id, id));

-- Wer kein Leader ist, darf an der eigenen Zeile nur prefs ändern.
create function members_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') and not is_leader()
     and (to_jsonb(new) - 'prefs' - 'updated_at') is distinct from (to_jsonb(old) - 'prefs' - 'updated_at') then
    raise exception 'Nur prefs dürfen geändert werden' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger members_guard before update on members
  for each row execute function members_guard();

-- ---------- stufen ----------
create policy stufen_read on stufen for select to authenticated
  using (team_id = (select team_id from me()));
create policy stufen_write on stufen for all to authenticated
  using (team_id = (select team_id from me()) and is_leader())
  with check (team_id = (select team_id from me()) and is_leader());

-- ---------- Wochendaten: Führungskraft plant mit ----------
create policy entries_all on entries for all to authenticated
  using (in_tree(team_id, member)) with check (in_tree(team_id, member));
create policy plans_all on plans for all to authenticated
  using (in_tree(team_id, member)) with check (in_tree(team_id, member));
create policy month_plans_all on month_plans for all to authenticated
  using (in_tree(team_id, member)) with check (in_tree(team_id, member));
create policy reflections_all on reflections for all to authenticated
  using (in_tree(team_id, member)) with check (in_tree(team_id, member));
create policy urlaub_all on urlaub for all to authenticated
  using (in_tree(team_id, member)) with check (in_tree(team_id, member));

-- ---------- leads ----------
create policy leads_all on leads for all to authenticated
  using ((team_id, owner) in (select * from me())
         or (team_id, pt) in (select * from me())
         or (is_leader() and team_id = (select team_id from me())))
  with check ((team_id, owner) in (select * from me())
              or (team_id, pt) in (select * from me())
              or (is_leader() and team_id = (select team_id from me())));

-- Notizen folgen dem Lead: die Unterabfrage unterliegt selbst leads_all.
create policy lead_notes_all on lead_notes for all to authenticated
  using (exists (select 1 from leads l where l.team_id = lead_notes.team_id and l.id = lead_notes.lead))
  with check (exists (select 1 from leads l where l.team_id = lead_notes.team_id and l.id = lead_notes.lead));

-- ---------- tasks ----------
create policy tasks_all on tasks for all to authenticated
  using ((team_id, owner) in (select * from me()))
  with check ((team_id, owner) in (select * from me()));

-- ---------- termine ----------
create policy termine_read on termine for select to authenticated
  using ((team_id, von) in (select * from me())
         or exists (select 1 from me() m where m.team_id = termine.team_id and m.id = any(termine.an)));
create policy termine_insert on termine for insert to authenticated
  with check ((team_id, von) in (select * from me()));
create policy termine_update on termine for update to authenticated
  using ((team_id, von) in (select * from me()))
  with check ((team_id, von) in (select * from me()));
create policy termine_delete on termine for delete to authenticated
  using ((team_id, von) in (select * from me()));

-- Antwort des angemeldeten Mitglieds (Ersteller oder Eingeladener), atomar per jsonb_set.
create function termin_antwort(id text, antwort text) returns void
language plpgsql security definer set search_path = public as $$
declare m record;
begin
  if antwort not in ('ja', 'nein', 'offen', 'neu') then
    raise exception 'Ungültige Antwort' using errcode = '22023';
  end if;
  select * into m from me();
  if m.id is null then raise exception 'Kein aktives Mitglied' using errcode = '42501'; end if;
  update termine t
     set answers = jsonb_set(t.answers, '{r}', coalesce(t.answers->'r', '{}'::jsonb) || jsonb_build_object(m.id, antwort)),
         updated_at = now()
   where t.team_id = m.team_id and t.id = termin_antwort.id
     and (t.von = m.id or m.id = any(t.an));
  if not found then raise exception 'Termin nicht gefunden' using errcode = '42501'; end if;
end $$;

create function termin_gegenvorschlag(id text, d date, s int) returns void
language plpgsql security definer set search_path = public as $$
declare m record;
begin
  if d is null or s is null then
    raise exception 'Datum und Zeit fehlen' using errcode = '22023';
  end if;
  select * into m from me();
  if m.id is null then raise exception 'Kein aktives Mitglied' using errcode = '42501'; end if;
  update termine t
     set answers = jsonb_set(t.answers, '{vs}', coalesce(t.answers->'vs', '{}'::jsonb)
                             || jsonb_build_object(m.id, jsonb_build_object('d', d, 's', s))),
         updated_at = now()
   where t.team_id = m.team_id and t.id = termin_gegenvorschlag.id
     and (t.von = m.id or m.id = any(t.an));
  if not found then raise exception 'Termin nicht gefunden' using errcode = '42501'; end if;
end $$;

-- ---------- mindmaps ----------
create policy mindmaps_read on mindmaps for select to authenticated
  using (in_tree(team_id, member));
create policy mindmaps_insert on mindmaps for insert to authenticated
  with check ((team_id, member) in (select * from me()));
create policy mindmaps_update on mindmaps for update to authenticated
  using ((team_id, member) in (select * from me()))
  with check ((team_id, member) in (select * from me()));
create policy mindmaps_delete on mindmaps for delete to authenticated
  using ((team_id, member) in (select * from me()));

-- ---------- rechner ----------
create policy rechner_all on rechner for all to authenticated
  using ((team_id, member) in (select * from me()))
  with check ((team_id, member) in (select * from me()));

-- ---------- Funktionsrechte: nur authenticated ----------
revoke execute on function me(), in_tree(uuid, text), is_leader(), members_chain(),
  termin_antwort(text, text), termin_gegenvorschlag(text, date, int), members_guard()
  from public, anon;
grant execute on function me(), in_tree(uuid, text), is_leader(), members_chain(),
  termin_antwort(text, text), termin_gegenvorschlag(text, date, int)
  to authenticated;
