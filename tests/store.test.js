import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { load, toRows, diff, init, save, mark, onStatus, lastError } from '../src/store.js';

const ctx = { team_id: 'T1', me: 'L', role: 'leader' };

const mkS = () => ({
  p: [
    { id: 'L', role: 'leader', name: 'Thomas', stufe: 's5', fk: null, aktiv: true, seit: 2009, zielE: null, mail: 'l@beispiel.de', verd: 25000, folgeSoll: 10000, folgeIst: 9200 },
    { id: 'p1', role: 'partner', name: 'Jana', stufe: 's3', fk: 'L', aktiv: true, seit: 2015, zielE: 80, verd: 5000, folgeSoll: 3000, folgeIst: 2700 },
  ],
  st: [{ id: 's0', name: 'VM03', ziel: 30, eur: 2, erf: 1 }, { id: 's3', name: 'GSL', ziel: 90, eur: 8, erf: 4, dif: 3 }],
  e: { L: { 50: { pl: 10, ei: 5, ab: 3, te: 4, et: 2, be: 1, re: 0, em: 3 } }, p1: { 50: { pl: 8, ei: 2 } } },
  plan: { L: { 51: { ei: 12 } } },
  mplan: { L: { '2026-12': { ei: 40 } } },
  refl: { L: { 50: 'Gute Woche' } },
  urlaub: { p1: { 52: true } },
  l: [{ id: 'l1', vn: 'A', nn: 'B', st: 'anfrage', pt: 'p1', hist: [{ st: 'anfrage', d: '2026-12-01' }], telOk: true, nf: 0, no: [{ id: 'n1', by: 'p1', d: '2026-12-01', t: '10:00', x: 'Notiz' }] }, { id: 'l2', vn: 'C', st: 'termin', pt: null }],
  own: [{ id: 'o1', by: 'L', t: 'Anrufen', d: '2026-12-22', done: false }],
  t: [{ id: 't1', von: 'L', an: ['p1'], titel: 'Meeting', d: '2026-12-21', s: 540, min: 60, ort: 'Video', notiz: '', r: { L: 'ja' }, vs: {}, no: [{ id: 't1n0', by: 'L', d: '2026-12-20', t: '08:00', x: 'Agenda' }] }],
  mm: { L: [{ id: 'm1', cat: 'c1', n: 'X' }] }, mmc: { L: [{ id: 'c1', n: 'Idee' }] },
  rc: [{ sp: 'Kfz', ab: 62.4 }],
  pos: [{ k: 'te', t: 'Termine' }], fun: { a: 1 },
  hz: { fok: ['a', '', ''], nz: 'x' }, dsg: 'gold', sty: 'ag',
});

// Mini-Supabase: Tabellen im Speicher, Aufrufformen wie supabase-js v2
function mockClient(S0) {
  const tables = {};
  for (const [t, rows] of toRows(S0, ctx)) tables[t] = [...rows.values()].map((r) => JSON.parse(JSON.stringify(r)));
  const calls = [];
  const c = { tables, calls, fail: false, reject: null };
  c.from = (t) => {
    tables[t] ||= [];
    const guard = () => { if (c.fail) throw new TypeError('Failed to fetch'); };
    const denied = () => (c.reject === t ? { data: null, error: { message: 'RLS', code: '42501', details: '', hint: '' }, status: c.status ?? 403, statusText: 'Forbidden' } : null);
    const pkOf = (r, cols) => cols.map((k) => r[k]).join('|');
    return {
      select: () => {
        let rows = tables[t];
        const q = {
          eq: (k, v) => { rows = rows.filter((r) => r[k] === v); return q; },
          order: () => q,
          range: async (from, to) => { guard(); calls.push(['range', t, from]); return { data: rows.slice(from, Math.min(to + 1, from + 1000)).map((r) => ({ ...r })), error: null }; },
        };
        return q;
      },
      upsert: async (rows, { onConflict }) => {
        guard(); calls.push(['upsert', t, rows.length]);
        if (denied()) return denied();
        if (t === 'teams' && rows.some((r) => !('name' in r))) return { data: null, error: { code: '23502', message: 'null value in column "name" violates not-null constraint' }, status: 400, statusText: 'Bad Request' };
        if (t === 'members' && rows.some((r) => !('name' in r))) return { data: null, error: { code: '23502', message: 'null value in column "name" violates not-null constraint' }, status: 400, statusText: 'Bad Request' };
        const cols = onConflict.split(','), union = [...new Set(rows.flatMap(Object.keys))];
        for (const r of rows) {
          const full = Object.fromEntries(union.map((k) => [k, r[k] ?? null])); // wie supabase-js: fehlende Spalten der Charge -> NULL
          const i = tables[t].findIndex((x) => pkOf(x, cols) === pkOf(r, cols));
          if (i < 0) tables[t].push(JSON.parse(JSON.stringify(full)));
          else Object.assign(tables[t][i], JSON.parse(JSON.stringify(full)));
        }
        return { error: null };
      },
      update: (v) => ({
        match: async (m) => {
          guard(); calls.push(['update', t, m]);
          if (denied()) return denied();
          for (const x of tables[t]) if (Object.entries(m).every(([k, val]) => x[k] === val)) Object.assign(x, JSON.parse(JSON.stringify(v)));
          return { data: null, error: null, status: 204 };
        },
      }),
      delete: () => ({
        match: async (m) => {
          guard(); calls.push(['delete', t, m]);
          if (denied()) return denied();
          tables[t] = tables[t].filter((x) => !Object.entries(m).every(([k, v]) => x[k] === v));
          return { error: null };
        },
      }),
    };
  };
  return c;
}

describe('diff', () => {
  it('eine geänderte Wochen-Zahl ergibt genau eine Upsert-Zeile in entries', () => {
    const S = mkS(), prev = toRows(S, ctx);
    S.e.L[50].ei = 6;
    const { upserts, deletes } = diff(prev, toRows(S, ctx));
    expect([...upserts.keys()]).toEqual(['entries']);
    expect(upserts.get('entries')).toHaveLength(1);
    expect(upserts.get('entries')[0]).toMatchObject({ member: 'L', week: 50, data: { ei: 6 } });
    expect(deletes.size).toBe(0);
  });
});

describe('load', () => {
  it('Rundlauf load -> toRows -> diff ist leer', async () => {
    const S0 = mkS(), client = mockClient(S0);
    const S = await load(client, ctx);
    expect(S.e.L[50].ei).toBe(5);
    expect(S.l[0].no[0].x).toBe('Notiz');
    expect(S.hz.nz).toBe('x');
    const { upserts, deletes } = diff(toRows(S0, ctx), toRows(S, ctx));
    expect(upserts.size + deletes.size).toBe(0);
  });
});

describe('save', () => {
  let S, client, status;
  beforeEach(async () => {
    vi.useFakeTimers();
    S = mkS();
    client = mockClient(S);
    status = [];
    onStatus((s) => status.push(s));
    init({ client, ...ctx, getS: () => S });
  });
  afterEach(() => vi.useRealTimers());

  it('entprellt 400 ms und schreibt nur die geänderte Zeile', async () => {
    S.e.L[50].ei = 9; save();
    await vi.advanceTimersByTimeAsync(399);
    expect(client.calls).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(client.calls).toEqual([['upsert', 'entries', 1]]);
    expect(status.at(-1)).toBe('saved');
  });

  it('Zeile nur auf dem Server (Gerät B) bleibt erhalten', async () => {
    client.tables.entries.push({ team_id: 'T1', member: 'p1', week: 49, data: { ei: 1 } });
    client.tables.leads.push({ team_id: 'T1', id: 'lB', owner: 'p1', pt: 'p1', data: {} });
    S.l = S.l.filter((l) => l.id !== 'l2'); // bekannte Zeile gelöscht
    S.e.L[50].ei = 7; save();
    await vi.advanceTimersByTimeAsync(400);
    expect(client.tables.entries.some((r) => r.week === 49)).toBe(true);
    expect(client.tables.leads.map((r) => r.id).sort()).toEqual(['l1', 'lB']);
  });

  it('löscht Notizen, die lokal entfernt wurden, per match', async () => {
    S.l[0].no = []; save();
    await vi.advanceTimersByTimeAsync(400);
    expect(client.calls).toEqual([['delete', 'lead_notes', { team_id: 'T1', id: 'n1' }]]);
  });

  it('Netzwerkfehler: offline, Warteschlange behält die Zeile, nächster save() schreibt sie', async () => {
    client.fail = true;
    S.e.L[50].ei = 11; save();
    await vi.advanceTimersByTimeAsync(400);
    expect(status.at(-1)).toBe('offline');
    expect(client.tables.entries.find((r) => r.member === 'L').data.ei).toBe(5);
    client.fail = false;
    S.refl.L[50] = 'neu'; save();
    await vi.advanceTimersByTimeAsync(400);
    expect(client.tables.entries.find((r) => r.member === 'L').data.ei).toBe(11);
    expect(client.tables.reflections[0].text).toBe('neu');
    expect(status.at(-1)).toBe('saved');
    expect(new Set(status)).toEqual(new Set(['saved', 'saving', 'offline']));
    expect(client.calls.filter((x) => x[0] === 'upsert').length).toBeGreaterThan(0);
  });

  it('prefs werden nur für me geschrieben', async () => {
    S.hz.nz = 'y'; save();
    await vi.advanceTimersByTimeAsync(400);
    const rows = toRows(S, ctx).get('members');
    expect(rows.get('members|T1|L').prefs.hz.nz).toBe('y');
    expect('prefs' in rows.get('members|T1|p1')).toBe(false);
    expect(client.tables.members.find((r) => r.id === 'L').prefs.hz.nz).toBe('y');
  });

  it('Charge mit prefs und ohne prefs nullt fremde prefs nicht', async () => {
    client.tables.members.find((r) => r.id === 'p1').prefs = { hz: { nz: 'fremd' } };
    S.hz.nz = 'z'; S.p[1].name = 'Jana W.'; save();
    await vi.advanceTimersByTimeAsync(400);
    expect(client.tables.members.find((r) => r.id === 'p1').prefs).toEqual({ hz: { nz: 'fremd' } });
    expect(client.tables.members.find((r) => r.id === 'p1').name).toBe('Jana W.');
    expect(client.tables.members.find((r) => r.id === 'L').prefs.hz.nz).toBe('z');
  });

  it('Safari "Load failed" mit status 0 an der Antwort ist offline, Queue bleibt', async () => {
    client.from = () => ({ upsert: async () => ({ data: null, error: { message: 'TypeError: Load failed', details: '', hint: '', code: '' }, status: 0, statusText: '' }) });
    S.e.L[50].ei = 1; save();
    await vi.advanceTimersByTimeAsync(400);
    expect(status.at(-1)).toBe('offline');
    expect(lastError()).toBeNull();
  });

  it.each([[503], [401], [429], [408]])('Status %i behält die Warteschlange (offline), danach wird geschrieben', async (st) => {
    client.reject = 'entries'; client.status = st;
    S.e.L[50].ei = 21; save();
    await vi.advanceTimersByTimeAsync(400);
    expect(status.at(-1)).toBe('offline');
    client.reject = null;
    S.refl.L[50] = 'x'; save();
    await vi.advanceTimersByTimeAsync(400);
    expect(client.tables.entries.find((r) => r.member === 'L').data.ei).toBe(21);
    expect(status.at(-1)).toBe('saved');
  });

  it('dauerhafte Ablehnung: Status error, lastError gesetzt, Rest wird geschrieben', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    client.reject = 'entries';
    S.e.L[50].ei = 1; S.refl.L[50] = 'ok'; save();
    await vi.advanceTimersByTimeAsync(400);
    expect(status.at(-1)).toBe('error');
    expect(lastError().code).toBe('42501');
    expect(spy).toHaveBeenCalled();
    expect(client.tables.reflections[0].text).toBe('ok');
    client.reject = null;
    S.refl.L[50] = 'zwei'; save(); // Warteschlange ist nicht mehr blockiert
    await vi.advanceTimersByTimeAsync(400);
    expect(status.at(-1)).toBe('saved');
    expect(client.tables.reflections[0].text).toBe('zwei');
    spy.mockRestore();
  });

  it('Änderung nur an t.r erzeugt keinen Upsert', () => {
    const prev = toRows(S, ctx);
    S.t[0].r.p1 = 'ja'; S.t[0].vs = { p1: { d: 'x' } };
    const { upserts } = diff(prev, toRows(S, ctx));
    expect(upserts.size).toBe(0);
    expect('answers' in toRows(S, ctx).get('termine').get('termine|T1|t1')).toBe(false);
  });
});

describe('load Details', () => {
  it('liest team-gefiltert und seitenweise, Antworten aus answers, nur bekannte prefs', async () => {
    const S0 = mkS(), client = mockClient(S0);
    client.tables.termine[0].answers = { r: { L: 'ja', p1: 'nein' }, vs: { p1: { d: 'y' } } };
    client.tables.members.find((r) => r.id === 'L').prefs = { hz: { nz: 'q' }, boese: 1 };
    client.tables.entries.push(...Array.from({ length: 1005 }, (_, i) => ({ team_id: 'T1', member: 'p1', week: 100 + i, data: {} })));
    client.tables.entries.push({ team_id: 'ANDERES', member: 'p1', week: 9, data: {} });
    const S = await load(client, ctx);
    expect(Object.keys(S.e.p1)).toHaveLength(1006);
    expect(client.calls.filter((x) => x[0] === 'range' && x[1] === 'entries').length).toBe(2);
    expect(S.t[0].r.p1).toBe('nein');
    expect(S.t[0].vs.p1.d).toBe('y');
    expect(S.boese).toBeUndefined();
    expect(S.p[0].mail).toBe('l@beispiel.de');
    expect('zielE' in S.p[0]).toBe(false);
  });
});

describe('Rollen (RLS-Review)', () => {
  it('fremde Termine erzeugen keine Schreibzeile, eigene schon', () => {
    const S = mkS();
    S.t.push({ id: 't2', von: 'p1', an: ['L'], titel: 'Fremd' });
    const rows = toRows(S, ctx).get('termine');
    expect([...rows.keys()]).toEqual(['termine|T1|t1']);
    const prev = toRows(S, ctx);
    S.t[1].titel = 'geändert'; S.t = S.t.filter((x) => x.id !== 't2');
    const d = diff(prev, toRows(S, ctx));
    expect(d.upserts.size + d.deletes.size).toBe(0);
  });

  it('Partner schreibt nie teams/stufen und nur eigene prefs', () => {
    const pc = { team_id: 'T1', me: 'p1', role: 'partner' };
    const S = mkS(), prev = toRows(S, pc);
    expect(prev.get('teams').size + prev.get('stufen').size).toBe(0);
    expect([...prev.get('members').values()].map((r) => Object.keys(r).sort())).toEqual([['folge_ist', 'folge_soll', 'id', 'mail', 'name', 'prefs', 'team_id', 'verd']]);
    S.fun = { neu: 1 }; S.pos.push({ k: 'x' }); S.st.pop(); S.p[0].name = 'X'; S.p[0].verd = 1; S.hz = { nz: 'neu' };
    const d = diff(prev, toRows(S, pc));
    expect([...d.upserts.keys()]).toEqual(['members']);
    expect(d.upserts.get('members')).toHaveLength(1);
    expect(d.upserts.get('members')[0]).toMatchObject({ id: 'p1', prefs: { hz: { nz: 'neu' } } });
    expect(d.deletes.size).toBe(0);
  });

  it('Leitung schreibt teams und stufen', () => {
    const S = mkS(), prev = toRows(S, ctx);
    S.fun = { neu: 1 }; S.st[0].ziel = 31;
    expect([...diff(prev, toRows(S, ctx)).upserts.keys()].sort()).toEqual(['stufen', 'teams']);
  });

  it('role bleibt erhalten (kein Ableiten aus fk), neue Mitglieder sind partner', async () => {
    const S0 = mkS(); S0.p[1].role = 'leader'; // Unterleitung mit fk
    const S = await load(mockClient(S0), ctx);
    expect(S.p.find((p) => p.id === 'p1').role).toBe('leader');
    expect(toRows(S, ctx).get('members').get('members|T1|p1').role).toBe('leader');
    S.p.push({ id: 'n', name: 'Neu', stufe: 's0', fk: 'L' });
    expect(toRows(S, ctx).get('members').get('members|T1|n').role).toBe('partner');
  });

  it('Partner schreibt eigene prefs per UPDATE (Upsert mit Teilspalten würde 23502 liefern)', async () => {
    vi.useFakeTimers();
    const S = mkS(), pc = { team_id: 'T1', me: 'p1', role: 'partner' }, client = mockClient(S), st = [];
    onStatus((x) => st.push(x));
    init({ client, ...pc, getS: () => S });
    S.hz = { nz: 'p1-notiz' }; S.dsg = 'ozean'; S.p[1].verd = 7777; S.p[1].stufe = 'sX'; S.p[1].fk = 'zz'; save();
    await vi.advanceTimersByTimeAsync(400);
    expect(client.calls).toEqual([['update', 'members', { team_id: 'T1', id: 'p1' }]]);
    expect(st.at(-1)).toBe('saved');
    expect(client.tables.members.find((r) => r.id === 'p1').prefs.hz.nz).toBe('p1-notiz');
    const row = client.tables.members.find((r) => r.id === 'p1');
    expect(row.name).toBe('Jana');
    expect(row.verd).toBe(7777);
    expect(row.stufe).toBe('s3'); // fk, stufe, role, aktiv, ziel_e werden nie geschickt
    expect(row.fk).toBe('L');
    vi.useRealTimers();
  });

  it('Leitung schreibt Team-Einstellungen per UPDATE statt Upsert', async () => {
    vi.useFakeTimers();
    const S = mkS(), client = mockClient(S), st = [];
    onStatus((x) => st.push(x));
    init({ client, ...ctx, getS: () => S });
    S.fun = { neu: 2 }; save();
    await vi.advanceTimersByTimeAsync(400);
    expect(client.calls).toEqual([['update', 'teams', { id: 'T1' }]]);
    expect(st.at(-1)).toBe('saved');
    expect(client.tables.teams[0].settings.fun).toEqual({ neu: 2 });
    vi.useRealTimers();
  });

  it('Mitgliederzeile der Leitung sendet NOT NULL-Spalten nie als null', () => {
    const S = mkS();
    S.p.push({ id: 'neu', fk: 'L', stufe: 's0' });
    S.st.push({ id: 's9' });
    const r = toRows(S, ctx).get('members').get('members|T1|neu');
    for (const k of ['name', 'role', 'aktiv', 'verd', 'folge_soll', 'folge_ist'])
      expect(r[k], k).not.toBeNull(), expect(r[k], k).not.toBeUndefined();
    expect(r).toMatchObject({ name: '', role: 'partner', aktiv: true, verd: 0, folge_soll: 0, folge_ist: 0 });
    expect(toRows(S, ctx).get('stufen').get('stufen|T1|s9').name).toBe('');
  });

  it('Lead behält owner wie geladen', () => {
    const S = mkS(); S.l[0].owner = 'L';
    expect(toRows(S, { ...ctx, me: 'p1' }).get('leads').get('leads|T1|l1').owner).toBe('L');
  });
});

describe('mark', () => {
  it('known: vom Server geschriebene fremde Namensliste wird nicht noch einmal geschrieben; ohne known wird die Zeile sicher geschrieben', async () => {
    vi.useFakeTimers();
    try {
      const S = mkS(), up = [];
      const ok = async () => ({ error: null });
      const client = { from: (t) => ({ upsert: async (r) => { up.push([t, r.map((x) => x.member)]); return { error: null }; }, update: () => ({ match: ok }), delete: () => ({ match: ok }) }) };
      init({ client, ...ctx, getS: () => S });
      S.mm.p1 = [{ id: 'n1', cat: 'wp', n: 'Neu' }];
      mark('mindmaps', 'p1', true);
      save(); await vi.advanceTimersByTimeAsync(1000);
      expect(up).toEqual([]);
      mark('mindmaps', 'L');
      save(); await vi.advanceTimersByTimeAsync(1000);
      expect(up).toEqual([['mindmaps', ['L']]]);
    } finally { vi.useRealTimers(); }
  });
});
