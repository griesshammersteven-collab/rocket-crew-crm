// Termine als iCalendar-Datei (RFC 5545). Zeiten sind Wandzeiten in Europe/Berlin (TZID), kein UTC-Umrechnen nötig.
// ponytail: nur die Berlin-Regeln sind eingebaut; anderes tz würde nur im TZID-Parameter landen.

const enc = new TextEncoder();
const stamp = (ms) => new Date(ms).toISOString().slice(0, 19).replace(/[-:]/g, ''); // YYYYMMDDTHHMMSS
const esc = (s) => String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

// Zeile in Stücke ≤ 75 Oktette; Folgezeilen beginnen mit Leerzeichen (zählt mit, daher 74 Nutzbytes)
function fold(line) {
  const parts = [];
  let cur = '', n = 0, max = 75;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    if (n + b > max) { parts.push(cur); cur = ''; n = 0; max = 74; }
    cur += ch; n += b;
  }
  parts.push(cur);
  return parts.join('\r\n ');
}

const TZ_BLOCK = [
  'BEGIN:VTIMEZONE', 'TZID:Europe/Berlin',
  'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST',
  'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT',
  'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET',
  'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD',
  'END:VTIMEZONE',
];

const vevent = (t, tz, dtstamp) => {
  const [y, m, d] = t.d.split('-').map(Number);
  const start = Date.UTC(y, m - 1, d, 0, t.s);
  const end = start + t.min * 60000;
  const lines = [
    'BEGIN:VEVENT',
    `UID:${esc(t.id)}@rocket-crew`,
    `DTSTAMP:${dtstamp}`,
    `DTSTART;TZID=${tz}:${stamp(start)}`,
    `DTEND;TZID=${tz}:${stamp(end)}`,
    `SUMMARY:${esc(t.titel)}`,
  ];
  if (t.ort) lines.push(`LOCATION:${esc(t.ort)}`);
  lines.push('END:VEVENT');
  return lines;
};

export function toIcsAll(list, { tz = 'Europe/Berlin' } = {}) {
  const dtstamp = new Date().toISOString().slice(0, 19).replace(/[-:]/g, '') + 'Z';
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Rocket Crew//CRM//DE', 'CALSCALE:GREGORIAN',
    ...TZ_BLOCK,
    ...list.flatMap((t) => vevent(t, tz, dtstamp)),
    'END:VCALENDAR',
  ];
  return lines.map(fold).join('\r\n') + '\r\n';
}

export const toIcs = (termin, opts) => toIcsAll([termin], opts);

export function downloadIcs(list, filename = 'termine.ics') {
  if (typeof document === 'undefined') return;
  const url = URL.createObjectURL(new Blob([toIcsAll(list)], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000); // sofortiges Freigeben bricht den Download in manchen Browsern ab
}
