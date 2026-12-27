import { describe, expect, it } from 'vitest';
import { adhkarWindow, getNextAction, openPrayer, type NextActionState } from './nextAction';

const day = '2026-12-26';
const at = (h: number, m = 0) => new Date(2026, 11, 26, h, m, 0);

const prayers = [
  { key: 'fajr' as const, name: 'الفجر', at: at(5, 15) },
  { key: 'dhuhr' as const, name: 'الظهر', at: at(11, 55) },
  { key: 'asr' as const, name: 'العصر', at: at(15, 10) },
  { key: 'maghrib' as const, name: 'المغرب', at: at(17, 30) },
  { key: 'isha' as const, name: 'العشاء', at: at(19, 0) },
];

const base = (over: Partial<NextActionState> = {}): NextActionState => ({
  now: at(13, 0),
  prayers,
  prayerLog: { [day]: { fajr: 'prayed', dhuhr: 'prayed', asr: 'prayed', maghrib: 'prayed', isha: 'prayed' } },
  today: day,
  adhkarCountedToday: 5,
  habits: [{ id: 'h1', name: 'ورد القرآن', order: 1, createdAt: '2026-12-01' }],
  habitLog: { [day]: { h1: 'done' } },
  khatma: null,
  khatmaPagesLeft: 0,
  hifzDue: 0,
  hasReading: true,
  ...over,
});

describe('openPrayer', () => {
  it('is the last prayer that has passed, and nothing before Fajr', () => {
    expect(openPrayer({ now: at(4, 0), prayers })).toBeNull();
    expect(openPrayer({ now: at(6, 0), prayers })?.key).toBe('fajr');
    expect(openPrayer({ now: at(12, 30), prayers })?.key).toBe('dhuhr');
    expect(openPrayer({ now: at(23, 0), prayers })?.key).toBe('isha');
  });
});

describe('adhkarWindow', () => {
  it('has a morning and an evening window and quiet hours between them', () => {
    expect(adhkarWindow(6)).toBe('morning');
    expect(adhkarWindow(13)).toBeNull();
    expect(adhkarWindow(19)).toBe('evening');
    expect(adhkarWindow(2)).toBeNull();
  });
});

describe('getNextAction', () => {
  it('suggests the open prayer when it is not marked', () => {
    const action = getNextAction(base({ prayerLog: { [day]: { fajr: 'prayed' } } }));
    expect(action.id).toBe('prayer');
    expect(action.title).toBe('وقت الظهر');
  });

  it('never mentions a prayer whose window has closed unmarked', () => {
    // Fajr was missed, it is now 13:00 and Dhuhr is marked
    const action = getNextAction(base({ prayerLog: { [day]: { dhuhr: 'prayed' } } }));
    expect(action.id).not.toBe('prayer');
  });

  it('suggests the adhkar in the morning when nothing has been counted', () => {
    const action = getNextAction(base({ now: at(7, 0), adhkarCountedToday: 0 }));
    expect(action.id).toBe('adhkar');
    expect(action.title).toBe('أذكار الصباح');
  });

  it('suggests the evening adhkar in the evening', () => {
    const action = getNextAction(base({ now: at(19, 30), adhkarCountedToday: 0 }));
    expect(action.title).toBe('أذكار المساء');
  });

  it('does not push adhkar outside their windows', () => {
    const action = getNextAction(base({ now: at(13, 0), adhkarCountedToday: 0 }));
    expect(action.id).not.toBe('adhkar');
  });

  it('puts the khatma portion before the habits', () => {
    const action = getNextAction(
      base({ khatma: { read: [], targetDays: 30, startedAt: '2026-12-01' }, khatmaPagesLeft: 4, habitLog: {} }),
    );
    expect(action.id).toBe('khatma');
    expect(action.detail).toContain('4');
  });

  it('names the single pending habit, and counts several', () => {
    const one = getNextAction(base({ habitLog: {} }));
    expect(one.id).toBe('habit');
    expect(one.title).toBe('ورد القرآن');
    const two = getNextAction(
      base({
        habits: [
          { id: 'h1', name: 'ورد القرآن', order: 1, createdAt: '2026-12-01' },
          { id: 'h2', name: 'رياضة', order: 2, createdAt: '2026-12-01' },
        ],
        habitLog: {},
      }),
    );
    expect(two.title).toContain('2');
  });

  it('treats a rested habit as settled', () => {
    const action = getNextAction(base({ habitLog: { [day]: { h1: 'skipped' } } }));
    expect(action.id).toBe('read');
  });

  it('offers the reviews when they are due', () => {
    const action = getNextAction(base({ hifzDue: 3 }));
    expect(action.id).toBe('review');
    expect(action.detail).toContain('3');
  });

  it('a finished day with a reading place says carry on reading', () => {
    const action = getNextAction(base({ now: at(21, 0), adhkarCountedToday: 20 }));
    expect(action.id).toBe('read');
  });

  it('a finished day with nothing read says nothing at all', () => {
    const action = getNextAction(base({ now: at(21, 0), adhkarCountedToday: 20, hasReading: false }));
    expect(action.id).toBe('none');
    expect(action.to).toBeUndefined();
  });

  it('a brand-new install gets one habit to start with', () => {
    const action = getNextAction(
      base({ now: at(13, 0), habits: [], habitLog: {}, adhkarCountedToday: 0, hasReading: false }),
    );
    expect(action.id).toBe('start');
  });

  it('is deterministic for the same state', () => {
    const state = base({ habitLog: {} });
    expect(getNextAction(state)).toEqual(getNextAction(state));
  });
});
