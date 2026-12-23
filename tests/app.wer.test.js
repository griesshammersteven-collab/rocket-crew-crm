// @vitest-environment jsdom
// Wochenplan: wer zu einer Zahl gehört. Gespeichert werden nur Verweise auf Lead oder Namensliste, nie Namen.
import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

let team;
vi.mock('../src/store.js', () => ({
  load: vi.fn(async () => structuredClone(team)),
  init: vi.fn(), save: vi.fn(), mark: vi.fn(), flush: vi.fn(async () => {}), onStatus: vi.fn(), lastError: vi.fn(() => null),
}));
const store = await import('../src/store.js');
const { TODAY } = await import('../src/time.js');
const D = TODAY();
const html = fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
const mem = (id, name, fk, role) => ({ id, name, stufe: null, fk, role, aktiv: true, seit: null, verd: 0, folgeSoll: 0, folgeIst: 0, mail: null });
const lead = (o) => ({ vn: 'Vera', nn: 'Test', plz: '', anl: 'x', q: 'web', st: 'anfrage', pt: 'u1', owner: 'u1', tel: '', mail: '', telOk: false, nf: 0, nt: '', hist: [{ st: 'anfrage', d: D }], no: [], ...o });

let app, cl, start, antwort; // antwort: was der Server auf namensliste_dazu liefert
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
        { id: 'm1', cat: 'fam', n: 'Nora <b>Liste</b>', tel: '', nt: '', st: 'idee', vl: true },
        { id: 'm2', cat: 'ide', n: 'Nur eine Idee', tel: '', nt: '', st: 'idee' },
        { id: 'm3', cat: 'fam', n: 'Vera Test', tel: '', nt: '', st: 'idee', pl: 'l1' },
      ],
      u2: [{ id: 'p1', cat: 'fam', n: 'Kontakt von Paul', tel: '', nt: '', st: 'idee' }],
    },
    l: [lead({ id: 'l1' }), lead({ id: 'weg', vn: '', nn: '', anon: true }), lead({ id: 'l2', vn: 'Lea', nn: 'Paulslead', pt: 'u2' })],
  };
  document.documentElement.innerHTML = html.replace(/^[\s\S]*?<html[^>]*>/, '').replace(/<\/html>[\s\S]*$/, '');
  app = await import('../src/app.js');
  cl = {
    rpc: vi.fn(async (fn, a) => (fn === 'me' ? { data: [{ team_id: 't1', id: 'u1' }], error: null } : fn === 'namensliste_dazu' ? antwort(a) : { error: null })),
    from: () => { const q = { eq: () => q, then: (r) => r({ data: [{ id: 'da' }], error: null }) }; return { select: () => q }; },
  };
  await app.start({ client: cl, session: {} });
  start = { mark: [...store.mark.mock.calls], save: store.save.mock.calls.length }; // vor jedem Test leert vitest die Aufzeichnung
});
beforeEach(() => { app.go('cockpit'); app.go('woche'); if ($('#wp').value !== 'u1') change($('#wp'), 'u1'); });

const change = (el, v) => { el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); };
const feld = (k, f = '#wi') => $(`${f} [data-wna="${k}"]`);
const enter = (el) => el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
const pick = (k, name, f) => { const i = feld(k, f); i.value = name; enter(i); };
const mm = () => app._S().mm.u1;
const num = (k) => $(`#wi [name="${k}"]`);
const chips = (k) => $$(`#wi [data-wnl="${k}"] [data-wnx]`);
const submit = () => $('#wi').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
const saved = () => Object.entries(app._S().e.u1).filter(([w]) => w !== '5' && w !== '6').map(([, v]) => v)[0];
const values = () => [...$('#wndl').options].map((o) => o.value).sort();
const plan = () => $('#wpn').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

describe('Namen im Wochenplan', () => {
  it('von der Leitung eingetragene Namen werden beim Start einmal als geladen zurückgeschrieben', () => {
    expect(start.mark).toEqual([['mindmaps', 'u1']]);
    expect(start.save).toBeGreaterThan(0);
    expect(JSON.stringify(mm())).not.toContain('vl');
  });
  it('Auswahl: Leads und Namensliste, ohne Ideen, Doppelte, Anonymisierte und fremde Kontakte', () => {
    expect(values()).toEqual(['Nora <b>Liste</b>', 'Vera Test']);
  });
  it('Name dazu zählt hoch, Entfernen zählt runter, eine höhere Zahl bleibt stehen', () => {
    pick('te', 'vera  test');
    expect(num('te').value).toBe('1');
    pick('te', 'vera  test');
    expect(chips('te')).toHaveLength(1);
    pick('te', 'Nora <b>Liste</b>');
    expect(num('te').value).toBe('2');
    chips('te')[0].click();
    expect(num('te').value).toBe('1');
    num('te').value = '5';
    pick('te', 'vera  test');
    expect(num('te').value).toBe('5');
    chips('te')[0].click();
    expect(num('te').value).toBe('5');
  });
  it('speichert nur Verweise, zeigt danach die Namen und entfernt sie wieder', () => {
    pick('te', 'vera  test');
    pick('te', 'Nora <b>Liste</b>');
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
    pick('te', 'vera  test');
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
    expect(values()).toEqual(['Kontakt von Paul', 'Lea Paulslead']);
  });
  it('neuer Name: ein Eintrag in der Namensliste, auch wenn er an zwei Zahlen steht, im Wochenplan nur der Verweis', () => {
    const n = mm().length;
    pick('te', 'Neu <i>Person</i>');
    pick('et', 'neu <i>person</i>');
    expect(mm()).toHaveLength(n); // erst speichern legt an
    expect(chips('te').at(-1).textContent).toContain('neu');
    submit();
    expect(mm()).toHaveLength(n + 1);
    const c = mm().at(-1);
    expect(c).toMatchObject({ n: 'Neu <i>Person</i>', cat: 'wp', st: 'idee' });
    expect(saved().wer.te.at(-1)).toBe('m:' + c.id);
    expect(saved().wer.et).toEqual(['m:' + c.id]);
    expect(JSON.stringify(saved())).not.toContain('Person');
    expect($('#toast').textContent).toContain('ein neuer Name in deiner Namensliste');
    app.go('mindmap');
    expect($('#app').textContent).toContain('Aus dem Wochenplan');
    expect($('#app').textContent).toContain('Neu <i>Person</i>');
  });
  it('getippt, aber nicht bestätigt: Speichern nimmt die Namen mit, mehrere mit Komma', () => {
    const n = mm().length;
    feld('be').value = 'Anna Eins, Bert Zwei, ';
    submit();
    expect(saved()).toMatchObject({ be: 2 });
    expect(mm().slice(n).map((c) => c.n)).toEqual(['Anna Eins', 'Bert Zwei']);
  });
  it('ein angetippter Vorschlag zählt sofort, Weitertippen nicht', () => {
    const i = feld('em');
    i.value = 'Vera Test';
    i.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
    expect(chips('em')).toHaveLength(0);
    i.dispatchEvent(new Event('input', { bubbles: true }));
    expect(chips('em')).toHaveLength(1);
    expect(i.value).toBe('');
  });
  it('eingeplante Namen stehen im Rückblick zum Antippen bereit', () => {
    pick('re', 'Vera Test', '#wpn');
    plan();
    const w = Object.keys(app._S().plan.u1)[0];
    expect(app._S().plan.u1[w]).toMatchObject({ re: 1, wer: { re: ['l:l1'] } });
    $('[data-wb="1"]').click();
    const v = $('#wi [data-wnp="re"]');
    if (v) { // Rückblick einer Woche, die schon begonnen hat
      v.click();
      expect(num('re').value).toBe('1');
      expect(chips('re')).toHaveLength(1);
      expect($('#wi [data-wnp="re"]')).toBeNull();
    } else throw new Error('Vorschlag fehlt');
    $('[data-wb="-1"]').click();
  });
  it('Plan speichern lässt Getipptes im Rückblick stehen, derselbe neue Name wird nur einmal angelegt', () => {
    const n = mm().length;
    num('ei').value = '12';
    num('ei').dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
    pick('em', 'Doppelt Neu');
    pick('em', 'Doppelt Neu', '#wpn');
    plan();
    expect(num('ei').value).toBe('12');
    expect(chips('em').at(-1).textContent).toContain('Doppelt Neu');
    submit();
    expect(saved().ei).toBe(12);
    expect(mm()).toHaveLength(n + 1);
  });
  it('beim Partner legt die Gruppenleitung neue Namen über den Server an, gespeichert wird erst danach', async () => {
    change($('#wp'), 'u2');
    pick('te', 'Kontakt von Paul');
    expect(chips('te')).toHaveLength(1);
    pick('te', 'Ganz Neu');
    pick('et', 'ganz neu');
    expect(chips('te')).toHaveLength(2);
    const warte = () => new Promise((r) => setTimeout(r, 5));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    antwort = () => ({ data: null, error: { message: 'kaputt' } });
    submit(); await warte();
    expect(app._S().e.u2).toBeUndefined(); // Fehler: nichts halb speichern, Getipptes bleibt stehen
    expect(chips('te')).toHaveLength(2);
    expect($('#toast').textContent).toContain('Bitte nochmal');
    expect($('#wi .btn.pri').disabled).toBe(false);

    antwort = ({ p_names }) => ({ error: null, data: { cats: [{ k: 'wp', t: 'Aus dem Wochenplan' }], items: [...app._S().mm.u2, ...p_names.map((n) => ({ id: 'neu1', cat: 'wp', n, tel: '', nt: '', st: 'idee', vl: true }))] } });
    cl.rpc.mockClear(); store.mark.mockClear();
    submit(); await warte();
    expect(cl.rpc.mock.calls).toEqual([['namensliste_dazu', { p_member: 'u2', p_names: ['Ganz Neu'] }]]); // einmal, obwohl an zwei Zahlen
    expect(Object.values(app._S().e.u2)[0].wer).toEqual({ te: ['m:p1', 'm:neu1'], et: ['m:neu1'] });
    expect(app._S().mm.u2).toHaveLength(2);
    expect(store.mark).toHaveBeenCalledWith('mindmaps', 'u2', true); // die fremde Liste schreibt nie die Speicherschicht
    expect($('#toast').textContent).toContain('ein neuer Name in der Namensliste von Paul');
  });
});
