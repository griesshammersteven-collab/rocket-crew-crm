// Datenschutzhinweis für den Pilot. Eine Quelle für die App (Tools-Menü und Login); Spiegel: docs/datenschutz.md.
// Statischer, vertrauenswürdiger Text ohne Nutzereingaben. Platzhalter in [eckigen Klammern] vor dem Start ausfüllen.
export const DS_DRAFT = 'Entwurf, vor Nutzung mit echten Interessentendaten rechtlich prüfen lassen.';
const S = [
  ['Wer ist verantwortlich?', ['Verantwortlich für die Daten in diesem CRM ist [Name des Gruppenleiters], [Anschrift]. Kontakt für Datenschutzfragen: [Kontakt].', 'Betrieben und technisch betreut wird die App von [Betreiber]. Er verarbeitet die Daten nur nach Weisung (Auftragsverarbeitung).']],
  ['Was wird gespeichert?', [['Partner: Name und Karrierestufe, dazu deine Anmelde-E-Mail.', 'Zahlen: eingereichte Einheiten und Umsatz je Woche, Wochenplan und Ziele.', 'Termine: nur Datum, Uhrzeit und der Anlass. Keine Kundennamen, keine Gesundheitsdaten.', 'Leads: nur mit Einwilligung der Person. Sie werden spätestens 6 Monate nach Verlust oder bei Übergabe anonymisiert.']]],
  ['Wo liegen die Daten?', ['Die Datenbank läuft bei Supabase in der EU, Region Frankfurt. Die Seite selbst wird über GitHub Pages ausgeliefert. Beide sind Unterauftragsverarbeiter.']],
  ['Wie lange?', ['Ein nächtlicher Job anonymisiert abgelaufene Leads. Deaktivierte Konten kommen nicht mehr an die Daten, ihre Zahlen bleiben für die Auswertung der Struktur erhalten, bis sie gelöscht werden.']],
  ['Deine Rechte', ['Du kannst Auskunft über deine Daten verlangen, sie berichtigen und löschen lassen. Schreib dafür an [Kontakt]. Du kannst dich außerdem bei der zuständigen Datenschutzaufsicht beschweren.']],
  ['Kein Tracking, keine Cookies', ['Es gibt keine Analyse, keine Werbung und keine Cookies. Im Browser liegt nur deine Anmelde-Sitzung im lokalen Speicher (localStorage). Mit „Abmelden“ im Tools-Menü ist sie weg.']],
];
const e = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const DS_HTML = `<p class="note neg">${e(DS_DRAFT)}</p>` + S.map(([h, ps]) => `<h2>${e(h)}</h2>` + ps.map((p) => Array.isArray(p) ? `<ul>${p.map((l) => `<li>${e(l)}</li>`).join('')}</ul>` : `<p>${e(p)}</p>`).join('')).join('');
