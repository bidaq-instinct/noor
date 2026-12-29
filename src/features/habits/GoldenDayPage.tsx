import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Card, SectionTitle } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { Flame } from '../../components/ui/Flame';
import { formatDayMonth, toArabicDigits } from '../../lib/format';
import { arabicCount, goldenDaysCount as goldenDaysPhrase } from '../../lib/arabicCount';
import { flameFor } from '../../lib/flame';
import { todayKey, useSettings } from '../../app/store';
import {
  dayProgress,
  dueHabits,
  goldenDay,
  goldenStreak,
  markOf,
  monthWeeks,
  prayersDone,
} from '../../lib/habits';
import { hijriDate } from '../../lib/hijri';
import { dayCounts } from '../../lib/prayerLog';
import { DailyTasksCard } from '../tasks/DailyTasksCard';

const MONTHS = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
];

const monthLabel = (month: string) => {
  const [y, m] = month.split('-').map(Number);
  return `${MONTHS[m - 1] ?? m} ${toArabicDigits(y)}`;
};

/** The Hijri month of the month's first day, for the second half of the heading. */
const hijriMonthLabel = (month: string): string => {
  const [y, m] = month.split('-').map(Number);
  return hijriDate(new Date(y, m - 1, 15, 12)).month;
};

/** A day is golden, part-filled, or nothing yet. */
type DayState = 'golden' | 'part' | 'none';

/**
 * اليوم الذهبي: the ring for today, the squares that make it, the streak behind
 * it, and the month laid out as the weeks it is made of. Everything is read
 * from the same logs the habits page writes; nothing here is stored.
 */
export function GoldenDayPage() {
  const habits = useSettings((s) => s.habits);
  const habitLog = useSettings((s) => s.habitLog);
  const prayerLog = useSettings((s) => s.prayerLog);
  const sabrDays = useSettings((s) => s.sabrDays);

  const today = todayKey();
  const month = today.slice(0, 7);
  const progress = dayProgress(habits, habitLog, prayerLog, today);
  const prayed = dayCounts(prayerLog, today).prayed;
  const streak = goldenStreak(habits, habitLog, prayerLog, today, sabrDays);
  const due = dueHabits(habits, today);
  const weeks = useMemo(() => monthWeeks(month), [month]);
  const monthGolden = useMemo(
    () =>
      weeks
        .flatMap((week) => week.days.filter((day, i) => week.inMonth[i] && day <= today))
        .filter((day) => goldenDay(habits, habitLog, prayerLog, day)).length,
    [weeks, habits, habitLog, prayerLog, today],
  );
  const elapsed = weeks.flatMap((w) => w.days.filter((d, i) => w.inMonth[i] && d <= today)).length;
  const fraction = progress.total > 0 ? progress.done / progress.total : 0;
  const circumference = 2 * Math.PI * 64;
  const flame = flameFor(streak);

  const stateOf = (day: string): DayState => {
    if (day > today) return 'none';
    if (goldenDay(habits, habitLog, prayerLog, day)) return 'golden';
    const anyHabit = dueHabits(habits, day).some((h) => markOf(habitLog, day, h.id) === 'done');
    return prayersDone(prayerLog, day) || anyHabit ? 'part' : 'none';
  };

  return (
    <div className="fade-up space-y-3">
      <PageHeader to="/habits" title="اليوم الذهبي" subtitle="اليوم اللي بتكمّل فيه كل حاجة" />

      {/* the day's three tasks, first: they are what the day is made of, and
          what pays the seeds the garden spends */}
      <DailyTasksCard compact />

      <Card className="text-center">
        <div className="relative mx-auto h-[148px] w-[148px]">
          <svg viewBox="0 0 148 148" aria-hidden focusable="false" className="h-full w-full -rotate-90">
            <circle cx="74" cy="74" r="64" fill="none" stroke="var(--line)" strokeWidth="9" />
            {fraction > 0 && (
              <circle
                cx="74"
                cy="74"
                r="64"
                fill="none"
                stroke="var(--gold)"
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={`${fraction * circumference} ${circumference}`}
              />
            )}
          </svg>
          <div className="absolute inset-0 grid place-items-center">
            <div>
              <p className="num text-[var(--text-lg)] font-bold leading-tight">
                {toArabicDigits(progress.done)} من {toArabicDigits(progress.total)}
              </p>
              <p className="text-[var(--text-2xs)] text-muted">{progress.golden ? 'يوم ذهبي' : 'النهارده'}</p>
            </div>
          </div>
        </div>

        <p className="mt-2 text-[var(--text-base)] font-bold">{formatDayMonth(today)}</p>
        <p className="text-[var(--text-2xs)] text-muted">{hijriDate(new Date()).text}</p>
        <p className="mt-1 text-[var(--text-xs)] font-semibold">
          {progress.golden
            ? 'كل حاجة تمّت — النهارده ذهبي'
            : `فاضل ${toArabicDigits(progress.total - progress.done)} على اليوم الذهبي`}
        </p>

        <div className="mt-3 flex flex-wrap justify-center gap-2">
          {due.map((habit) => {
            const done = markOf(habitLog, today, habit.id) === 'done';
            return (
              <div
                key={habit.id}
                data-testid="day-square"
                data-ticked={done ? 'yes' : 'no'}
                className="flex min-w-0 flex-1 flex-col items-center gap-1"
              >
                <div
                  className={
                    'grid h-9 w-full place-items-center rounded-[10px] border ' +
                    (done ? 'border-gold bg-gold/20 text-gold-ink' : 'border-line text-muted/40')
                  }
                >
                  {done ? <span className="text-[var(--text-xs)]">✓</span> : null}
                </div>
                <span className="w-full break-words text-center text-[9.5px] leading-tight text-muted">{habit.name}</span>
              </div>
            );
          })}
          <div
            data-testid="day-square"
            data-ticked={prayed > 0 ? 'yes' : 'no'}
            className="flex min-w-0 flex-1 flex-col items-center gap-1"
          >
            <div
              className={
                'grid h-9 w-full place-items-center rounded-[10px] border ' +
                (prayed >= 5
                  ? 'border-gold bg-gold/20 text-gold-ink'
                  : prayed > 0
                    ? 'border-accent/60 bg-accent-soft text-accent'
                    : 'border-line text-muted')
              }
            >
              {/* a box with nothing in it read as a bug: the five prayers say where they stand */}
              <span className="num text-[var(--text-2xs)] font-semibold">{`${prayed}/5`}</span>
            </div>
            <span className="w-full text-center text-[9.5px] leading-tight text-muted">صلوات</span>
          </div>
        </div>
      </Card>

      <Card className="flex items-center gap-3">
        <Flame color={flame.color} size={18} />
        <div className="min-w-0 flex-1">
          <p className="text-[var(--text-sm)] font-semibold">
            {streak > 0 ? goldenStreakLabel(streak) : 'لسه مفيش سلسلة — أول يوم ذهبي بيبدأ النهارده'}
          </p>
          <p className="text-[var(--text-2xs)] text-muted">
            {goldenDaysPhrase(monthGolden)} في {monthLabel(month)}
          </p>
        </div>
      </Card>

      <SectionTitle>خريطة الشهر</SectionTitle>
      <Card>
        <div className="flex items-baseline justify-between">
          <p className="text-[var(--text-sm)] font-semibold">
            {monthLabel(month)} · {hijriMonthLabel(month)}
          </p>
          <p className="num text-[var(--text-2xs)] text-muted">
            {toArabicDigits(monthGolden)} من {toArabicDigits(elapsed)}
          </p>
        </div>

        <div className="mt-2.5 space-y-1.5">
          {weeks.map((week, index) => (
            <div key={week.start} className="flex items-center gap-2">
              <span className="w-[46px] shrink-0 whitespace-nowrap text-[10px] text-muted">
                أسبوع {toArabicDigits(index + 1)}
              </span>
              <div className="grid flex-1 grid-cols-7 gap-1">
                {week.days.map((day, i) => {
                  const state = week.inMonth[i] ? stateOf(day) : 'none';
                  const isToday = day === today;
                  return (
                    <div
                      key={day}
                      title={formatDayMonth(day)}
                      className={
                        'h-[19px] rounded-[5px] border ' +
                        (!week.inMonth[i] ? 'border-transparent opacity-25 ' : '') +
                        (state === 'golden'
                          ? 'border-gold bg-gold/85 '
                          : state === 'part'
                            ? 'border-accent/60 bg-accent-soft '
                            : 'border-line bg-surface-2 ') +
                        (isToday ? 'ring-2 ring-accent' : '')
                      }
                    />
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-3 flex flex-wrap gap-3 border-t border-line pt-2.5 text-[var(--text-2xs)] text-muted">
          <span className="flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-[3px] border border-gold bg-gold/85" aria-hidden /> يوم ذهبي
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-[3px] border border-accent/60 bg-accent-soft" aria-hidden /> يوم جزئي
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-[3px] border border-line bg-surface-2" aria-hidden /> مفيش
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-[3px] border border-accent" aria-hidden /> النهارده
          </span>
        </div>
      </Card>

      <p className="px-2 text-center text-[var(--text-2xs)] leading-relaxed text-muted">
        لو فاتك يوم، مفيش لوم — بكرة يوم جديد وبيبدأ من أول خطوة.
      </p>

      <Link
        to="/habits"
        className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-[var(--radius-md)] border border-line text-[var(--text-sm)] text-accent"
      >
        ارجع للعادات
      </Link>
    </div>
  );
}

/**
 * Arabic counts change shape with the number: one day, two days, 3-10 days,
 * 11+ days. A fixed «أيام ذهبية» reads wrong for 1 and 2 and for 11+.
 */
function goldenStreakLabel(streak: number): string {
  if (streak === 1) return 'يوم ذهبي ورا بعض';
  if (streak === 2) return 'يومين ذهبيين ورا بعض';
  // 3 to 10 take the plural, 11 and up the singular: one helper, one answer
  return `${arabicCount(streak, { one: '', two: '', few: 'أيام ذهبية ورا بعض', many: 'يوم ذهبي ورا بعض' })}`;
}
