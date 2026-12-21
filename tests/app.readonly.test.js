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

describe('Fremde Daten nur lesen', () => {
  it('Namensliste eines Partners ansehen ändert nichts, was der Store schreiben würde', async () => {
    const { toRows } = await vi.importActual('../src/store.js');
    team = empty([member({ id: 'u1' }), member({ id: 'u2', name: 'Test Partner', role: 'partner', fk: 'u1' })]);
    const app = await boot('u1');
    app.go('mindmap'); // eigene Liste darf angelegt werden
    const ctx = { team_id: 't1', me: 'u1', role: 'leader' }, before = JSON.stringify([...toRows(app._S(), ctx).get('mindmaps')]);
    const sel = document.querySelector('#mmfor'); sel.value = 'u2'; sel.dispatchEvent(new Event('change', { bubbles: true }));
    expect(document.querySelector('#app').textContent).toContain('Eintragen kann nur die Person selbst');
    expect(JSON.stringify([...toRows(app._S(), ctx).get('mindmaps')])).toBe(before);
  });
});
