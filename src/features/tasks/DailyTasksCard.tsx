import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { Icon } from '../../components/ui/Icon';
import { todayKey, useSettings } from '../../app/store';
import { seedsBalanceNow, taskById } from '../../lib/taskSeeds';
import { doneExtras, doneTasks, extraSignals, taskSignals } from '../../lib/taskSignals';
import { adhkarHalves } from '../../lib/adhkarHalves';
import { extraTaskById, planForDay, planSeedsFor, taskCountFor } from '../../lib/taskTiers';
import { arabicCount } from '../../lib/arabicCount';
import { goldenStreak, everGolden } from '../../lib/habits';
import { addDaysToKey } from '../../lib/dayKey';
import { nextStructure } from '../../lib/garden';
import { seedsCount } from '../../lib/arabicCount';
import { toArabicDigits } from '../../lib/format';

/** The seed the garden draws, the same shape the garden page uses. */
function SeedIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size * 1.25} viewBox="0 0 26 34" aria-hidden>
      <path d="M13 1c6 6 9 11 9 16a9 9 0 0 1-18 0c0-5 3-10 9-16z" fill="currentColor" opacity="0.85" />
      <path d="M13 8v20" stroke="#4f9a67" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

/** «الصبح 0/24 · المسا 0/24» — the adhkar task's own two passes. */
function halvesLine(progress: Record<string, number>): string {
  const halves = adhkarHalves(progress);
  const one = (half: { done: number; total: number }) => `${toArabicDigits(half.done)}/${toArabicDigits(half.total)}`;
  return `الصبح ${one(halves.morning)} · المسا ${one(halves.evening)}`;
}

/**
 * مهام اليوم: the day's list, as long as its tier says. A light day is two
 * tasks and a heavy one is five, so the same card answers a good run and a
 * broken one. Each task pays a seed the first time it is done and the whole
 * list pays one more; a day whose list is all in is golden, light or not.
 */
export function DailyTasksCard({ compact = false }: { compact?: boolean }) {
  const today = todayKey();
  const taskSeeds = useSettings((s) => s.taskSeeds);
  const garden = useSettings((s) => s.garden);
  const prayerLog = useSettings((s) => s.prayerLog);
  const adhkarDay = useSettings((s) => s.adhkarDay);
  const adhkarProgress = useSettings((s) => s.adhkarProgress);
  const khatma = useSettings((s) => s.khatma);
  const syncTasks = useSettings((s) => s.syncTasks);
  const habits = useSettings((s) => s.habits);
  const habitLog = useSettings((s) => s.habitLog);
  const sabrDays = useSettings((s) => s.sabrDays);
  const taskPlan = useSettings((s) => s.taskPlan);
  const extrasOff = useSettings((s) => s.extrasOff);
  const freezeTaskPlan = useSettings((s) => s.freezeTaskPlan);
  const tasbih = useSettings((s) => s.tasbih);
  const tawba = useSettings((s) => s.tawba);
  const sunan = useSettings((s) => s.sunan);
  const hifz = useSettings((s) => s.hifz);

  // the tier is decided by the run of golden days up to yesterday: today's own
  // work can never move the list it is being judged by
  const streak = goldenStreak(habits, habitLog, prayerLog, addDaysToKey(today, -1), sabrDays);
  // 0 days means two very different things: never started, or a streak that broke
  const started = everGolden(habits, habitLog, prayerLog);
  const plan = taskPlan[today] ?? planForDay(streak, today, extrasOff);
  useEffect(() => {
    freezeTaskPlan(today, planForDay(streak, today, extrasOff));
  }, [freezeTaskPlan, today, streak, extrasOff]);

  // the day's tasks are read from the screens that already know the answer, and
  // whatever is done and unpaid is paid once, here
  const signals = taskSignals({ day: today, prayerLog, adhkarDay, adhkarProgress, khatma });
  const baseDone = doneTasks(signals);
  const extrasDone = doneExtras(extraSignals({ day: today, tasbih, tawba, sunan, hifz }));
  const isDone = (id: string) => baseDone.includes(id as never) || extrasDone.includes(id as never);
  const doneCount = plan.filter((id) => isDone(id)).length;
  useEffect(() => {
    syncTasks(today);
  }, [syncTasks, today, prayerLog, adhkarDay, adhkarProgress, khatma, tasbih, tawba, sunan, hifz]);

  const allDone = plan.length > 0 && doneCount === plan.length;
  const balance = seedsBalanceNow(taskSeeds, garden);
  const next = nextStructure(garden);
  const seedsToday = planSeedsFor(plan);
  const halves = halvesLine(adhkarProgress);
  // what the tier ADDED to the light day, not the day's total: the card already
  // says «0 من 5» above it, and a total there made the base tasks look like none
  const addedCount = Math.max(0, plan.length - taskCountFor(0));
  const addedWord = arabicCount(addedCount, { one: 'مهمة واحدة', two: 'مهمتين', few: 'مهام', many: 'مهمة' });
  const dayWord = arabicCount(plan.length, { one: 'مهمة واحدة', two: 'مهمتين', few: 'مهام', many: 'مهمة' });

  const banner =
    streak >= 1 ? (
      <div className="rounded-[var(--radius-md)] border border-gold/40 bg-gold/10 px-3 py-2">
        {/* two lines on purpose: at 320 one line orphans the last word */}
        <p className="text-[var(--text-sm)] font-semibold text-gold-ink">{`سلسلتك ${toArabicDigits(streak)} يوم ذهبي`}</p>
        <p className="mt-0.5 text-[var(--text-xs)] text-muted">
          {addedCount > 0 ? `زوّدنا عليك ${addedWord}` : `النهارده ${dayWord}، زي كل يوم`}
        </p>
      </div>
    ) : (
      <div className="rounded-[var(--radius-md)] border border-line bg-surface-2 px-3 py-2">
        <p className="text-[var(--text-xs)] text-muted">
          {started
            ? 'السلسلة وقفت — النهارده خفيف'
            : `أول يوم ليك — النهارده ${dayWord} بس، وأول يوم ذهبي بيبدأ هنا`}
        </p>
      </div>
    );

  if (allDone) {
    return (
      <div className="space-y-2">
        {banner}
        <Card className="border-gold/40 bg-gold/10">
          <p className="text-[var(--text-2xs)] font-semibold tracking-wide text-muted">اليوم بقى</p>
          <p className="mt-0.5 text-[var(--text-lg)] font-bold text-gold-ink">يوم ذهبي</p>
          <div className="mt-2 flex items-center gap-1.5 text-gold-ink">
            {Array.from({ length: seedsToday }).map((_, i) => (
              <SeedIcon key={i} />
            ))}
          </div>
          <p className="mt-2 text-[var(--text-base)] font-semibold">{seedsCount(seedsToday)} في حديقتي</p>
          <p className="mt-1 text-[var(--text-xs)] leading-relaxed text-muted">
            {next
              ? balance >= next.price
                ? `بقى عندك ${seedsCount(balance)} — تكفي تبني ${next.name}`
                : `بقى عندك ${seedsCount(balance)} — فاضل ${seedsCount(next.price - balance)} على ${next.name}`
              : `بقى عندك ${seedsCount(balance)} — حديقتي كاملة`}
          </p>
          <div className="mt-3 flex gap-2">
            <Link
              to="/oasis"
              className="flex min-h-[44px] flex-1 items-center justify-center rounded-[var(--radius-md)] bg-accent text-[var(--text-sm)] font-semibold text-white active:opacity-95"
            >
              روح لحديقتي
            </Link>
            <Link
              to="/golden"
              className="flex min-h-[44px] flex-[0_0_96px] items-center justify-center rounded-[var(--radius-md)] border border-line bg-card text-[var(--text-sm)] font-semibold active:bg-surface-2"
            >
              تمام
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {banner}
      <Card>
        <div className="flex items-baseline justify-between">
          <h2 className="text-[var(--text-base)] font-semibold">مهام النهارده</h2>
          <span className="num text-[var(--text-xs)] text-muted">
            {toArabicDigits(doneCount)} من {toArabicDigits(plan.length)}
          </span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden>
          <div
            className="h-full rounded-full bg-accent"
            style={{ width: `${plan.length ? (doneCount / plan.length) * 100 : 0}%` }}
          />
        </div>
        <ul className="mt-2 divide-y divide-line">
          {plan.map((id) => {
            const base = taskById(id);
            const extra = base ? null : extraTaskById(id);
            const name = base?.name ?? extra?.name ?? id;
            const note = base ? (id === 'adhkar' ? halves : base.note) : (extra?.note ?? '');
            const route = base?.to ?? extra?.route ?? '/';
            const done = isDone(id);
            return (
              <li key={id}>
                <Link
                  to={route}
                  aria-label={`${name}${done ? ' — خلصت' : ''}`}
                  className="flex min-h-[52px] w-full items-center gap-2.5 py-1.5 text-start active:opacity-90"
                >
                  <span
                    className={
                      'grid h-8 w-8 shrink-0 place-items-center rounded-full border ' +
                      (done ? 'border-accent bg-accent text-white' : 'border-line text-muted')
                    }
                  >
                    {done ? <Icon name="check" size={14} /> : <Icon name="back" size={13} className="rotate-180" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={'block text-[var(--text-base)] ' + (done ? 'font-semibold' : '')}>{name}</span>
                    {!compact && <span className="block text-[var(--text-2xs)] text-muted">{note}</span>}
                  </span>
                  <span className="flex shrink-0 items-center gap-0.5 whitespace-nowrap text-[var(--text-xs)] text-muted">
                    {done ? (
                      'خلصت'
                    ) : (
                      <>
                        <SeedIcon size={12} />
                        <span className="num">+1</span>
                      </>
                    )}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
        <p className="mt-2 rounded-[var(--radius-md)] bg-surface-2 px-2.5 py-2 text-[var(--text-2xs)] leading-relaxed text-muted">
          {`كل المهام = يوم ذهبي + ${seedsCount(seedsToday)}`}
        </p>
      </Card>
    </div>
  );
}
