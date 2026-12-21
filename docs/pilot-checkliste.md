# Pilot-Checkliste

## Einmalig einrichten (Betreiber)

- [ ] Repo-Variablen setzen: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON` (für den Build), `SUPABASE_URL`, `SUPABASE_ANON` (für keepalive)
- [ ] GitHub Pages: Source = GitHub Actions
- [ ] Supabase Auth: Site URL und Redirect URL auf die Pages-Adresse setzen
- [ ] Supabase Auth: Registrierung für Fremde abschalten (Signups aus)
- [ ] Konto des Gruppenleiters anlegen, `must_change` gesetzt
- [ ] Link und Startpasswort persönlich übergeben, nicht schriftlich
- [ ] Datenschutzhinweis und AV-Vertrag ausgefüllt und rechtlich geprüft, bevor echte Leads eingetragen werden

Hinweis: GitHub schaltet geplante Workflows (keepalive) nach 60 Tagen ohne Repo-Aktivität ab. Dann einmal im Actions-Tab wieder aktivieren oder einen Commit machen.

## Durchlauf

- [ ] Login klappt, Passwortwechsel beim ersten Login ist Pflicht
- [ ] Einrichtung in 3 Schritten (Team, Stufen, Partner) läuft durch
- [ ] Partner sieht nur eigene Daten
- [ ] Untergruppenleiter sieht seinen eigenen Teilbaum
- [ ] Deaktivierter Partner bekommt die Meldung "inaktiv"
- [ ] Wochenplan, Umsatz, Planungsgespräch funktionieren
- [ ] Termin-.ics lässt sich laden und im Kalender öffnen
- [ ] Daten sichern lädt eine Datei
- [ ] Handybreite 375 px: kein seitlicher Überlauf auf allen Seiten
- [ ] Offline eintragen, wieder online: Eintrag ist gespeichert
- [ ] Abmelden auf geteiltem Gerät: nächste Person sieht nichts
- [ ] Datenschutz ist im Login und unter Tools erreichbar
- [ ] keepalive-Workflow ist grün
- [ ] Nächtlicher Anonymisierungs-Job ist vorhanden
