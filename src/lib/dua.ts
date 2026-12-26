/**
 * الأدعية — a themed way into the duʿā already in the app.
 *
 * This file adds no text. Each entry points at an item in
 * public/data/adhkar.json by `sectionIndex:itemIndex`, and the screen prints the
 * item's own wording plus the source the app already holds for it
 * (lib/adhkarSources.ts: al-Nawawi's «الأذكار», page and chapter).
 *
 * Sourcing rule, per the owner: classical sources only. al-Nawawi's «الأذكار»
 * first, and an-Nasa'i's «عمل اليوم والليلة» for the few that Nawawi does not
 * carry — both are classical and both print a page and a chapter. The single
 * item with no source at all (the salawat ×10) is deliberately absent, and a
 * test walks every key and fails if one of them has no source.
 */
import { adhkarSource, type AdhkarSource } from './adhkarSources';

export interface DuaGroup {
  id: string;
  title: string;
  /** one plain line under the title, no religious text */
  hint?: string;
  /** "sectionIndex:itemIndex" into public/data/adhkar.json */
  keys: string[];
}

export const DUA_GROUPS: DuaGroup[] = [
  {
    id: 'distress',
    title: 'همّ وكرب',
    hint: 'لما يضيق صدرك',
    keys: ['4:0', '4:1', '4:2', '4:3', '4:4', '4:5', '4:7'],
  },
  {
    id: 'istighfar',
    title: 'استغفار وتوبة',
    hint: 'باب مفتوح',
    keys: ['0:4', '0:21', '1:0', '4:8'],
  },
  {
    id: 'rizq',
    title: 'رزق وتوكل',
    hint: 'تسليم الأمر لله',
    keys: ['0:20', '4:6', '5:0', '5:1'],
  },
  {
    id: 'afiya',
    title: 'عافية',
    hint: 'لجسمك وسمعك وبصرك',
    keys: ['0:7', '0:9', '3:2'],
  },
  {
    id: 'sleep',
    title: 'نوم واستيقاظ',
    hint: 'آخر اليوم وأوله',
    keys: ['2:3', '2:4', '2:5', '2:6', '2:8', '2:10', '2:12', '3:0'],
  },
  {
    id: 'salah',
    title: 'في الصلاة',
    hint: 'من أذكار الصلاة',
    keys: ['8:3', '8:6', '8:7', '8:9'],
  },
];

export const DUA_KEYS: string[] = Array.from(new Set(DUA_GROUPS.flatMap((group) => group.keys)));

export function parseDuaKey(key: string): [number, number] | null {
  const match = /^(\d+):(\d+)$/.exec(key);
  if (!match) return null;
  return [Number(match[1]), Number(match[2])];
}

/** The source the app holds for one key, or null when it has none. */
export function duaSource(key: string): AdhkarSource | null {
  const parsed = parseDuaKey(key);
  if (!parsed) return null;
  return adhkarSource(parsed[0], parsed[1]);
}
