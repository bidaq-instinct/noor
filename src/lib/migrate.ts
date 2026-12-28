import { normaliseFasting } from './fasting';
import { normalisePrePrayer } from './prePrayer';

export const STORE_KEY = 'noor-settings';
/**
 * Bumped when the persisted shape changes. 4 -> 5 added the optional lastRead.name;
 * 5 -> 6 added adhkarRulings (the adhkar status line), defaulting to on for
 * every stored payload that predates it.
 * 6 -> 7 added notif.dhikrReminders (one reminder per dhikr section); older
 * payloads get the defaults, which keep the old morning/evening behaviour.
 * 7 -> 8 added prayerLog (the prayer tracker); an older payload simply has no
 * days marked, and nothing else is touched.
 * 8 -> 9 added hifz (the memorisation plan, its progress and the hidden words);
 * an older payload starts with an empty plan and nothing hidden.
 * 9 -> 10 added habits and habitLog (the habit tracker and the golden day);
 * an older payload starts with no habits and no marks, nothing else changes.
 * 10 -> 11 added sabrDays (Sabr Day, one protected day a month); an older
 * payload starts with none protected and every streak is unchanged.
 * 11 -> 12 added habitReminderOn (the habit reminder switch); an older payload
 * starts with it off, and habits carry their own optional reminder time.
 * 13 -> 14 added وضع العيلة: profiles, activeProfileId and profileData. An
 * older payload becomes the first profile and keeps every byte it already had;
 * the person's own fields stay exactly where they were, so nothing moves.
 * 12 -> 13 added tawba (the mood and the private journal), sunan (the daily
 * checklist) and tasbih.history (the beads per day the growing goal reads); an
 * older payload starts with all three empty.
 * 7 -> 8 added notif.prePrayer and notif.fasting; both come from their defaults
 * switched off, so an existing install schedules exactly what it did before.
 * 15 -> 16 added a habit's own plan: days (the weekdays it is due), daysSince
 * (the day that plan took effect) and startsOn (the day it starts counting).
 * An older payload has none of them, which means every day — exactly how the
 * golden day already judged those habits, so no past day changes.
 * 14 -> 15 added asmaMeaning (whether the name's explanation shows in its
 * sheet); it starts on, so an older payload simply starts showing it.
 * 16 -> 17 added garden (what the seeds bought: the structures raised and the
 * decorations placed). An older payload starts with an empty garden, and its
 * seeds are whatever its golden days have already earned, so nobody's garden
 * starts behind where their record already put it.
 * 18 -> 19 made five more fields personal (taskSeeds, taskLog, adhkarSets,
 * custom, notes) and added taskPlan (the frozen list of a day's extra tasks)
 * and extrasOff (the extras a person turned off). A parked profile's snapshot
 * from before this had none of them, so each one is filled from the defaults
 * and its seed ledger opens on its own golden days: nobody's balance moves,
 * and nothing a parked person owned is left undefined when they switch back.
 * 17 -> 18 added taskSeeds (the ledger of seeds the daily tasks have paid) and
 * taskLog (which tasks are checked on a day). The ledger opens on the golden
 * days the payload already holds, times three: the number the garden showed
 * before the update is the number it shows after it, to the seed.
 */
export const STORE_VERSION = 19;

import { normalisePrayerLog } from './prayerLog';
import { normaliseHifz } from './hifz';
import { normaliseHabitLog, normaliseHabits } from './habits';
import { normaliseSabrDays } from './sabrDay';
import { normaliseTawba } from './tawba';
import { normaliseGarden } from './garden';
import { openTaskSeeds, normaliseTaskLog, normaliseTaskSeeds } from './taskSeeds';
import { goldenDaysCount } from './garden';
import { dateKey } from './dayKey';
import { normaliseSunanLog } from './sunan';
import { normaliseBeadHistory } from './tasbihGoal';
import { emptyPersonal, firstProfile, normaliseProfileData, normaliseProfiles } from './profiles';
import { normaliseOffList, normaliseTaskPlan } from './taskTiers';

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const numbersOnly = (value: unknown, fallback: Record<string, number>): Record<string, number> => {
  if (!isObject(value)) return fallback;
  const out: Record<string, number> = { ...fallback };
  for (const [key, raw] of Object.entries(value)) {
    if (typeof raw === 'number' && Number.isFinite(raw)) out[key] = raw;
  }
  return out;
};

/**
 * Brings a stored or imported settings object up to the current shape.
 *
 * Only the fields the app knows are kept, each one is checked before it is
 * accepted, and anything missing keeps the value passed in as `defaults` (the
 * live state, when importing) so an old or partial backup never wipes data it
 * does not mention.
 */
export function migrateState<T extends Record<string, unknown>>(
  persisted: unknown,
  version: number,
  defaults: T,
): T {
  const base: Record<string, unknown> = { ...defaults };
  // A payload with no version at all predates the versioned store: start clean.
  if (version < 1) return base as T;
  if (!isObject(persisted)) return base as T;

  for (const key of Object.keys(defaults)) {
    if (!(key in persisted)) continue;
    const value = persisted[key];
    if (value === undefined || value === null) {
      if (key === 'khatma' || key === 'lastRead') base[key] = null;
      continue;
    }
    const fallback = defaults[key];

    switch (key) {
      case 'adjustments':
        base[key] = numbersOnly(value, fallback as Record<string, number>);
        break;
      case 'downloaded':
      case 'adhkarProgress':
        base[key] = numbersOnly(value, {});
        break;
      case 'prayerLog':
        base[key] = normalisePrayerLog(value);
        break;
      case 'hifz':
        base[key] = normaliseHifz(value);
        break;
      case 'habits':
        base[key] = normaliseHabits(value);
        break;
      case 'habitLog':
        base[key] = normaliseHabitLog(value);
        break;
      case 'sabrDays':
        base[key] = normaliseSabrDays(value);
        break;
      case 'garden':
        base[key] = normaliseGarden(value);
        break;
      case 'taskSeeds':
        base[key] = normaliseTaskSeeds(value);
        break;
      case 'taskLog':
        base[key] = normaliseTaskLog(value);
        break;
      case 'taskPlan':
        base[key] = normaliseTaskPlan(value);
        break;
      case 'extrasOff':
        base[key] = normaliseOffList(value);
        break;
      case 'tawba':
        base[key] = normaliseTawba(value);
        break;
      case 'sunan':
        base[key] = normaliseSunanLog(value);
        break;
      case 'notif':
        base[key] = isObject(value)
          ? {
              ...(fallback as Record<string, unknown>),
              ...value,
              prayers: isObject(value.prayers)
                ? { ...((fallback as { prayers: Record<string, boolean> }).prayers), ...value.prayers }
                : (fallback as { prayers: Record<string, boolean> }).prayers,
              // both normalised field by field: a payload from before they existed
              // gets the defaults, and a hand-edited one cannot store junk
              prePrayer: normalisePrePrayer(value.prePrayer),
              fasting: normaliseFasting(value.fasting),
            }
          : fallback;
        break;
      case 'tasbih':
        base[key] = isObject(value)
          ? {
              ...(fallback as Record<string, unknown>),
              ...value,
              // 12 -> 13 added the per-day bead history the growing goal reads
              history: normaliseBeadHistory((value as Record<string, unknown>).history),
            }
          : fallback;
        break;
      case 'city':
        base[key] =
          isObject(value) && typeof value.lat === 'number' && typeof value.lng === 'number' && typeof value.name === 'string'
            ? { ...(fallback as Record<string, unknown>), ...value }
            : fallback;
        break;
      case 'lastRead':
        base[key] =
          isObject(value) && Number.isInteger(value.surah) && Number.isInteger(value.ayah)
            ? {
                surah: value.surah as number,
                ayah: value.ayah as number,
                ...(typeof value.name === 'string' ? { name: value.name } : {}),
              }
            : null;
        break;
      case 'khatma':
        base[key] = isObject(value)
          ? {
              startedAt: typeof value.startedAt === 'string' ? value.startedAt : String(fallback ?? ''),
              targetDays: typeof value.targetDays === 'number' ? value.targetDays : 30,
              read: Array.isArray(value.read) ? value.read.filter((p): p is number => Number.isInteger(p)) : [],
              log: numbersOnly(value.log, {}),
              completed: typeof value.completed === 'number' ? value.completed : 0,
            }
          : fallback;
        break;
      case 'bookmarks':
        base[key] = Array.isArray(value)
          ? value.filter(
              (b): b is Record<string, number> => isObject(b) && Number.isInteger(b.surah) && Number.isInteger(b.ayah),
            )
          : fallback;
        break;
      case 'profiles':
        base[key] = normaliseProfiles(value);
        break;
      case 'profileData': {
        const profiles = (base.profiles as { id: string }[] | undefined) ?? [];
        base[key] = normaliseProfileData(value, profiles as never);
        break;
      }
      case 'favorites':
        base[key] = Array.isArray(value) ? value.filter((f): f is string => typeof f === 'string') : fallback;
        break;
      case 'custom':
        base[key] = Array.isArray(value)
          ? value.filter(
              (c): c is Record<string, unknown> =>
                isObject(c) && typeof c.id === 'string' && typeof c.text === 'string' && typeof c.count === 'number',
            )
          : fallback;
        break;
      default:
        base[key] = typeof value === typeof fallback ? value : fallback;
    }
  }

  // وضع العيلة: there is always at least one profile, the active one is one of
  // them, and the active one is never also parked in profileData (its data is
  // the flat state itself). This runs on a stored payload and on an imported
  // backup alike, so a hand-edited file cannot leave the phone without a person.
  const profiles = (base.profiles as { id: string }[] | undefined) ?? [];
  if (!profiles.length) base.profiles = [firstProfile()] as never;
  const list = base.profiles as { id: string }[];
  if (!list.some((p) => p.id === base.activeProfileId)) base.activeProfileId = list[0].id as never;
  const parked = (base.profileData as Record<string, unknown> | undefined) ?? {};
  delete parked[base.activeProfileId as string];
  base.profileData = parked as never;

  // مهام اليوم: a payload written before the ledger existed opens it on exactly
  // what its golden days had already earned, so no balance moves on update.
  if (!('taskSeeds' in persisted)) {
    const golden = goldenDaysCount(
      normaliseHabits(base.habits),
      normaliseHabitLog(base.habitLog),
      normalisePrayerLog(base.prayerLog),
      dateKey(),
    );
    base.taskSeeds = openTaskSeeds(golden);
  }

  // 18 -> 19: a profile parked before these fields were personal has no
  // snapshot of them, so switching back would leave them undefined. Fill each
  // parked snapshot from the defaults and open its ledger on its own days.
  if (version < 19) {
    const parked = (base.profileData as Record<string, Record<string, unknown>> | undefined) ?? {};
    for (const [id, snapshot] of Object.entries(parked)) {
      if (!isObject(snapshot)) continue;
      const filled: Record<string, unknown> = {
        ...emptyPersonal(defaults as Record<string, unknown>),
        ...snapshot,
      };
      if (!('taskSeeds' in snapshot)) {
        const golden = goldenDaysCount(
          normaliseHabits(snapshot.habits),
          normaliseHabitLog(snapshot.habitLog),
          normalisePrayerLog(snapshot.prayerLog),
          dateKey(),
        );
        filled.taskSeeds = openTaskSeeds(golden);
      }
      parked[id] = filled;
    }
    base.profileData = parked as never;
  }

  return base as T;
}
