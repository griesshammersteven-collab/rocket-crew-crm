-- Rocket Crew CRM Pilot: Lesezugang für die technische Betreuung (Rolle viewer).
-- Ein viewer hängt nicht im Baum (fk null) und ist keine Leitung. Er liest, was die Leitung über ihr Team sieht,
-- und schreibt nichts. Bewusst nicht lesbar: tasks, rechner, termine (persönlich, sieht auch die Leitung nur bei sich).
-- Angelegt und entzogen wird der Zugang nur per SQL; aktiv = false sperrt ihn sofort.

alter table members drop constraint members_role_check;
alter table members add constraint members_role_check check (role in ('leader', 'partner', 'viewer'));
alter table members add constraint chk_members_viewer check (role <> 'viewer' or fk is null);

-- Team des Aufrufers, wenn er aktiver viewer ist, sonst null.
create function viewer_team() returns uuid
language sql stable security definer set search_path = public as $$
  select m.team_id from members m where m.user_id = auth.uid() and m.aktiv and m.role = 'viewer';
$$;
revoke all on function viewer_team() from public, anon;
grant execute on function viewer_team() to authenticated;

do $$
declare t text; col text;
begin
  -- Lesen: zusätzliche (permissive) Regel, für alle anderen ist viewer_team() null und sie greift nie
  foreach t in array array['teams', 'members', 'stufen', 'entries', 'plans', 'month_plans', 'reflections',
                           'urlaub', 'leads', 'lead_notes', 'mindmaps'] loop
    col := case t when 'teams' then 'id' else 'team_id' end;
    execute format('create policy %I on %I for select to authenticated using (%I = (select viewer_team()))',
                   t || '_viewer_read', t, col);
  end loop;
  -- Schreiben: restriktive Regel auf jeder Tabelle, schlägt alle erlaubenden Regeln
  foreach t in array array['teams', 'members', 'stufen', 'entries', 'plans', 'month_plans', 'reflections', 'urlaub',
                           'leads', 'lead_notes', 'mindmaps', 'tasks', 'rechner', 'termine'] loop
    execute format('create policy %I on %I as restrictive for insert to authenticated with check ((select viewer_team()) is null)', t || '_viewer_noins', t);
    execute format('create policy %I on %I as restrictive for update to authenticated using ((select viewer_team()) is null)', t || '_viewer_noupd', t);
    execute format('create policy %I on %I as restrictive for delete to authenticated using ((select viewer_team()) is null)', t || '_viewer_nodel', t);
  end loop;
end $$;
