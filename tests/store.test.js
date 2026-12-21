import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { load, toRows, diff, init, save, onStatus, flush } from '../src/store.js';

const ctx = { team_id: 'T1', me: 'L' };

const mkS = () => ({
  p: [
    { id: 'L', name: 'Thomas', stufe: 's5', fk: null, aktiv: true, seit: 2009, verd: 25000, folgeSoll: 10000, folgeIst: 9200 },
    { id: 'p1', name: 'Jana', stufe: 's3', fk: 'L', aktiv: true, seit: 2015, zielE: 80, verd: 5000, folgeSoll: 3000, folgeIst: 2700 },
  ],
  st: [{ id: 's0', name: 'VM03', ziel: 30, eur: 2, erf: 1 }, { id: 's3', name: 'GSL', ziel: 90, eur: 8, erf: 4, dif: 3 }],
  e: { L: { 50: { pl: 10, ei: 5, ab: 3, te: 4, et: 2, be: 1, re: 0, em: 3 } }, p1: { 50: { pl: 8, ei: 2 } } },
  plan: { L: { 51: { ei: 12 } } },
  mplan: { L: { '2026-12': { ei: 40 } } },
  refl: { L: { 50: 'Gute Woche' } },
  urlaub: { p1: { 52: true } },
  l: [{ id: 'l1', vn: 'A', nn: 'B', st: 'anfrage', pt: 'p1', no: [{ id: 'n1', by: 'p1', d: '2026-12-01', t: '10:00', x: 'Notiz' }] }, { id: 'l2', vn: 'C', st: 'termin', pt: null }],
  own: [{ id: 'o1', by: 'L', t: 'Anrufen', d: '2026-12-22', done: false }],
  t: [{ id: 't1', von: 'L', an: ['p1'], titel: 'Meeting', d: '2026-12-21', s: 540, r: { L: 'ja' }, no: [{ id: 't1n0', by: 'L', d: '2026-12-20', t: '08:00', x: 'Agenda' }] }],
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
  const c = { tables, calls, fail: false };
  c.from = (t) => {
    tables[t] ||= [];
    const guard = () => { if (c.fail) throw new Error('Netzwerk'); };
    const pkOf = (r, cols) => cols.map((k) => r[k]).join('|');
    return {
      select: async () => { guard(); return { data: tables[t].map((r) => ({ ...r })), error: null }; },
      upsert: async (rows, { onConflict }) => {
        guard(); calls.push(['upsert', t, rows.length]);
        const cols = onConflict.split(',');
        for (const r of rows) {
          const i = tables[t].findIndex((x) => pkOf(x, cols) === pkOf(r, cols));
          if (i < 0) tables[t].push(JSON.parse(JSON.stringify(r)));
          else Object.assign(tables[t][i], JSON.parse(JSON.stringify(r)));
        }
        return { error: null };
      },
      delete: () => ({
        match: async (m) => {
          guard(); calls.push(['delete', t, m]);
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
  });

  it('prefs werden nur für me geschrieben', async () => {
    S.hz.nz = 'y'; save();
    await vi.advanceTimersByTimeAsync(400);
    const rows = toRows(S, ctx).get('members');
    expect(rows.get('members|T1|L').prefs.hz.nz).toBe('y');
    expect('prefs' in rows.get('members|T1|p1')).toBe(false);
    expect(client.tables.members.find((r) => r.id === 'L').prefs.hz.nz).toBe('y');
  });
});
