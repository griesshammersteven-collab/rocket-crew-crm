// @vitest-environment jsdom
// Lesezugang (Rolle viewer): Ansicht der Gruppenleitung, nichts wird geschrieben. Die harte Sperre testet supabase/tests/lesezugang.test.sql.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

let team;
vi.mock('../src/store.js', () => ({
  load: vi.fn(async () => structuredClone(team)),
  init: vi.fn(), save: vi.fn(), flush: vi.fn(async () => {}), onStatus: vi.fn(), lastError: vi.fn(() => null),
}));
const store = await import('../src/store.js');

const html = fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
const member = (o) => ({ stufe: 's1', fk: null, role: 'leader', aktiv: true, seit: null, verd: 0, folgeSoll: 0, folgeIst: 0, mail: null, ...o });
const client = (id) => ({
  rpc: vi.fn(async (fn) => (fn === 'me' ? { data: [{ team_id: 't1', id }], error: null } : { error: null })),
  from: () => { const q = { eq: () => q, then: (r) => r({ data: [], error: null }) }; return { select: () => q }; },
});
const tick = () => new Promise((r) => setTimeout(r, 5));
const $ = (s) => document.querySelector(s);

let app, cl;
async function boot(id) {
  vi.resetModules();
  document.documentElement.innerHTML = html.replace(/^[\s\S]*?<html[^>]*>/, '').replace(/<\/html>[\s\S]*$/, '');
  app = await import('../src/app.js');
  cl = client(id);
  await app.start({ client: cl, session: {} });
}

beforeEach(() => {
  globalThis.ResizeObserver = class { observe() {} disconnect() {} };
  globalThis.matchMedia = () => ({ matches: true, addEventListener() {} });
  globalThis.requestAnimationFrame = (f) => setTimeout(f, 0);
  globalThis.scrollTo = () => {};
  Element.prototype.animate = function () { return { finish() {}, cancel() {}, onfinish: null }; };
  Element.prototype.scrollIntoView = () => {};
  vi.mocked(store.save).mockClear();
  team = {
    p: [member({ id: 'l1', name: 'Test Leitung' }), member({ id: 'p1', name: 'Test Partner', role: 'partner', fk: 'l1' }), member({ id: 'v1', name: 'Test Betreuung', role: 'viewer', stufe: null })],
    st: [{ id: 's1', name: 'Stufe Eins', ziel: 10, eur: 5, erf: 1 }], e: {}, plan: {}, mplan: {}, refl: {}, urlaub: {}, l: [], own: [], t: [], mm: {}, mmc: {}, tset: {},
  };
});

describe('Lesezugang', () => {
  // Steht vorn: frühere App-Instanzen hören sonst am selben document mit und stolpern über das fremde Formular
  it('behauptet nach dem Speichern einer Woche nicht, es sei gespeichert', async () => {
    await boot('v1');
    app.go('woche');
    $('#wi [name=te]').value = '4';
    $('#wi').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await tick();
    expect(app._S().e).toEqual({});
    expect($('#toast').textContent).toContain('nichts geändert');
    expect(store.save).not.toHaveBeenCalled();
  });

  it('zeigt das Team aus Sicht der Leitung, der Betreuer selbst steht nicht in der Struktur', async () => {
    await boot('v1');
    app.go('struktur');
    const t = $('#app').textContent;
    expect(t).toContain('Test Partner');
    expect(t).toContain('Lesezugang');
    expect(t).not.toContain('Test Betreuung');
    expect($('#sst').textContent).toBe('Nur lesen');
  });

  it('öffnet nie die Einrichtung, auch wenn die Leitung noch allein ist', async () => {
    team.p = team.p.filter((p) => p.id !== 'p1');
    await boot('v1');
    expect($('#app').textContent).not.toContain('Dein Team einrichten');
  });

  it('nimmt eine Änderung zurück, sagt das und ruft den Speicher nie auf', async () => {
    await boot('v1');
    app.go('stufen');
    const before = JSON.stringify(app._S().st);
    $('[data-act="addst"]').click();
    await tick();
    expect(JSON.stringify(app._S().st)).toBe(before);
    expect($('#toast').textContent).toContain('Nur Lesezugang');
    expect($('#app').textContent).not.toContain('Neue Stufe');
    expect(store.save).not.toHaveBeenCalled();
  });

  it('Cockpit mit Wochenziel zeichnet einmal und bleibt nicht hängen', async () => {
    await boot('v1');
    let n = 0;
    const o = new MutationObserver(() => { if (++n > 20) throw new Error('Endlosschleife'); });
    o.observe($('#app'), { childList: true });
    const real = globalThis.queueMicrotask; let q = 0; // eine Endlosschleife aus Microtasks käme sonst nie zum Ende
    globalThis.queueMicrotask = (f) => { if (++q < 50) real(f); };
    app.go('struktur'); app.go('cockpit');
    await tick();
    globalThis.queueMicrotask = real; o.disconnect();
    expect(q).toBe(0);
    expect($('#toast').textContent).not.toContain('Nur Lesezugang'); // nur ansehen löst keine Meldung aus
  });

  it('gibt keine Datensicherung heraus', async () => {
    await boot('v1');
    const url = vi.fn(() => 'blob:x'); URL.createObjectURL = url; URL.revokeObjectURL = () => {};
    const b = document.createElement('button'); b.dataset.act = 'backup'; document.body.append(b); b.click();
    expect(url).not.toHaveBeenCalled();
  });

  it('die Leitung speichert weiter wie bisher und sieht keinen Hinweis', async () => {
    team.p = team.p.filter((p) => p.id !== 'v1'); // RLS zeigt ihr den Lesezugang nicht
    await boot('l1');
    app.go('stufen');
    expect($('#app').textContent).not.toContain('Lesezugang');
    $('[data-act="addst"]').click();
    await tick();
    expect(app._S().st.length).toBe(2);
    expect(store.save).toHaveBeenCalled();
  });
});
