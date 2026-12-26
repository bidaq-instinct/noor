/**
 * سنن اليوم — a short daily checklist of well-known sunnah acts.
 *
 * This file holds labels only: the name of the act and, where it helps, one
 * plain line saying what it means. It deliberately carries no hadith text and
 * no grading, so nothing here needs a chain or a scholar's label, and nothing
 * can be misquoted. Each item is a well-known act agreed on across the schools
 * (سواك، وتر، أذكار الصباح والمساء، سنة الفجر، الكهف يوم الجمعة، صدقة، صلة رحم).
 *
 * Adding sourced text later is a separate, reviewed job: it would need the
 * collection and number printed beside it, the way حديث اليوم does.
 */
export interface Sunnah {
  id: string;
  label: string;
  hint?: string;
}

export const SUNAN: Sunnah[] = [
  { id: 'fajr-sunnah', label: 'سنة الفجر', hint: 'ركعتا الفجر قبل الصلاة' },
  { id: 'witr', label: 'الوتر', hint: 'ختام صلاة الليل' },
  { id: 'morning-adhkar', label: 'أذكار الصباح', hint: 'من بعد الفجر' },
  { id: 'evening-adhkar', label: 'أذكار المساء', hint: 'من بعد العصر' },
  { id: 'siwak', label: 'السواك', hint: 'عند الوضوء والصلاة' },
  { id: 'kahf', label: 'سورة الكهف', hint: 'يوم الجمعة' },
  { id: 'sadaqa', label: 'صدقة', hint: 'ولو قليلة' },
  { id: 'silah', label: 'صلة الرحم', hint: 'مكالمة أو زيارة' },
];

export const SUNAN_IDS = SUNAN.map((s) => s.id);

/** day key -> the ids done that day. An empty day has no entry at all. */
export type SunanLog = Record<string, string[]>;

export const EMPTY_SUNAN_LOG: SunanLog = {};

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function normaliseSunanLog(value: unknown): SunanLog {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
  const out: SunanLog = {};
  for (const [day, ids] of Object.entries(value as Record<string, unknown>)) {
    if (!DAY_RE.test(day) || !Array.isArray(ids)) continue;
    const clean = Array.from(new Set(ids.filter((id): id is string => typeof id === 'string' && SUNAN_IDS.includes(id))));
    if (clean.length) out[day] = clean;
  }
  return out;
}

export function sunanDone(log: SunanLog, day: string): string[] {
  return log[day] ?? [];
}

export function isSunnahDone(log: SunanLog, day: string, id: string): boolean {
  return sunanDone(log, day).includes(id);
}

/** Tapping an item ticks it, tapping it again clears it. */
export function toggleSunnah(log: SunanLog, day: string, id: string): SunanLog {
  if (!DAY_RE.test(day) || !SUNAN_IDS.includes(id)) return log;
  const done = sunanDone(log, day);
  const next = done.includes(id) ? done.filter((item) => item !== id) : [...done, id];
  const out: SunanLog = { ...log };
  if (next.length) out[day] = next;
  else delete out[day];
  return out;
}

export function sunanProgress(log: SunanLog, day: string): { done: number; total: number } {
  return { done: sunanDone(log, day).length, total: SUNAN.length };
}
