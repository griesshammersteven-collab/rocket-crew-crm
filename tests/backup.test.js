// @vitest-environment jsdom
// Daten sichern (Tools-Menü) und Montags-Erinnerung auf der Startseite. Supabase und Store sind gemockt.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

let team;
vi.mock('../src/store.js', () => ({
  load: vi.fn(async () => structuredClone(team)),
  init: vi.fn(), save: vi.fn(), flush: vi.fn(async () => {}), onStatus: vi.fn(), lastError: vi.fn(() => null),
}));

const html = fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
const member = (o) => ({ name: 'Test Leitung', stufe: 's0', fk: null, role: 'leader', aktiv: true, seit: null, verd: 0, folgeSoll: 0, folgeIst: 0, mail: null, ...o });
const empty = (p) => ({ p, st: [{ id: 's0', name: 'VM03', ziel: 30, eur: 2, erf: 1 }], e: {}, plan: {}, mplan: {}, refl: {}, urlaub: {}, l: [], own: [], t: [], mm: {}, mmc: {}, tset: {} });
const client = (id) => ({
  rpc: vi.fn(async (fn) => (fn === 'me' ? { data: [{ team_id: 't1', id }], error: null } : { error: null })),
  from: () => { const q = { eq: () => q, then: (r) => r({ data: [], error: null }) }; return { select: () => q }; },
});

const added = [];
for (const tgt of [document, window]) {
  const orig = tgt.addEventListener.bind(tgt);
  tgt.addEventListener = (t, f, o) => { added.push([tgt, t, f, o]); orig(t, f, o); };
}

let blobs, clicks;
async function boot(day, id = 'u1') {
  vi.setSystemTime(new Date(day + 'T09:00:00'));
  vi.resetModules();
  document.documentElement.innerHTML = html.replace(/^[\s\S]*?<html[^>]*>/, '').replace(/<\/html>[\s\S]*$/, '');
  history.replaceState(null, '', '#cockpit');
  const app = await import('../src/app.js');
  await app.start({ client: client(id), session: {} });
  app.go('cockpit');
  return app;
}
const $ = (s) => document.querySelector(s);
const HINT = 'Montag ist Sicherungstag. Lade dir einmal deine Daten herunter.';
const MO = '2027-01-04', DI = '2027-01-05'; // Montag, Dienstag

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
  localStorage.clear();
  globalThis.ResizeObserver = class { observe() {} disconnect() {} };
  globalThis.matchMedia = () => ({ matches: true, addEventListener() {} });
  globalThis.requestAnimationFrame = (f) => setTimeout(f, 0);
  globalThis.scrollTo = () => {};
  Element.prototype.animate = function () { return { finish() {}, cancel() {}, onfinish: null }; };
  Element.prototype.scrollIntoView = () => {};
  blobs = []; clicks = [];
  URL.createObjectURL = vi.fn((b) => { blobs.push(b); return 'blob:x' + blobs.length; });
  URL.revokeObjectURL = vi.fn();
  const realClick = HTMLElement.prototype.click; // Menüeintrag normal klicken, nur Download-Links abfangen
  HTMLAnchorElement.prototype.click = function () { if (this.download) clicks.push({ href: this.getAttribute('href'), download: this.download }); else realClick.call(this); };
  team = empty([member({ id: 'u1' }), member({ id: 'p1', name: 'Anna <b>Test</b>', role: 'partner', fk: 'u1' })]);
  team.l = [{ id: 'l1', vn: 'Karl', nn: 'Kunde', st: 'kontakt', pt: 'p1', owner: 'u1' }];
});
afterEach(() => { added.splice(0).forEach(([tgt, t, f, o]) => tgt.removeEventListener(t, f, o)); vi.useRealTimers(); });

describe('Daten sichern', () => {
  it('Tools-Menü lädt S als JSON herunter, ohne Zugangsdaten, und merkt sich das Datum', async () => {
    await boot(DI, 'p1'); // auch ein Partner darf sichern
    const btn = $('#menu [data-act="backup"]');
    expect(btn.textContent).toContain('Daten sichern');
    btn.click();
    expect(clicks).toEqual([{ href: 'blob:x1', download: 'rocket-crew-sicherung-2027-01-05.json' }]);
    expect(URL.revokeObjectURL).not.toHaveBeenCalled(); // erst nach dem Download freigeben
    vi.advanceTimersByTime(1000);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:x1');
    const txt = await blobs[0].text();
    const j = JSON.parse(txt);
    expect(j.daten.p.map((p) => p.id)).toEqual(['u1', 'p1']);
    expect(j.daten.l[0]).toMatchObject({ id: 'l1', vn: 'Karl' });
    expect(j.daten.st[0].name).toBe('VM03');
    expect(j).toMatchObject({ erstellt: '2027-01-05', mitglied: 'p1' });
    expect(txt).not.toMatch(/token|password|passwort|session|jwt|anon/i);
    expect(localStorage.getItem('rc-crm-backup:p1')).toBe('2027-01-05');
    expect(localStorage.getItem('rc-crm-backup')).toBeNull();
    expect($('#toast').textContent).toContain('rocket-crew-sicherung-2027-01-05.json');
  });
});

describe('Montags-Erinnerung', () => {
  it('erscheint am Montag ohne Sicherung, Jetzt sichern lädt herunter und blendet sie aus', async () => {
    await boot(MO);
    expect($('.bak').textContent).toContain(HINT);
    $('.bak [data-act="backup"]').click();
    expect(clicks[0].download).toBe('rocket-crew-sicherung-2027-01-04.json');
    expect($('.bak')).toBeNull();
    expect(document.activeElement).toBe($('#app h1'));
  });

  it('erscheint am Montag, wenn die letzte Sicherung älter als 6 Tage ist', async () => {
    localStorage.setItem('rc-crm-backup:u1', '2026-12-28');
    await boot(MO);
    expect($('.bak')).not.toBeNull();
  });

  it('erscheint nicht am Dienstag', async () => {
    await boot(DI);
    expect(document.body.textContent).not.toContain(HINT);
  });

  it('erscheint nicht nach einer Sicherung in dieser Woche', async () => {
    localStorage.setItem('rc-crm-backup:u1', '2026-12-29');
    await boot(MO);
    expect($('.bak')).toBeNull();
  });

  it('Sicherung eines anderen Nutzers im selben Browser zählt nicht', async () => {
    localStorage.setItem('rc-crm-backup:p1', '2027-01-04');
    localStorage.setItem('rc-crm-backup-aus:p1', '2027-01-04');
    await boot(MO, 'u1');
    expect($('.bak')).not.toBeNull();
  });

  it('Ausblenden gilt für den Tag', async () => {
    let app = await boot(MO);
    $('.bak [data-act="bakhide"]').click();
    expect($('.bak')).toBeNull();
    expect(document.activeElement).toBe($('#app h1'));
    expect(localStorage.getItem('rc-crm-backup-aus:u1')).toBe('2027-01-04');
    app.go('woche'); app.go('cockpit');
    expect($('.bak')).toBeNull();
    added.splice(0).forEach(([tgt, t, f, o]) => tgt.removeEventListener(t, f, o));
    app = await boot('2027-01-11'); // nächster Montag
    expect($('.bak')).not.toBeNull();
  });

  it('auch im Stil Jahresplaner', async () => {
    localStorage.setItem('rc-crm-stil', 'jp');
    await boot(MO);
    expect($('.bak')).not.toBeNull();
  });
});
