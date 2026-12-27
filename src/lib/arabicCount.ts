/**
 * Arabic counts change shape with the number, and a fixed plural reads wrong
 * for most of them: one thing, two things, three to ten, eleven and up.
 *
 * One helper, used everywhere a count is said out loud, so the streak, the
 * seeds and the prices all agree instead of each page inventing its own.
 */
import { toArabicDigits } from './format';

export interface CountForms {
  /** exactly one: a complete phrase, e.g. «بذرة واحدة» */
  one: string;
  /** exactly two: a complete phrase, e.g. «بذرتان» */
  two: string;
  /** 3 to 10: the plural that follows the number, e.g. «بذور» */
  few: string;
  /** 11 and up, and zero: the singular that follows the number, e.g. «بذرة» */
  many: string;
}

/** The phrase for `n` things, number and word together. */
export function arabicCount(n: number, forms: CountForms): string {
  const value = Math.abs(Math.trunc(n));
  if (value === 1) return forms.one;
  if (value === 2) return forms.two;
  const tail = value % 100;
  const word = tail >= 3 && tail <= 10 ? forms.few : forms.many;
  return `${toArabicDigits(value)} ${word}`;
}

/** Seeds: بذرة واحدة، بذرتان، ٣ بذور، ١١ بذرة. */
export const seedsCount = (n: number): string =>
  arabicCount(n, { one: 'بذرة واحدة', two: 'بذرتان', few: 'بذور', many: 'بذرة' });

/** Golden days: يوم ذهبي واحد، يومان ذهبيان، ٥ أيام ذهبية، ٢٠ يوم ذهبي. */
export const goldenDaysCount = (n: number): string =>
  arabicCount(n, { one: 'يوم ذهبي واحد', two: 'يومان ذهبيان', few: 'أيام ذهبية', many: 'يوم ذهبي' });

/* ---------- the same counts, spelled in words ---------- */

const UNITS_M = ['صفر', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة'];
const UNITS_F = ['صفر', 'واحدة', 'اثنتان', 'ثلاث', 'أربع', 'خمس', 'ست', 'سبع', 'ثماني', 'تسع'];
const TEENS_M = [
  'عشرة',
  'أحد عشر',
  'اثنا عشر',
  'ثلاثة عشر',
  'أربعة عشر',
  'خمسة عشر',
  'ستة عشر',
  'سبعة عشر',
  'ثمانية عشر',
  'تسعة عشر',
];
/** بذرة and يوم are not the same gender, so the words that count them are not either. */
const TEENS_F = [
  'عشر',
  'إحدى عشرة',
  'اثنتا عشرة',
  'ثلاث عشرة',
  'أربع عشرة',
  'خمس عشرة',
  'ست عشرة',
  'سبع عشرة',
  'ثماني عشرة',
  'تسع عشرة',
];
const TENS: Record<number, string> = {
  20: 'عشرون',
  30: 'ثلاثون',
  40: 'أربعون',
  50: 'خمسون',
  60: 'ستون',
  70: 'سبعون',
  80: 'ثمانون',
  90: 'تسعون',
};
const HUNDREDS: Record<number, string> = {
  100: 'مئة',
  200: 'مئتان',
  300: 'ثلاثمئة',
  400: 'أربعمئة',
  500: 'خمسمئة',
  600: 'ستمئة',
  700: 'سبعمئة',
  800: 'ثمانمئة',
  900: 'تسعمئة',
};

/** A whole number 0..999 in Arabic words, the way a person would say it. */
export function arabicWords(n: number, gender: 'm' | 'f' = 'm'): string {
  const value = Math.abs(Math.trunc(n));
  const units = gender === 'f' ? UNITS_F : UNITS_M;
  const teens = gender === 'f' ? TEENS_F : TEENS_M;
  if (value > 999) return toArabicDigits(value);
  if (value < 10) return units[value];
  if (value < 20) return teens[value - 10];
  if (value < 100) {
    const tens = Math.floor(value / 10) * 10;
    const unit = value % 10;
    return unit ? `${units[unit]} و${TENS[tens]}` : TENS[tens];
  }
  const hundreds = Math.floor(value / 100) * 100;
  const rest = value % 100;
  return rest ? `${HUNDREDS[hundreds]} و${arabicWords(rest, gender)}` : HUNDREDS[hundreds];
}

/** The word that follows a number: 3-10 take the plural, everything else the singular. */
function nounForm(n: number, forms: CountForms): string {
  const tail = Math.abs(Math.trunc(n)) % 100;
  return tail >= 3 && tail <= 10 ? forms.few : forms.many;
}

/**
 * The phrase with the number spelled out, for a count nobody should have to
 * squint at: «خمسة أيام ذهبية»، «خمسون يومًا ذهبيًا».
 */
export function arabicCountWords(n: number, forms: CountForms, gender: 'm' | 'f' = 'm'): string {
  const value = Math.abs(Math.trunc(n));
  if (value === 1) return forms.one;
  if (value === 2) return forms.two;
  return `${arabicWords(value, gender)} ${nounForm(value, forms)}`;
}

/** The number and the word separately, so a caller can set the digits bigger. */
export function arabicCountParts(n: number, forms: CountForms): { digits: string; word: string } {
  const value = Math.abs(Math.trunc(n));
  return { digits: toArabicDigits(value), word: nounForm(value, forms) };
}

/** Golden days spelled out, for the one line that must not be misread. */
export const goldenDaysWords = (n: number): string =>
  arabicCountWords(n, {
    one: 'يوم ذهبي واحد',
    two: 'يومان ذهبيان',
    few: 'أيام ذهبية',
    many: 'يومًا ذهبيًا',
  });

/** Seeds as digits and word, for a line that sets the digits bigger. */
export const seedsParts = (n: number): { digits: string; word: string } =>
  arabicCountParts(n, { one: 'بذرة واحدة', two: 'بذرتان', few: 'بذور', many: 'بذرة' });

/** Seeds spelled out, for a page where a ring and a zero are one glance apart. */
export const seedsWords = (n: number): string =>
  arabicCountWords(n, { one: 'بذرة واحدة', two: 'بذرتان', few: 'بذور', many: 'بذرة' }, 'f');
