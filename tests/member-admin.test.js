// Läuft gegen die deployte Function. Setup/Teardown: supabase/tests/member-admin.{setup,teardown}.sql
// Start: SUPABASE_ANON=<anon key> npx vitest run tests/member-admin.test.js
import { describe, it, expect } from 'vitest';

const URL_ = 'https://ukqpckyyreyjgvihikzr.supabase.co';
const ANON = process.env.SUPABASE_ANON;
const PW = 'Testpass-123';
const H = (tok) => ({ apikey: ANON, Authorization: `Bearer ${tok || ANON}`, 'Content-Type': 'application/json' });

const login = (email, password) =>
  fetch(`${URL_}/auth/v1/token?grant_type=password`, { method: 'POST', headers: H(), body: JSON.stringify({ email, password }) })
    .then(async (r) => ({ status: r.status, ...(await r.json()) }));
const admin = (tok, body) =>
  fetch(`${URL_}/functions/v1/member-admin`, { method: 'POST', headers: H(tok), body: JSON.stringify(body) })
    .then(async (r) => ({ status: r.status, body: await r.json() }));
const rest = (tok, path, init = {}) => fetch(`${URL_}/rest/v1/${path}`, { ...init, headers: { ...H(tok), ...init.headers } });

describe.skipIf(!ANON)('member-admin', () => {
  const P4 = '__test_p4@example.com';
  let L, member, pw;

  it('Leader legt P4 an, P4 kann sich mit Startpasswort anmelden', async () => {
    L = (await login('__test_l@example.com', PW)).access_token;
    expect(L).toBeTruthy();
    const r = await admin(L, { action: 'create', name: 'Test P4', email: P4, stufe: 'S1', fk: 'L' });
    expect(r.status).toBe(200);
    member = r.body.member_id;
    pw = r.body.start_password;
    expect(member).toMatch(/^m[a-z0-9]{10}$/);
    expect(pw).toMatch(/^[A-HJ-NP-Za-km-z2-9]{12}$/);
    expect(pw).toMatch(/\d/);
    const s = await login(P4, pw);
    expect(s.status).toBe(200);
    expect(s.user.user_metadata.must_change).toBe(true);
  });

  it('doppelte E-Mail -> 409, ungültige Eingaben -> 400', async () => {
    expect((await admin(L, { action: 'create', name: 'X', email: P4, stufe: 'S1', fk: 'L' })).status).toBe(409);
    expect((await admin(L, { action: 'create', name: 'X', email: 'kaputt', stufe: 'S1', fk: 'L' })).status).toBe(400);
    expect((await admin(L, { action: 'create', name: 'X', email: 'a@b.de', stufe: 'nix', fk: 'L' })).status).toBe(400);
    expect((await admin(L, { action: 'create', name: 'X', email: 'a@b.de', stufe: 'S1', fk: 'nix' })).status).toBe(400);
    expect((await admin(L, { action: 'create', name: 'x'.repeat(101), email: 'a@b.de', stufe: 'S1', fk: 'L' })).status).toBe(400);
    expect((await admin(L, null)).status).toBe(400);
  });

  it('Partner und Unter-Leader bekommen 403', async () => {
    const p = (await login(P4, pw)).access_token;
    expect((await admin(p, { action: 'create', name: 'Y', email: 'y@b.de', stufe: 'S1', fk: 'L' })).status).toBe(403);
    const g = (await login('__test_g@example.com', PW)).access_token;
    expect((await admin(g, { action: 'create', name: 'Y', email: 'y@b.de', stufe: 'S1', fk: 'L' })).status).toBe(403);
  });

  it('Reset liefert funktionierendes neues Passwort', async () => {
    const r = await admin(L, { action: 'reset', member_id: member });
    expect(r.status).toBe(200);
    expect((await login(P4, pw)).status).toBe(400);
    pw = r.body.start_password;
    expect((await login(P4, pw)).status).toBe(200);
  });

  it('Deaktivieren: Login abgelehnt, me() leer, Leader sieht Einträge weiter', async () => {
    const p = (await login(P4, pw)).access_token;
    const w = await rest(p, 'entries', { method: 'POST', body: JSON.stringify({ team_id: '00000000-0000-0000-0000-00000000bbbb', member, week: 1 }) });
    expect(w.status).toBe(201);
    expect((await admin(L, { action: 'deactivate', member_id: 'L' })).status).toBe(400);
    expect((await admin(L, { action: 'deactivate', member_id: member })).body).toEqual({ ok: true });
    expect((await login(P4, pw)).status).toBeGreaterThanOrEqual(400);
    const me = await (await rest(p, 'rpc/me', { method: 'POST', body: '{}' })).json();
    expect(me).toEqual([]);
    const seen = await (await rest(L, `entries?member=eq.${member}`)).json();
    expect(seen.length).toBe(1);
    expect((await admin(L, { action: 'activate', member_id: member })).body).toEqual({ ok: true });
    expect((await login(P4, pw)).status).toBe(200);
  });
});
