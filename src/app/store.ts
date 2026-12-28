import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { City, PrayerKey, ThemeMode } from '../types';
import { DEFAULT_RECITER } from '../lib/reciters';
import { DEFAULT_NOTIF, type NotifSettings } from '../lib/notifications';
import { EMPTY_PRAYER_LOG, setMark, type PrayerLog } from '../lib/prayerLog';
import {
  EMPTY_HIFZ,
  markMemorised,
  markReviewed,
  toggleHiddenAyah,
  toggleHiddenWord,
  type HifzPlan,
  type HifzState,
} from '../lib/hifz';
import { protectDay, unprotectDay, type SabrDays } from '../lib/sabrDay';
import { EMPTY_TAWBA, addEntry, removeEntry, setMood, type Mood, type TawbaState } from '../lib/tawba';
import { EMPTY_SUNAN_LOG, toggleSunnah, type SunanLog } from '../lib/sunan';
import { type BeadHistory } from '../lib/tasbihGoal';
import {
  EMPTY_HABITS,
  EMPTY_HABIT_LOG,
  markOf,
  newHabitId,
  nextMark,
  normaliseDays,
  setHabitMark,
  type Habit,
  type HabitLog,
} from '../lib/habits';
import { normaliseHabitReminder } from '../lib/habitReminders';
import {
  EMPTY_GARDEN,
  canBuyDecor,
  canBuildNext,
  nextStructure,
  type GardenState,
} from '../lib/garden';
import { doneExtras, doneTasks, extraSignals, taskSignals } from '../lib/taskSignals';
import { planForDay, type DayTaskId, type ExtraTaskId } from '../lib/taskTiers';
import { goldenStreak } from '../lib/habits';
import { addDaysToKey } from '../lib/dayKey';
import {
  EMPTY_TASK_SEEDS,
  payTasks,
  seedsBalanceNow,
  type TaskId,
  type TaskSeeds,
} from '../lib/taskSeeds';
import {
  MAX_PROFILES,
  cleanProfileName,
  emptyPersonal,
  firstProfile,
  newProfileId,
  snapshotPersonal,
  type Profile,
  type ProfileSnapshot,
} from '../lib/profiles';
import type { PlanHabit } from '../lib/habitPlan';
import { dateKey } from '../lib/dayKey';
import { STORE_KEY, STORE_VERSION, migrateState } from '../lib/migrate';

type Adjustments = Record<PrayerKey, number>;

const NO_ADJUSTMENTS: Adjustments = {
  fajr: 0,
  sunrise: 0,
  dhuhr: 0,
  asr: 0,
  maghrib: 0,
  isha: 0,
};

/** The tasks checked on a day, or none. */
const tasksOf = (log: Record<string, TaskId[]>, day: string): TaskId[] => log[day] ?? [];

export interface CustomDhikr {
  id: string;
  text: string;
  count: number;
}

/** What the add-habit sheet collects beyond the name. */
export interface HabitPlan {
  /** weekdays the habit is due on, 0 = Saturday … 6 = Friday; absent = every day */
  days?: number[];
  /** the first day it counts; absent = from the beginning */
  startsOn?: string;
}

interface TasbihState {
  count: number;
  total: number;
  target: number;
  day: string;
  /** beads per local day, so the goal can grow from what was actually counted */
  history: BeadHistory;
}

export interface Khatma {
  startedAt: string;
  targetDays: number;
  read: number[];
  log: Record<string, number>;
  completed: number;
}

interface SettingsState {
  mushafPage: number;
  /** true once the first-run screen is finished or skipped */
  onboarded: boolean;
  setOnboarded: (done: boolean) => void;
  /** وضع العيلة: the people sharing this phone, and which one is using it now */
  profiles: Profile[];
  activeProfileId: string;
  /** the snapshots of the people who are not active right now */
  profileData: Record<string, ProfileSnapshot>;
  switchProfile: (id: string) => void;
  addProfile: (name: string) => void;
  renameProfile: (id: string, name: string) => void;
  /** removes a person and their data; the last profile is never removed */
  removeProfile: (id: string) => void;
  notif: NotifSettings;
  setNotif: (patch: Partial<NotifSettings>) => void;
  khatma: Khatma | null;
  setMushafPage: (page: number) => void;
  startKhatma: (targetDays: number) => void;
  setKhatmaDays: (targetDays: number) => void;
  markPageRead: (page: number) => void;
  markPagesRead: (pages: number[]) => void;
  unmarkPageRead: (page: number) => void;
  finishKhatma: () => void;
  stopKhatma: () => void;
  theme: ThemeMode;
  city: City;
  fontPx: number;
  mushafFontPx: number;
  /** colour the letters by tajweed rule; on by default */
  tajweed: boolean;
  setTajweed: (on: boolean) => void;
  method: string;
  madhab: 'shafi' | 'hanafi';
  hijriOffset: number;
  adjustments: Adjustments;
  lastRead: { surah: number; ayah: number; name?: string } | null;
  /** ملاحظات القارئ: "surah:ayah" -> what he wrote about it */
  notes: Record<string, string>;
  setNote: (key: string, text: string) => void;
  bookmarks: { surah: number; ayah: number; at: number }[];
  adhkarDay: string;
  adhkarProgress: Record<string, number>;
  /** the adhkar sections finished today, by title: a finished set stays finished */
  adhkarSets: string[];
  adhkarRulings: boolean;
  /** إظهار شرح الأسماء في ورقة الاسم; on by default because he asked to see it */
  asmaMeaning: boolean;
  setAdhkarRulings: (on: boolean) => void;
  setAsmaMeaning: (on: boolean) => void;
  favorites: string[];
  /** prayer tracker: day key -> prayer -> prayed/missed; empty on a fresh install */
  prayerLog: PrayerLog;
  /** وضع الحفظ: the memorisation plan, its progress, and what is hidden in the mushaf */
  hifz: HifzState;
  startHifzPlan: (plan: HifzPlan) => void;
  stopHifzPlan: () => void;
  markHifzMemorised: (surah: number, ayah: number, day: string) => void;
  markHifzReviewed: (surah: number, ayah: number, day: string) => void;
  toggleHifzWord: (surah: number, ayah: number, word: number) => void;
  toggleHifzAyah: (surah: number, ayah: number) => void;
  setHifzHideMode: (on: boolean) => void;
  markPrayer: (day: string, prayer: PrayerKey, mark: 'prayed' | 'missed') => void;
  /** the habit tracker: the habits kept, and every habit's mark on every day */
  habits: Habit[];
  habitLog: HabitLog;
  /** `plan` carries the recurrence and the start day the add sheet collected */
  addHabit: (name: string, plan?: HabitPlan) => void;
  /** the first-run questionnaire's starter plan: several habits in one go */
  applyHabitPlan: (plan: PlanHabit[]) => void;
  renameHabit: (id: string, name: string) => void;
  removeHabit: (id: string) => void;
  moveHabit: (id: string, dir: -1 | 1) => void;
  /** taps a cell through empty -> done -> skipped -> empty */
  cycleHabit: (day: string, id: string) => void;
  /** master switch for habit reminders; off until the user turns it on */
  habitReminderOn: boolean;
  setHabitReminderOn: (on: boolean) => void;
  /** sets or clears one habit's daily reminder */
  setHabitReminder: (id: string, time: { hour: number; minute: number } | null) => void;
  /**
   * Changes which weekdays a habit is due on. The change takes effect today and
   * never looks back: every day before it keeps the answer it already had.
   */
  setHabitDays: (id: string, days: number[] | null) => void;
  /** Moves the day the habit starts counting; never earlier than it already was. */
  setHabitStart: (id: string, day: string) => void;
  /** يوميات التوبة: the daily mood and the private journal entries */
  tawba: TawbaState;
  setMood: (day: string, mood: Mood | null) => void;
  addTawba: (day: string, prompt: string, text: string) => void;
  removeTawba: (id: string) => void;
  /** سنن اليوم: the daily checklist */
  sunan: SunanLog;
  toggleSunnah: (day: string, id: string) => void;
  /** الحديقة: what the seeds bought. The balance itself is derived, never stored. */
  garden: GardenState;
  /** مهام اليوم: which of the three tasks are checked on a day, and the seeds paid */
  taskLog: Record<string, TaskId[]>;
  /**
   * The seed ledger. A seed that has been paid stays paid: unchecking a task
   * leaves it, re-checking pays nothing, and a day pays 4 at most.
   */
  taskSeeds: TaskSeeds;
  /** checks or unchecks one of the day's tasks, and pays it the first time only */
  toggleTask: (day: string, id: TaskId) => void;
  /**
   * الدرجات: the extra tasks a day carries, frozen the first time the day is
   * read. Once a day's list is written it never changes, so the same day cannot
   * hand out a different list on the next render.
   */
  taskPlan: Record<string, DayTaskId[]>;
  /** the extras this person turned off; the day's plan is drawn around them */
  extrasOff: ExtraTaskId[];
  /** writes the day's list once, and does nothing at all if it is already there */
  freezeTaskPlan: (day: string, ids: DayTaskId[]) => void;
  /** turns one extra task off, or back on, for this person alone */
  toggleExtraTask: (id: ExtraTaskId) => void;
  /**
   * Reads the day's tasks from the screens that already know the answer and
   * pays whatever is done and unpaid. Idempotent: calling it again pays nothing.
   */
  syncTasks: (day: string) => void;
  /** «ابنِ»: raises the next structure, and only when the seeds are there */
  buildNext: () => void;
  /** places one decoration, and only when the seeds are there and there is room */
  buyDecor: (id: string) => void;
  /** Sabr Day: one protected day per month, neutral for the streaks */
  sabrDays: SabrDays;
  protectSabrDay: (day: string) => void;
  clearSabrDay: (day: string) => void;
  custom: CustomDhikr[];
  tasbih: TasbihState;
  reciter: string;
  repeat: number;
  downloaded: Record<string, number>;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setCity: (city: City) => void;
  setFontPx: (px: number) => void;
  setMushafFontPx: (px: number) => void;
  setMethod: (method: string) => void;
  setMadhab: (madhab: 'shafi' | 'hanafi') => void;
  setHijriOffset: (offset: number) => void;
  setAdjustment: (key: PrayerKey, minutes: number) => void;
  resetAdjustments: () => void;
  setLastRead: (pos: { surah: number; ayah: number; name?: string } | null) => void;
  toggleBookmark: (pos: { surah: number; ayah: number }) => void;
  countDhikr: (id: string) => void;
  /** One adhkar set (a whole section) finished today, recorded by the adhkar screen. */
  markAdhkarSet: (key: string) => void;
  resetDhikr: (id: string) => void;
  toggleFavorite: (id: string) => void;
  addCustom: (text: string, count: number) => void;
  removeCustom: (id: string) => void;
  /** Adds `by` beads at once: one tap, or the beads a burst of taps added up. */
  countTasbih: (by?: number) => void;
  resetTasbih: () => void;
  setTasbihTarget: (target: number) => void;
  setReciter: (reciter: string) => void;
  setRepeat: (repeat: number) => void;
  markDownloaded: (key: string, ayahs: number) => void;
  clearDownloaded: (key: string) => void;
  setDownloaded: (downloaded: Record<string, number>) => void;
  restore: (state: Record<string, unknown>) => void;
}

export const DEFAULT_CITY: City = { name: 'القاهرة', lat: 30.0444, lng: 31.2357 };

/** Local calendar day, "YYYY-MM-DD". Optional date makes it testable. */
export const todayKey = (date?: Date) => dateKey(date);

/**
 * Every persisted field with its default, in one place: the store starts from
 * it, and migrateState() fills anything an old backup does not mention.
 */
export const DATA_DEFAULTS = {
  theme: 'auto' as ThemeMode,
  /** a fresh install starts on the three optional welcome steps */
  onboarded: false,
  city: DEFAULT_CITY,
  fontPx: 26,
  mushafFontPx: 21,
  tajweed: true,
  method: 'egyptian',
  madhab: 'shafi' as 'shafi' | 'hanafi',
  hijriOffset: 0,
  adjustments: NO_ADJUSTMENTS,
  lastRead: null as { surah: number; ayah: number; name?: string } | null,
  notes: {} as Record<string, string>,
  bookmarks: [] as { surah: number; ayah: number; at: number }[],
  adhkarDay: todayKey(),
  adhkarProgress: {} as Record<string, number>,
  adhkarSets: [] as string[],
  /** Show the short hadith status line under each unresolved dhikr. On by default. */
  adhkarRulings: true,
  asmaMeaning: true,
  favorites: [] as string[],
  prayerLog: EMPTY_PRAYER_LOG,
  habits: EMPTY_HABITS,
  habitLog: EMPTY_HABIT_LOG,
  sabrDays: [] as SabrDays,
  garden: EMPTY_GARDEN,
  taskLog: {} as Record<string, TaskId[]>,
  taskSeeds: EMPTY_TASK_SEEDS,
  taskPlan: {} as Record<string, DayTaskId[]>,
  extrasOff: [] as ExtraTaskId[],
  tawba: EMPTY_TAWBA,
  sunan: EMPTY_SUNAN_LOG,
  habitReminderOn: false,
  hifz: EMPTY_HIFZ,
  custom: [] as CustomDhikr[],
  tasbih: { count: 0, total: 0, target: 33, day: todayKey(), history: {} } as TasbihState,
  reciter: DEFAULT_RECITER,
  repeat: 1,
  downloaded: {} as Record<string, number>,
  mushafPage: 1,
  notif: DEFAULT_NOTIF,
  khatma: null as Khatma | null,
  /** the first profile keeps whatever an older install already had */
  profiles: [firstProfile()] as Profile[],
  activeProfileId: 'p1',
  profileData: {} as Record<string, ProfileSnapshot>,
};

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      ...DATA_DEFAULTS,
      setNotif: (patch) => set((state) => ({ notif: { ...state.notif, ...patch } })),
      setAdhkarRulings: (adhkarRulings) => set({ adhkarRulings }),
      setAsmaMeaning: (asmaMeaning: boolean) => set({ asmaMeaning }),
      setMushafPage: (mushafPage) => set({ mushafPage }),
      setNote: (key, text) =>
        set((state) => {
          const notes = { ...state.notes };
          if (text.trim()) notes[key] = text;
          else delete notes[key];
          return { notes };
        }),
      setOnboarded: (onboarded) => set({ onboarded }),

      /**
       * Switching saves the person leaving into `profileData` and lifts the
       * person arriving back into the flat fields, in one write: no page ever
       * sees half of one profile and half of another.
       */
      switchProfile: (id) =>
        set((state) => {
          if (id === state.activeProfileId) return {};
          if (!state.profiles.some((p) => p.id === id)) return {};
          const profileData = { ...state.profileData, [state.activeProfileId]: snapshotPersonal(state as unknown as Record<string, unknown>) };
          const next = profileData[id] ?? emptyPersonal(DATA_DEFAULTS);
          delete profileData[id];
          return { activeProfileId: id, profileData, ...next };
        }),
      addProfile: (name) =>
        set((state) => {
          if (state.profiles.length >= MAX_PROFILES) return {};
          const clean = cleanProfileName(name, `فرد ${state.profiles.length + 1}`);
          const id = newProfileId(state.profiles);
          const profileData = { ...state.profileData, [state.activeProfileId]: snapshotPersonal(state as unknown as Record<string, unknown>) };
          return {
            profiles: [...state.profiles, { id, name: clean }],
            profileData,
            activeProfileId: id,
            ...emptyPersonal(DATA_DEFAULTS),
          };
        }),
      renameProfile: (id, name) =>
        set((state) => ({
          profiles: state.profiles.map((p) => (p.id === id ? { ...p, name: cleanProfileName(name, p.name) } : p)),
        })),
      removeProfile: (id) =>
        set((state) => {
          if (state.profiles.length <= 1) return {};
          const profiles = state.profiles.filter((p) => p.id !== id);
          if (profiles.length === state.profiles.length) return {};
          const profileData = { ...state.profileData };
          delete profileData[id];
          if (id !== state.activeProfileId) return { profiles, profileData };
          const next = profiles[0];
          const data = profileData[next.id] ?? emptyPersonal(DATA_DEFAULTS);
          delete profileData[next.id];
          return { profiles, profileData, activeProfileId: next.id, ...data };
        }),
      startKhatma: (targetDays) =>
        set({ khatma: { startedAt: todayKey(), targetDays, read: [], log: {}, completed: 0 } }),
      setKhatmaDays: (targetDays) =>
        set((state) => (state.khatma ? { khatma: { ...state.khatma, targetDays } } : {})),
      markPageRead: (page) =>
        set((state) => {
          const k = state.khatma;
          if (!k || k.read.includes(page)) return {};
          const day = todayKey();
          return {
            khatma: { ...k, read: [...k.read, page], log: { ...k.log, [day]: (k.log[day] ?? 0) + 1 } },
          };
        }),
      markPagesRead: (pages) =>
        set((state) => {
          const k = state.khatma;
          if (!k) return {};
          const done = new Set(k.read);
          const added = pages.filter((p) => !done.has(p));
          if (!added.length) return {};
          const day = todayKey();
          return {
            khatma: {
              ...k,
              read: [...k.read, ...added],
              log: { ...k.log, [day]: (k.log[day] ?? 0) + added.length },
            },
          };
        }),
      unmarkPageRead: (page) =>
        set((state) => {
          const k = state.khatma;
          if (!k || !k.read.includes(page)) return {};
          const day = todayKey();
          const log = { ...k.log };
          if (log[day]) log[day] = Math.max(0, log[day] - 1);
          return { khatma: { ...k, read: k.read.filter((p) => p !== page), log } };
        }),
      finishKhatma: () =>
        set((state) =>
          state.khatma
            ? {
                khatma: {
                  ...state.khatma,
                  startedAt: todayKey(),
                  read: [],
                  log: {},
                  completed: state.khatma.completed + 1,
                },
              }
            : {},
        ),
      stopKhatma: () => set({ khatma: null }),

      setTheme: (theme) => set({ theme }),
      toggleTheme: () => {
        const isDark = document.documentElement.dataset.theme === 'dark';
        set({ theme: isDark ? 'light' : 'dark' });
      },
      setCity: (city) => set({ city }),
      setFontPx: (fontPx) => set({ fontPx }),
      setMushafFontPx: (mushafFontPx) => set({ mushafFontPx }),
      setTajweed: (tajweed) => set({ tajweed }),
      setMethod: (method) => set({ method }),
      setMadhab: (madhab) => set({ madhab }),
      setHijriOffset: (hijriOffset) => set({ hijriOffset }),
      setAdjustment: (key, minutes) =>
        set((state) => ({ adjustments: { ...state.adjustments, [key]: minutes } })),
      resetAdjustments: () => set({ adjustments: NO_ADJUSTMENTS }),
      setLastRead: (lastRead) => set({ lastRead }),
      toggleBookmark: ({ surah, ayah }) =>
        set((state) => {
          const exists = state.bookmarks.some((b) => b.surah === surah && b.ayah === ayah);
          return {
            bookmarks: exists
              ? state.bookmarks.filter((b) => !(b.surah === surah && b.ayah === ayah))
              : [{ surah, ayah, at: Date.now() }, ...state.bookmarks],
          };
        }),

      countDhikr: (id) =>
        set((state) => {
          const day = todayKey();
          const fresh = state.adhkarDay !== day;
          const progress = fresh ? {} : { ...state.adhkarProgress };
          progress[id] = (progress[id] ?? 0) + 1;
          return { adhkarDay: day, adhkarProgress: progress, ...(fresh ? { adhkarSets: [] } : {}) };
        }),
      markAdhkarSet: (key) =>
        set((state) => {
          const day = todayKey();
          // counters that belong to another day cannot finish a set today
          if (state.adhkarDay !== day) return {};
          if (state.adhkarSets.includes(key)) return {};
          return { adhkarSets: [...state.adhkarSets, key] };
        }),
      resetDhikr: (id) =>
        set((state) => {
          const progress = { ...state.adhkarProgress };
          delete progress[id];
          return { adhkarProgress: progress };
        }),
      startHifzPlan: (plan) => set((state) => ({ hifz: { ...state.hifz, plan } })),
      stopHifzPlan: () => set((state) => ({ hifz: { ...state.hifz, plan: null } })),
      markHifzMemorised: (surah, ayah, day) =>
        set((state) => ({ hifz: markMemorised(state.hifz, surah, ayah, day) })),
      markHifzReviewed: (surah, ayah, day) =>
        set((state) => ({ hifz: markReviewed(state.hifz, surah, ayah, day) })),
      toggleHifzWord: (surah, ayah, word) =>
        set((state) => ({ hifz: toggleHiddenWord(state.hifz, surah, ayah, word) })),
      toggleHifzAyah: (surah, ayah) =>
        set((state) => ({ hifz: toggleHiddenAyah(state.hifz, surah, ayah) })),
      setHifzHideMode: (on) => set((state) => ({ hifz: { ...state.hifz, hideMode: on } })),
      markPrayer: (day, prayer, mark) =>
        set((state) => ({ prayerLog: setMark(state.prayerLog, day, prayer, mark) })),

      addHabit: (name, plan) =>
        set((state) => {
          const clean = name.trim().slice(0, 40);
          if (!clean) return {};
          const order = state.habits.reduce((max, h) => Math.max(max, h.order), 0) + 1;
          const days = normaliseDays(plan?.days);
          const startsOn = plan?.startsOn && /^\d{4}-\d{2}-\d{2}$/.test(plan.startsOn) ? plan.startsOn : undefined;
          return {
            habits: [
              ...state.habits,
              {
                id: newHabitId(state.habits),
                name: clean,
                order,
                createdAt: todayKey(),
                ...(days ? { days } : {}),
                ...(startsOn ? { startsOn, startsSince: todayKey() } : {}),
              },
            ],
          };
        }),
      setHabitDays: (id, days) =>
        set((state) => {
          const clean = normaliseDays(days);
          const today = todayKey();
          return {
            habits: state.habits.map((h) => {
              if (h.id !== id) return h;
              const next = { ...h };
              if (clean) {
                next.days = clean;
                // the change starts today: yesterday and before stay daily
                next.daysSince = h.daysSince && h.daysSince < today ? h.daysSince : today;
              } else {
                delete next.days;
                delete next.daysSince;
              }
              return next;
            }),
          };
        }),
      setHabitStart: (id, day) =>
        set((state) => {
          if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return {};
          return {
            habits: state.habits.map((h) => (h.id === id ? { ...h, startsOn: day, startsSince: todayKey() } : h)),
          };
        }),
      /**
       * Adds the starter plan in one write. A habit whose name is already there
       * is left alone, so running the questionnaire twice never doubles a habit.
       */
      applyHabitPlan: (plan) =>
        set((state) => {
          const habits = [...state.habits];
          const taken = new Set(habits.map((h) => h.name.trim()));
          let order = habits.reduce((max, h) => Math.max(max, h.order), 0);
          for (const item of plan) {
            const name = item.name.trim().slice(0, 40);
            if (!name || taken.has(name)) continue;
            taken.add(name);
            order += 1;
            const reminder = normaliseHabitReminder(item.reminder);
            habits.push({
              id: newHabitId(habits),
              name,
              order,
              createdAt: todayKey(),
              ...(reminder ? { reminder } : {}),
            });
          }
          return { habits };
        }),
      renameHabit: (id, name) =>
        set((state) => {
          const clean = name.trim().slice(0, 40);
          if (!clean) return {};
          return { habits: state.habits.map((h) => (h.id === id ? { ...h, name: clean } : h)) };
        }),
      /** Removing a habit also drops its marks, so no orphan data is left behind. */
      removeHabit: (id) =>
        set((state) => {
          const habitLog: HabitLog = {};
          for (const [day, marks] of Object.entries(state.habitLog)) {
            const rest = { ...marks };
            delete rest[id];
            if (Object.keys(rest).length) habitLog[day] = rest;
          }
          return { habits: state.habits.filter((h) => h.id !== id), habitLog };
        }),
      moveHabit: (id, dir) =>
        set((state) => {
          const ordered = [...state.habits].sort((a, b) => a.order - b.order);
          const at = ordered.findIndex((h) => h.id === id);
          const to = at + dir;
          if (at < 0 || to < 0 || to >= ordered.length) return {};
          const swapped = [...ordered];
          [swapped[at], swapped[to]] = [swapped[to], swapped[at]];
          return { habits: swapped.map((h, i) => ({ ...h, order: i + 1 })) };
        }),
      cycleHabit: (day, id) =>
        set((state) => {
          // a day that has not happened cannot be marked: the grid disables it, and
          // the store refuses it too, so no other caller can corrupt the log
          if (day > todayKey()) return {};
          return {
            habitLog: setHabitMark(state.habitLog, day, id, nextMark(markOf(state.habitLog, day, id))),
          };
        }),
      setHabitReminderOn: (habitReminderOn) => set({ habitReminderOn }),
      setHabitReminder: (id, time) =>
        set((state) => ({
          habits: state.habits.map((h) => {
            if (h.id !== id) return h;
            if (!time) {
              const { reminder: _drop, ...rest } = h;
              return rest;
            }
            return { ...h, reminder: time };
          }),
        })),
      setMood: (day, mood) => set((state) => ({ tawba: setMood(state.tawba, day, mood) })),
      addTawba: (day, prompt, text) =>
        set((state) => ({ tawba: addEntry(state.tawba, day, prompt, text, Date.now()) })),
      removeTawba: (id) => set((state) => ({ tawba: removeEntry(state.tawba, id) })),
      toggleSunnah: (day, id) => set((state) => ({ sunan: toggleSunnah(state.sunan, day, id) })),
      /**
       * Checks a task off, or unchecks it. Unchecking never takes a seed back:
       * the ledger keeps what the day already paid, and checking again pays
       * nothing, so tapping a task on and off cannot earn twice.
       */
      toggleTask: (day, id) =>
        set((state) => {
          const today = tasksOf(state.taskLog, day);
          const next = today.includes(id) ? today.filter((t) => t !== id) : [...today, id];
          const taskLog = { ...state.taskLog };
          if (next.length) taskLog[day] = next;
          else delete taskLog[day];
          return { taskLog, taskSeeds: payTasks(state.taskSeeds, day, next) };
        }),
      freezeTaskPlan: (day, ids) =>
        set((state) => {
          if (state.taskPlan[day] || !ids.length) return {};
          return { taskPlan: { ...state.taskPlan, [day]: [...ids] } };
        }),
      toggleExtraTask: (id) =>
        set((state) => ({
          extrasOff: state.extrasOff.includes(id)
            ? state.extrasOff.filter((x) => x !== id)
            : [...state.extrasOff, id],
        })),
      syncTasks: (day) =>
        set((state) => {
          const signals = taskSignals({
            day,
            prayerLog: state.prayerLog,
            adhkarDay: state.adhkarDay,
            adhkarProgress: state.adhkarProgress,
            khatma: state.khatma,
          });
          const done = doneTasks(signals);
          const taskLog = { ...state.taskLog };
          if (done.length) taskLog[day] = done;
          else delete taskLog[day];
          // the extras read their own records, and the day's list is frozen the
          // first time it is asked for, here as well as on the card
          const extras = doneExtras(
            extraSignals({ day, tasbih: state.tasbih, tawba: state.tawba, sunan: state.sunan, hifz: state.hifz }),
          );
          const plan =
            state.taskPlan[day] ??
            planForDay(
              goldenStreak(state.habits, state.habitLog, state.prayerLog, addDaysToKey(day, -1), state.sabrDays),
              day,
              state.extrasOff,
            );
          const planned = [...done, ...extras].filter((id) => plan.includes(id as DayTaskId));
          const taskSeeds = payTasks(state.taskSeeds, day, planned, plan);
          const taskPlan = state.taskPlan[day] ? state.taskPlan : { ...state.taskPlan, [day]: plan };
          if (
            taskSeeds === state.taskSeeds &&
            state.taskLog[day]?.join() === done.join() &&
            taskPlan === state.taskPlan
          )
            return {};
          return { taskLog, taskSeeds, taskPlan };
        }),
      /**
       * One write, and nothing at all when the seeds are not there: a purchase is
       * all or nothing, so a balance can never go negative and a half-bought
       * garden can never be stored.
       */
      buildNext: () =>
        set((state) => {
          const balance = seedsBalanceNow(state.taskSeeds, state.garden);
          const next = nextStructure(state.garden);
          if (!next || !canBuildNext(state.garden, balance)) return {};
          return { garden: { ...state.garden, built: [...state.garden.built, next.id] } };
        }),
      buyDecor: (id) =>
        set((state) => {
          const balance = seedsBalanceNow(state.taskSeeds, state.garden);
          if (!canBuyDecor(state.garden, balance, id)) return {};
          return { garden: { ...state.garden, decor: [...state.garden.decor, { id, day: todayKey() }] } };
        }),
      protectSabrDay: (day) => set((state) => ({ sabrDays: protectDay(state.sabrDays, day) })),
      clearSabrDay: (day) => set((state) => ({ sabrDays: unprotectDay(state.sabrDays, day) })),
      toggleFavorite: (id) =>
        set((state) => ({
          favorites: state.favorites.includes(id)
            ? state.favorites.filter((f) => f !== id)
            : [id, ...state.favorites],
        })),
      addCustom: (text, count) =>
        set((state) => ({
          custom: [{ id: `c${Date.now()}`, text, count }, ...state.custom],
        })),
      removeCustom: (id) => set((state) => ({ custom: state.custom.filter((c) => c.id !== id) })),

      countTasbih: (by = 1) =>
        set((state) => {
          const beads = Math.max(1, Math.floor(by));
          const day = todayKey();
          const base = state.tasbih.day === day ? state.tasbih : { ...state.tasbih, count: 0, day };
          const history = { ...(base.history ?? {}), [day]: ((base.history ?? {})[day] ?? 0) + beads };
          return {
            tasbih: { ...base, count: base.count + beads, total: base.total + beads, day, history },
          };
        }),
      resetTasbih: () => set((state) => ({ tasbih: { ...state.tasbih, count: 0 } })),
      setTasbihTarget: (target) => set((state) => ({ tasbih: { ...state.tasbih, target } })),
      setReciter: (reciter) => set({ reciter }),
      setRepeat: (repeat) => set({ repeat }),
      markDownloaded: (key, ayahs) =>
        set((state) => ({ downloaded: { ...state.downloaded, [key]: ayahs } })),
      clearDownloaded: (key) =>
        set((state) => {
          const next = { ...state.downloaded };
          delete next[key];
          return { downloaded: next };
        }),
      setDownloaded: (downloaded) => set({ downloaded }),
      /** Replaces the stored fields with a migrated backup (see lib/backup.ts). */
      restore: (state) => set(state as Partial<SettingsState>),
    }),
    {
      name: STORE_KEY,
      version: STORE_VERSION,
      // 4 -> 5: lastRead may carry the surah name. Older payloads are completed
      // from the defaults rather than reset.
      migrate: (persisted, version) => {
        const out = migrateState(
          persisted as Record<string, unknown>,
          version,
          DATA_DEFAULTS as unknown as Record<string, unknown>,
        );
        // an install that already chose a city is not a first run: don't show the welcome steps again
        const before = persisted as Record<string, unknown> | undefined;
        if (before && !('onboarded' in before) && before.city) out.onboarded = true;
        return out;
      },
    },
  ),
);
