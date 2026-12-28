/**
 * Family mode: several people on one phone.
 *
 * Everything here is local. A profile is just a name; the data behind it is the
 * same set of fields the app has always stored, kept apart so two people never
 * see each other's habits or prayers.
 *
 * The active profile's data lives flat in the store, exactly where every page
 * already reads it; the other profiles' snapshots wait in `profileData` until
 * they are switched to. That keeps the whole app unchanged and makes the first
 * profile the one that inherits everything an older install already had.
 */

export interface Profile {
  id: string;
  name: string;
}

/** One person's stored fields. Loose on purpose: it is a slice of the store. */
export type ProfileSnapshot = Record<string, unknown>;

/** What belongs to a person, as opposed to the phone they are holding. */
export const PERSONAL_KEYS = [
  'habits',
  'habitLog',
  'prayerLog',
  'sabrDays',
  'tawba',
  'sunan',
  'tasbih',
  'hifz',
  'adhkarDay',
  'adhkarProgress',
  'favorites',
  'bookmarks',
  'lastRead',
  'khatma',
  'garden',
  'taskSeeds',
  'taskLog',
  'taskPlan',
  'extrasOff',
  'adhkarSets',
  'custom',
  'notes',
] as const;

/**
 * What belongs to the phone rather than to a person: the settings two people
 * share. Everything stored that is not personal is here, and a test holds the
 * two lists to exactly the stored fields, so a new field can never be left
 * out of both and quietly leak from one person to the next.
 */
export const GLOBAL_KEYS = [
  'theme',
  'onboarded',
  'city',
  'fontPx',
  'mushafFontPx',
  'tajweed',
  'method',
  'madhab',
  'hijriOffset',
  'adjustments',
  'adhkarRulings',
  'asmaMeaning',
  'habitReminderOn',
  'reciter',
  'repeat',
  'downloaded',
  'mushafPage',
  'notif',
  'profiles',
  'activeProfileId',
  'profileData',
] as const;

export const DEFAULT_PROFILE_NAME = 'أنا';
export const MAX_PROFILE_NAME = 20;
export const MAX_PROFILES = 8;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** A name as it will be stored: trimmed, capped, never empty. */
export function cleanProfileName(value: unknown, fallback = DEFAULT_PROFILE_NAME): string {
  const text = typeof value === 'string' ? value.trim().slice(0, MAX_PROFILE_NAME) : '';
  return text || fallback;
}

/** Accepts anything a stored payload or an old backup may hold. */
export function normaliseProfiles(value: unknown): Profile[] {
  if (!Array.isArray(value)) return [];
  const out: Profile[] = [];
  const seen = new Set<string>();
  for (const raw of value) {
    if (!isObject(raw)) continue;
    if (typeof raw.id !== 'string' || !raw.id || seen.has(raw.id)) continue;
    seen.add(raw.id);
    out.push({ id: raw.id, name: cleanProfileName(raw.name) });
    if (out.length >= MAX_PROFILES) break;
  }
  return out;
}

/** Keeps only real snapshots, and only for profiles that exist. */
export function normaliseProfileData(value: unknown, profiles: Profile[]): Record<string, ProfileSnapshot> {
  if (!isObject(value)) return {};
  const known = new Set(profiles.map((p) => p.id));
  const out: Record<string, ProfileSnapshot> = {};
  for (const [id, snapshot] of Object.entries(value)) {
    if (!known.has(id) || !isObject(snapshot)) continue;
    const kept: ProfileSnapshot = {};
    for (const key of PERSONAL_KEYS) {
      if (key in snapshot) kept[key] = snapshot[key];
    }
    out[id] = kept;
  }
  return out;
}

/** The slice of the store that belongs to one person. */
export function snapshotPersonal(state: Record<string, unknown>): ProfileSnapshot {
  const out: ProfileSnapshot = {};
  for (const key of PERSONAL_KEYS) out[key] = state[key];
  return out;
}

/**
 * A fresh person's starting point: the same empty defaults a new install gets,
 * cloned so two profiles never share one object.
 */
export function emptyPersonal(defaults: Record<string, unknown>): ProfileSnapshot {
  return JSON.parse(JSON.stringify(snapshotPersonal(defaults))) as ProfileSnapshot;
}

/** A short id that stays unique on this device without any server. */
export function newProfileId(existing: Profile[], seed = Date.now()): string {
  const taken = new Set(existing.map((p) => p.id));
  for (let n = 0; n < 1000; n++) {
    const id = `p${seed.toString(36)}${n.toString(36)}`;
    if (!taken.has(id)) return id;
  }
  return `p${seed.toString(36)}x`;
}

/** The first profile an install gets: the one that inherits what is already stored. */
export function firstProfile(name = DEFAULT_PROFILE_NAME): Profile {
  return { id: 'p1', name: cleanProfileName(name) };
}
