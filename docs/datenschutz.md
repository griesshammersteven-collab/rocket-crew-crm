# Datenschutzhinweis Rocket Crew CRM (Pilot)

> **Entwurf, vor Nutzung mit echten Interessentendaten rechtlich prüfen lassen.**
> Der Text steht auch in der App (`src/datenschutz.js`). Beide Stellen gleich halten.

## Wer ist verantwortlich?

Verantwortlich für die Daten in diesem CRM ist [Name des Gruppenleiters], [Anschrift]. Kontakt für Datenschutzfragen: [Kontakt].

Betrieben und technisch betreut wird die App von [Betreiber]. Er verarbeitet die Daten nur nach Weisung (Auftragsverarbeitung).

## Was wird gespeichert?

- Partner: Name und Karrierestufe, dazu deine Anmelde-E-Mail.
- Zahlen: eingereichte Einheiten und Umsatz je Woche, Wochenplan und Ziele.
- Termine: nur Datum, Uhrzeit und der Anlass. Keine Kundennamen, keine Gesundheitsdaten.
- Leads: nur mit Einwilligung der Person. Sie werden spätestens 6 Monate nach Verlust oder bei Übergabe anonymisiert.

## Wo liegen die Daten?

Die Datenbank läuft bei Supabase in der EU, Region Frankfurt. Die Seite selbst wird über GitHub Pages ausgeliefert. Beide sind Unterauftragsverarbeiter. Der Webserver (GitHub Pages) protokolliert beim Aufruf der Seite technisch bedingt IP-Adressen der Besucher in seinen Server-Logs; darauf haben wir keinen Einfluss. Supabase und GitHub gehören zu US-Unternehmen, deshalb ist eine Übermittlung in ein Drittland möglich. Grundlage: [EU-US Data Privacy Framework / Standardvertragsklauseln, im Rahmen der rechtlichen Prüfung bestätigen].

## Wie lange?

Ein nächtlicher Job anonymisiert abgelaufene Leads. Deaktivierte Konten kommen nicht mehr an die Daten, ihre Zahlen bleiben für die Auswertung der Struktur erhalten, bis sie gelöscht werden.

## Deine Rechte

Du kannst Auskunft über deine Daten verlangen, sie berichtigen und löschen lassen. Schreib dafür an [Kontakt]. Du kannst dich außerdem bei der zuständigen Datenschutzaufsicht beschweren.

## Kein Tracking, keine Cookies

Es gibt keine Analyse, keine Werbung und keine Cookies. Im Browser liegen im lokalen Speicher (localStorage) deine Anmelde-Sitzung sowie Design-Einstellungen und Sicherungs-Erinnerungen (keine personenbezogenen Daten). Mit „Abmelden“ im Tools-Menü ist sie weg.
