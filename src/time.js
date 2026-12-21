// Woche w=1 beginnt Montag 29.12.2025; d=0 ist Montag. Der Donnerstag bestimmt Monat und ISO-Jahr.
const DAY = 864e5, W1 = Date.UTC(2025, 11, 29);
const iso = (t) => new Date(t).toISOString().slice(0, 10);

export const wDate = (w, d) => new Date(Date.UTC(2025, 11, 29 + 7 * (w - 1) + d));
export const dIso = (w, d) => iso(wDate(w, d));
export const monthKey = (w) => dIso(w, 3).slice(0, 7);
export const weekOf = (date) =>
  Math.floor((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - W1) / (7 * DAY)) + 1;

// ISO-Wochennummer = Tag des Jahres des Donnerstags / 7 aufgerundet
export const kw = (w) => {
  const th = wDate(w, 3), y = th.getUTCFullYear();
  const n = Math.floor((th - Date.UTC(y, 0, 1)) / DAY / 7) + 1;
  return y === 2026 ? `KW ${n}` : `KW ${n}/${y}`;
};

// alle Wochen, deren Donnerstag im Monat 'YYYY-MM' liegt
export const weeksOf = (m) => {
  const [y, mo] = m.split('-').map(Number), out = [];
  for (let w = weekOf(new Date(y, mo - 1, 1)) - 1; w <= weekOf(new Date(y, mo, 1)); w++) if (monthKey(w) === m) out.push(w);
  return out;
};

function easter(y) { // anonymer Gregorianischer Algorithmus
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4,
    f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30,
    i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
    mo = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return Date.UTC(y, mo - 1, day);
}

export const holidaysBY = (y) => {
  const e = easter(y), s = new Set(['01-01', '01-06', '05-01', '08-15', '10-03', '11-01', '12-24', '12-25', '12-26', '12-31'].map((x) => `${y}-${x}`));
  for (const o of [-2, 1, 39, 50, 60]) s.add(iso(e + o * DAY));
  return s;
};

export const workDays = (w) => {
  let n = 0;
  for (let d = 0; d < 5; d++) { const i = dIso(w, d); if (!holidaysBY(+i.slice(0, 4)).has(i)) n++; }
  return n;
};

export const TODAY = () => { const t = new Date(); return iso(Date.UTC(t.getFullYear(), t.getMonth(), t.getDate())); };
export const NOW = () => weekOf(new Date());
