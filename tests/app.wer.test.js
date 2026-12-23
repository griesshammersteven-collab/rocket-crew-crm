// @vitest-environment jsdom
// Wochenplan: wer zu einer Zahl gehört. Gespeichert werden nur Verweise auf Lead oder Namensliste, nie Namen.
import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

let team;
vi.mock('../src/store.js', () => ({
  load: vi.fn(async () => structuredClone(team)),
  init: vi.fn(), save: vi.fn(), flush: vi.fn(async () => {}), onStatus: vi.fn(), lastError: vi.fn(() => null),
}));
const { TODAY } = await import('../src/time.js');
const D = TODAY();
const html = fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
const mem = (id, name, fk, role) => ({ id, name, stufe: null, fk, role, aktiv: true, seit: null, verd: 0, folgeSoll: 0, folgeIst: 0, mail: null });
const lead = (o) => ({ vn: 'Vera', nn: 'Test', plz: '', anl: 'x', q: 'web', st: 'anfrage', pt: 'u1', owner: 'u1', tel: '', mail: '', telOk: false, nf: 0, nt: '', hist: [{ st: 'anfrage', d: D }], no: [], ...o });

let app;
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
beforeAll(async () => {
  globalThis.ResizeObserver = class { observe() {} disconnect() {} };
  globalThis.matchMedia = () => ({ matches: true, addEventListener() {} });
  globalThis.requestAnimationFrame = (f) => setTimeout(f, 0);
  globalThis.scrollTo = () => {};
  Element.prototype.animate = function () { return { finish() {}, cancel() {}, onfinish: null }; };
  Element.prototype.scrollIntoView = () => {};
  team = {
    p: [mem('u1', 'Test Leitung', null, 'leader'), mem('u2', 'Paul Partner', 'u1', 'partner')],
    st: [], e: { u1: { 5: { ei: 1, wer: { te: ['l:ok', '<img src=x>', 'l:ok', 7], 'b"d': ['l:ok'], be: 'quatsch' } }, 6: { ei: 1, wer: 'quatsch' } } },
    plan: {}, mplan: {}, refl: {}, urlaub: {}, own: [], t: [], mmc: {}, tset: {},
    mm: {
      u1: [
        { id: 'm1', cat: 'fam', n: 'Nora <b>Liste</b>', tel: '', nt: '', st: 'idee' },
        { id: 'm2', cat: 'ide', n: 'Nur eine Idee', tel: '', nt: '', st: 'idee' },
        { id: 'm3', cat: 'fam', n: 'Vera Test', tel: '', nt: '', st: 'idee', pl: 'l1' },
      ],
      u2: [{ id: 'p1', cat: 'fam', n: 'Kontakt von Paul', tel: '', nt: '', st: 'idee' }],
    },
    l: [lead({ id: 'l1' }), lead({ id: 'weg', vn: '', nn: '', anon: true }), lead({ id: 'l2', vn: 'Lea', nn: 'Paulslead', pt: 'u2' })],
  };
  document.documentElement.innerHTML = html.replace(/^[\s\S]*?<html[^>]*>/, '').replace(/<\/html>[\s\S]*$/, '');
  app = await import('../src/app.js');
  const cl = {
    rpc: vi.fn(async (fn) => (fn === 'me' ? { data: [{ team_id: 't1', id: 'u1' }], error: null } : { error: null })),
    from: () => { const q = { eq: () => q, then: (r) => r({ data: [{ id: 'da' }], error: null }) }; return { select: () => q }; },
  };
  await app.start({ client: cl, session: {} });
});
beforeEach(() => { app.go('cockpit'); app.go('woche'); });

const change = (el, v) => { el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); };
const pick = (k, v) => change($(`[data-wna="${k}"]`), v);
const num = (k) => $(`#wi [name="${k}"]`);
const chips = (k) => $$(`#wi [data-wnl="${k}"] [data-wnx]`);
const submit = () => $('#wi').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
const saved = () => Object.entries(app._S().e.u1).filter(([w]) => w !== '5' && w !== '6').map(([, v]) => v)[0];
const values = () => [...$('[data-wna="te"]').options].map((o) => o.value).filter(Boolean).sort();

describe('Namen im Wochenplan', () => {
  it('Auswahl: Leads und Namensliste, ohne Ideen, Doppelte, Anonymisierte und fremde Kontakte', () => {
    expect(values()).toEqual(['l:l1', 'm:m1']);
  });
  it('Name dazu zählt hoch, Entfernen zählt runter, eine höhere Zahl bleibt stehen', () => {
    pick('te', 'l:l1');
    expect(num('te').value).toBe('1');
    pick('te', 'l:l1');
    expect(chips('te')).toHaveLength(1);
    pick('te', 'm:m1');
    expect(num('te').value).toBe('2');
    chips('te')[0].click();
    expect(num('te').value).toBe('1');
    num('te').value = '5';
    pick('te', 'l:l1');
    expect(num('te').value).toBe('5');
    chips('te')[0].click();
    expect(num('te').value).toBe('5');
  });
  it('speichert nur Verweise, zeigt danach die Namen und entfernt sie wieder', () => {
    pick('te', 'l:l1');
    pick('te', 'm:m1');
    submit();
    expect(saved()).toMatchObject({ te: 2, wer: { te: ['l:l1', 'm:m1'] } });
    expect(JSON.stringify(saved())).not.toMatch(/Vera|Nora/);
    expect(chips('te')[0].textContent).toContain('Vera Test');
    expect(chips('te')[1].textContent).toContain('Nora <b>Liste</b>'); // als Text, nicht als HTML
    chips('te')[0].click();
    chips('te')[0].click();
    submit();
    expect(saved().wer).toBeUndefined();
  });
  it('anonymisierter Lead zeigt keinen Namen mehr', () => {
    pick('te', 'l:l1');
    submit();
    const l = app._S().l.find((x) => x.id === 'l1');
    const old = { ...l };
    Object.assign(l, { vn: '', nn: '', anon: true });
    app.go('cockpit');
    app.go('woche');
    expect(chips('te')[0].textContent).toContain('Kontakt gelöscht');
    Object.assign(l, old);
  });
  it('kaputte Verweise aus der Datenbank fallen beim Laden weg', () => {
    expect(app._S().e.u1[5].wer).toEqual({ te: ['l:ok'] });
    expect(app._S().e.u1[6].wer).toBeUndefined();
  });
  it('beim Partner stehen dessen Kontakte zur Auswahl', () => {
    change($('#wp'), 'u2');
    expect(values()).toEqual(['l:l2', 'm:p1']);
  });
});
