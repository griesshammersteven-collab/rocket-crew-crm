-- Rocket Crew CRM Pilot: Die Gruppenleitung trägt im Wochenplan eines Partners neue Namen ein.
-- Nur hinzufügen: ändern und löschen kann in einer Namensliste weiter nur die Person selbst (RLS auf mindmaps bleibt).

create function namensliste_dazu(p_member text, p_names text[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m record; r mindmaps%rowtype; n text;
begin
  select * into m from me();
  if m.id is null or not is_leader() or p_member is null or p_member = m.id or not in_tree(m.team_id, p_member) then
    raise exception 'Neue Namen kann hier nur die Gruppenleitung eintragen' using errcode = '42501';
  end if;
  if coalesce(cardinality(p_names), 0) not between 1 and 50 then
    raise exception 'Bitte 1 bis 50 Namen' using errcode = '22023';
  end if;

  -- Noch keine Liste: dieselben Kreise wie MMC in src/app.js
  insert into mindmaps (team_id, member, cats) values (m.team_id, p_member,
    '[{"k":"fam","t":"Familie"},{"k":"fre","t":"Freunde"},{"k":"ver","t":"Verein und Hobby"},{"k":"arb","t":"Arbeit und früher"},{"k":"nach","t":"Nachbarn"},{"k":"ide","t":"Ideen"}]')
    on conflict (team_id, member) do nothing;
  select * into r from mindmaps where team_id = m.team_id and member = p_member for update;

  foreach n in array p_names loop
    n := left(btrim(regexp_replace(coalesce(n, ''), '\s+', ' ', 'g')), 80);
    continue when n = '' or exists (select 1 from jsonb_array_elements(r.items) i where lower(i->>'n') = lower(n) and i->>'cat' <> 'ide');
    -- vl: von der Leitung, vom Partner noch nicht geladen (siehe mindmaps_keep)
    r.items := r.items || jsonb_build_object('id', gen_random_uuid()::text, 'cat', 'wp', 'n', n, 'tel', '', 'nt', '', 'st', 'idee', 'vl', true);
    if not r.cats @> '[{"k":"wp"}]' then r.cats := r.cats || '[{"k":"wp","t":"Aus dem Wochenplan"}]'::jsonb; end if;
  end loop;

  update mindmaps set items = r.items, cats = r.cats, updated_at = now() where team_id = m.team_id and member = p_member;
  return jsonb_build_object('items', r.items, 'cats', r.cats);
end $$;
revoke all on function namensliste_dazu(text, text[]) from public, anon;
grant execute on function namensliste_dazu(text, text[]) to authenticated;

-- Die App schreibt eine Namensliste immer als Ganzes. Ein noch offener, älterer Tab des Partners würde neue Namen
-- der Leitung damit löschen. Solange ein Eintrag vl trägt, bleibt er deshalb erhalten; beim Laden schreibt die App
-- des Partners die Liste einmal ohne vl zurück, ab dann kann er den Eintrag normal löschen.
create function mindmaps_keep() returns trigger
language plpgsql set search_path = public as $$
declare fehlt jsonb;
begin
  select jsonb_agg(o) into fehlt from jsonb_array_elements(old.items) o
   where o->'vl' = 'true'::jsonb and not exists (select 1 from jsonb_array_elements(new.items) x where x->>'id' = o->>'id');
  if fehlt is not null then
    new.items := new.items || fehlt;
    if not new.cats @> '[{"k":"wp"}]' then new.cats := new.cats || '[{"k":"wp","t":"Aus dem Wochenplan"}]'::jsonb; end if;
  end if;
  return new;
end $$;
revoke all on function mindmaps_keep() from public, anon, authenticated;
create trigger mindmaps_keep before update on mindmaps for each row
  when (old.items @> '[{"vl":true}]') execute function mindmaps_keep();
