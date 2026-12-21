// Partner-Verwaltung durch den Wurzel-Leader: anlegen, Passwort zurücksetzen, (de)aktivieren.
import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const fail = (status: number, error: string) => json({ error }, status);

// ohne 0 O 1 l I
const PW = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
const rnd = (n: number) => {
  const b = new Uint32Array(1);
  // Rejection Sampling gegen Modulo-Verzerrung
  const lim = 0x100000000 - (0x100000000 % n);
  do crypto.getRandomValues(b); while (b[0] >= lim);
  return b[0] % n;
};
function startPassword(): string {
  for (;;) {
    const p = Array.from({ length: 12 }, () => PW[rnd(PW.length)]).join('');
    if (/\d/.test(p) && /[A-Za-z]/.test(p)) return p;
  }
}
const memberId = () => 'm' + Array.from({ length: 10 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[rnd(36)]).join('');

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return fail(405, 'Nur POST erlaubt.');

  const url = Deno.env.get('SUPABASE_URL')!;
  const auth = req.headers.get('Authorization') ?? '';
  const caller = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } });
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

  // Aufrufer: aktiver Wurzel-Leader (me() liefert nur aktive)
  const { data: who } = await caller.rpc('me');
  const me = Array.isArray(who) ? who[0] : null;
  if (!me) return fail(403, 'Nicht erlaubt.');
  const { data: row } = await admin.from('members').select('role, fk').eq('team_id', me.team_id).eq('id', me.id).single();
  if (!row || row.role !== 'leader' || row.fk !== null) return fail(403, 'Nur der Teamleiter darf Partner verwalten.');
  const team = me.team_id as string;

  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return fail(400, 'Ungültige Anfrage.'); }
  if (!b || typeof b !== 'object' || Array.isArray(b)) return fail(400, 'Ungültige Anfrage.');
  const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

  if (b.action === 'create') {
    const name = str(b.name), email = str(b.email).toLowerCase(), stufe = str(b.stufe), fk = str(b.fk);
    if (!name) return fail(400, 'Bitte einen Namen angeben.');
    if (name.length > 100) return fail(400, 'Der Name ist zu lang (höchstens 100 Zeichen).');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail(400, 'Bitte eine gültige E-Mail-Adresse angeben.');
    const { data: st } = await admin.from('stufen').select('id').eq('team_id', team).eq('id', stufe).maybeSingle();
    if (!st) return fail(400, 'Diese Karrierestufe gibt es nicht.');
    const { data: boss } = await admin.from('members').select('id').eq('team_id', team).eq('id', fk).maybeSingle();
    if (!boss) return fail(400, 'Diese Führungskraft gibt es im Team nicht.');

    const pw = startPassword();
    const { data: u, error: ue } = await admin.auth.admin.createUser({
      email, password: pw, email_confirm: true, user_metadata: { must_change: true },
    });
    if (ue || !u?.user) {
      const dup = (ue as { code?: string } | null)?.code === 'email_exists' || /already|registered|exists/i.test(ue?.message ?? '');
      if (dup) return fail(409, 'Diese E-Mail-Adresse ist bereits vergeben.');
      if (ue?.status === 422) return fail(400, `Konto konnte nicht angelegt werden: ${ue.message}`);
      return fail(500, 'Konto konnte nicht angelegt werden.');
    }
    const id = memberId();
    const { error: ie } = await admin.from('members').insert({
      team_id: team, id, user_id: u.user.id, name, stufe, fk, role: 'partner', aktiv: true, mail: email,
    });
    if (ie) {
      const { error: de } = await admin.auth.admin.deleteUser(u.user.id); // keine Waisen
      if (de) return fail(500, 'Partner konnte nicht gespeichert werden, und das neue Konto konnte nicht entfernt werden. Bitte beim Support melden.');
      return fail(500, 'Partner konnte nicht gespeichert werden.');
    }
    return json({ member_id: id, start_password: pw });
  }

  if (b.action === 'reset' || b.action === 'deactivate' || b.action === 'activate') {
    const mid = str(b.member_id);
    const { data: m } = await admin.from('members').select('id, user_id').eq('team_id', team).eq('id', mid).maybeSingle();
    if (!m || !m.user_id) return fail(404, 'Partner nicht gefunden oder ohne Login.');

    if (b.action === 'reset') {
      const pw = startPassword();
      const { error } = await admin.auth.admin.updateUserById(m.user_id, { password: pw, user_metadata: { must_change: true } });
      return error ? fail(500, 'Passwort konnte nicht zurückgesetzt werden.') : json({ start_password: pw });
    }
    const off = b.action === 'deactivate';
    if (off && mid === me.id) return fail(400, 'Du kannst dich nicht selbst deaktivieren.');
    const { error: be } = await admin.auth.admin.updateUserById(m.user_id, { ban_duration: off ? '876000h' : 'none' });
    if (be) return fail(500, 'Konto konnte nicht geändert werden.');
    const { error: me2 } = await admin.from('members').update({ aktiv: !off }).eq('team_id', team).eq('id', mid);
    return me2 ? fail(500, 'Status konnte nicht gespeichert werden.') : json({ ok: true });
  }

  return fail(400, 'Unbekannte Aktion.');
});
