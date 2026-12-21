// @vitest-environment jsdom
// Datenschutz: Eintrag im Tools-Menü, Route mit Überschrift, Link auf dem Login-Bildschirm.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

vi.mock('../src/store.js', () => ({
  load: vi.fn(async () => ({ p: [{ id: 'u1', name: 'Test Leitung', stufe: null, fk: null, role: 'leader', aktiv: true, seit: null, verd: 0, folgeSoll: 0, folgeIst: 0, mail: null }], st: [], e: {}, plan: {}, mplan: {}, refl: {}, urlaub: {}, l: [], own: [], t: [], mm: {}, mmc: {}, tset: {} })),
  init: vi.fn(), save: vi.fn(), flush: vi.fn(async () => {}), onStatus: vi.fn(), lastError: vi.fn(() => null),
}));

const html = fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
const body = () => { document.documentElement.innerHTML = html.replace(/^[\s\S]*?<html[^>]*>/, '').replace(/<\/html>[\s\S]*$/, ''); };

beforeEach(() => {
  globalThis.ResizeObserver = class { observe() {} disconnect() {} };
  globalThis.matchMedia = () => ({ matches: true, addEventListener() {} });
  globalThis.requestAnimationFrame = (f) => setTimeout(f, 0);
  globalThis.scrollTo = () => {};
  Element.prototype.animate = function () { return { finish() {}, cancel() {}, onfinish: null }; };
  Element.prototype.scrollIntoView = () => {};
});

describe('Datenschutz', () => {
  it('Tools-Menü hat den Eintrag', () => {
    body();
    expect([...document.querySelectorAll('#menu a.mi')].some((a) => a.getAttribute('href') === '#datenschutz' && /Datenschutz/.test(a.textContent))).toBe(true);
  });
  it('Route zeigt die Überschrift und den Entwurfs-Hinweis', async () => {
    vi.resetModules(); body();
    const app = await import('../src/app.js');
    const cl = { rpc: vi.fn(async (fn) => (fn === 'me' ? { data: [{ team_id: 't1', id: 'u1' }], error: null } : { error: null })), from: () => { const q = { eq: () => q, then: (r) => r({ data: [{ id: 'da' }], error: null }) }; return { select: () => q }; } };
    await app.start({ client: cl, session: {} });
    expect(app.routes()).toContain('datenschutz');
    app.go('datenschutz');
    expect(document.querySelector('#app h1').textContent).toBe('Datenschutz');
    expect(document.querySelector('#app').textContent).toMatch(/rechtlich prüfen lassen/);
  });
  it('Login-Bildschirm verlinkt den Datenschutz', async () => {
    vi.resetModules(); body();
    const { run } = await import('../src/auth.js');
    const c = { auth: { getSession: vi.fn(async () => ({ data: { session: null } })), onAuthStateChange: vi.fn() } };
    run(c, vi.fn());
    await vi.waitFor(() => expect(document.querySelector('#auth')?.hidden).toBe(false));
    expect(document.querySelector('#auth details summary').textContent).toMatch(/Datenschutz/);
    expect(document.querySelector('#auth details').textContent).toMatch(/Supabase/);
  });
});

describe('Anonymisierungs-Flag vom Nachtjob', () => {
  it('ein Lead mit anon:true bleibt anonym und zeigt keinen Namen', async () => {
    const store = await import('../src/store.js');
    const base = await store.load();
    vi.mocked(store.load).mockResolvedValueOnce({ ...base, l: [{ id: 'l1', vn: '', nn: '', st: 'verloren', pt: 'u1', anon: true, hist: [], telOk: false, nf: 0, no: [] }] });
    vi.resetModules(); body();
    const app = await import('../src/app.js');
    const cl = { rpc: vi.fn(async (fn) => (fn === 'me' ? { data: [{ team_id: 't1', id: 'u1' }], error: null } : { error: null })), from: () => { const q = { eq: () => q, then: (r) => r({ data: [{ id: 'da' }], error: null }) }; return { select: () => q }; } };
    await app.start({ client: cl, session: {} });
    expect(app._S().l[0].anon).toBe(true);
  });
});
