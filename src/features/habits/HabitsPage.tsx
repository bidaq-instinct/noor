import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { Icon } from '../../components/ui/Icon';
import { PageHeader } from '../../components/ui/PageHeader';
import { toArabicDigits, formatDayMonth } from '../../lib/format';
import { flameFor } from '../../lib/flame';
import { Flame } from '../../components/ui/Flame';
import {
  parseReminderInput,
  reminderInputValue,
  reminderLabel,
  syncHabitReminders,
} from '../../lib/habitReminders';
import { addDaysToKey, daysBetweenKeys } from '../../lib/dayKey';
import { hijriNumbers } from '../../lib/hijri';
import { AddHabitSheet } from './AddHabitSheet';
import { todayKey, useSettings } from '../../app/store';
import { DayDetailSheet } from '../day/DayDetailSheet';
import {
  PRAYERS_HABIT_NAME,
  STARTER_HABITS,
  activeHabits,
  dayProgress,
  dueHabits,
  dueOn,
  goldenDay,
  habitStreak,
  markOf,
  monthStats,
  monthWeeks,
  prayersDone,
  weekDays,
  weekStart,
} from '../../lib/habits';

// short forms: at phone width the seven day columns are about 32px each
const MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

const monthLabel = (month: string) => {
  const [y, m] = month.split('-').map(Number);
  return `${MONTHS[m - 1] ?? m} ${toArabicDigits(y)}`;
};

/**
 * العادات: a week grid the user checks off by tapping, a flame per habit, and
 * the golden day when everything for the day is done. All of it is local: the
 * page reads the habit log and the prayer tracker and writes nothing else.
 */
export function HabitsPage() {
  const habits = useSettings((s) => s.habits);
  const habitLog = useSettings((s) => s.habitLog);
  const prayerLog = useSettings((s) => s.prayerLog);
  const cycleHabit = useSettings((s) => s.cycleHabit);
  const addHabit = useSettings((s) => s.addHabit);
  const renameHabit = useSettings((s) => s.renameHabit);
  const removeHabit = useSettings((s) => s.removeHabit);
  const moveHabit = useSettings((s) => s.moveHabit);
  const sabrDays = useSettings((s) => s.sabrDays);
  const habitReminderOn = useSettings((s) => s.habitReminderOn);
  const setHabitReminderOn = useSettings((s) => s.setHabitReminderOn);
  const setHabitReminder = useSettings((s) => s.setHabitReminder);

  const today = todayKey();
  const [weekOffset, setWeekOffset] = useState(0);
  const [sheet, setSheet] = useState<'new' | string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [daySheet, setDaySheet] = useState<string | null>(null);
  const [editName, setEditName] = useState('');

  const days = useMemo(() => weekDays(addDaysToKey(today, weekOffset * 7)), [today, weekOffset]);

  const month = today.slice(0, 7);
  const stats = useMemo(
    () => monthStats(habits, habitLog, prayerLog, month, today),
    [habits, habitLog, prayerLog, month, today],
  );
  const rows = activeHabits(habits);

  // replan the phone's habit reminders whenever a time or the switch changes
  useEffect(() => {
    syncHabitReminders(habits, habitReminderOn).catch(() => undefined);
  }, [habits, habitReminderOn]);

  const editingHabit = rows.find((h) => h.id === editing);

  const todayDue = dueHabits(habits, today);
  const progress = dayProgress(habits, habitLog, prayerLog, today);
  const fraction = progress.total > 0 ? progress.done / progress.total : 0;
  const monthWeeksList = useMemo(() => monthWeeks(month), [month]);
  const currentWeek = useMemo(() => weekDays(today)[0], [today]);
  const shownWeekStart = days[0];
  const weekTabs = monthWeeksList.length ? monthWeeksList : [];

  return (
    <div className="fade-up space-y-3">
      <PageHeader to="/" title="العادات" subtitle="لما تخلص النهارده كله — صلوات وعادات — يبقى يوم ذهبي" />

      <Card>
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[var(--text-sm)] font-bold">{formatDayMonth(today)}</p>
            <p className="mt-0.5 text-[var(--text-2xs)] text-muted">
              {monthLabel(month)} · {toArabicDigits(stats.goldenDays)} يوم ذهبي الشهر ده
            </p>
            <p className="mt-2 text-[var(--text-xs)] font-semibold text-gold-ink">
              {progress.golden
                ? 'يوم ذهبي — كل حاجة تمّت'
                : progress.done >= progress.total
                  ? 'فاضل الصلوات بس'
                  : `فاضل ${toArabicDigits(progress.total - progress.done)} من ${toArabicDigits(progress.total)}`}
            </p>
          </div>
          <Link to="/golden" aria-label="اليوم الذهبي" className="relative h-[92px] w-[92px] shrink-0">
            <svg viewBox="0 0 92 92" aria-hidden focusable="false" className="h-full w-full -rotate-90">
              <circle cx="46" cy="46" r="39" fill="none" stroke="var(--line)" strokeWidth="7" />
              {fraction > 0 && (
                <circle
                  cx="46"
                  cy="46"
                  r="39"
                  fill="none"
                  stroke="var(--gold)"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={`${fraction * 245} 245`}
                />
              )}
            </svg>
            <span className="absolute inset-0 grid place-items-center">
              <span className="num text-center text-[var(--text-sm)] font-bold leading-tight">
                {toArabicDigits(progress.done)} من {toArabicDigits(progress.total)}
              </span>
            </span>
          </Link>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5 border-t border-line pt-2.5">
          {todayDue.map((habit) => {
            const done = markOf(habitLog, today, habit.id) === 'done';
            return (
              <span
                key={habit.id}
                className={
                  'inline-flex min-h-[26px] items-center rounded-full border px-2 text-[var(--text-2xs)] ' +
                  (done ? 'border-accent bg-accent-soft font-semibold text-accent' : 'border-line text-muted')
                }
              >
                {done ? '✓ ' : ''}
                {habit.name}
              </span>
            );
          })}
          {todayDue.length === 0 && (
            <span className="text-[var(--text-2xs)] text-muted">مفيش عادات النهارده — الصلوات لوحدها</span>
          )}
        </div>
      </Card>

      <Card className="p-0">
        <div className="flex items-center gap-1 overflow-x-auto px-2 pt-3">
          {weekTabs.map((week, index) => {
            const active = week.start === shownWeekStart;
            const isCurrent = week.start === currentWeek;
            return (
              <button
                key={week.start}
                type="button"
                aria-pressed={active}
                onClick={() => setWeekOffset(Math.round(daysBetweenKeys(weekStart(today), week.start) / 7))}
                className={
                  'flex min-h-[44px] shrink-0 flex-col items-center rounded-full border px-2.5 py-1 leading-tight ' +
                  (active
                    ? 'border-accent bg-accent-soft font-semibold text-accent'
                    : 'border-line text-muted')
                }
              >
                <span className="text-[var(--text-2xs)]">
                  {isCurrent ? 'الأسبوع ده' : `الأسبوع ${toArabicDigits(index + 1)}`}
                </span>
                <span className="num text-[10px] opacity-80">
                  {toArabicDigits(Number(week.days[0].slice(8, 10)))}–{toArabicDigits(Number(week.days[6].slice(8, 10)))}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-2 px-2 pb-3">
          {/* table-fixed + one fixed name column: the week always fits the card, no sideways scroll */}
          <table className="w-full table-fixed border-separate border-spacing-y-1">
            <thead>
              <tr>
                <th className="w-[34%] text-start text-[var(--text-2xs)] font-medium text-muted max-[359px]:w-[40%]">
                  العادة
                </th>
                {/*
                  Seven columns and a name column leave about 27 px for each day on a
                  phone, which cannot hold a weekday name: «ثلاثاء» is wider than the
                  column, so the seven names used to print on top of each other. The
                  columns carry the date only, and the week's range is said once above
                  the grid, where it has the whole width to itself.
                */}
                {days.map((day) => {
                  const isToday = day === today;
                  const golden = goldenDay(habits, habitLog, prayerLog, day);
                  return (
                    <th key={day} className="pb-1 text-center">
                      <span
                        className={
                          'num mx-auto grid h-6 w-6 max-w-full place-items-center rounded-full text-[var(--text-2xs)] ' +
                          (isToday ? 'bg-accent font-bold text-white' : golden ? 'text-gold-ink' : 'text-muted')
                        }
                      >
                        {toArabicDigits(Number(day.slice(8, 10)))}
                      </span>
                      {/* the Hijri day sits under the Gregorian one, small: the column
                          is about 27px wide on a 320 screen and nothing else fits */}
                      <span className="block text-[8.5px] leading-tight text-muted/80">
                        {toArabicDigits(
                          hijriNumbers(new Date(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)), 12)).day,
                        )}
                      </span>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="pe-1 text-[var(--text-sm)] font-semibold">
                  <Link to="/" className="text-accent">
                    {PRAYERS_HABIT_NAME}
                  </Link>
                </td>
                {days.map((day) => {
                  const future = day > today;
                  const done = prayersDone(prayerLog, day);
                  const box =
                    'mx-auto grid h-11 w-full max-w-[40px] place-items-center rounded-[9px] border ' +
                    (done ? 'border-gold bg-gold/20 text-gold-ink' : 'border-line text-muted/40');
                  // every day opens its own sheet: the times, the marks, the fast —
                  // which is what the cell was pretending to do when it linked to Home
                  return (
                    <td key={day} className="text-center">
                      <button
                        type="button"
                        aria-label={`${PRAYERS_HABIT_NAME} ${day}`}
                        onClick={() => setDaySheet(day)}
                        className={box + (future ? ' opacity-40' : '')}
                      >
                        <Icon name="check" size={13} />
                      </button>
                    </td>
                  );
                })}
              </tr>

              {rows.map((habit) => {
                const streak = habitStreak(habit, habitLog, today, sabrDays);
                const flame = flameFor(streak);
                return (
                  <tr key={habit.id}>
                    <td className="pe-1">
                      {/* name on its own line: the reminder time and the flame sit under it,
                          so the name column never pushes the seven day columns out of the card */}
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(editing === habit.id ? null : habit.id);
                          setEditName(habit.name);
                        }}
                        className="flex w-full min-w-0 flex-col items-start gap-0.5 text-start"
                      >
                        <span className="w-full break-words text-[var(--text-sm)] font-semibold leading-snug">
                          {habit.name}
                        </span>
                        {(habit.reminder || streak > 0) && (
                          <span className="flex items-center gap-1">
                            {habit.reminder && (
                              <span className="num text-[var(--text-2xs)] text-muted">
                                {reminderLabel(habit.reminder)}
                              </span>
                            )}
                            {streak > 0 && (
                              <span
                                className="inline-flex items-center gap-0.5 text-[var(--text-2xs)] font-semibold"
                                style={{ color: flame.color }}
                              >
                                {toArabicDigits(streak)}
                                <Flame color={flame.color} size={10} />
                              </span>
                            )}
                          </span>
                        )}
                      </button>
                    </td>
                    {days.map((day) => {
                      const mark = markOf(habitLog, day, habit.id);
                      const future = day > today;
                      const notDue = !dueOn(habit, day);
                      return (
                        <td key={day} className="text-center">
                          <button
                            type="button"
                            aria-label={`${habit.name} ${day}`}
                            aria-pressed={mark === 'done'}
                            disabled={future || notDue}
                            onClick={() => cycleHabit(day, habit.id)}
                            className={
                              'mx-auto grid h-11 w-full max-w-[40px] place-items-center rounded-[9px] border ' +
                              (future ? 'opacity-40 ' : '') +
                              (notDue ? 'border-transparent bg-surface-2 text-transparent opacity-60 ' : '') +
                              (mark === 'done'
                                ? 'border-accent bg-accent text-white'
                                : mark === 'skipped'
                                  ? 'border-danger/60 bg-danger/10 text-danger'
                                  : 'border-line text-muted/40')
                            }
                          >
                            {mark === 'done' ? (
                              <Icon name="check" size={13} />
                            ) : mark === 'skipped' ? (
                              <Icon name="close" size={12} />
                            ) : null}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* the legend sits under the grid it explains, not in the card below it */}
        <p className="border-t border-line px-3 pb-2 pt-2 text-[var(--text-2xs)] leading-relaxed text-muted">
          الخانة: ✓ تم · ✕ استراحة (السلسلة بتفضل) · فاضية يعني لسه — والأيام اللي جاية مقفولة.
        </p>

        {editing && (
          <div className="border-t border-line px-3 py-2.5">
            <div className="flex items-center gap-2">
              <input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                aria-label="اسم العادة"
                className="min-w-0 flex-1 rounded-[var(--radius-sm)] border border-line bg-bg px-2 py-1.5 text-[var(--text-sm)]"
              />
              <button
                type="button"
                onClick={() => {
                  renameHabit(editing, editName);
                  setEditing(null);
                }}
                className="rounded-[var(--radius-sm)] bg-accent px-2.5 py-1.5 text-[var(--text-sm)] font-semibold text-white"
              >
                حفظ
              </button>
              <button
                type="button"
                aria-label="طلّع"
                onClick={() => moveHabit(editing, -1)}
                className="grid h-11 w-11 place-items-center rounded-[var(--radius-sm)] border border-line text-muted"
              >
                <Icon name="back" size={13} className="rotate-90" />
              </button>
              <button
                type="button"
                aria-label="نزّل"
                onClick={() => moveHabit(editing, 1)}
                className="grid h-11 w-11 place-items-center rounded-[var(--radius-sm)] border border-line text-muted"
              >
                <Icon name="back" size={13} className="-rotate-90" />
              </button>
              <button
                type="button"
                aria-label="امسح"
                onClick={() => {
                  removeHabit(editing);
                  setEditing(null);
                }}
                className="grid h-11 w-11 place-items-center rounded-[var(--radius-sm)] border border-danger/50 text-danger"
              >
                <Icon name="trash" size={13} />
              </button>
            </div>
            <button
              type="button"
              onClick={() => setSheet(editing)}
              className="mt-2 min-h-[44px] w-full rounded-[var(--radius-sm)] border border-line text-[var(--text-xs)] text-accent"
            >
              التكرار ويوم البداية
            </button>
            <div className="mt-2 flex items-center gap-2">
              <span className="text-[var(--text-xs)] text-muted">تذكير يومي</span>
              <input
                type="time"
                aria-label="وقت تذكير العادة"
                value={editingHabit?.reminder ? reminderInputValue(editingHabit.reminder) : ''}
                onChange={(e) => {
                  const time = parseReminderInput(e.target.value);
                  if (editing) setHabitReminder(editing, time ?? null);
                }}
                className="num rounded-[var(--radius-sm)] border border-line bg-bg px-2 py-1 text-[var(--text-sm)]"
              />
              <button
                type="button"
                onClick={() => editing && setHabitReminder(editing, null)}
                className="text-[var(--text-xs)] text-muted underline"
              >
                مسح
              </button>
            </div>
          </div>
        )}
      </Card>

      <Card>
        {rows.length === 0 && (
          <div className="mb-3">
            <p className="text-[var(--text-sm)] font-semibold">لسه مفيش عادات — ابدأ بواحدة</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {STARTER_HABITS.map((starter) => (
                <button
                  key={starter}
                  type="button"
                  onClick={() => addHabit(starter)}
                  className="rounded-full border border-line px-2.5 py-1 text-[var(--text-xs)] text-muted active:bg-surface-2"
                >
                  + {starter}
                </button>
              ))}
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={() => setSheet('new')}
          className="flex min-h-[48px] w-full items-center justify-center gap-1.5 rounded-[var(--radius-md)] border border-accent/50 text-[var(--text-sm)] font-semibold text-accent"
        >
          <Icon name="plus" size={15} />
          أضف عادة
        </button>
        <p className="mt-2 text-[var(--text-2xs)] leading-relaxed text-muted">
          دوسة على الخانة: ✓ تم · دوسة تانية: ✕ استراحة (السلسلة بتفضل) · دوسة تالتة: فاضي. الأيام الرمادية أيام
          العادة مش مطلوبة فيها.
        </p>

        <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5">
          <div className="min-w-0 pe-2">
            <p className="text-[var(--text-sm)] font-semibold">تذكير العادات</p>
            <p className="mt-0.5 text-[var(--text-2xs)] text-muted">
              إشعار يومي في الوقت اللي تختاره لكل عادة — من غير إنترنت
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={habitReminderOn}
            aria-label="تذكير العادات"
            onClick={() => setHabitReminderOn(!habitReminderOn)}
            className={
              'relative h-6 w-11 shrink-0 rounded-full border transition-colors ' +
              (habitReminderOn ? 'border-accent bg-accent' : 'border-line bg-surface-2')
            }
          >
            <span
              className={
                'absolute top-0.5 h-[18px] w-[18px] rounded-full bg-white transition-all ' +
                (habitReminderOn ? 'start-0.5' : 'end-0.5')
              }
            />
          </button>
        </div>
      </Card>
      {daySheet && <DayDetailSheet day={daySheet} onClose={() => setDaySheet(null)} />}
      {sheet && (
        <AddHabitSheet
          habit={sheet === 'new' ? undefined : rows.find((h) => h.id === sheet)}
          onClose={() => setSheet(null)}
        />
      )}
    </div>
  );
}
