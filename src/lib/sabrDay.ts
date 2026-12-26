/**
 * Sabr Day: one protected day per calendar month.
 *
 * A protected day saves a streak. It is not a golden day and it is not a done
 * day: it is a neutral day, the same way a skipped habit is neutral, so the
 * chain survives a day that went wrong without pretending the day was earned.
 *
 * The allowance is one per month, counted on the month of the day being
 * protected (not on the month you happen to be in when you protect it).
 */
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

export type SabrDays = string[];

export const SABR_DAYS_PER_MONTH = 1;

export const monthOf = (day: string): string => day.slice(0, 7);

/** Accepts anything a stored payload or an old backup may hold. */
export function normaliseSabrDays(value: unknown): SabrDays {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const raw of value) {
    if (typeof raw !== 'string' || !DAY_RE.test(raw)) continue;
    if (out.includes(raw)) continue;
    out.push(raw);
  }
  return out.sort();
}

/** The protected day already taken in that day's month, if any. */
export function sabrDayUsedIn(days: SabrDays, day: string): string | undefined {
  const month = monthOf(day);
  return days.find((d) => monthOf(d) === month);
}

export function canProtect(days: SabrDays, day: string): boolean {
  if (!DAY_RE.test(day)) return false;
  const used = sabrDayUsedIn(days, day);
  if (!used) return true;
  // protecting the same day again is allowed: it is a no-op, not a second use
  return used === day;
}

/** Adds the day if the month still has its allowance; otherwise returns the list unchanged. */
export function protectDay(days: SabrDays, day: string): SabrDays {
  if (!canProtect(days, day)) return days;
  if (days.includes(day)) return days;
  return [...days, day].sort();
}

export function unprotectDay(days: SabrDays, day: string): SabrDays {
  return days.filter((d) => d !== day);
}

export function isProtected(days: SabrDays, day: string): boolean {
  return days.includes(day);
}
