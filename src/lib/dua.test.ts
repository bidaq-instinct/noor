import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DUA_GROUPS, DUA_KEYS, duaSource, parseDuaKey } from './dua';
import { ADHKAR_WITHOUT_SOURCE } from './adhkarSources';

interface Section {
  t: string;
  items: { x: string; r: number }[];
}

const sections = JSON.parse(readFileSync('public/data/adhkar.json', 'utf8')) as Section[];

describe('الأدعية', () => {
  it('every key points at a real item in the app file', () => {
    for (const key of DUA_KEYS) {
      const parsed = parseDuaKey(key);
      expect(parsed, key).not.toBeNull();
      const [s, i] = parsed!;
      expect(sections[s], `${key} section`).toBeTruthy();
      expect(sections[s].items[i], `${key} item`).toBeTruthy();
    }
  });

  it('every key has a printed source: book, page and chapter', () => {
    for (const key of DUA_KEYS) {
      const source = duaSource(key);
      expect(source, key).not.toBeNull();
      expect(['الأذكار', 'النسائي', 'صحيح مسلم', 'سنن أبي داود'], key).toContain(source!.book);
      if (!source!.hadith) expect(source!.page, key).toBeGreaterThan(0);
      expect(source!.bab.length, key).toBeGreaterThan(5);
    }
  });

  it('leaves out the one item that has no source', () => {
    for (const key of ADHKAR_WITHOUT_SOURCE) expect(DUA_KEYS).not.toContain(key);
  });

  it('shows each dua once across the groups', () => {
    const all = DUA_GROUPS.flatMap((group) => group.keys);
    expect(new Set(all).size).toBe(all.length);
    for (const group of DUA_GROUPS) {
      expect(group.keys.length, group.id).toBeGreaterThan(0);
      expect(group.title.length, group.id).toBeGreaterThan(0);
    }
  });
});
