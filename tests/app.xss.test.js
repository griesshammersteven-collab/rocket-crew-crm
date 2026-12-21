// @vitest-environment jsdom
// Eigene Datei, weil jede Datei die App nur einmal bootet: alte Modul-Instanzen behalten ihre document-Listener.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

let team; // aktueller Mock-Stand für load()
vi.mock('../src/store.js', () => ({
  load: vi.fn(async () => structuredClone(team)),
  init: vi.fn(), save: vi.fn(), flush: vi.fn(async () => {}), onStatus: vi.fn(), lastError: vi.fn(() => null),
}));
const store = await import('../src/store.js');

const html = fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
const member = (o) => ({ name: 'Test Leitung', stufe: null, fk: null, role: 'leader', aktiv: true, seit: null, verd: 0, folgeSoll: 0, folgeIst: 0, mail: null, ...o });
const empty = (p) => ({ p, st: [], e: {}, plan: {}, mplan: {}, refl: {}, urlaub: {}, l: [], own: [], t: [], mm: {}, mmc: {}, tset: {} });
const client = (id) => ({
  rpc: vi.fn(async (fn) => (fn === 'me' ? { data: [{ team_id: 't1', id }], error: null } : { error: null })),
  from: () => { const q = { eq: () => q, then: (r) => r({ data: [{ id: 'da' }], error: null }) }; return { select: () => q }; },
});

let cl;
async function boot(id) {
  vi.resetModules();
  document.documentElement.innerHTML = html.replace(/^[\s\S]*?<html[^>]*>/, '').replace(/<\/html>[\s\S]*$/, '');
  const app = await import('../src/app.js');
  cl = client(id);
  await app.start({ client: cl, session: {} });
  return app;
}
const DEMO = /Jana|Thomas|Marco/;

beforeEach(() => {
  globalThis.ResizeObserver = class { observe() {} disconnect() {} };
  globalThis.matchMedia = () => ({ matches: true, addEventListener() {} });
  globalThis.requestAnimationFrame = (f) => setTimeout(f, 0);
  globalThis.scrollTo = () => {};
  Element.prototype.animate = function () { return { finish() {}, cancel() {}, onfinish: null }; };
  Element.prototype.scrollIntoView = () => {};
  vi.mocked(store.init).mockClear();
});

// ---------- Fremdeingaben: nichts davon darf als HTML laufen ----------
const X = '"><img src=x onerror=alert(1)>';
const { TODAY } = await import('../src/time.js');
const evil = () => {
  const t = empty([member({ id: 'u1' }), member({ id: 'u2', name: X, role: 'partner', fk: 'u1', stufe: X, mail: X, seit: X, verd: X })]);
  t.st = [{ id: 's1', name: X, ziel: X, eur: X, erf: 1 }, { id: X, name: 'x', ziel: 1, eur: 1, erf: 1 }];
  t.pos = [{ k: X, t: X }, { k: 'x1', t: X, c: 1 }];
  t.e = { u2: { 1: { ei: X, x1: X, vs: { ei: X, gr: X } } }, [X]: { 1: { ei: 1 } } };
  const lead = (id) => ({ id, vn: X, nn: X, plz: X, anl: X, q: X, tel: X, mail: X, nt: X, st: X, pt: 'u2', owner: 'u2', td: X, ts: X, telOk: true,
    hist: [{ st: 'anfrage', d: TODAY() }, { st: X, d: X }], no: [{ id: 'n1', by: 'u2', d: TODAY(), t: X, x: X }, { id: X, by: X, d: TODAY(), t: '10:00', x: X }] });
  t.l = [lead('l1'), lead(X)];
  const term = (id) => ({ id, von: 'u2', an: ['u1', X], art: X, titel: X, d: TODAY(), s: 600, min: 60, ort: X, notiz: X,
    r: { u1: 'offen', [X]: X }, vs: { u1: { d: X, s: X } }, no: [{ id: 'n2', by: 'u2', d: TODAY(), t: X, x: X }] });
  t.t = [term('t1'), term(X), { ...term('t2'), d: X }];
  t.mm = { u2: [{ id: 'm1', cat: 'fam', n: X, tel: X, nt: X, st: X, pl: X }, { id: X, cat: 'fam', n: 'x', st: 'idee' }] };
  t.mmc = { u2: [{ k: 'fam', t: X }, { k: X, t: X }] };
  t.own = [{ id: 'o1', by: 'u1', t: X, d: TODAY(), done: false }];
  return t;
};
const clean = () => {
  const bad = [...document.querySelectorAll('*')].filter((e) => [...e.attributes].some((a) => /^on/i.test(a.name)) || (e.tagName === 'IMG' && e.getAttribute('src') === 'x'));
  return bad.map((e) => e.outerHTML.slice(0, 80));
};

describe('Stored XSS', () => {
  it('kein Wert aus der DB bricht aus Text oder Attribut aus, auf keiner Route', async () => {
    team = evil();
    const app = await boot('u1');
    for (const sty of ['ag', 'jp']) {
      document.querySelector(`[data-sty="${sty}"]`).click();
      for (const r of app.routes()) { app.go(r); expect(clean(), r).toEqual([]); }
    }
    app.go('leads'); document.querySelector('[data-pf="alle"]')?.click(); document.querySelector('[data-psel]')?.click();
    expect(document.querySelector('.pdet')).not.toBeNull(); expect(clean(), 'Lead-Detail').toEqual([]);
    app.go('termine'); document.querySelector('[data-tsel]')?.click();
    expect(document.querySelector('.tdet')).not.toBeNull(); expect(clean(), 'Termin-Detail').toEqual([]);
    app.go('struktur'); document.querySelector('[data-sel="u2"]')?.click(); expect(clean(), 'Partner-Detail').toEqual([]);
    app.go('mindmap'); const sel = document.querySelector('#mmfor'); sel.value = 'u2'; sel.dispatchEvent(new Event('change', { bubbles: true }));
    document.querySelector('[data-mmsel]')?.click(); expect(document.querySelector('.mmdet')).not.toBeNull(); expect(clean(), 'Namensliste').toEqual([]);
    expect(document.body.innerHTML).toContain('&lt;img src=x onerror=alert(1)&gt;'); // als Text sichtbar, nicht als Element
  });
});
