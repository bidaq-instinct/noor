import { describe, expect, it } from 'vitest';
import { BOTTOM_NAV, HOME_ALL, HUBS } from './navigation';

describe('navigation model', () => {
  it('keeps the bottom bar at five destinations', () => {
    expect(BOTTOM_NAV).toHaveLength(5);
  });

  it('gives khatma, bookmarks, the month table and the calendar a visible path', () => {
    const home = new Set(HOME_ALL.map((item) => item.to));
    for (const path of ['/khatma', '/bookmarks', '/times', '/calendar']) expect(home.has(path)).toBe(true);
  });

  const grouped = Object.values(HUBS).flatMap((groups) => groups.flatMap((group) => group.to));

  it('puts each destination in exactly one section', () => {
    expect(new Set(grouped).size).toBe(grouped.length);
    expect(grouped).toContain('/qibla');
    expect(grouped).toContain('/settings');
  });

  it('keeps الواحة reachable without advertising it', () => {
    expect(grouped).not.toContain('/oasis');
    expect(HOME_ALL.map((item) => item.to)).toContain('/oasis');
  });

  it('has a label for everything a section shows', () => {
    for (const to of grouped) expect(HOME_ALL.some((item) => item.to === to), to).toBe(true);
  });
});
