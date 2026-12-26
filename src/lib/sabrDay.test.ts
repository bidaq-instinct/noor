import { describe, expect, it } from 'vitest';
import { canProtect, isProtected, normaliseSabrDays, protectDay, sabrDayUsedIn, unprotectDay } from './sabrDay';

describe('Sabr Day allowance', () => {
  it('allows one protected day per month', () => {
    const one = protectDay([], '2026-12-20');
    expect(one).toEqual(['2026-12-20']);
    expect(sabrDayUsedIn(one, '2026-12-26')).toBe('2026-12-20');
    expect(canProtect(one, '2026-12-26')).toBe(false);
    expect(protectDay(one, '2026-12-26')).toEqual(['2026-12-20']);
  });

  it('gives each new month its own allowance', () => {
    const days = protectDay(protectDay([], '2026-11-30'), '2026-12-02');
    expect(days).toEqual(['2026-11-30', '2026-12-02']);
    expect(canProtect(days, '2027-01-01')).toBe(true);
  });

  it('protecting the same day twice changes nothing', () => {
    const days = protectDay([], '2026-12-20');
    expect(protectDay(days, '2026-12-20')).toEqual(days);
  });

  it('can take the protection back', () => {
    const days = protectDay([], '2026-12-20');
    expect(unprotectDay(days, '2026-12-20')).toEqual([]);
    expect(isProtected(days, '2026-12-20')).toBe(true);
  });

  it('rejects junk from a backup', () => {
    expect(normaliseSabrDays(['2026-12-20', '2026-12-20', 'nope', 4, null])).toEqual(['2026-12-20']);
    expect(normaliseSabrDays('nope')).toEqual([]);
  });
});
