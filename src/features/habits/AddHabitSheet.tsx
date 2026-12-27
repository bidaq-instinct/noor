import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useDialog } from '../../lib/useDialog';
import { Icon } from '../../components/ui/Icon';
import { todayKey, useSettings } from '../../app/store';
import { toArabicDigits } from '../../lib/format';
import { hijriDate } from '../../lib/hijri';
import { WEEKDAY_LABELS, type Habit } from '../../lib/habits';

/** The ready-made habits offered above the name field. */
const SUGGESTIONS = [
  'قراءة صفحة',
  'ذكر ١٠٠ مرة',
  'رياضة خفيفة',
  'صدقة',
  'نوم بدري',
  'مراجعة الحفظ',
  'أذكار الصباح والمساء',
] as const;

/** الأحد – الخميس: the working week, in the grid's own order (0 = Saturday). */
const WORK_WEEK = [1, 2, 3, 4, 5];

type Repeat = 'daily' | 'work' | 'custom';

const repeatOf = (habit?: Habit): Repeat => {
  if (!habit?.days || habit.days.length === 0 || habit.days.length === 7) return 'daily';
  if (habit.days.length === WORK_WEEK.length && habit.days.every((d, i) => d === WORK_WEEK[i])) return 'work';
  return 'custom';
};

/** "النهارده — ٢٥ ديسمبر · ١٦ رجب" for the start row. */
const startLabel = (day: string, today: string): string => {
  const [y, m, d] = day.split('-').map(Number);
  const date = new Date(y, m - 1, d, 12);
  const gregorian = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { day: 'numeric', month: 'long' }).format(date);
  const hijri = hijriDate(date).text;
  return `${day === today ? 'النهارده — ' : ''}${gregorian} · ${hijri}`;
};

/**
 * إضافة عادة / تعديل عادة: one sheet for both.
 *
 * A plan is only ever applied from today forward: the store stamps `daysSince`
 * with today when the weekdays change, so no day that has already been lived is
 * judged again. The sheet never invents a plan for a habit that has none.
 */
export function AddHabitSheet({ habit, onClose }: { habit?: Habit; onClose: () => void }) {
  const addHabit = useSettings((s) => s.addHabit);
  const renameHabit = useSettings((s) => s.renameHabit);
  const setHabitDays = useSettings((s) => s.setHabitDays);
  const setHabitStart = useSettings((s) => s.setHabitStart);

  const today = todayKey();
  const editing = Boolean(habit);
  const [name, setName] = useState(habit?.name ?? '');
  const [repeat, setRepeat] = useState<Repeat>(repeatOf(habit));
  const [days, setDays] = useState<number[]>(habit?.days && repeatOf(habit) === 'custom' ? habit.days : WORK_WEEK);
  const [startsOn, setStartsOn] = useState(habit?.startsOn ?? today);
  const dialogRef = useDialog(onClose);

  const chosen = repeat === 'daily' ? null : repeat === 'work' ? WORK_WEEK : days;
  const canSubmit = name.trim().length > 0 && (chosen === null || chosen.length > 0);

  const toggleDay = (day: number) =>
    setDays((current) => (current.includes(day) ? current.filter((d) => d !== day) : [...current, day].sort((a, b) => a - b)));

  const submit = () => {
    if (!canSubmit) return;
    const clean = name.trim();
    if (editing && habit) {
      if (clean !== habit.name) renameHabit(habit.id, clean);
      setHabitDays(habit.id, chosen);
      if (startsOn !== (habit.startsOn ?? today)) setHabitStart(habit.id, startsOn);
    } else {
      addHabit(clean, { ...(chosen ? { days: chosen } : {}), startsOn });
    }
    onClose();
  };

  return createPortal(
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/45" onClick={onClose}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={editing ? 'تعديل عادة' : 'عادة جديدة'}
        onClick={(e) => e.stopPropagation()}
        className="safe-b max-h-[90vh] w-full max-w-[560px] overflow-y-auto rounded-t-[var(--radius-xl)] border-t border-line bg-card px-4 pb-5 pt-2.5 shadow-[var(--shadow-2)]"
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-line-strong" aria-hidden />

        <div className="flex items-start justify-between gap-2">
          <h2 className="text-[var(--text-md)] font-bold">{editing ? 'تعديل العادة' : 'عادة جديدة'}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line text-muted"
          >
            <Icon name="close" size={14} />
          </button>
        </div>

        <label className="mt-3 block text-[var(--text-xs)] text-muted" htmlFor="habit-name">
          اسم العادة
        </label>
        <input
          id="habit-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') submit();
          }}
          placeholder="مثلاً: قراءة صفحة"
          maxLength={40}
          className="mt-1 w-full rounded-[var(--radius-md)] border border-line-strong bg-bg px-3 py-3 text-[var(--text-base)]"
        />

        <p className="mt-4 text-[var(--text-xs)] text-muted">اقتراحات جاهزة</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {SUGGESTIONS.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onClick={() => setName(suggestion)}
              aria-pressed={name === suggestion}
              className={
                'min-h-[44px] rounded-full border px-3 text-[var(--text-xs)] ' +
                (name === suggestion
                  ? 'border-accent bg-accent-soft font-semibold text-accent'
                  : 'border-line text-muted active:bg-surface-2')
              }
            >
              {suggestion}
            </button>
          ))}
        </div>

        <p className="mt-4 text-[var(--text-xs)] text-muted">التكرار</p>
        <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-[var(--radius-md)] border border-line p-1">
          {(
            [
              { id: 'daily', label: 'كل يوم' },
              { id: 'work', label: 'الأحد – الخميس' },
              { id: 'custom', label: 'أيام محددة' },
            ] as const
          ).map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={repeat === option.id}
              onClick={() => setRepeat(option.id)}
              className={
                'min-h-[44px] rounded-[var(--radius-sm)] px-1 text-[var(--text-xs)] ' +
                (repeat === option.id ? 'bg-accent-soft font-semibold text-accent' : 'text-muted')
              }
            >
              {option.label}
            </button>
          ))}
        </div>

        {repeat === 'custom' && (
          <div className="mt-2 grid grid-cols-7 gap-1">
            {WEEKDAY_LABELS.map((label, index) => (
              <button
                key={label}
                type="button"
                aria-pressed={days.includes(index)}
                aria-label={label}
                onClick={() => toggleDay(index)}
                className={
                  'min-h-[44px] rounded-[var(--radius-sm)] border text-[var(--text-2xs)] ' +
                  (days.includes(index)
                    ? 'border-accent bg-accent-soft font-semibold text-accent'
                    : 'border-line text-muted')
                }
              >
                {label.replace('ال', '')}
              </button>
            ))}
          </div>
        )}

        <p className="mt-4 text-[var(--text-xs)] text-muted">تبدأ من</p>
        <div className="mt-1.5 flex items-center justify-between gap-2 rounded-[var(--radius-md)] border border-line px-3 py-2.5">
          <span className="text-[var(--text-sm)]">{startLabel(startsOn, today)}</span>
          <label className="shrink-0 text-accent" aria-label="اختار يوم البداية">
            <Icon name="clock" size={16} />
            <input
              type="date"
              value={startsOn}
              min={today}
              onChange={(e) => {
                if (e.target.value) setStartsOn(e.target.value);
              }}
              className="sr-only"
            />
          </label>
        </div>

        {editing && (
          <p className="mt-2 text-[var(--text-2xs)] leading-relaxed text-muted">
            تغيير التكرار بيمشي من النهارده ورايح — الأيام اللي عدّت بتفضل زي ما هي.
          </p>
        )}

        <button
          type="button"
          onClick={submit}
          disabled={!canSubmit}
          className="mt-4 min-h-[48px] w-full rounded-[var(--radius-md)] bg-accent text-[var(--text-base)] font-bold text-white"
        >
          {editing ? 'احفظ' : 'أضف العادة'}
        </button>

        <button type="button" onClick={onClose} className="mt-2 min-h-[44px] w-full text-[var(--text-sm)] text-muted">
          إلغاء
        </button>
      </div>
    </div>,
    document.body,
  );
}

/** "٣ من ٤" — a fraction said in words, so it cannot flip in a right-to-left line. */
export const fractionLabel = (done: number, total: number): string =>
  `${toArabicDigits(done)} من ${toArabicDigits(total)}`;
