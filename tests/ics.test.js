// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { toIcs, toIcsAll, downloadIcs } from '../src/ics.js';

const base = { id: 't1', von: 'Steven', an: ['Anna'], art: 'Beratung', titel: 'Gespräch, Angebot', d: '2026-12-14', s: 960, min: 90, ort: 'Büro', notiz: 'geheim' };

const unfold = (s) => s.replace(/\r\n[ \t]/g, '');

describe('ics', () => {
  it('Termin 14.12.2026 16:00, 90 Min → TZID-Zeiten, CRLF, Komma maskiert', () => {
    const out = toIcs(base, { tz: 'Europe/Berlin' });
    expect(out).toContain('DTSTART;TZID=Europe/Berlin:20261214T160000');
    expect(out).toContain('DTEND;TZID=Europe/Berlin:20261214T173000');
    expect(out).toContain('SUMMARY:Gespräch\\, Angebot');
    expect(out).toContain('UID:t1@rocket-crew');
    expect(out).toContain('PRODID:-//Rocket Crew//CRM//DE');
    expect(out).toContain('BEGIN:VTIMEZONE');
    expect(out).toContain('TZID:Europe/Berlin');
    expect(out.replace(/\r\n/g, '')).not.toMatch(/\n/);
    expect(out.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });

  it('Kundennamen und Notiz stehen nicht im Kalendereintrag', () => {
    const out = toIcs(base);
    expect(out).not.toContain('Anna');
    expect(out).not.toContain('geheim');
    expect(out).not.toContain('DESCRIPTION');
  });

  it('Termin über Mitternacht endet am Folgetag', () => {
    const out = toIcs({ ...base, d: '2026-12-31', s: 1410, min: 90 }); // 23:30 + 90 min
    expect(out).toContain('DTSTART;TZID=Europe/Berlin:20261231T233000');
    expect(out).toContain('DTEND;TZID=Europe/Berlin:20270101T010000');
  });

  it('lange Zeilen werden nach 75 Oktette gefaltet und lassen sich wieder entfalten', () => {
    const titel = 'Äußerst langer Terminbetreff mit vielen Wörtern '.repeat(4).trim();
    const out = toIcs({ ...base, titel });
    for (const line of out.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    expect(out).toMatch(/\r\n /);
    expect(unfold(out)).toContain(`SUMMARY:${titel}`);
  });

  it('toIcsAll: zwei Termine ergeben zwei VEVENTs in einem VCALENDAR', () => {
    const out = toIcsAll([base, { ...base, id: 't2', d: '2026-12-15', s: 540, min: 60, titel: 'Zweiter' }]);
    expect(out.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(out.match(/BEGIN:VCALENDAR/g)).toHaveLength(1);
    expect(out).toContain('UID:t2@rocket-crew');
    expect(out).toContain('DTSTART;TZID=Europe/Berlin:20261215T090000');
  });
});

describe('downloadIcs', () => {
  it('gibt die Object-URL erst nach dem Download frei', () => {
    vi.useFakeTimers();
    URL.createObjectURL = vi.fn(() => 'blob:ics');
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    downloadIcs([base], 'termin.ics');
    expect(click).toHaveBeenCalledTimes(1);
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:ics');
    click.mockRestore(); vi.useRealTimers();
  });
});
