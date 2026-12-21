import { describe, it, expect } from 'vitest';
import { weekOf, kw, monthKey, holidaysBY, workDays } from '../src/time.js';

describe('time', () => {
  it('weekOf / kw', () => {
    expect(weekOf(new Date('2026-12-10'))).toBe(50);
    expect(kw(54)).toBe('KW 1/2027');
    expect(kw(50)).toBe('KW 50');
  });
  it('holidaysBY 2027', () => {
    const h = holidaysBY(2027);
    for (const d of ['2027-03-26', '2027-03-29', '2027-05-06', '2027-05-17', '2027-05-27', '2027-01-06']) expect(h.has(d)).toBe(true);
  });
  it('holidaysBY 2028', () => {
    const h = holidaysBY(2028);
    expect(h.has('2028-04-14')).toBe(true);
    expect(h.has('2028-06-15')).toBe(true);
  });
  it('monthKey', () => expect(monthKey(53)).toBe('2026-12'));
  it('workDays', () => {
    expect(workDays(52)).toBe(3);
    expect(workDays(54)).toBe(4);
  });
});

import { weeksOf, dIso, wDate, TODAY, NOW } from '../src/time.js';
describe('compat', () => {
  it('weeksOf / dIso / wDate / NOW', () => {
    expect(weeksOf('2026-12')).toEqual([49, 50, 51, 52, 53]);
    expect(dIso(1, 0)).toBe('2025-12-29');
    expect(wDate(1, 0).toISOString()).toBe('2025-12-29T00:00:00.000Z');
    expect(TODAY()).toMatch(/^\d{4}-\d\d-\d\d$/);
    expect(typeof NOW()).toBe('number');
  });
});
