import { describe, expect, it } from 'vitest';
import { arabicCount, goldenDaysCount, seedsCount } from './arabicCount';

describe('arabicCount', () => {
  it('gives each range its own form', () => {
    expect(seedsCount(0)).toBe('٠ بذرة');
    expect(seedsCount(1)).toBe('بذرة واحدة');
    expect(seedsCount(2)).toBe('بذرتان');
    expect(seedsCount(3)).toBe('٣ بذور');
    expect(seedsCount(10)).toBe('١٠ بذور');
    expect(seedsCount(11)).toBe('١١ بذرة');
    expect(seedsCount(100)).toBe('١٠٠ بذرة');
    expect(seedsCount(103)).toBe('١٠٣ بذور');
  });

  it('reads golden days the same way', () => {
    expect(goldenDaysCount(1)).toBe('يوم ذهبي واحد');
    expect(goldenDaysCount(2)).toBe('يومان ذهبيان');
    expect(goldenDaysCount(5)).toBe('٥ أيام ذهبية');
    expect(goldenDaysCount(50)).toBe('٥٠ يوم ذهبي');
  });

  it('takes the forms it is given', () => {
    expect(arabicCount(7, { one: 'a', two: 'b', few: 'c', many: 'd' })).toBe('٧ c');
  });
});
