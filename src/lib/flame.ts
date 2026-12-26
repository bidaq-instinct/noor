/**
 * The streak flame: one colour per tier, so a long streak reads at a glance.
 * Pure numbers in, a colour out — the grid and the analysis page both use it.
 */
export interface FlameTier {
  /** the streak length this tier starts at */
  min: number;
  /** the flame colour */
  color: string;
  /** the tier's name, for the analysis legend */
  label: string;
}

export const FLAME_TIERS: FlameTier[] = [
  { min: 0, color: '#9ca3af', label: 'بداية' },
  { min: 3, color: '#3b82f6', label: '٣ أيام' },
  { min: 7, color: '#22c55e', label: 'أسبوع' },
  { min: 14, color: '#f59e0b', label: 'أسبوعين' },
  { min: 30, color: '#ef4444', label: 'شهر' },
  { min: 60, color: '#a855f7', label: 'شهرين' },
];

/** The tier a streak of that length has reached. */
export function flameFor(streak: number): FlameTier {
  let tier = FLAME_TIERS[0];
  for (const candidate of FLAME_TIERS) {
    if (streak >= candidate.min) tier = candidate;
  }
  return tier;
}
