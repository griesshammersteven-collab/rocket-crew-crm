# Datenschutzhinweis Rocket Crew CRM (Pilot)

> **Entwurf, vor Nutzung mit echten Interessentendaten rechtlich prüfen lassen.**
> Der Text steht auch in der App (`src/datenschutz.js`). Beide Stellen gleich halten.

## Wer ist verantwortlich?

Verantwortlich für die Daten in diesem CRM ist Dieter Pfleghardt, Achtelstr. 8, 91245 Simmelsdorf. Kontakt für Datenschutzfragen: Dieter.Pfleghardt@dvag.de.

Betrieben und technisch betreut wird die App von Steven Grießhammer, Stockheim 2, 95473 Creußen. Er verarbeitet die Daten nur nach Weisung (Auftragsverarbeitung). Für die Betreuung kann ein Lesezugang freigeschaltet werden, nur mit Zustimmung von Dieter Pfleghardt. Er zeigt das ganze Team samt Leads und Namenslisten, ohne etwas ändern zu können. Termine, Aufgaben und der Rechner bleiben ausgenommen.

## Was wird gespeichert?

- Partner: Name und Karrierestufe, dazu deine Anmelde-E-Mail.
- Zahlen: eingereichte Einheiten und Umsatz je Woche, Wochenplan und Ziele.
- Termine: Datum, Uhrzeit und Anlass. Es gibt Freitextfelder, trag dort bitte keine Kundennamen und keine Gesundheitsdaten ein.
- Leads: Personen, die angefragt und eingewilligt haben, und Personen, die du aus deiner Namensliste übernimmst. Bei denen aus der Namensliste ist keine Einwilligung hinterlegt. Leads werden 6 Monate nach Verlust anonymisiert, offene nach 6 Monaten ohne Aktivität, gewonnene bei der Übergabe.
- Namensliste: Namen, Telefonnummern und freie Notizen zu Personen aus deinem Umfeld, die du selbst einträgst. Die Gruppenleitung kann im Wochenplan neue Namen hinzufügen, aber nichts ändern oder löschen. Die Einträge sind für dich und für die Führungskräfte über dir in der Struktur sichtbar und werden nicht automatisch anonymisiert. Trag nur ein, was du brauchst, und lösch Einträge, die du nicht mehr brauchst.
- Wochenplan: Zu Terminen und anderen Zahlen kannst du Namen eintragen. Neue Namen kommen automatisch in deine Namensliste, im Wochenplan steht nur der Verweis auf den Eintrag. Ist der Eintrag gelöscht oder anonymisiert, steht im Wochenplan kein Name mehr.
- Notiz zum Tag: Dein Freitext im Wochenplan ist technisch auch für die Führungskräfte über dir lesbar.
- Daten sichern: Die Sicherungsdatei enthält alle Daten, die du siehst, auch Kontaktdaten von Leads. Sie liegt auf deinem Gerät außerhalb der automatischen Anonymisierung. Bewahre sie sicher auf und lösche alte Dateien.

## Wo liegen die Daten?

Die Datenbank läuft bei Supabase in der EU, Region Frankfurt. Die Seite selbst wird über GitHub Pages ausgeliefert. Beide sind Unterauftragsverarbeiter. Der Webserver (GitHub Pages) protokolliert beim Aufruf der Seite technisch bedingt IP-Adressen der Besucher in seinen Server-Logs; darauf haben wir keinen Einfluss. Supabase und GitHub gehören zu US-Unternehmen, deshalb ist eine Übermittlung in ein Drittland möglich. Grundlage: [EU-US Data Privacy Framework / Standardvertragsklauseln, im Rahmen der rechtlichen Prüfung bestätigen].

## Wie lange?

Ein nächtlicher Job anonymisiert abgelaufene Leads. Deaktivierte Konten kommen nicht mehr an die Daten, ihre Zahlen bleiben für die Auswertung der Struktur erhalten, bis sie gelöscht werden.

## Deine Rechte

Du kannst Auskunft über deine Daten verlangen, sie berichtigen und löschen lassen. Schreib dafür an Dieter.Pfleghardt@dvag.de. Du kannst dich außerdem bei der zuständigen Datenschutzaufsicht beschweren.

## Kein Tracking, keine Cookies

Es gibt keine Analyse, keine Werbung und keine Cookies. Im Browser liegen im lokalen Speicher (localStorage) deine Anmelde-Sitzung sowie Design-Einstellungen und Sicherungs-Erinnerungen (keine personenbezogenen Daten). Mit „Abmelden“ im Tools-Menü ist sie weg.
