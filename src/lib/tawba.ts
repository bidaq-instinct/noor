/**
 * يوميات التوبة — a private journal, kept on the phone only.
 *
 * Nothing here is religious text: the prompts are plain questions and the words
 * are the user's own. That keeps the accuracy bar where it belongs — there is
 * nothing to quote, so nothing can be misquoted.
 */
import { addDaysToKey } from './dayKey';

export type Mood = 'grateful' | 'calm' | 'heavy';

export interface MoodOption {
  id: Mood;
  label: string;
  /** a single glyph, not an emoji face: it stays legible in dark mode */
  glyph: string;
}

export const MOODS: MoodOption[] = [
  { id: 'grateful', label: 'شاكر', glyph: '☀' },
  { id: 'calm', label: 'رايق', glyph: '☁' },
  { id: 'heavy', label: 'تقيل', glyph: '☂' },
];

export const MOOD_IDS = MOODS.map((m) => m.id);

export interface TawbaPrompt {
  id: string;
  label: string;
  /** the placeholder shown in the box */
  hint: string;
}

export const TAWBA_PROMPTS: TawbaPrompt[] = [
  { id: 'gratitude', label: 'شكر', hint: 'إيه اللي انت شاكر ربنا عليه النهارده؟' },
  { id: 'heavy', label: 'اللي كان تقيل', hint: 'إيه اللي كان تقيل عليك النهارده؟' },
  { id: 'niyyah', label: 'نية', hint: 'ناوي تعمل إيه لله النهارده؟' },
  { id: 'tawakkul', label: 'توكل', hint: 'إيه اللي بتسيبه على الله؟' },
];

export const PROMPT_IDS = TAWBA_PROMPTS.map((p) => p.id);

export interface TawbaEntry {
  id: string;
  /** local day key, "YYYY-MM-DD" */
  day: string;
  /** epoch ms, for ordering inside the day */
  at: number;
  /** one of TAWBA_PROMPTS, or "free" for a plain entry */
  prompt: string;
  text: string;
}

export interface TawbaState {
  /** day key -> mood */
  mood: Record<string, Mood>;
  entries: TawbaEntry[];
}

export const EMPTY_TAWBA: TawbaState = { mood: {}, entries: [] };

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
export const MAX_ENTRY = 600;

export function normaliseMood(value: unknown): Mood | undefined {
  return typeof value === 'string' && (MOOD_IDS as string[]).includes(value) ? (value as Mood) : undefined;
}

export function normaliseTawba(value: unknown): TawbaState {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return EMPTY_TAWBA;
  const raw = value as Record<string, unknown>;
  const mood: Record<string, Mood> = {};
  if (typeof raw.mood === 'object' && raw.mood !== null && !Array.isArray(raw.mood)) {
    for (const [day, mark] of Object.entries(raw.mood as Record<string, unknown>)) {
      const clean = normaliseMood(mark);
      if (DAY_RE.test(day) && clean) mood[day] = clean;
    }
  }
  const entries: TawbaEntry[] = [];
  if (Array.isArray(raw.entries)) {
    for (const item of raw.entries) {
      if (typeof item !== 'object' || item === null) continue;
      const entry = item as Record<string, unknown>;
      if (typeof entry.id !== 'string' || !entry.id) continue;
      if (typeof entry.day !== 'string' || !DAY_RE.test(entry.day)) continue;
      if (typeof entry.text !== 'string' || !entry.text.trim()) continue;
      entries.push({
        id: entry.id,
        day: entry.day,
        at: typeof entry.at === 'number' && Number.isFinite(entry.at) ? entry.at : 0,
        prompt: typeof entry.prompt === 'string' && (PROMPT_IDS as string[]).includes(entry.prompt) ? entry.prompt : 'free',
        text: entry.text.trim().slice(0, MAX_ENTRY),
      });
    }
  }
  return { mood, entries: entries.sort((a, b) => b.at - a.at) };
}

export function setMood(state: TawbaState, day: string, mood: Mood | null): TawbaState {
  if (!DAY_RE.test(day)) return state;
  const next = { ...state.mood };
  if (mood) next[day] = mood;
  else delete next[day];
  return { ...state, mood: next };
}

export function addEntry(
  state: TawbaState,
  day: string,
  prompt: string,
  text: string,
  at: number,
): TawbaState {
  const clean = text.trim().slice(0, MAX_ENTRY);
  if (!DAY_RE.test(day) || !clean) return state;
  const entry: TawbaEntry = {
    id: `t${at.toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`,
    day,
    at,
    prompt: (PROMPT_IDS as string[]).includes(prompt) ? prompt : 'free',
    text: clean,
  };
  return { ...state, entries: [entry, ...state.entries] };
}

export function removeEntry(state: TawbaState, id: string): TawbaState {
  return { ...state, entries: state.entries.filter((entry) => entry.id !== id) };
}

export function moodCounts(state: TawbaState): Record<Mood, number> {
  const out: Record<Mood, number> = { grateful: 0, calm: 0, heavy: 0 };
  for (const mood of Object.values(state.mood)) out[mood]++;
  return out;
}

/** How many days in a row have a mood logged, ending today (today may still be open). */
export function moodStreak(state: TawbaState, today: string): number {
  let streak = 0;
  let day = state.mood[today] ? today : addDaysToKey(today, -1);
  for (let guard = 0; guard < 3660; guard++) {
    if (!state.mood[day]) break;
    streak++;
    day = addDaysToKey(day, -1);
  }
  return streak;
}

export function promptLabel(id: string): string {
  return TAWBA_PROMPTS.find((p) => p.id === id)?.label ?? 'خاطرة';
}
