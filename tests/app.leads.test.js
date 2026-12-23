// @vitest-environment jsdom
// Einwilligung bei Leads: die Detailansicht behauptet nur, was gespeichert ist.
import { describe, it, expect, vi, beforeAll } from 'vitest';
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
const lead = (o) => ({ vn: 'Vera', nn: 'Test', plz: '', anl: 'Altersvorsorge', q: 'web', st: 'anfrage', pt: 'u1', owner: 'u1', tel: '', mail: '', telOk: false, nf: 0, nt: '', hist: [{ st: 'anfrage', d: D }], no: [], ...o });

let app;
beforeAll(async () => {
  globalThis.ResizeObserver = class { observe() {} disconnect() {} };
  globalThis.matchMedia = () => ({ matches: true, addEventListener() {} });
  globalThis.requestAnimationFrame = (f) => setTimeout(f, 0);
  globalThis.scrollTo = () => {};
  Element.prototype.animate = function () { return { finish() {}, cancel() {}, onfinish: null }; };
  Element.prototype.scrollIntoView = () => {};
  team = {
    p: [{ id: 'u1', name: 'Test Leitung', stufe: null, fk: null, role: 'leader', aktiv: true, seit: null, verd: 0, folgeSoll: 0, folgeIst: 0, mail: null }],
    st: [], e: {}, plan: {}, mplan: {}, refl: {}, urlaub: {}, own: [], t: [], mmc: {}, tset: {},
    mm: { u1: [{ id: 'm1', cat: 'fam', n: 'Nora Liste', tel: '0170 0000001', nt: '', st: 'idee' }] },
    l: [
      lead({ id: 'alt', q: 'nl', tel: '0170 0000002', telOk: true }), // so liegen Leads aus der Namensliste heute in der Datenbank
      lead({ id: 'ja', tel: '0170 0000003', mail: 'vera@beispiel.de', telOk: true, ein: '2026-03-04' }),
      lead({ id: 'mail', tel: '0170 0000004', mail: 'vera@beispiel.de', ein: '2026-03-04' }),
      lead({ id: 'kaputt', ein: 'kein Datum' }),
      lead({ id: 'unmoeglich', ein: '2026-02-31' }),
      lead({ id: 'unsinn', ein: '2026-99-99' }),
      lead({ id: 'weg', vn: '', nn: '', st: 'noshow', anon: true }),
    ],
  };
  document.documentElement.innerHTML = html.replace(/^[\s\S]*?<html[^>]*>/, '').replace(/<\/html>[\s\S]*$/, '');
  app = await import('../src/app.js');
  const cl = {
    rpc: vi.fn(async (fn) => (fn === 'me' ? { data: [{ team_id: 't1', id: 'u1' }], error: null } : { error: null })),
    from: () => { const q = { eq: () => q, then: (r) => r({ data: [{ id: 'da' }], error: null }) }; return { select: () => q }; },
  };
  await app.start({ client: cl, session: {} });
});
const detail = (id) => { // andere Seite dazwischen, damit ein zweiter Klick das Detail nicht wieder schließt
  app.go('leads');
  if (!document.querySelector(`[data-psel="${id}"][aria-expanded="true"]`)) document.querySelector(`.prow2[data-psel="${id}"]`).click();
  return document.querySelector('.pdet');
};

describe('Einwilligung in der Lead-Ansicht', () => {
  it('bestehender Lead aus der Namensliste: keine behauptete Einwilligung, Nummer bleibt nutzbar', () => {
    const d = detail('alt');
    expect(d.textContent).not.toMatch(/bestätigt|Double-Opt-in|Telefon erlaubt/);
    expect(d.textContent).toContain('Keine Einwilligung hinterlegt');
    expect(d.querySelector('a[href="tel:01700000002"]')).not.toBeNull();
    expect(d.querySelector('a[href^="mailto:"]')).toBeNull(); // keine Mailadresse, kein leerer Link
  });
  it('gespeicherte Einwilligung wird mit ihrem eigenen Datum gezeigt', () => {
    const d = detail('ja');
    expect(d.textContent).toMatch(/Einwilligung per E-Mail bestätigt am 0?4\.0?3\..*Double-Opt-in.*Telefon erlaubt/);
    expect(d.textContent).not.toContain('Keine Einwilligung');
    expect(d.querySelector('a[href="tel:01700000003"]')).not.toBeNull();
  });
  it('Einwilligung nur für E-Mail sperrt die Nummer', () => {
    const d = detail('mail');
    expect(d.textContent).toContain('nur E-Mail');
    expect(d.textContent).toContain('Telefon nicht erlaubt');
    expect(d.querySelector('a[href^="tel:"]')).toBeNull();
  });
  it('ungültiges Einwilligungsdatum zählt nicht als Einwilligung', () => {
    for (const id of ['kaputt', 'unmoeglich', 'unsinn']) expect(detail(id).textContent, id).toContain('Keine Einwilligung hinterlegt');
  });
  it('neuer Lead aus der Namensliste speichert keine Erlaubnis', () => {
    app.go('mindmap');
    document.querySelector('[data-mmsel="m1"]').click();
    document.querySelector('[data-mmpipe]').click();
    const l = app._S().l.find((x) => x.vn === 'Nora');
    expect(l).toMatchObject({ q: 'nl', telOk: false });
    expect(l.ein).toBeUndefined();
    const d = detail(l.id);
    expect(d.textContent).toContain('Keine Einwilligung hinterlegt');
    expect(d.querySelector('a[href="tel:01700000001"]')).not.toBeNull();
  });
  it('„nur E-Mail erlaubt“ steht nur bei Leads mit einer Einwilligung für E-Mail', () => {
    app.go('leads');
    const li = (id) => document.querySelector(`.todo [data-psel="${id}"]`).closest('li').textContent;
    expect(li('mail')).toContain('nur E-Mail erlaubt');
    expect(li('kaputt')).not.toContain('nur E-Mail erlaubt');
  });
  it('Aufgabe zu einem Lead aus der Namensliste tut nicht so, als hätte er angefragt', () => {
    app.go('leads');
    const li = document.querySelector('.todo [data-psel="alt"]').closest('li');
    expect(li.textContent).toMatch(/Namensliste/);
    expect(li.textContent).not.toMatch(/eingegangen|sofort/);
    expect(li.querySelector('[data-tmsg]')).toBeNull(); // kein Text „vielen Dank für Ihre Anfrage“
    expect(document.querySelector('.todo [data-tmsg="ja"]')).not.toBeNull();
  });
  it('kein pauschales „Nur mit Einwilligung“ unter der Pipeline und im Datenschutzhinweis', () => {
    app.go('leads');
    expect(document.querySelector('.ptab').textContent).not.toContain('Nur mit Einwilligung.');
    app.go('datenschutz');
    expect(document.querySelector('#app').textContent).not.toContain('nur mit Einwilligung der Person');
  });
  it('Löschfrist für offene Leads steht unter der Pipeline und im Datenschutzhinweis', () => {
    app.go('leads');
    expect(document.querySelector('.ptab').textContent).toContain('offene nach 6 Monaten ohne');
    app.go('datenschutz');
    expect(document.querySelector('#app').textContent).toContain('offene nach 6 Monaten ohne Aktivität');
  });
  it('anonymisierte Leads zählen nicht als offen', () => {
    app.go('leads');
    expect(document.querySelector('.prow2[data-psel="weg"]')).toBeNull();
  });
});
