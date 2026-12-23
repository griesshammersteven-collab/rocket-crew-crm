// Speicherschicht: bildet das In-Memory-Objekt S auf Supabase-Tabellen ab und schreibt nur geänderte Zeilen.
// Schnappschuss = toRows(S) nach Laden/Speichern; gelöscht wird nur, was darin war und jetzt fehlt.

// Reihenfolge = Schreibreihenfolge (Löschen umgekehrt)
const PK = {
  teams: ['id'], members: ['team_id', 'id'], stufen: ['team_id', 'id'],
  entries: ['team_id', 'member', 'week'], plans: ['team_id', 'member', 'week'],
  month_plans: ['team_id', 'member', 'month'], reflections: ['team_id', 'member', 'week'],
  urlaub: ['team_id', 'member', 'week'], leads: ['team_id', 'id'], lead_notes: ['team_id', 'id'],
  tasks: ['team_id', 'id'], termine: ['team_id', 'id'], mindmaps: ['team_id', 'member'], rechner: ['team_id', 'member'],
};
export const TABLES = Object.keys(PK);

const canon = (v) => JSON.stringify(v, (k, x) =>
  x && typeof x === 'object' && !Array.isArray(x)
    ? Object.fromEntries(Object.keys(x).sort().map((c) => [c, x[c]])) : x);
const rowKey = (t, r) => [t, ...PK[t].map((c) => r[c])].join('|');
const omit = (o, ...ks) => Object.fromEntries(Object.entries(o).filter(([k]) => !ks.includes(k)));
const PREF_KEYS = ['hz', 'dsg', 'sty']; // Widgets/Fokus, Design, Stil: nur Prefs des eigenen Nutzers

const copy = (m) => new Map([...m].map(([t, rows]) => [t, new Map([...rows].map(([k, r]) => [k, JSON.parse(JSON.stringify(r))]))]));

export function toRows(S, { team_id: T, me, role }) {
  const out = new Map(TABLES.map((t) => [t, new Map()]));
  const add = (t, row, ...id) => out.get(t).set([t, T, ...id].join('|'), row);
  const row = (o) => ({ team_id: T, ...o });

  const lead = role === 'leader'; // teams, stufen und fremde Mitgliederzeilen darf nur die Leitung schreiben (RLS)
  if (lead) add('teams', { id: T, settings: { ...S.tset, pos: S.pos, fun: S.fun } }, T);
  for (const p of S.p || []) {
    if (!lead && p.id !== me) continue;
    const r = row({
      id: p.id, name: p.name ?? '', stufe: p.stufe, fk: p.fk ?? null, role: p.role ?? 'partner',
      aktiv: p.aktiv ?? true, seit: p.seit ?? null, ziel_e: p.zielE ?? null, verd: p.verd ?? 0, // NOT NULL-Spalten nie null/undefined
      folge_soll: p.folgeSoll ?? 0, folge_ist: p.folgeIst ?? 0, mail: p.mail ?? null,
    });
    const prefs = p.id === me && Object.fromEntries(PREF_KEYS.filter((k) => S[k] !== undefined).map((k) => [k, S[k]]));
    if (lead) { if (prefs) r.prefs = prefs; add('members', r, p.id); }
    else add('members', { team_id: T, id: p.id, name: r.name, mail: r.mail, verd: r.verd, folge_soll: r.folge_soll, folge_ist: r.folge_ist, prefs }, p.id); // nie fk, role, aktiv, stufe, ziel_e
  }
  if (lead) (S.st || []).forEach((s, i) => add('stufen', row({ id: s.id, ord: i, name: s.name ?? '', ziel: s.ziel, eur: s.eur, erf: s.erf, dif: s.dif ?? null }), s.id));
  for (const [t, src] of [['entries', S.e], ['plans', S.plan], ['reflections', S.refl], ['urlaub', S.urlaub]])
    for (const m in src || {}) for (const w in src[m]) {
      const v = src[m][w];
      add(t, row({ member: m, week: +w, ...(t === 'reflections' ? { text: v } : t === 'urlaub' ? {} : { data: v }) }), m, w);
    }
  for (const m in S.mplan || {}) for (const k in S.mplan[m]) add('month_plans', row({ member: m, month: k, data: S.mplan[m][k] }), m, k);
  for (const l of S.l || []) {
    add('leads', row({ id: l.id, owner: l.owner ?? l.pt ?? me, pt: l.pt ?? null, data: omit(l, 'id', 'no', 'pt', 'owner') }), l.id);
    for (const n of l.no || []) add('lead_notes', row({ id: n.id, lead: l.id, by: n.by, d: n.d, t: n.t, x: n.x }), n.id);
  }
  for (const o of S.own || []) add('tasks', row({ id: o.id, owner: o.by, t: o.t, d: o.d, done: !!o.done }), o.id);
  for (const t of S.t || []) if (t.von === me) add('termine', row({ id: t.id, von: t.von, an: t.an || [], data: omit(t, 'id', 'von', 'an', 'no', 'r', 'vs'), notes: t.no || [] }), t.id);
  for (const m of new Set([...Object.keys(S.mm || {}), ...Object.keys(S.mmc || {})]))
    add('mindmaps', row({ member: m, cats: S.mmc?.[m] ?? [], items: S.mm?.[m] ?? [] }), m);
  if (S.rc) add('rechner', row({ member: me, rows: S.rc }), me);
  return copy(out); // tiefe Kopie: spätere In-place-Änderungen an S dürfen den Schnappschuss nicht mitändern
}

const PAGE = 1000;

export async function load(client, { team_id: T, me }) {
  const R = {};
  for (const t of TABLES) {
    R[t] = [];
    for (let from = 0; ; from += PAGE) { // Supabase kappt bei 1000 Zeilen: seitenweise lesen
      let q = client.from(t).select('*').eq(t === 'teams' ? 'id' : 'team_id', T);
      for (const c of PK[t]) q = q.order(c);
      const { data, error } = await q.range(from, from + PAGE - 1);
      if (error) throw error;
      R[t].push(...(data || []));
      if ((data || []).length < PAGE) break;
    }
  }
  const S = { p: [], st: [], e: {}, plan: {}, mplan: {}, refl: {}, urlaub: {}, l: [], own: [], t: [], mm: {}, mmc: {} };
  const set = (o, m, k, v) => ((o[m] ||= {})[k] = v);
  const team = R.teams[0]?.settings || {};
  if (team.pos) S.pos = team.pos;
  if (team.fun) S.fun = team.fun;
  S.tset = omit(team, 'pos', 'fun');
  for (const r of R.members) {
    const p = { id: r.id, name: r.name, stufe: r.stufe, fk: r.fk, role: r.role, aktiv: r.aktiv, seit: r.seit, verd: r.verd, folgeSoll: r.folge_soll, folgeIst: r.folge_ist, mail: r.mail };
    if (r.ziel_e != null) p.zielE = r.ziel_e;
    S.p.push(p);
    if (r.id === me) for (const k of PREF_KEYS) if (r.prefs?.[k] !== undefined) S[k] = r.prefs[k];
  }
  S.st = R.stufen.sort((a, b) => a.ord - b.ord).map((r) => {
    const s = { id: r.id, name: r.name, ziel: r.ziel, eur: r.eur, erf: r.erf };
    if (r.dif != null) s.dif = r.dif;
    return s;
  });
  for (const r of R.entries) set(S.e, r.member, r.week, r.data);
  for (const r of R.plans) set(S.plan, r.member, r.week, r.data);
  for (const r of R.month_plans) set(S.mplan, r.member, r.month, r.data);
  for (const r of R.reflections) set(S.refl, r.member, r.week, r.text);
  for (const r of R.urlaub) set(S.urlaub, r.member, r.week, true);
  const notes = {};
  for (const r of R.lead_notes) (notes[r.lead] ||= []).push({ id: r.id, by: r.by, d: r.d, t: r.t, x: r.x });
  S.l = R.leads.map((r) => {
    const l = { ...r.data, id: r.id, pt: r.pt, owner: r.owner };
    if (notes[r.id]) l.no = notes[r.id].sort((a, b) => (a.d + a.t).localeCompare(b.d + b.t));
    return l;
  });
  S.own = R.tasks.map((r) => ({ id: r.id, by: r.owner, t: r.t, d: r.d, done: r.done }));
  S.t = R.termine.map((r) => {
    const t = { ...r.data, id: r.id, von: r.von, an: r.an || [] };
    if (r.notes?.length) t.no = r.notes;
    if (r.answers?.r) t.r = r.answers.r;
    if (r.answers?.vs) t.vs = r.answers.vs;
    return t;
  });
  for (const r of R.mindmaps) { S.mm[r.member] = r.items; S.mmc[r.member] = r.cats; }
  const rc = R.rechner.find((r) => r.member === me);
  if (rc) S.rc = rc.rows;
  return S;
}

export function diff(prev, next) {
  const upserts = new Map(), deletes = new Map();
  const push = (m, t, v) => m.set(t, [...(m.get(t) || []), v]);
  for (const [t, rows] of next) for (const [k, r] of rows) {
    const old = prev.get(t)?.get(k);
    if (!old || canon(old) !== canon(r)) push(upserts, t, r);
  }
  for (const [t, rows] of prev) for (const k of rows.keys()) if (!next.get(t)?.has(k)) push(deletes, t, k);
  return { upserts, deletes };
}

// ---- Controller: save() bleibt argumentlos wie in der Demo ----
let ctx, snap, queue = new Map(), timer, running = Promise.resolve(), status;
const listeners = new Set();
const emit = (s) => { if (s !== status) { status = s; listeners.forEach((f) => f(s)); } };

export const onStatus = (cb) => { listeners.add(cb); return () => listeners.delete(cb); };

// Aufrufen, nachdem S aus load() gebaut ist (Schnappschuss = aktueller Stand von S)
export function init({ client, team_id, me, role, getS }) {
  ctx = { client, team_id, me, role, getS };
  snap = toRows(getS(), ctx);
  queue = new Map();
  clearTimeout(timer);
  emit('saved');
}

export function save() {
  const next = toRows(ctx.getS(), ctx);
  const { upserts, deletes } = diff(snap, next);
  for (const [t, rows] of upserts) for (const r of rows) {
    // Partner dürfen nur die eigene Zeile ändern, und zwar per UPDATE: ein Upsert prüft NOT NULL auf der Insert-Zeile
    if (t === 'members' && ctx.role !== 'leader') queue.set(rowKey(t, r), { t, upd: omit(r, 'team_id', 'id'), match: { team_id: r.team_id, id: r.id } });
    else if (t === 'teams') queue.set(rowKey(t, r), { t, upd: { settings: r.settings }, match: { id: r.id } }); // Upsert scheitert an teams.name NOT NULL
    else queue.set(rowKey(t, r), { t, up: r });
  }
  for (const [t, keys] of deletes) for (const k of keys) {
    const old = snap.get(t).get(k);
    queue.set(rowKey(t, old), { t, del: Object.fromEntries(PK[t].map((c) => [c, old[c]])) });
  }
  snap = next; // die Warteschlange hält den Unterschied, bis er geschrieben ist
  if (!queue.size) return;
  emit('saving');
  clearTimeout(timer);
  timer = setTimeout(flush, 400);
}

// Eine Zeile gilt als schon gespeichert (known: der Server hat sie selbst geschrieben) oder wird beim nächsten save() sicher geschrieben
export function mark(t, id, known) {
  const k = [t, ctx.team_id, id].join('|'), r = toRows(ctx.getS(), ctx).get(t).get(k);
  if (known && r) snap.get(t).set(k, r); else snap.get(t).delete(k);
}

let lastErr = null;
export const lastError = () => lastErr;
// Wiederholbar (Queue bleibt, 'offline'): geworfene Fehler, Status 0 (Safari: "Load failed"), 401 (JWT abgelaufen), 408, 429, 5xx.
// Dauerhaft (parken, 'error'): übrige 4xx wie 403/RLS oder 409/Constraint. Der Status steht auf der Antwort, nicht am Fehler.
const retryable = (e, status) => status === 0 || status === 401 || status === 408 || status === 429 || status >= 500
  || /load failed|failed to fetch|network|timeout/i.test(e?.message || '');

export function flush() {
  return (running = running.then(async () => {
    const ops = [...queue];
    if (!ops.length) return emit(lastErr ? 'error' : 'saved');
    emit('saving');
    const { client } = ctx, done = (o, k) => queue.get(k) === o && queue.delete(k);
    const bad = (e, items) => { // dauerhaft abgelehnt: melden und parken, damit der Rest weiterschreibt
      console.error('Speichern abgelehnt', items.map(([, o]) => o.t), e);
      lastErr = e; items.forEach(([k, o]) => done(o, k));
    };
    const run = async (items, fn) => { // true = weiter, false = offline
      try {
        const res = await fn(items);
        if (res?.error) return fail(res.error, res.status, items, fn);
        items.forEach(([k, o]) => done(o, k));
      } catch (e) {
        return fail(e, 0, items, fn); // geworfen = Netzwerk
      }
      return true;
    };
    const fail = async (e, status, items, fn) => {
      if (retryable(e, status)) return false;
      if (items.length > 1) { for (const it of items) if (!(await run([it], fn))) return false; }
      else bad(e, items);
      return true;
    };
    lastErr = null;
    for (const t of TABLES) {
      const groups = new Map(); // supabase-js setzt fehlende Spalten einer Charge auf NULL: nur Zeilen mit gleichen Spalten zusammen
      for (const it of ops) if (it[1].t === t && it[1].up) {
        const sig = Object.keys(it[1].up).sort().join();
        groups.set(sig, [...(groups.get(sig) || []), it]);
      }
      for (const it of ops) if (it[1].t === t && it[1].upd)
        if (!(await run([it], ([[, o]]) => client.from(t).update(o.upd).match(o.match)))) return emit('offline'); // 0 Zeilen = ok
      for (const items of groups.values())
        if (!(await run(items, (g) => client.from(t).upsert(g.map(([, o]) => o.up), { onConflict: PK[t].join(',') })))) return emit('offline');
    }
    for (const t of [...TABLES].reverse())
      for (const it of ops) if (it[1].t === t && it[1].del)
        if (!(await run([it], ([[, o]]) => client.from(t).delete().match(o.del)))) return emit('offline');
    emit(lastErr ? 'error' : queue.size ? 'saving' : 'saved');
  }));
}
