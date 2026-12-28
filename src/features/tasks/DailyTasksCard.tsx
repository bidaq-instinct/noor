import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { Icon } from '../../components/ui/Icon';
import { todayKey, useSettings } from '../../app/store';
import { DAILY_TASKS, SEEDS_ALL_THREE, seedsBalanceNow } from '../../lib/taskSeeds';
import { doneTasks, taskSignals } from '../../lib/taskSignals';
import { adhkarHalves } from '../../lib/adhkarHalves';
import { SEEDS_EXTRA_SET, extraTaskById, planForDay, tierFor } from '../../lib/taskTiers';
import { goldenStreak } from '../../lib/habits';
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

/** «الصبح ٦ من ٦ · المسا ٢ من ٦» — the adhkar task's own two passes. */
function halvesLine(progress: Record<string, number>): string {
  const halves = adhkarHalves(progress);
  const one = (half: { done: number; total: number }) =>
    `${toArabicDigits(half.done)} من ${toArabicDigits(half.total)}`;
  return `الصبح ${one(halves.morning)} · المسا ${one(halves.evening)}`;
}

/**
 * مهام اليوم: the three tasks the day is made of, plus the extras its tier
 * carries. Each task is worth a seed the first time it is done, and a set pays
 * one more when all of it is in. When the three base tasks land the card turns
 * into what the day earned, in the same place, so nothing moves under his thumb.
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

  // the tier is decided by the run of golden days up to yesterday: today's own
  // work can never move the list it is being judged by
  const yesterday = addDaysToKey(today, -1);
  const streak = goldenStreak(habits, habitLog, prayerLog, yesterday, sabrDays);
  const tier = tierFor(streak);
  const plan = taskPlan[today] ?? planForDay(streak, today, extrasOff);
  useEffect(() => {
    freezeTaskPlan(today, planForDay(streak, today, extrasOff));
  }, [freezeTaskPlan, today, streak, extrasOff]);

  // the day's tasks are read from the screens that already know the answer, and
  // whatever is done and unpaid is paid once, here
  const signals = taskSignals({ day: today, prayerLog, adhkarDay, adhkarProgress, khatma });
  const done = doneTasks(signals);
  useEffect(() => {
    syncTasks(today);
  }, [syncTasks, today, prayerLog, adhkarDay, adhkarProgress, khatma]);
  const allDone = done.length === DAILY_TASKS.length;
  const balance = seedsBalanceNow(taskSeeds, garden);
  const next = nextStructure(garden);
  const seedsToday = DAILY_TASKS.length + SEEDS_ALL_THREE;
  const halves = halvesLine(adhkarProgress);

  const banner =
    streak >= 1 ? (
      <div className="rounded-[var(--radius-md)] border border-gold/40 bg-gold/10 px-3 py-2">
        <p className="text-[var(--text-xs)] font-semibold text-gold-ink">
          {`سلسلتك ${toArabicDigits(streak)} يوم ذهبي — زوّدنا عليك ${tier.tasks === 2 ? 'مهمتين' : tier.tasks === 3 ? '٣ مهام' : tier.tasks === 4 ? '٤ مهام' : '٥ مهام'}`}
        </p>
      </div>
    ) : (
      <div className="rounded-[var(--radius-md)] border border-line bg-surface-2 px-3 py-2">
        <p className="text-[var(--text-xs)] text-muted">السلسلة وقفت — النهارده خفيف</p>
      </div>
    );

  const extras = plan
    .map((id) => extraTaskById(id))
    .filter((task): task is NonNullable<typeof task> => Boolean(task));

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
          <h2 className="text-[var(--text-base)] font-semibold">{toArabicDigits(DAILY_TASKS.length)} مهام النهارده</h2>
          <span className="num text-[var(--text-xs)] text-muted">
            {toArabicDigits(done.length)} من {toArabicDigits(DAILY_TASKS.length)}
          </span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden>
          <div
            className="h-full rounded-full bg-accent"
            style={{ width: `${(done.length / DAILY_TASKS.length) * 100}%` }}
          />
        </div>
        <ul className="mt-2 divide-y divide-line">
          {DAILY_TASKS.map((task) => {
            const isDone = done.includes(task.id);
            return (
              <li key={task.id}>
                <Link
                  to={task.to}
                  aria-label={`${task.name}${isDone ? ' — خلصت' : ''}`}
                  className="flex min-h-[52px] w-full items-center gap-2.5 py-1.5 text-start active:opacity-90"
                >
                  <span
                    className={
                      'grid h-8 w-8 shrink-0 place-items-center rounded-full border ' +
                      (isDone ? 'border-accent bg-accent text-white' : 'border-line text-muted')
                    }
                  >
                    {isDone && <Icon name="check" size={14} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={'block text-[var(--text-base)] ' + (isDone ? 'font-semibold' : '')}>{task.name}</span>
                    {!compact && (
                      <span className="block text-[var(--text-2xs)] text-muted">
                        {task.id === 'adhkar' ? halves : task.note}
                      </span>
                    )}
                  </span>
                  <span className="num shrink-0 text-[var(--text-xs)] text-muted">
                    {isDone ? 'خلصت' : seedsCount(task.seed)}
                  </span>
                  <Icon name="back" size={13} className="shrink-0 rotate-180 text-muted" />
                </Link>
              </li>
            );
          })}
        </ul>
        <p className="mt-2 rounded-[var(--radius-md)] bg-surface-2 px-2.5 py-2 text-[var(--text-2xs)] leading-relaxed text-muted">
          كل التلاتة = يوم ذهبي + {seedsCount(seedsToday)}
        </p>
      </Card>

      {extras.length > 0 && (
        <Card>
          <div className="flex items-baseline justify-between">
            <h2 className="text-[var(--text-base)] font-semibold">زوّدنا عليك</h2>
            <span className="num text-[var(--text-xs)] text-muted">{toArabicDigits(extras.length)} مهام</span>
          </div>
          <ul className="mt-1 divide-y divide-line">
            {extras.map((task) => (
              <li key={task.id}>
                <Link
                  to={task.route}
                  className="flex min-h-[48px] w-full items-center gap-2.5 py-1.5 text-start active:opacity-90"
                >
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line text-muted">
                    <Icon name="back" size={13} className="rotate-180" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[var(--text-base)]">{task.name}</span>
                    {!compact && <span className="block text-[var(--text-2xs)] text-muted">{task.note}</span>}
                  </span>
                  <span className="num shrink-0 text-[var(--text-xs)] text-muted">{seedsCount(task.seed)}</span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-2 rounded-[var(--radius-md)] bg-surface-2 px-2.5 py-2 text-[var(--text-2xs)] leading-relaxed text-muted">
            كلهم = {seedsCount(extras.length + SEEDS_EXTRA_SET)} زيادة
          </p>
        </Card>
      )}
    </div>
  );
}
