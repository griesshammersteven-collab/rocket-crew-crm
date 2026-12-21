// Einstieg: Client aus URL und Anon-Key, mit Session starten. Der Login selbst kommt mit Task 7.
import { createClient } from '@supabase/supabase-js';
import { start } from './app.js';

const app = document.querySelector('#app');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" })[c]);
const say = (h, t) => { app.innerHTML = `<section class="panel"><h1>${esc(h)}</h1><p class="note">${esc(t)}</p></section>`; };
const url = import.meta.env.VITE_SUPABASE_URL, key = import.meta.env.VITE_SUPABASE_ANON;

if (!url || !key) say('Nicht eingerichtet', 'Es fehlen die Zugangsdaten zur Datenbank.');
else {
  const client = createClient(url, key);
  const { data } = await client.auth.getSession();
  if (!data.session) say('Bitte anmelden', 'Der Login kommt im nächsten Schritt.'); // Task 7
  else start({ client, session: data.session }).catch((e) => { console.error(e); say('Laden hat nicht geklappt', e.message || 'Bitte Seite neu laden.'); });
}
