// Anmeldung, eigenes Passwort beim ersten Login, gesperrter Zugang und abgelaufene Sitzung.
// Die Bildschirme liegen als Overlay über der App: läuft die Sitzung ab, bleiben Zustand und Warteschlange erhalten.
import { flush, onStatus } from './store.js';
import { DS_HTML } from './datenschutz.js';

const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const MIN = 10;
let client, start, active = null, expired = false, out = false;

// ---- Startpasswörter: nur im Speicher, bis die Ansicht verlassen wird ----
const PW = [];
export const pwAdd = (name, pw) => { PW.push({ name, pw }); };
export const clearPw = () => { PW.length = 0; };
export const PWHINT = 'Erst notieren: Die Passwörter verschwinden, sobald du die Seite verlässt.';
// hint = Warnung direkt beim Passwort-Block (Crew-Seite); in der Einrichtung steht sie neben Zurück und Fertig
export const pwBox = (hint) => PW.length ? `<h2>Startpasswörter</h2><p class="note" style="margin-top:0">Gib jedem sein Passwort persönlich. Es wird nur jetzt angezeigt.</p>
  <ul class="miss pwl">${PW.map((x) => `<li><span>${esc(x.name)}</span><code>${esc(x.pw)}</code></li>`).join('')}</ul>${hint ? `<p class="note pwh">${PWHINT}</p>` : ''}` : '';

// Edge Function member-admin; wirft mit der deutschen Meldung des Servers
export async function memberAdmin(c, body) {
  const { data, error } = await c.functions.invoke('member-admin', { body });
  if (error) {
    let msg = error.name === 'FunctionsFetchError' ? 'Keine Verbindung. Bitte gleich nochmal.' : 'Hat nicht geklappt. Bitte nochmal.';
    try { const j = await error.context?.json?.(); if (j?.error) msg = String(j.error); } catch (e) { /* kein JSON */ }
    throw new Error(msg);
  }
  if (data?.error) throw new Error(String(data.error));
  return data;
}

// ---- Bildschirme ----
function screen(html) {
  let el = $('#auth');
  if (!el) { el = document.createElement('div'); el.id = 'auth'; el.className = 'auth'; document.body.append(el); }
  const logo = $('.top .brand img')?.getAttribute('src');
  el.innerHTML = `<section class="panel abox" role="dialog" aria-modal="true" aria-labelledby="auth-h">${logo ? `<img src="${esc(logo)}" alt="" width="48" height="48">` : ''}${html}</section>`;
  el.hidden = false;
  const a = $('.app'); if (a) a.inert = true;
  el.querySelector('input,button')?.focus();
}
function close() {
  const el = $('#auth'); if (el) { el.hidden = true; el.innerHTML = ''; }
  const a = $('.app'); if (a) a.inert = false;
}
const say = (t) => { const e = $('#a-err'); if (e) e.textContent = t; };

function login(note) {
  screen(`<h1 id="auth-h">Anmelden</h1><p class="sub">${esc(note || 'Rocket Crew Partner-CRM')}</p>
  <form id="a-login" class="form aform">
    <div class="field"><label for="a-mail">E-Mail</label><input id="a-mail" name="email" type="email" autocomplete="username" required></div>
    <div class="field"><label for="a-pw">Passwort</label><input id="a-pw" name="password" type="password" autocomplete="current-password" required></div>
    <p class="note neg" id="a-err" role="alert"></p>
    <div class="tact"><button class="btn pri">Anmelden</button><button type="button" class="btn ghost" data-auth="forgot" aria-controls="a-forgot" aria-expanded="false">Passwort vergessen</button></div>
    <p class="note" id="a-forgot" hidden>Frag deinen Gruppenleiter nach einem neuen Startpasswort.</p>
  </form><details class="note"><summary>Datenschutz</summary>${DS_HTML}</details>`);
}
function pwset() {
  screen(`<h1 id="auth-h">Eigenes Passwort festlegen</h1><p class="sub">Du meldest dich mit einem Startpasswort an. Leg jetzt dein eigenes fest, mindestens ${MIN} Zeichen.</p>
  <form id="a-pwset" class="form aform">
    <div class="field"><label for="a-p1">Neues Passwort</label><input id="a-p1" name="p1" type="password" autocomplete="new-password" minlength="${MIN}" required></div>
    <div class="field"><label for="a-p2">Neues Passwort wiederholen</label><input id="a-p2" name="p2" type="password" autocomplete="new-password" minlength="${MIN}" required></div>
    <p class="note neg" id="a-err" role="alert"></p>
    <div class="tact"><button class="btn pri">Passwort speichern</button><button type="button" class="btn ghost" data-auth="out">Abmelden</button></div>
  </form>`);
}
function inaktiv() {
  screen(`<h1 id="auth-h">Zugang nicht aktiv</h1><p>Dein Zugang ist nicht aktiv. Sprich mit deinem Gruppenleiter.</p>
  <div class="tact"><button type="button" class="btn pri" data-auth="out">Abmelden</button></div>`);
}
function failed(e) {
  screen(`<h1 id="auth-h">Laden hat nicht geklappt</h1><p class="note">${esc(e?.message || 'Bitte Seite neu laden.')}</p>
  <div class="tact"><button type="button" class="btn pri" data-auth="retry">Nochmal versuchen</button><button type="button" class="btn ghost" data-auth="out">Abmelden</button></div>`);
}

// ---- Ablauf ----
async function enter(session) {
  const u = session?.user;
  if (u?.user_metadata?.must_change === true) return pwset();
  // Gleiche Person nach abgelaufener Sitzung: App läuft weiter, Offenes wird jetzt geschrieben
  if (expired && active && active === u?.id) { expired = false; close(); flush(); return; }
  expired = false;
  try { await start({ client, session }); active = u?.id ?? null; close(); }
  catch (e) { if (e?.code === 'inaktiv') return inaktiv(); console.error(e); failed(e); }
}
function expire() {
  if (out || expired) return;
  if (!active) return login();
  expired = true;
  login('Deine Sitzung ist abgelaufen. Melde dich neu an, danach wird alles Offene gespeichert.');
}
// Speicherschicht meldet offline: echtes Netzproblem oder ungültige Sitzung (401)?
async function check() {
  const { data, error } = await client.auth.getUser().catch((e) => ({ error: e }));
  if (data?.user) return;
  if (error?.name === 'AuthRetryableFetchError' || /fetch|network|load failed/i.test(error?.message || '')) return;
  expire();
}
// Neu laden statt aufräumen: auf geteilten Geräten bleibt nichts vom vorigen Nutzer im Speicher.
// localStorage rc-crm-* hält nur Design und Stil, die Sitzung entfernt signOut. Für Tests austauschbar.
export const env = { reload: () => location.reload() };
async function logout() {
  out = true;
  if (active) await flush().catch(() => {});
  // local: Sitzung im Browser sofort weg, auch offline; das Widerrufen am Server versucht auth-js trotzdem
  await client.auth.signOut({ scope: 'local' }).catch(() => {});
  clearPw();
  const a = $('#app'); if (a) a.innerHTML = '';
  env.reload();
}

async function onLogin(f) {
  const b = f.querySelector('.pri'), v = Object.fromEntries(new FormData(f));
  b.disabled = true; say('');
  const { data, error } = await client.auth.signInWithPassword({ email: String(v.email).trim(), password: String(v.password) }).catch((e) => ({ error: e }));
  b.disabled = false;
  if (error) {
    if (error.code === 'user_banned') return inaktiv();
    return say(error.code === 'invalid_credentials' || /invalid login/i.test(error.message || '') ? 'E-Mail oder Passwort stimmt nicht.' : 'Anmelden hat nicht geklappt. Prüf deine Verbindung und versuch es nochmal.');
  }
  enter(data.session);
}
async function onPw(f) {
  const a = f.elements.p1.value, b = f.elements.p2.value, btn = f.querySelector('.pri');
  if (a.length < MIN) return say(`Dein Passwort braucht mindestens ${MIN} Zeichen.`);
  if (a !== b) return say('Die beiden Passwörter sind nicht gleich.');
  btn.disabled = true; say('');
  const { data, error } = await client.auth.updateUser({ password: a, data: { must_change: false } }).catch((e) => ({ error: e }));
  btn.disabled = false;
  if (error) return say(error.code === 'same_password' ? 'Nimm ein anderes Passwort als dein Startpasswort.'
    : error.code === 'weak_password' ? 'Dieses Passwort ist zu leicht zu erraten. Nimm ein längeres.' : 'Speichern hat nicht geklappt. Bitte nochmal.');
  enter({ user: data.user });
}

export async function run(c, startFn) {
  client = c; start = startFn;
  c.auth.onAuthStateChange((ev, s) => { if (!out && (ev === 'SIGNED_OUT' || (ev === 'TOKEN_REFRESHED' && !s))) setTimeout(expire, 0); });
  onStatus((s) => { if (s === 'offline' && active && !expired && !out) check(); });
  document.addEventListener('submit', (e) => {
    const f = e.target;
    if (f.id !== 'a-login' && f.id !== 'a-pwset') return;
    e.preventDefault();
    (f.id === 'a-login' ? onLogin : onPw)(f);
  });
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-auth],[data-act="logout"]');
    if (!t) return;
    e.preventDefault();
    const k = t.dataset.auth;
    if (k === 'forgot') { $('#a-forgot').hidden = false; t.setAttribute('aria-expanded', 'true'); }
    else if (k === 'retry') client.auth.getSession().then(({ data }) => (data.session ? enter(data.session) : login()));
    else logout();
  });
  const { data } = await c.auth.getSession();
  if (data.session) await enter(data.session); else login();
}
