/**
 * أذكار الصباح والمساء — the one adhkar section that is really two passes.
 *
 * The section is a single merged list of 24 items with no morning/evening
 * marker, and the wording of an evening pass is his to decide, not ours. So the
 * two passes are kept apart by the counters alone: the morning keeps the keys
 * the app has always written (`الصباح والمساء#n`), and the evening writes into
 * its own key space (`مسا:الصباح والمساء#n`) over the same items, unchanged.
 *
 * Whether a half is finished is derived from the counters every time it is
 * asked, never stored as a flag: a flag can drift from the counters it is
 * supposed to describe, and a half that is un-ticked has to stop counting.
 */
export type AdhkarHalf = 'morning' | 'evening';

/** The merged section's title, exactly as it is in public/data/adhkar.json. */
export const HALVES_SECTION_TITLE = 'الصباح والمساء';

/** Everything the evening pass writes starts here, so no key can collide. */
export const EVENING_KEY_PREFIX = 'مسا:';

/**
 * How many times each item of the section is said, in file order. The adhkar
 * text is never repeated here: this is only the count each row needs before it
 * counts as finished, and a test holds it equal to the data file.
 */
export const HALVES_ITEM_COUNTS = [1, 3, 1, 1, 1, 4, 1, 3, 1, 1, 1, 3, 3, 1, 1, 1, 100, 10, 100, 3, 1, 100, 3, 10] as const;

/** The progress key of one item, exactly as the adhkar screen writes it. */
export const halfItemId = (index: number): string => `${HALVES_SECTION_TITLE}#${index}`;

/** The progress key of one item inside one pass. The morning's is the old key. */
export const halfKey = (index: number, half: AdhkarHalf): string =>
  half === 'evening' ? `${EVENING_KEY_PREFIX}${halfItemId(index)}` : halfItemId(index);

export interface HalfProgress {
  /** items finished in this pass */
  done: number;
  /** items in the pass */
  total: number;
  finished: boolean;
}

export interface HalvesProgress {
  morning: HalfProgress;
  evening: HalfProgress;
  morningDone: boolean;
  eveningDone: boolean;
}

/** How far one pass is, read from the counters themselves. */
export function halfProgress(progress: Record<string, number>, half: AdhkarHalf): HalfProgress {
  const total = HALVES_ITEM_COUNTS.length;
  let done = 0;
  for (let index = 0; index < total; index++) {
    if ((progress[halfKey(index, half)] ?? 0) >= HALVES_ITEM_COUNTS[index]) done += 1;
  }
  return { done, total, finished: total > 0 && done === total };
}

export function adhkarHalves(progress: Record<string, number>): HalvesProgress {
  const morning = halfProgress(progress, 'morning');
  const evening = halfProgress(progress, 'evening');
  return { morning, evening, morningDone: morning.finished, eveningDone: evening.finished };
}

/** Both passes, which is what the day's adhkar task asks for. */
export const bothHalvesDone = (progress: Record<string, number>): boolean => {
  const halves = adhkarHalves(progress);
  return halves.morningDone && halves.eveningDone;
};

/** The key the day's record uses for a finished pass. */
export const halfSetKey = (half: AdhkarHalf): string =>
  `${HALVES_SECTION_TITLE}/${half === 'evening' ? 'مسا' : 'صباح'}`;
