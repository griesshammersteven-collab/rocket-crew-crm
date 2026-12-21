// Reine Rechenfunktionen aus der Demo. S wird übergeben statt global, die laufende Woche als `now`.
import { weeksOf, workDays, NOW } from './time.js';

export const WPM = 52 / 12;
const P = (S, id) => S.p.find((x) => x.id === id);
const E = (S, id, w) => S.e?.[id]?.[w];
const kids = (S, id) => S.p.filter((x) => x.fk === id);
export const desc = (S, id) => { const p = P(S, id); return p ? [p, ...kids(S, id).flatMap((k) => desc(S, k.id))] : []; };
export const stufe = (S, id) => S.st.find((s) => s.id === id) || { name: 'Ohne Stufe', ziel: 0, eur: 0, erf: 0 };
export const rate = (s) => (+s?.eur || 0) + (+s?.erf || 0);
// Differenz-Satz der Stufe: eigener Wert, sonst Grund- plus Erfolgsprovision
const satz = (S, st) => { const s = stufe(S, st); return s.dif != null && s.dif !== '' ? +s.dif : rate(s); };

// Differenz-Kette: Satz der Führungskraft minus höchster Satz auf dem Weg zum Partner
export function difFor(p, x, S) {
  let m = satz(S, x.stufe), c = x;
  while (c.fk && c.fk !== p.id) { c = P(S, c.fk); if (!c) return 0; m = Math.max(m, satz(S, c.stufe)); }
  return c.fk === p.id ? Math.max(0, satz(S, p.stufe) - m) : 0;
}
// Tempo = Ø abgerechnete Einheiten der letzten 4 abgeschlossenen Wochen, auf den Monat hochgerechnet
const abMon = (S, id, now) => [1, 2, 3, 4].reduce((b, i) => b + (E(S, id, now - i)?.ab || 0), 0) / 4 * WPM;
export const difList = (p, S, now = NOW()) => desc(S, p.id).filter((x) => x.id !== p.id && x.aktiv)
  .map((x) => { const r = difFor(p, x, S), u = abMon(S, x.id, now); return { x, r, u: Math.round(u), eur: Math.round(u * r) }; });
export const difMon = (p, S, now = NOW()) => difList(p, S, now).reduce((a, d) => a + d.eur, 0);

// Verdienstrechnung pro Monat: was nach Folge- und Differenzprovision fehlt, kommt über Einheiten × € pro Einheit
export function verdienst(p, S, now = NOW()) {
  if (!p.verd) return null;
  const s = stufe(S, p.stufe), dif = difMon(p, S, now), e = (s.eur || 0) + (s.erf || 0), rest = Math.max(0, p.verd - (p.folgeIst || 0) - dif), mon = e ? Math.ceil(rest / e) : null;
  const tempo = abMon(S, p.id, now), hoch = tempo * e + (p.folgeIst || 0) + dif;
  return { e, dif, rest, mon, wo: mon == null ? null : Math.ceil(mon / WPM), tempo: Math.round(tempo), hoch: Math.round(hoch), pct: Math.round(hoch / p.verd * 100), folgeLuecke: (p.folgeSoll || 0) - (p.folgeIst || 0) };
}

// Verschobenes zählt nicht als verfehlt: Messlatte = Plan minus verschoben
export const effPl = (pl, ist, k) => pl?.[k] == null ? null : Math.max(0, pl[k] - (ist?.vs?.[k] || 0));
export function pviOf(id, w, S) {
  const ist = E(S, id, w), pl = S.plan?.[id]?.[w] || (ist?.pl != null ? { ei: ist.pl } : null), z = effPl(pl, ist, 'ei');
  return { pl, ist, vs: ist?.vs?.ei || 0, pct: pl?.ei && ist ? (z ? Math.round((ist.ei || 0) / z * 100) : 100) : null };
}

// Trichter: Faktor je Stufe (Termine → Analysen → Beratungen → Abschlüsse), Abschlüsse aus Einheiten
export const FUN = (S) => { const f = (S.fun ||= { epa: 50, q: 3 }); f.qb ??= f.q ?? 3; f.qa ??= f.q ?? 3; f.qt ??= f.q ?? 3; f.sw ??= 40; return f; };
export function funCalc(ei, f) {
  const A = Math.ceil((+ei || 0) / Math.max(1, +f.epa || 1)), B = Math.ceil(A * (+f.qb || 3)), An = Math.ceil(B * (+f.qa || 3)), T = Math.ceil(An * (+f.qt || 3));
  return { A, B, An, T };
}

// Monatsplan auf Wochen: echte Arbeitstage (Bayern, Urlaub = 0), Termine vorn, Einheiten hinten, aufgerundet
const FRONT = ['te', 'et', 're'], BACK = ['ei', 'be'];
const aTage = (S, id, w) => S.urlaub?.[id]?.[w] ? 0 : workDays(w);
export function splitMonth(id, m, S) {
  const mp = S.mplan?.[id]?.[m]; if (!mp) return null;
  const ws = weeksOf(m), n = ws.length, days = ws.map((w) => aTage(S, id, w)), tot = days.reduce((a, b) => a + b, 0);
  const sw = (+FUN(S).sw || 0) / 100, tilt = (k, i) => n < 2 ? 1 : FRONT.includes(k) ? 1 + sw - 2 * sw * i / (n - 1) : BACK.includes(k) ? 1 - sw + 2 * sw * i / (n - 1) : 1;
  const out = ws.map((w, i) => ({ w, d: days[i], v: {} }));
  for (const k of ['ei', ...(S.pos || []).map((x) => x.k)]) {
    const V = +mp[k] || 0, wt = ws.map((w, i) => days[i] * tilt(k, i)), sum = wt.reduce((a, b) => a + b, 0);
    out.forEach((o, i) => (o.v[k] = sum && V ? Math.ceil(V * wt[i] / sum) : 0));
  }
  return { out, tot };
}
