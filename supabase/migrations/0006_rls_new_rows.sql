-- Rocket Crew CRM Pilot: Upsert neuer Zeilen (R25, R26).

-- R26: Bei INSERT … ON CONFLICT prüft Postgres auch die SELECT-Policy gegen die neue Zeile.
-- Ein neues Mitglied ist noch nicht im Baum, seine fk aber schon. Kind eines Baum-Mitglieds
-- liegt ohnehin im Baum, daher keine Ausweitung.
-- Die anderen Tabellen prüfen in ihrer SELECT-Policy nur Spalten der Zeile gegen bestehende
-- members/leads, nicht die Zeile selbst; dort war nichts zu ändern (Tests in rls.test.sql).
drop policy members_read on members;
create policy members_read on members for select to authenticated
  using (in_tree(team_id, id) or in_tree(team_id, fk));

-- R25 (Korrektur zum Kommentar in 0005): Unter-Leader bearbeiten KEINE Mitgliederzeilen
-- ihres Unterbaums. Struktur pflegt nur der Wurzel-Leader (members_insert/update/delete
-- verlangen is_leader()). Unter-Leader behalten in_tree-Rechte nur für Planungs- und
-- Wochendaten (entries, plans, month_plans, reflections, urlaub) und das Lesen von mindmaps.
comment on function is_leader() is
  'Wurzel-Leader des Teams (role leader, fk null, aktiv). Nur er pflegt Struktur, teams und stufen.';
