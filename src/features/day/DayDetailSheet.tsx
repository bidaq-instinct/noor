import { createPortal } from 'react-dom';
import { useDialog } from '../../lib/useDialog';
import { Icon } from '../../components/ui/Icon';
import { formatClock, formatDayMonth } from '../../lib/format';
import { todayKey, useSettings } from '../../app/store';
import { daySlots } from '../../lib/prayer';
import { markFor } from '../../lib/prayerLog';
import { fastingKind } from '../../lib/fasting';

const WEEKDAY = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

/** what kind of fast the day carries, in the reader's words */
const FAST_LABEL: Record<string, string> = {
  white: 'صيام الأيام البيض',
  monday: 'صيام الاثنين',
  thursday: 'صيام الخميس',
};

/**
 * One day, in one sheet: its prayer times, whether each was marked, and whether
 * it is a fasting day. Opened from the calendar and from the habits grid, so a
 * cell that looks tappable has somewhere real to go.
 *
 * Today can be marked from here; other days are shown as they stand, because
 * the app does not pretend to know what happened on a day it did not see.
 */
export function DayDetailSheet({ day, onClose }: { day: string; onClose: () => void }) {
  const city = useSettings((s) => s.city);
  const method = useSettings((s) => s.method);
  const madhab = useSettings((s) => s.madhab);
  const adjustments = useSettings((s) => s.adjustments);
  const hijriOffset = useSettings((s) => s.hijriOffset);
  const prayerLog = useSettings((s) => s.prayerLog);
  const markPrayer = useSettings((s) => s.markPrayer);

  const today = todayKey();
  const isToday = day === today;
  const [year, month, date] = day.split('-').map(Number);
  const at = new Date(year, month - 1, date, 12, 0, 0);
  const slots = daySlots(at, city, { method, madhab, adjustments }).filter((slot) => slot.isPrayer);
  const fast = fastingKind(at, hijriOffset);
  const dialogRef = useDialog(onClose);

  return createPortal(
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/45" onClick={onClose}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={`تفاصيل ${formatDayMonth(day)}`}
        onClick={(e) => e.stopPropagation()}
        className="safe-b max-h-[85vh] w-full max-w-[560px] overflow-y-auto rounded-t-[var(--radius-xl)] border-t border-line bg-card p-4 shadow-[var(--shadow-2)]"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[var(--text-base)] font-bold">{formatDayMonth(day)}</p>
            <p className="mt-0.5 text-[var(--text-xs)] text-muted">
              {WEEKDAY[at.getDay()]}
              {isToday ? ' · النهارده' : ''}
              {fast ? ` · ${FAST_LABEL[fast]}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line text-muted"
          >
            <Icon name="close" size={14} />
          </button>
        </div>

        <ul className="mt-3 divide-y divide-line rounded-[var(--radius-md)] border border-line">
          {slots.map((slot) => {
            const mark = markFor(prayerLog, day, slot.key);
            return (
              <li key={slot.key} className="flex items-center justify-between gap-2 px-3 py-2">
                <span className="flex min-w-0 items-center gap-2">
                  <span className="text-[var(--text-sm)]">{slot.name}</span>
                  <span className="num text-[var(--text-sm)] text-muted">{formatClock(slot.at)}</span>
                </span>
                {isToday ? (
                  <span className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      aria-label={`${slot.name}: صليتها`}
                      aria-pressed={mark === 'prayed'}
                      onClick={() => markPrayer(day, slot.key, 'prayed')}
                      className={
                        'grid h-10 w-10 place-items-center rounded-full border ' +
                        (mark === 'prayed' ? 'border-accent bg-accent text-white' : 'border-line text-muted')
                      }
                    >
                      <Icon name="check" size={14} />
                    </button>
                    <button
                      type="button"
                      aria-label={`${slot.name}: فاتتني`}
                      aria-pressed={mark === 'missed'}
                      onClick={() => markPrayer(day, slot.key, 'missed')}
                      className={
                        'grid h-10 w-10 place-items-center rounded-full border ' +
                        (mark === 'missed' ? 'border-danger bg-danger text-white' : 'border-line text-muted')
                      }
                    >
                      <Icon name="close" size={14} />
                    </button>
                  </span>
                ) : (
                  <span
                    className={
                      'grid h-11 w-11 shrink-0 place-items-center rounded-full border ' +
                      (mark === 'prayed'
                        ? 'border-accent bg-accent/10 text-accent'
                        : mark === 'missed'
                          ? 'border-danger/60 bg-danger/10 text-danger'
                          : 'border-line text-muted/40')
                    }
                  >
                    <Icon name={mark === 'missed' ? 'close' : 'check'} size={13} />
                  </span>
                )}
              </li>
            );
          })}
        </ul>

        {fast && (
          <p className="mt-2.5 text-[var(--text-xs)] leading-relaxed text-muted">
            {FAST_LABEL[fast]} — صيام تطوّع، مش فرض.
          </p>
        )}
        {!isToday && (
          <p className="mt-2.5 text-[var(--text-xs)] leading-relaxed text-muted">
            الأيام اللي فاتت بتتعرض زي ما هي — التطبيق مابيخمّنش صلاة حد.
          </p>
        )}
      </div>
    </div>,
    document.body,
  );
}
