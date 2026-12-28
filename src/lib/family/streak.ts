/**
 * How a golden-day count is said out loud, in the app's own words.
 *
 * The number is the app's streak (lib/habits.ts goldenStreak), the colour and
 * the milestone name are the app's flame tiers (lib/flame.ts), so the family
 * screen and the analysis legend can never describe the same streak two ways.
 * Digits are Latin, as the family screens are designed.
 */
import { flameFor } from '../flame';

export interface StreakText {
  /** the line under the flame */
  headline: string;
  /** a milestone name, when there is one worth saying */
  tier: string | null;
  /** the flame colour for this length */
  color: string;
}

/** Milestone names that add something to the number. */
const MILESTONES = new Set(['أسبوع', 'أسبوعين', 'شهر', 'شهرين']);

export function streakText(days: number): StreakText {
  const value = Math.max(0, Math.trunc(days));
  const flame = flameFor(value);
  const tier = MILESTONES.has(flame.label) ? flame.label : null;
  if (value === 0) return { headline: 'لسه في البداية', tier: null, color: flame.color };
  if (value === 1) return { headline: 'يوم ذهبي واحد', tier, color: flame.color };
  if (value === 2) return { headline: 'يومان ذهبيان', tier, color: flame.color };
  const tail = value % 100;
  const word = tail >= 3 && tail <= 10 ? 'أيام ذهبية' : 'يوم ذهبي';
  return { headline: `${value} ${word}`, tier, color: flame.color };
}
