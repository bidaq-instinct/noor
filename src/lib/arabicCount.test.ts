import { describe, expect, it } from 'vitest';
import {
  arabicCount,
  arabicCountParts,
  arabicWords,
  goldenDaysCount,
  goldenDaysWords,
  seedsCount,
  seedsWords,
} from './arabicCount';

describe('arabicCount', () => {
  it('gives each range its own form', () => {
    expect(seedsCount(0)).toBe('0 بذرة');
    expect(seedsCount(1)).toBe('بذرة واحدة');
    expect(seedsCount(2)).toBe('بذرتان');
    expect(seedsCount(3)).toBe('3 بذور');
    expect(seedsCount(10)).toBe('10 بذور');
    expect(seedsCount(11)).toBe('11 بذرة');
    expect(seedsCount(100)).toBe('100 بذرة');
    expect(seedsCount(103)).toBe('103 بذور');
  });

  it('reads golden days the same way', () => {
    expect(goldenDaysCount(1)).toBe('يوم ذهبي واحد');
    expect(goldenDaysCount(2)).toBe('يومان ذهبيان');
    expect(goldenDaysCount(5)).toBe('5 أيام ذهبية');
    expect(goldenDaysCount(50)).toBe('50 يوم ذهبي');
  });

  it('takes the forms it is given', () => {
    expect(arabicCount(7, { one: 'a', two: 'b', few: 'c', many: 'd' })).toBe('7 c');
  });
});

describe('arabicWords', () => {
  it('says a number the way a person says it', () => {
    expect(arabicWords(0)).toBe('صفر');
    expect(arabicWords(5)).toBe('خمسة');
    expect(arabicWords(13)).toBe('ثلاثة عشر');
    expect(arabicWords(15)).toBe('خمسة عشر');
    expect(arabicWords(25)).toBe('خمسة وعشرون');
    expect(arabicWords(50)).toBe('خمسون');
    expect(arabicWords(99)).toBe('تسعة وتسعون');
    expect(arabicWords(100)).toBe('مئة');
    expect(arabicWords(147)).toBe('مئة وسبعة وأربعون');
    expect(arabicWords(999)).toBe('تسعمئة وتسعة وتسعون');
  });

  it('spells the golden days with the right noun', () => {
    expect(goldenDaysWords(1)).toBe('يوم ذهبي واحد');
    expect(goldenDaysWords(2)).toBe('يومان ذهبيان');
    expect(goldenDaysWords(5)).toBe('خمسة أيام ذهبية');
    expect(goldenDaysWords(15)).toBe('خمسة عشر يومًا ذهبيًا');
    expect(goldenDaysWords(50)).toBe('خمسون يومًا ذهبيًا');
    expect(goldenDaysWords(103)).toBe('مئة وثلاثة أيام ذهبية');
  });

  it('agrees with the gender of what it counts', () => {
    expect(seedsWords(12)).toBe('اثنتا عشرة بذرة');
    expect(seedsWords(15)).toBe('خمس عشرة بذرة');
    expect(seedsWords(13)).toBe('ثلاث عشرة بذرة');
    expect(goldenDaysWords(15)).toBe('خمسة عشر يومًا ذهبيًا');
    expect(arabicWords(5, 'f')).toBe('خمس');
  });

  it('can hand the digits and the word back separately', () => {
    expect(arabicCountParts(15, { one: 'a', two: 'b', few: 'c', many: 'd' })).toEqual({ digits: '15', word: 'd' });
    expect(arabicCountParts(9, { one: 'a', two: 'b', few: 'c', many: 'd' })).toEqual({ digits: '9', word: 'c' });
  });
});
