// @vitest-environment jsdom
// Jede Route rendert mit leerem Team, ohne Demo-Namen. Speicherschicht und Supabase sind gemockt.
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

describe('App mit leerem Team, Wurzel-Leitung', () => {
  it('jede Route rendert ohne Fehler und ohne Demo-Namen, in beiden Stilen', async () => {
    team = empty([member({ id: 'u1' })]);
    const app = await boot('u1');
    expect(store.init).toHaveBeenCalledWith(expect.objectContaining({ role: 'leader', me: 'u1', team_id: 't1' }));
    const rs = app.routes();
    expect(rs).toEqual(expect.arrayContaining(['cockpit', 'termine', 'struktur', 'woche', 'umsatz', 'leads', 'mindmap', 'stufen', 'rechner']));
    for (const r of ['anfragen', 'kampagnen', 'report', 'coach']) expect(rs).not.toContain(r); // PILOT
    for (const sty of ['ag', 'jp']) {
      document.querySelector(`[data-sty="${sty}"]`).click();
      for (const r of rs) {
        app.go(r);
        const h = document.querySelector('#app').innerHTML;
        expect(h.length, r).toBeGreaterThan(200);
        expect(document.body.innerHTML, r).not.toMatch(DEMO);
      }
    }
    app.go('cockpit');
    expect(document.querySelector('#app').textContent).toContain('Ziel-Score'); // Jahresplaner-Stil zeigt die Widgets
    expect(document.querySelector('#rolle')).toBeNull();
    expect(document.querySelector('#menu a[href="#anfragen"], #menu a[href="#report"], #menu a[href="#kampagnen"], #menu a[href="#coach"]')).toBeNull();
    app.go('leads');
    expect(document.querySelector('.htabs').textContent).toBe('PipelineNamensliste');
  });

  it('Leerzustände zeigen den ersten Schritt', async () => {
    team = empty([member({ id: 'u1' })]);
    const app = await boot('u1');
    app.go('woche');
    expect(document.querySelector('#app').textContent).toContain('Noch kein Plan. Leg deine erste Woche an.');
    app.go('termine');
    expect(document.querySelector('[data-act="tnew"]')).not.toBeNull();
    app.go('struktur');
    expect(document.querySelector('[data-act="padd"]')).not.toBeNull();
    expect(document.querySelector('form#add')).toBeNull(); // Partner nur über member-admin (Task 7)
    app.go('stufen');
    expect(document.querySelector('#app').textContent).toContain('Noch keine Karrierestufen');
  });
});

describe('Führungskraft mit Team unter einer Leitung', () => {
  it('ist kein Leader für die Speicherschicht und sieht kein Struktur-Formular', async () => {
    team = empty([member({ id: 'u2', name: 'Test Fuehrung', role: 'leader', fk: 'u1' }), member({ id: 'u3', name: 'Test Partner', role: 'partner', fk: 'u2' })]);
    const app = await boot('u2');
    expect(store.init).toHaveBeenCalledWith(expect.objectContaining({ role: 'partner' }));
    app.go('struktur');
    expect(document.querySelector('form#edit')).toBeNull();
    expect(document.querySelector('[data-act="padd"]')).toBeNull();
    app.go('stufen');
    expect(document.querySelector('[data-sn]')).toBeNull();
    for (const r of app.routes()) { app.go(r); expect(document.body.innerHTML, r).not.toMatch(DEMO); }
  });
});
