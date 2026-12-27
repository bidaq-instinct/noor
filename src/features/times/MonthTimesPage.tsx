import { useMemo } from 'react';
import { Icon } from '../../components/ui/Icon';
import { PageHeader } from '../../components/ui/PageHeader';
import { formatClock, toArabicDigits } from '../../lib/format';
import { daySlots } from '../../lib/prayer';
import { hijriDate } from '../../lib/hijri';
import { useSettings } from '../../app/store';

const HEADERS = ['فجر', 'شروق', 'ظهر', 'عصر', 'مغرب', 'عشاء'];

export function MonthTimesPage() {
  const city = useSettings((s) => s.city);
  const method = useSettings((s) => s.method);
  const madhab = useSettings((s) => s.madhab);
  const adjustments = useSettings((s) => s.adjustments);
  const hijriOffset = useSettings((s) => s.hijriOffset);

  const today = new Date();
  const monthName = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { month: 'long', year: 'numeric' }).format(today);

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

      {/* One block per day at every width: six prayers fit on a row from 360 up,
          and below that they sit in two rows of three. No sideways scrolling. */}
      <ul className="max-h-[calc(100dvh-200px)] divide-y divide-line overflow-auto rounded-[var(--radius-card)] border border-line bg-card shadow-[var(--shadow-1)]">
        {rows.map((row) => (
          <li
            key={row.day}
            className={'px-3 py-2 ' + (row.isToday ? 'bg-accent-soft' : row.isFriday ? 'bg-gold/[0.07]' : '')}
          >
            <div className="flex items-center justify-between">
              <span className={'num text-[var(--text-sm)] ' + (row.isToday ? 'font-semibold text-accent' : '')}>
                {row.isToday && <Icon name="sun" size={11} className="me-1 inline" />}
                {toArabicDigits(row.day)}
              </span>
              <span className="text-[var(--text-2xs)] text-muted">
                {row.isFriday ? 'جمعة' : toArabicDigits(row.hijri)}
              </span>
            </div>
            <div className="mt-1 grid grid-cols-6 gap-x-0.5 gap-y-1 min-[360px]:gap-x-1">
              {HEADERS.map((h, i) => (
                <div key={h} className="text-center">
                  <span className="block text-[var(--text-2xs)] text-muted">{h}</span>
                  <span className="num block whitespace-nowrap text-[10px] font-medium tabular-nums min-[360px]:text-[11px]">{row.times[i]}</span>
                </div>
              ))}
            </div>
          </li>
        ))}
      </ul>

      <p className="pb-2 text-center text-[var(--text-xs)] leading-relaxed text-muted">
        طريقة {method === 'egyptian' ? 'الهيئة المصرية العامة للمساحة' : 'مختارة من الإعدادات'} · اليوم
        الملوّن هو النهارده، والجمعة بلمسة ذهبية خفيفة.
      </p>
    </div>
  );
}
