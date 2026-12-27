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
