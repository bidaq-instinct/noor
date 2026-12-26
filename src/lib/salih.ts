/**
 * صالح — وضع التأمّل: the offline reflection mode.
 *
 * A theme is a verse, sometimes a hadith, and one question to sit with. There
 * is no chat here, no model, no API key and no network: the verse text is read
 * from the app's own Qur'an file (public/data/quran.json) at render time, and
 * the hadith text comes from the fixed صحيح set in lib/hadith.ts.
 *
 * Rules this file follows, the same ones آية اليوم and حديث اليوم follow:
 * - No verse text is written here by hand. Only the reference is stored, and
 *   the page reads the verse from the same file the mushaf reads.
 * - No hadith is written here either: a theme points at an id in HADITHS.
 * - The prompt is the only authored text, and it is a question, not scripture.
 * - Every reference is checked against the Qur'an file by the test next to this
 *   file, so a wrong surah or ayah number fails the build rather than shipping.
 */

import { toArabicDigits } from './format';

export interface VerseRef {
  surah: number;
  from: number;
  /** last ayah of a short range; absent means a single ayah */
  to?: number;
}

export interface SalihTheme {
  id: string;
  /** the chip label */
  label: string;
  /** what the reader is coming with, in one line */
  hint: string;
  verse?: VerseRef;
  /** an id from HADITHS in lib/hadith.ts */
  hadithId?: string;
  /** the question to sit with — authored here, never scripture */
  prompt: string;
}

export const SALIH_THEMES: SalihTheme[] = [
  {
    id: 'sabr',
    label: 'الصبر',
    hint: 'لما الحاجة بتطول',
    verse: { surah: 2, from: 153 },
    prompt: 'إيه أكتر حاجة محتاجة صبر في يومك دلوقتي؟ وإيه أول خطوة صغيرة تقدر تعملها فيها؟',
  },
  {
    id: 'shukr',
    label: 'الشكر',
    hint: 'لما تحس إن مفيش حاجة',
    verse: { surah: 14, from: 7 },
    prompt: 'اكتب تلات نعم موجودة في يومك النهارده، حتى لو صغيرة.',
  },
  {
    id: 'tawba',
    label: 'الرجوع',
    hint: 'لما تحس إنك بعدت',
    verse: { surah: 39, from: 53 },
    prompt: 'إيه الحاجة اللي نفسك ترجع عنها؟ اكتبها لنفسك، مش لحد تاني.',
  },
  {
    id: 'dayq',
    label: 'الضيق',
    hint: 'لما الدنيا تضيق',
    verse: { surah: 94, from: 5, to: 6 },
    prompt: 'إيه اللي شايفه مقفول دلوقتي؟ لو بصيت عليه بعد سنة، هتشوفه إيه؟',
  },
  {
    id: 'huzn',
    label: 'الحزن',
    hint: 'لما تحس إنك لوحدك',
    verse: { surah: 93, from: 3 },
    prompt: 'مين أو إيه اللي بيديك سند دلوقتي؟ اكتبه واشكره.',
  },
  {
    id: 'rizq',
    label: 'الرزق',
    hint: 'لما الحساب يتعبك',
    verse: { surah: 65, from: 3 },
    prompt: 'إيه الحاجة اللي خايف إنها ما تجيش؟ وإيه اللي في إيدك تعمله النهارده؟',
  },
  {
    id: 'qurb',
    label: 'القرب',
    hint: 'لما تحس إن الدعاء بعيد',
    verse: { surah: 2, from: 186 },
    prompt: 'لو هتدعي دلوقتي بجملة واحدة، هتقول إيه؟',
  },
  {
    id: 'tamaninna',
    label: 'الطمأنينة',
    hint: 'لما القلب يقلق',
    verse: { surah: 13, from: 28 },
    prompt: 'إيه الذكر اللي بيريّحك؟ جرّبه دقيقة دلوقتي.',
  },
  {
    id: 'niyyah',
    label: 'النية',
    hint: 'قبل ما تبدأ حاجة',
    hadithId: 'bukhari-1',
    prompt: 'إيه اللي عايز تحتسبه في شغلك النهارده؟',
  },
  {
    id: 'ilm',
    label: 'العلم',
    hint: 'لما تحس إنك واقف',
    verse: { surah: 20, from: 114 },
    hadithId: 'muslim-2699',
    prompt: 'إيه الحاجة اللي عايز تتعلمها الشهر ده؟ وإيه أول خطوة؟',
  },
  {
    id: 'quran',
    label: 'القرآن',
    hint: 'لما تحس إنك بعيد عن الورد',
    hadithId: 'muslim-804',
    prompt: 'إمتى آخر مرة قريت وردك بهدوء؟ إيه اللي مانعك النهارده؟',
  },
];

export function themeById(id: string): SalihTheme | undefined {
  return SALIH_THEMES.find((t) => t.id === id);
}

/**
 * The theme the page opens on: the same theme all day, and a different one
 * tomorrow. A stable hash of the day key, so it never shuffles on a re-render.
 */
export function themeOfDay(day: string): SalihTheme {
  let hash = 0;
  for (let i = 0; i < day.length; i++) hash = (hash * 31 + day.charCodeAt(i)) % 100000;
  return SALIH_THEMES[hash % SALIH_THEMES.length];
}

/** "2:153" or "94:5-6" — a stable id for a reference. */
export function verseId(ref: VerseRef): string {
  return ref.to && ref.to !== ref.from ? `${ref.surah}:${ref.from}-${ref.to}` : `${ref.surah}:${ref.from}`;
}

/** «البقرة ١٥٣» or «الشرح ٥–٦», the line under the verse. */
export function verseLabel(ref: VerseRef, surahName: string): string {
  const from = toArabicDigits(ref.from);
  if (ref.to && ref.to !== ref.from) return `${surahName} ${from}–${toArabicDigits(ref.to)}`;
  return `${surahName} ${from}`;
}
