// @vitest-environment jsdom
// Login, erstes Passwort, gesperrter Zugang, Einrichtung durch den Gruppenleiter und Partner-Verwaltung.
// Supabase-Client und Speicherschicht sind gemockt, es geht nichts an den Server.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

let team; // Mock-Stand für load(); member-admin create schreibt hier hinein
vi.mock('../src/store.js', () => {
  const ls = new Set();
  let ctx;
  return {
    load: vi.fn(async () => structuredClone(team)),
    // save spiegelt Stufen, Namen und Stufe der Mitglieder in den Mock-Stand, wie es die echte Speicherschicht tut
    init: vi.fn((o) => { ctx = o; }),
    save: vi.fn(() => { const S = ctx.getS(); team.st = structuredClone(S.st); for (const p of S.p) { const t = team.p.find((x) => x.id === p.id); if (t) Object.assign(t, { name: p.name, stufe: p.stufe }); } }),
    flush: vi.fn(async () => {}), lastError: vi.fn(() => null),
    onStatus: vi.fn((cb) => { ls.add(cb); return () => ls.delete(cb); }),
    _emit: (s) => ls.forEach((f) => f(s)), _reset: () => ls.clear(),
  };
});
const store = await import('../src/store.js');

const html = fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
const member = (o) => ({ name: 'Test Leitung', stufe: null, fk: null, role: 'leader', aktiv: true, seit: null, verd: 0, folgeSoll: 0, folgeIst: 0, mail: null, ...o });
const empty = (p) => ({ p, st: [], e: {}, plan: {}, mplan: {}, refl: {}, urlaub: {}, l: [], own: [], t: [], mm: {}, mmc: {}, tset: {} });

// Listener vom document/window nach jedem Test entfernen, sonst reagieren alte Modul-Instanzen mit
const added = [];
for (const tgt of [document, window]) {
  const orig = tgt.addEventListener.bind(tgt);
  tgt.addEventListener = (t, f, o) => { added.push([tgt, t, f, o]); orig(t, f, o); };
}

function mkClient({ user, me = 'u1', active = true }) {
  let n = 0;
  const c = {
    user,
    auth: {
      getSession: vi.fn(async () => ({ data: { session: c.user ? { user: c.user } : null } })),
      getUser: vi.fn(async () => (c.user ? { data: { user: c.user }, error: null } : { data: { user: null }, error: { name: 'AuthSessionMissingError', message: 'Auth session missing!' } })),
      signInWithPassword: vi.fn(async ({ email, password }) => {
        if (password !== 'richtig1234') return { data: { user: null, session: null }, error: { code: 'invalid_credentials', status: 400, message: 'Invalid login credentials' } };
        c.user = { id: 'auth-' + me, email, user_metadata: {} };
        return { data: { user: c.user, session: { user: c.user } }, error: null };
      }),
      updateUser: vi.fn(async ({ data }) => { c.user = { ...c.user, user_metadata: { ...c.user.user_metadata, ...data } }; return { data: { user: c.user }, error: null }; }),
      // wie auth-js offline: scope global scheitert vor dem Löschen der lokalen Sitzung, scope local löscht sie immer
      signOut: vi.fn(async (o) => { if (c.offline && o?.scope !== 'local') return { error: { name: 'AuthRetryableFetchError', message: 'Failed to fetch' } }; c.user = null; c.ev?.('SIGNED_OUT', null); return c.offline ? { error: { name: 'AuthRetryableFetchError', message: 'Failed to fetch' } } : { error: null }; }),
      onAuthStateChange: vi.fn((cb) => { c.ev = cb; return { data: { subscription: { unsubscribe() {} } } }; }),
    },
    rpc: vi.fn(async (fn) => (fn === 'me' ? { data: active ? [{ team_id: 't1', id: me }] : [], error: null } : { error: null })),
    upd: [],
    from: (t) => {
      const q = { eq: () => q, then: (r) => r({ data: t === 'teams' ? [{ name: 'Altes Team' }] : [{ id: 'da' }], error: null }) };
      return { select: () => q, update: (v) => ({ match: async (m) => { c.upd.push([t, v, m]); return { error: null }; } }) };
    },
    functions: {
      invoke: vi.fn(async (name, { body }) => {
        if (body.action === 'create') {
          const id = 'm' + ++n;
          team.p.push(member({ id, name: body.name, stufe: body.stufe, fk: body.fk, role: 'partner', mail: body.email }));
          return { data: { member_id: id, start_password: 'Start' + n + 'Xyz789ab' }, error: null };
        }
        if (body.action === 'reset') return { data: { start_password: 'NeuPw4567Abc' }, error: null };
        const p = team.p.find((x) => x.id === body.member_id); p.aktiv = body.action === 'activate';
        return { data: { ok: true }, error: null };
      }),
    },
  };
  return c;
}

async function boot(c) {
  vi.resetModules();
  document.documentElement.innerHTML = html.replace(/^[\s\S]*?<html[^>]*>/, '').replace(/<\/html>[\s\S]*$/, '');
  history.replaceState(null, '', '#');
  const app = await import('../src/app.js');
  const auth = await import('../src/auth.js');
  auth.env.reload = reload = vi.fn();
  await auth.run(c, app.start);
  return app;
}
let reload; // location.reload ist in jsdom nicht ersetzbar, auth.js ruft es über env.reload auf
const $ = (s) => document.querySelector(s);
const txt = () => document.body.textContent;
const fill = (sel, v) => { const el = $(sel); el.value = v; };
const submit = (sel) => $(sel).dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
const wait = (fn) => vi.waitFor(fn, { timeout: 1000, interval: 5 });

beforeEach(() => {
  globalThis.ResizeObserver = class { observe() {} disconnect() {} };
  globalThis.matchMedia = () => ({ matches: true, addEventListener() {} });
  globalThis.requestAnimationFrame = (f) => setTimeout(f, 0);
  globalThis.scrollTo = () => {};
  Element.prototype.animate = function () { return { finish() {}, cancel() {}, onfinish: null }; };
  Element.prototype.scrollIntoView = () => {};
  vi.mocked(store.flush).mockClear();
});
afterEach(() => { added.splice(0).forEach(([tgt, t, f, o]) => tgt.removeEventListener(t, f, o)); store._reset(); });

describe('Login', () => {
  it('falsches Passwort zeigt die Meldung, Passwort vergessen den Hinweis', async () => {
    team = empty([member({ id: 'u1' })]);
    const c = mkClient({ user: null });
    await boot(c);
    expect($('#auth').hidden).toBe(false);
    expect($('.app').inert).toBe(true);
    fill('#a-mail', 'dieter@beispiel.de'); fill('#a-pw', 'falsch');
    submit('#a-login');
    await wait(() => expect(txt()).toContain('E-Mail oder Passwort stimmt nicht.'));
    expect($('[data-auth="forgot"]').getAttribute('aria-expanded')).toBe('false');
    $('[data-auth="forgot"]').click();
    expect($('[data-auth="forgot"]').getAttribute('aria-expanded')).toBe('true');
    expect($('#a-forgot').hidden).toBe(false);
    expect($('#a-forgot').textContent).toBe('Frag deinen Gruppenleiter nach einem neuen Startpasswort.');
    fill('#a-pw', 'richtig1234');
    submit('#a-login');
    await wait(() => expect($('#auth').hidden).toBe(true));
    expect($('.app').inert).toBe(false);
    expect($('#app').textContent.length).toBeGreaterThan(50);
  });

  it('inaktives Mitglied sieht den Hinweis und kann sich abmelden', async () => {
    team = empty([member({ id: 'u1' })]);
    const c = mkClient({ user: { id: 'x', user_metadata: {} }, active: false });
    await boot(c);
    await wait(() => expect(txt()).toContain('Dein Zugang ist nicht aktiv. Sprich mit deinem Gruppenleiter.'));
    $('[data-auth="out"]').click();
    await wait(() => expect(reload).toHaveBeenCalled());
    expect(c.auth.signOut).toHaveBeenCalled();
  });

  it('must_change führt auf passwort, danach in die App', async () => {
    team = empty([member({ id: 'u1' }), member({ id: 'p1', name: 'Test Partner', role: 'partner', fk: 'u1' })]);
    const c = mkClient({ user: { id: 'a-p1', user_metadata: { must_change: true } }, me: 'p1' });
    await boot(c);
    expect($('#a-pwset')).not.toBeNull();
    expect(c.rpc).not.toHaveBeenCalled();
    fill('#a-p1', 'kurz'); fill('#a-p2', 'kurz'); submit('#a-pwset');
    await wait(() => expect(txt()).toContain('mindestens 10 Zeichen'));
    fill('#a-p1', 'meinNeuesPasswort'); fill('#a-p2', 'meinNeuesPasswortX'); submit('#a-pwset');
    await wait(() => expect(txt()).toContain('nicht gleich'));
    fill('#a-p2', 'meinNeuesPasswort'); submit('#a-pwset');
    await wait(() => expect($('#auth').hidden).toBe(true));
    expect(c.auth.updateUser).toHaveBeenCalledWith({ password: 'meinNeuesPasswort', data: { must_change: false } });
    expect(c.rpc).toHaveBeenCalledWith('me');
  });

  it('Abmelden steht im Tools-Menü', async () => {
    team = empty([member({ id: 'u1' }), member({ id: 'p1', role: 'partner', fk: 'u1' })]);
    const c = mkClient({ user: { id: 'a', user_metadata: {} } });
    await boot(c);
    $('#menu [data-act="logout"]').click();
    await wait(() => expect(reload).toHaveBeenCalled());
    expect(c.auth.signOut).toHaveBeenCalled();
    expect(c.auth.signOut.mock.invocationCallOrder[0]).toBeLessThan(reload.mock.invocationCallOrder[0]); // erst abmelden, dann neu laden
    expect(store.flush).toHaveBeenCalled();
    expect($('#app').textContent).toBe('');
  });

  it('Abmelden offline entfernt die lokale Sitzung trotzdem vor dem Neuladen', async () => {
    team = empty([member({ id: 'u1' }), member({ id: 'p1', role: 'partner', fk: 'u1' })]);
    const c = mkClient({ user: { id: 'a', user_metadata: {} } });
    await boot(c);
    c.offline = true;
    let atReload;
    reload.mockImplementation(() => { atReload = c.user; });
    $('#menu [data-act="logout"]').click();
    await wait(() => expect(reload).toHaveBeenCalled());
    expect(c.auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(atReload).toBeNull();
  });
});

describe('Sitzung abgelaufen', () => {
  it('SIGNED_OUT zeigt den Login, nach erneutem Anmelden wird die Warteschlange geschrieben', async () => {
    team = empty([member({ id: 'u1' }), member({ id: 'p1', role: 'partner', fk: 'u1' })]);
    const c = mkClient({ user: { id: 'auth-u1', user_metadata: {} } });
    const app = await boot(c);
    app.go('woche');
    const before = c.rpc.mock.calls.length;
    c.user = null; c.ev('SIGNED_OUT', null);
    await wait(() => expect($('#a-login')).not.toBeNull());
    expect(txt()).toContain('Sitzung ist abgelaufen');
    expect($('#sst').textContent).not.toContain('Offline'); // kein Dauer-Offline
    fill('#a-mail', 'l@beispiel.de'); fill('#a-pw', 'richtig1234'); submit('#a-login');
    await wait(() => expect($('#auth').hidden).toBe(true));
    expect(store.flush).toHaveBeenCalled();
    expect(c.rpc.mock.calls.length).toBe(before); // kein Neustart, Zustand bleibt
    expect($('#app').textContent).toContain('Wochen'); // gleiche Ansicht
  });

  it('Offline der Speicherschicht ohne gültige Sitzung führt zum Login', async () => {
    team = empty([member({ id: 'u1' }), member({ id: 'p1', role: 'partner', fk: 'u1' })]);
    const c = mkClient({ user: { id: 'auth-u1', user_metadata: {} } });
    await boot(c);
    c.user = null;
    store._emit('offline');
    await wait(() => expect($('#a-login')).not.toBeNull());
  });
});

describe('Einrichtung durch den Gruppenleiter', () => {
  it('Leader ohne Mitglieder landet auf einrichtung, nach Schritt 3 mit zwei Partnern zeigt die Crew drei Personen', async () => {
    team = empty([member({ id: 'u1', name: 'Dieter' })]);
    const c = mkClient({ user: { id: 'auth-u1', user_metadata: {} } });
    const app = await boot(c);
    expect(location.hash).toBe('#einrichtung');
    expect($('#app').textContent).toContain('Schritt 1 von 3');
    expect($('#su-t').value).toBe('Altes Team');
    // Schritt 1
    fill('#su-t', 'Rocket Crew Pegnitz'); fill('#su-n', 'Dieter Muster');
    $('#su-s').value = 's3';
    submit('#su1');
    await wait(() => expect($('#app').textContent).toContain('Schritt 2 von 3'));
    expect(c.upd).toContainEqual(['teams', { name: 'Rocket Crew Pegnitz' }, { id: 't1' }]);
    const S = app._S();
    expect(S.st.length).toBe(8); // Vorbelegung aus der Demo
    expect(S.p[0]).toMatchObject({ name: 'Dieter Muster', stufe: 's3' });
    expect(store.save).toHaveBeenCalled();
    // Schritt 2: Stufen-Editor mit Sätzen und Differenz-Satz
    expect(document.querySelectorAll('[data-sd]').length).toBe(8);
    expect(document.querySelectorAll('[data-se]').length).toBe(8);
    $('[data-su="3"]').click();
    expect($('#app').textContent).toContain('Schritt 3 von 3');
    // Schritt 3: zwei Partner, der zweite unter dem ersten
    fill('#pa-n', 'Anna Beispiel'); fill('#pa-m', 'anna@beispiel.de'); submit('#padd');
    await wait(() => expect($('#app').textContent).toContain('Start1Xyz789ab'));
    fill('#pa-n', 'Bert Beispiel'); fill('#pa-m', 'bert@beispiel.de'); $('#pa-f').value = 'm1'; submit('#padd');
    await wait(() => expect($('#app').textContent).toContain('Start2Xyz789ab'));
    expect(c.functions.invoke).toHaveBeenCalledTimes(2);
    expect(c.functions.invoke.mock.calls[0]).toEqual(['member-admin', { body: { action: 'create', name: 'Anna Beispiel', email: 'anna@beispiel.de', stufe: 's0', fk: 'u1' } }]);
    expect(c.functions.invoke.mock.calls[1][1].body.fk).toBe('m1');
    expect(team.p.length).toBe(3);
    expect($('#app').textContent).toContain('Gib jedem sein Passwort persönlich. Es wird nur jetzt angezeigt.');
    expect($('.sunav').textContent).toContain('Erst notieren: Die Passwörter verschwinden, sobald du die Seite verlässt.');
    expect($('#app').textContent).toContain('Schritt 3 von 3');
    expect(store.flush.mock.invocationCallOrder[0]).toBeLessThan(c.functions.invoke.mock.invocationCallOrder[0]); // Stufen vor member-admin geschrieben // bleibt in der Einrichtung, obwohl es jetzt Mitglieder gibt
    $('[data-su="done"]').click();
    await wait(() => expect(location.hash).toBe('#struktur'));
    expect(document.querySelectorAll('.tree .node').length).toBe(3);
    expect(document.body.innerHTML).not.toContain('Start1Xyz789ab');
  });

  it('Leader mit Partnern landet nicht auf einrichtung, auch nicht per Adresse', async () => {
    team = empty([member({ id: 'u1' }), member({ id: 'p1', role: 'partner', fk: 'u1' })]);
    const c = mkClient({ user: { id: 'a', user_metadata: {} } });
    const app = await boot(c);
    expect(location.hash).not.toBe('#einrichtung');
    app.go('einrichtung');
    expect($('#app').textContent).not.toContain('Schritt 1 von 3');
  });
});

describe('Crew-Seite: Partner verwalten', () => {
  it('Neues Startpasswort mit Bestätigung, Passwort verschwindet nach dem Verlassen', async () => {
    team = empty([member({ id: 'u1' }), member({ id: 'p1', name: 'Test Partner', role: 'partner', fk: 'u1' })]);
    team.st = [{ id: 's0', name: 'VM03', ziel: 30, eur: 2, erf: 1 }];
    const c = mkClient({ user: { id: 'a', user_metadata: {} } });
    const app = await boot(c);
    app.go('struktur');
    $('[data-sel="p1"]').click();
    $('[data-mask="reset"]').click();
    expect(c.functions.invoke).not.toHaveBeenCalled(); // erst bestätigen
    expect($('#app').textContent).toContain('Das bisherige Passwort gilt dann nicht mehr.');
    $('[data-mok]').click();
    await wait(() => expect($('#app').textContent).toContain('NeuPw4567Abc'));
    expect(c.functions.invoke).toHaveBeenCalledWith('member-admin', { body: { action: 'reset', member_id: 'p1' } });
    expect($('#app').textContent).toContain('Gib jedem sein Passwort persönlich. Es wird nur jetzt angezeigt.');
    expect($('.pwp').textContent).toContain('Erst notieren: Die Passwörter verschwinden, sobald du die Seite verlässt.');
    app.go('cockpit'); app.go('struktur');
    expect(document.body.innerHTML).not.toContain('NeuPw4567Abc');
  });

  it('Deaktivieren mit Bestätigung lädt neu und zeigt den Partner inaktiv', async () => {
    team = empty([member({ id: 'u1' }), member({ id: 'p1', name: 'Test Partner', role: 'partner', fk: 'u1' })]);
    const c = mkClient({ user: { id: 'a', user_metadata: {} } });
    const app = await boot(c);
    app.go('struktur');
    $('[data-sel="p1"]').click();
    $('[data-mask="deactivate"]').click();
    $('[data-mno]').click();
    expect(c.functions.invoke).not.toHaveBeenCalled();
    $('[data-mask="deactivate"]').click();
    $('[data-mok]').click();
    await wait(() => expect($('[data-sel="p1"]').textContent).toContain('inaktiv'));
    expect(c.functions.invoke).toHaveBeenCalledWith('member-admin', { body: { action: 'deactivate', member_id: 'p1' } });
    expect($('[data-mask="activate"]').textContent).toBe('Aktivieren');
    // Bearbeiten-Formular ohne Aktiv-Haken (läuft nur noch über member-admin), Speichern geht weiter
    expect($('#edit [name="aktiv"]')).toBeNull();
    fill('#e-z', '12'); submit('#edit');
    expect(app._S().p.find((x) => x.id === 'p1')).toMatchObject({ zielE: 12, fk: 'u1', aktiv: false });
  });

  it('Fehler von member-admin erscheint im Formular', async () => {
    team = empty([member({ id: 'u1' }), member({ id: 'p1', role: 'partner', fk: 'u1' })]);
    team.st = [{ id: 's0', name: 'VM03', ziel: 30, eur: 2, erf: 1 }];
    const c = mkClient({ user: { id: 'a', user_metadata: {} } });
    c.functions.invoke = vi.fn(async () => ({ data: null, error: { name: 'FunctionsHttpError', context: { json: async () => ({ error: 'Diese E-Mail-Adresse ist bereits vergeben.' }) } } }));
    const app = await boot(c);
    app.go('struktur');
    $('[data-act="padd"]').click();
    fill('#pa-n', 'Anna'); fill('#pa-m', 'anna@beispiel.de'); submit('#padd');
    await wait(() => expect($('#pa-err').textContent).toBe('Diese E-Mail-Adresse ist bereits vergeben.'));
    expect($('#pa-n').value).toBe('Anna');
  });

  it('Partner und Führungskraft unter der Leitung sehen keine Verwaltung', async () => {
    team = empty([member({ id: 'u1' }), member({ id: 'u2', name: 'Test Fuehrung', role: 'leader', fk: 'u1' }), member({ id: 'p1', name: 'Test Partner', role: 'partner', fk: 'u2' })]);
    for (const me of ['u2', 'p1']) {
      const c = mkClient({ user: { id: 'a-' + me, user_metadata: {} }, me });
      const app = await boot(c);
      app.go('struktur');
      expect($('[data-act="padd"]'), me).toBeNull();
      expect(txt()).not.toContain('Partner anlegen');
      if (me === 'u2') $('[data-sel="p1"]').click();
      expect($('[data-mask]'), me).toBeNull();
      added.splice(0).forEach(([tgt, t, f, o]) => tgt.removeEventListener(t, f, o)); store._reset();
    }
  });
});
