import { describe, expect, it } from 'vitest';
import { streakText } from './streak';

describe('how a streak is said', () => {
  it('says the beginning instead of zero', () => {
    expect(streakText(0).headline).toBe('لسه في البداية');
    expect(streakText(0).tier).toBeNull();
  });

  it('uses the Arabic count forms with Latin digits', () => {
    expect(streakText(1).headline).toBe('يوم ذهبي واحد');
    expect(streakText(2).headline).toBe('يومان ذهبيان');
    expect(streakText(3).headline).toBe('3 أيام ذهبية');
    expect(streakText(10).headline).toBe('10 أيام ذهبية');
    expect(streakText(11).headline).toBe('11 يوم ذهبي');
    expect(streakText(100).headline).toBe('100 يوم ذهبي');
  });

  it('names the milestone the app already uses, and only when it adds something', () => {
    expect(streakText(6).tier).toBeNull();
    expect(streakText(7).tier).toBe('أسبوع');
    expect(streakText(14).tier).toBe('أسبوعين');
    expect(streakText(30).tier).toBe('شهر');
    expect(streakText(60).tier).toBe('شهرين');
  });

  it('takes the flame colour from the app tiers', () => {
    expect(streakText(3).color).toBe('#3b82f6');
    expect(streakText(30).color).toBe('#ef4444');
  });
});
