import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../../components/ui/Icon';
import { PageHeader } from '../../components/ui/PageHeader';
import { formatClock, toArabicDigits } from '../../lib/format';
import { daySlots } from '../../lib/prayer';
import { hijriDate } from '../../lib/hijri';
import { useSettings } from '../../app/store';

const HEADERS = ['اليوم', 'فجر', 'شروق', 'ظهر', 'عصر', 'مغرب', 'عشاء'];

export function MonthTimesPage() {
  const city = useSettings((s) => s.city);
  const method = useSettings((s) => s.method);
  const madhab = useSettings((s) => s.madhab);
  const adjustments = useSettings((s) => s.adjustments);
  const hijriOffset = useSettings((s) => s.hijriOffset);

  // The seven columns are wider than a phone, so the month scrolls sideways.
  // `more` is true while some of the table is still off-screen to the left (RTL),
  // which is what the soft edge on that side is telling the reader.
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [more, setMore] = useState(false);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const measure = () => {
      const hidden = el.scrollWidth - el.clientWidth;
      const atEnd = Math.abs(el.scrollLeft) >= hidden - 1;
      setMore(hidden > 1 && !atEnd);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Re-measured on every scroll: the soft edge and its button only belong on
  // the side where there is still something to reach.
  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const hidden = el.scrollWidth - el.clientWidth;
    const atEnd = Math.abs(el.scrollLeft) >= hidden - 1;
    setMore(hidden > 1 && !atEnd);
  };

  const today = new Date();
  const monthName = new Intl.DateTimeFormat('ar-EG', { month: 'long', year: 'numeric' }).format(today);

  const rows = useMemo(() => {
    const year = today.getFullYear();
    const month = today.getMonth();
    const days = new Date(year, month + 1, 0).getDate();
    return Array.from({ length: days }, (_, i) => {
      const date = new Date(year, month, i + 1);
      const slots = daySlots(date, city, { method, madhab, adjustments });
      return {
        day: i + 1,
        isToday: i + 1 === today.getDate(),
        isFriday: date.getDay() === 5,
        hijri: hijriDate(date, hijriOffset).day,
        times: slots.map((slot) => formatClock(slot.at)),
      };
    });
  }, [city, method, madhab, adjustments, hijriOffset]);

  return (
    <div className="fade-up space-y-3">
      <PageHeader to="/" title={`مواقيت ${monthName}`} subtitle={`${city.name} · الأوقات بتوقيت جهازك`} />

      {more && (
        <button
          type="button"
          onClick={() => {
            const el = scrollRef.current;
            if (el) el.scrollTo({ left: -el.scrollWidth, behavior: 'smooth' });
          }}
          className="flex w-fit items-center gap-1.5 rounded-full border border-line bg-card px-3 py-1.5 text-[var(--text-xs)] text-muted shadow-[var(--shadow-1)]"
        >
          <Icon name="back" size={12} />
          شوف باقي الأوقات
        </button>
      )}

      <div className="relative">
        <div
          ref={scrollRef}
          onScroll={onScroll}
          data-times-scroll
          data-more={more ? '1' : '0'}
          className="max-h-[calc(100dvh-200px)] overflow-auto rounded-[var(--radius-lg)] border border-line bg-card shadow-[var(--shadow-1)]"
        >
        <table className="w-max min-w-full border-collapse text-center">
          <thead className="sticky top-0 z-10">
            <tr className="bg-accent-soft text-[var(--text-xs)] font-semibold text-accent shadow-[0_1px_0_var(--line)]">
              {HEADERS.map((h) => (
                <th key={h} className="px-1.5 py-2.5 font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.day}
                className={
                  'h-11 border-t border-line text-[var(--text-xs)] ' +
                  (row.isToday
                    ? 'bg-accent-soft font-semibold text-accent'
                    : row.isFriday
                      ? 'bg-gold/[0.07]'
                      : 'odd:bg-surface-2/60')
                }
              >
                <td className="num py-1.5">
                  <span className="flex items-center justify-center gap-1">
                    {row.isToday && <Icon name="sun" size={11} />}
                    {toArabicDigits(row.day)}
                  </span>
                  <span className="num block text-[var(--text-2xs)] font-normal text-muted">
                    {row.isFriday ? 'جمعة' : row.hijri}
                  </span>
                </td>
                {row.times.map((time, i) => (
                  <td key={i} className="num whitespace-nowrap px-1.5 py-1.5">
                    {time}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </div>


      <p className="pb-2 text-center text-[var(--text-xs)] leading-relaxed text-muted">
        طريقة {method === 'egyptian' ? 'الهيئة المصرية العامة للمساحة' : 'مختارة من الإعدادات'} · الصف
        الملوّن هو النهارده، والجمعة بلمسة ذهبية خفيفة.
      </p>
    </div>
  );
}
