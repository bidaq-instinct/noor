import { describe, expect, it } from 'vitest';
import { countdown, formatClock, formatDayMonth, parseArabicNumber, toArabicDigits, toLatinDigits } from './format';

describe('Arabic numbers', () => {
  it('reads a page number typed on an Arabic keyboard', () => {
    expect(parseArabicNumber('604')).toBe(604);
    expect(parseArabicNumber('6')).toBe(6);
    expect(parseArabicNumber('587')).toBe(587);
  });

  it('reads Latin digits the same way', () => {
    expect(parseArabicNumber('604')).toBe(604);
    expect(parseArabicNumber('1')).toBe(1);
  });

  it('reads Persian digits and mixed input', () => {
    expect(parseArabicNumber('۶۰۴')).toBe(604);
    expect(parseArabicNumber(' 604 ')).toBe(604);
    expect(parseArabicNumber('صفحة 12')).toBe(12);
  });

  it('returns null when there is no digit', () => {
    expect(parseArabicNumber('')).toBeNull();
    expect(parseArabicNumber('   ')).toBeNull();
    expect(parseArabicNumber('صفحة')).toBeNull();
  });

  it('converts both ways', () => {
    expect(toLatinDigits('604')).toBe('604');
    expect(toLatinDigits('۶۰۴')).toBe('604');
    expect(toLatinDigits('abc604')).toBe('abc604');
    expect(toArabicDigits(604)).toBe('604');
    expect(toArabicDigits(toLatinDigits('604'))).toBe('604');
  });
});

describe('formatClock', () => {
  it('isolates only the digits so the meridiem keeps its RTL place', () => {
    const out = formatClock(new Date('2026-12-07T18:18:00+02:00'));
    expect(out.startsWith('\u2066')).toBe(true);
    expect(out).toContain('\u2069 ');
    // the meridiem must sit outside the isolate, otherwise RTL flips it to the front
    expect(out.indexOf('\u2069')).toBeLessThan(out.search(/[صم]/));
    expect(out).toMatch(/^\u2066[0-9]{1,2}:[0-9]{2}\u2069 [صم]$/);
  });

  it('keeps the colon and both digit groups inside one LTR run', () => {
    const out = formatClock(new Date('2026-12-07T05:06:00+02:00'));
    const inner = out.slice(1, out.indexOf('\u2069'));
    expect(inner).toMatch(/^[0-9]{1,2}:[0-9]{2}$/);
  });
});

describe('countdown', () => {
  it('wraps the whole clock in one isolate', () => {
    expect(countdown(0).text).toBe('\u206600:00:00\u2069');
    expect(countdown(3_723_000).text).toBe('\u206601:02:03\u2069');
  });

  it('labels the wait without leading zero groups', () => {
    expect(countdown(3_723_000).label).toBe('1 س 2 د');
    expect(countdown(60_000).label).toBe('1 د 0 ث');
    expect(countdown(40_000).label).toBe('40 ث');
  });

  it('never goes negative', () => {
    expect(countdown(-5000).text).toBe('\u206600:00:00\u2069');
  });
});

describe('formatDayMonth', () => {
  it('reads day then month name, the Egyptian way', () => {
    expect(formatDayMonth('2026-12-26')).toBe('26 ديسمبر');
    expect(formatDayMonth('2026-01-05')).toBe('5 يناير');
  });

  it('never prints a bare pair of numbers that could be read either way', () => {
    expect(formatDayMonth('2026-03-04')).not.toContain('/');
  });
});
