import { describe, expect, it } from 'vitest';
import {
  EMPTY_TAWBA,
  addEntry,
  moodCounts,
  moodStreak,
  normaliseMood,
  normaliseTawba,
  promptLabel,
  removeEntry,
  setMood,
} from './tawba';

describe('mood', () => {
  it('accepts only the three moods', () => {
    expect(normaliseMood('grateful')).toBe('grateful');
    expect(normaliseMood('angry')).toBeUndefined();
    expect(normaliseMood(3)).toBeUndefined();
  });

  it('sets and clears one day without touching the others', () => {
    let state = setMood(EMPTY_TAWBA, '2026-12-26', 'calm');
    state = setMood(state, '2026-12-25', 'heavy');
    expect(state.mood).toEqual({ '2026-12-26': 'calm', '2026-12-25': 'heavy' });
    state = setMood(state, '2026-12-26', null);
    expect(state.mood).toEqual({ '2026-12-25': 'heavy' });
  });

  it('counts moods and keeps a streak, today still open', () => {
    let state = setMood(setMood(setMood(EMPTY_TAWBA, '2026-12-24', 'calm'), '2026-12-25', 'grateful'), '2026-12-26', 'heavy');
    expect(moodCounts(state)).toEqual({ grateful: 1, calm: 1, heavy: 1 });
    expect(moodStreak(state, '2026-12-26')).toBe(3);
    expect(moodStreak(state, '2026-12-27')).toBe(3); // today not logged yet
  });
});

describe('the journal', () => {
  it('adds a trimmed entry and drops it again', () => {
    const state = addEntry(EMPTY_TAWBA, '2026-12-26', 'gratitude', '  الحمد لله على كل حاجة  ', 1000);
    expect(state.entries).toHaveLength(1);
    expect(state.entries[0].text).toBe('الحمد لله على كل حاجة');
    expect(state.entries[0].prompt).toBe('gratitude');
    expect(removeEntry(state, state.entries[0].id).entries).toHaveLength(0);
  });

  it('refuses an empty entry', () => {
    expect(addEntry(EMPTY_TAWBA, '2026-12-26', 'free', '   ', 1).entries).toHaveLength(0);
  });

  it('keeps the newest first', () => {
    let state = addEntry(EMPTY_TAWBA, '2026-12-26', 'free', 'أول', 1000);
    state = addEntry(state, '2026-12-26', 'free', 'تاني', 2000);
    expect(state.entries[0].text).toBe('تاني');
  });

  it('labels an unknown prompt as a plain thought', () => {
    expect(promptLabel('free')).toBe('خاطرة');
    expect(promptLabel('gratitude')).toBe('شكر');
  });
});

describe('normalising a stored journal', () => {
  it('drops junk and keeps valid entries', () => {
    const state = normaliseTawba({
      mood: { '2026-12-26': 'calm', nope: 'calm', '2026-12-25': 'weird' },
      entries: [
        { id: 'a', day: '2026-12-26', at: 2, prompt: 'gratitude', text: 'خير' },
        { id: 'b', day: 'bad', at: 1, prompt: 'free', text: 'x' },
        { id: 'c', day: '2026-12-26', at: 1, prompt: 'nope', text: '  ' },
      ],
    });
    expect(state.mood).toEqual({ '2026-12-26': 'calm' });
    expect(state.entries).toHaveLength(1);
    expect(state.entries[0].prompt).toBe('gratitude');
    expect(normaliseTawba(null)).toEqual(EMPTY_TAWBA);
  });
});
