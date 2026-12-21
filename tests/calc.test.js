import { describe, it, expect } from 'vitest';
import { difFor, difMon, funCalc, splitMonth, pviOf, verdienst } from '../src/calc.js';

const kette = () => {
  const S = {
    st: [{ id: 'a', name: 'A', ziel: 0, eur: 0, erf: 0, dif: 17 }, { id: 'b', name: 'B', ziel: 0, eur: 0, erf: 0, dif: 11 }, { id: 'c', name: 'C', ziel: 0, eur: 0, erf: 0, dif: 6 }],
    p: [{ id: 't', stufe: 'a', fk: null, aktiv: true }, { id: 'j', stufe: 'b', fk: 't', aktiv: true }, { id: 'l', stufe: 'c', fk: 'j', aktiv: true }],
    e: {}, plan: {}, mplan: {}, urlaub: {}, pos: [],
  };
  return { S, T: S.p[0], J: S.p[1], L: S.p[2] };
};

describe('Differenz-Kette', () => {
  it('jede Führungskraft bekommt ihren Satz minus den höchsten Satz darunter', () => {
    const { S, T, J, L } = kette();
    expect(difFor(T, L, S)).toBe(6);
    expect(difFor(J, L, S)).toBe(5);
    expect(difFor(T, J, S)).toBe(6);
    expect(difFor(L, T, S)).toBe(0); // nicht im Unterbaum
  });
  it('difMon rechnet abgerechnete Einheiten der letzten 4 Wochen auf den Monat hoch', () => {
    const { S, J } = kette();
    S.e.l = { 9: { ab: 12 }, 8: { ab: 12 }, 7: { ab: 12 }, 6: { ab: 12 } };
    expect(difMon(J, S, 10)).toBe(Math.round(Math.round(12 * 52 / 12) * 5));
  });
  it('verdienst ohne Ziel ist null', () => {
    const { S, J } = kette();
    expect(verdienst(J, S, 10)).toBeNull();
  });
});

describe('Trichter', () => {
  it('rechnet Abschlüsse, Beratungen, Analysen, Termine', () => {
    expect(funCalc(400, { epa: 20, qb: 3, qa: 3, qt: 3 })).toEqual({ A: 20, B: 60, An: 180, T: 540 });
  });
});

describe('Monat auf Wochen', () => {
  it('Januar 2027: Arbeitstage 4,5,5,5, aufgerundet, Summe mindestens Monatsplan', () => {
    const S = { mplan: { u: { '2027-01': { ei: 683 } } }, fun: { sw: 40 }, pos: [], urlaub: {} };
    const sp = splitMonth('u', '2027-01', S);
    expect(sp.out.map((o) => o.d)).toEqual([4, 5, 5, 5]);
    for (const o of sp.out) expect(Number.isInteger(o.v.ei)).toBe(true);
    expect(sp.out.reduce((a, o) => a + o.v.ei, 0)).toBeGreaterThanOrEqual(683);
  });
  it('Urlaubswoche hat 0 Arbeitstage', () => {
    const S = { mplan: { u: { '2027-01': { ei: 100 } } }, fun: { sw: 0 }, pos: [], urlaub: {} };
    const w = splitMonth('u', '2027-01', S).out[1].w;
    S.urlaub = { u: { [w]: true } };
    const sp = splitMonth('u', '2027-01', S);
    expect(sp.out[1].d).toBe(0);
    expect(sp.out[1].v.ei).toBe(0);
  });
});

describe('Plan gegen Ist', () => {
  it('Verschobenes zählt nicht als verfehlt: 56 von 110, 40 verschoben = 80 %', () => {
    const S = { plan: { u: { 5: { ei: 110 } } }, e: { u: { 5: { ei: 56, vs: { ei: 40 } } } } };
    expect(pviOf('u', 5, S).pct).toBe(80);
  });
});
