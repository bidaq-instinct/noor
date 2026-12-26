import { useMemo } from 'react';
import { Card, SectionTitle } from '../../components/ui/Card';
import { Icon } from '../../components/ui/Icon';
import { PageHeader } from '../../components/ui/PageHeader';
import { toArabicDigits } from '../../lib/format';
import { addDaysToKey } from '../../lib/dayKey';
import { todayKey, useSettings } from '../../app/store';
import { habitStats, prayerRate, weekdayStrength } from '../../lib/analysis';
import { flameFor } from '../../lib/flame';
import { goldenDay } from '../../lib/habits';
import { canProtect, isProtected, sabrDayUsedIn } from '../../lib/sabrDay';
import { xpSummary } from '../../lib/xp';

const WEEKDAY = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];

/**
 * التحليل: the numbers the app already holds, read back — XP and level, how
 * each habit is doing, the strongest weekday, how consistent the prayers are,
 * and the Sabr Day allowance for the month.
 */
export function AnalysisPage() {
  const habits = useSettings((s) => s.habits);
  const habitLog = useSettings((s) => s.habitLog);
  const prayerLog = useSettings((s) => s.prayerLog);
  const sabrDays = useSettings((s) => s.sabrDays);
  const protectSabrDay = useSettings((s) => s.protectSabrDay);
  const clearSabrDay = useSettings((s) => s.clearSabrDay);

  const today = todayKey();
  const xp = useMemo(() => xpSummary(habits, habitLog, prayerLog), [habits, habitLog, prayerLog]);
  const stats = useMemo(
    () => habitStats(habits, habitLog, today, sabrDays),
    [habits, habitLog, today, sabrDays],
  );
  const weekdays = useMemo(
    () => weekdayStrength(habits, habitLog, prayerLog, today),
    [habits, habitLog, prayerLog, today],
  );
  const prayers = useMemo(() => prayerRate(prayerLog, today), [prayerLog, today]);
  const lastSeven = Array.from({ length: 7 }, (_, i) => addDaysToKey(today, i - 6));
  const usedThisMonth = sabrDayUsedIn(sabrDays, today);
  const bestWeekday = weekdays.reduce((best, day) => (day.goldenDays > best.goldenDays ? day : best), weekdays[0]);
  const maxGolden = Math.max(1, ...weekdays.map((d) => d.goldenDays));

  return (
    <div className="fade-up space-y-3">
      <PageHeader
        to="/habits"
        title="التحليل"
        subtitle="كل الأرقام دي من بياناتك على الجهاز، مفيش حاجة بتتبعت لأي مكان"
      />

      <Card className="border-gold/50 bg-gold/10">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] text-muted">المستوى</p>
            <p className="num text-[26px] font-bold text-gold">{toArabicDigits(xp.level)}</p>
          </div>
          <div className="text-end">
            <p className="text-[11px] text-muted">نقط الخبرة</p>
            <p className="num text-[15px] font-semibold">{toArabicDigits(xp.xp)} XP</p>
          </div>
        </div>
        <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-line/60">
          <div className="h-full rounded-full bg-gold" style={{ width: `${Math.round(xp.progress * 100)}%` }} />
        </div>
        <p className="mt-1.5 text-[10.5px] text-muted">
          فاضل {toArabicDigits(Math.max(0, xp.nextAt - xp.xp))} نقطة للمستوى {toArabicDigits(xp.level + 1)}
        </p>
      </Card>

      <Card>
        <div className="flex items-center justify-between">
          <p className="text-[13px] font-semibold">يوم الصبر</p>
          <span className="rounded-full border border-line px-2 py-0.5 text-[10.5px] text-muted">
            {usedThisMonth ? 'مستخدم الشهر ده' : 'متاح الشهر ده'}
          </span>
        </div>
        <p className="mt-1 text-[11px] leading-relaxed text-muted">
          يوم واحد في الشهر تحميه: السلسلة بتفضل شغالة واليوم مبيتحسبش ذهبي. دوس على يوم من آخر أسبوع.
        </p>
        <div className="mt-2 flex items-center justify-between gap-1">
          {lastSeven.map((day) => {
            const protectedDay = isProtected(sabrDays, day);
            const golden = goldenDay(habits, habitLog, prayerLog, day);
            const allowed = canProtect(sabrDays, day);
            return (
              <button
                key={day}
                type="button"
                aria-label={`يوم الصبر ${day}`}
                aria-pressed={protectedDay}
                disabled={!protectedDay && (!allowed || golden)}
                onClick={() => (protectedDay ? clearSabrDay(day) : protectSabrDay(day))}
                className={
                  'num grid h-9 flex-1 place-items-center rounded-[9px] border text-[11px] ' +
                  (protectedDay
                    ? 'border-gold bg-gold/20 font-bold text-gold'
                    : golden
                      ? 'border-line text-muted/50'
                      : allowed
                        ? 'border-line text-muted'
                        : 'border-line text-muted/30')
                }
              >
                {toArabicDigits(Number(day.slice(8, 10)))}
              </button>
            );
          })}
        </div>
        {usedThisMonth && (
          <p className="mt-1.5 text-[10.5px] text-muted">
            محمي: {toArabicDigits(Number(usedThisMonth.slice(8, 10)))} /{' '}
            {toArabicDigits(Number(usedThisMonth.slice(5, 7)))}
          </p>
        )}
      </Card>

      <SectionTitle>العادات</SectionTitle>
      <Card className="p-0">
        {stats.length === 0 ? (
          <p className="px-4 py-4 text-[12px] text-muted">لسه مفيش عادات. ضيف واحدة من شاشة العادات.</p>
        ) : (
          <table className="w-full border-separate border-spacing-y-1 px-3 py-2">
            <thead>
              <tr className="text-[10px] text-muted">
                <th className="text-start font-medium">العادة</th>
                <th className="font-medium">٧ أيام</th>
                <th className="font-medium">٣٠ يوم</th>
                <th className="font-medium">السلسلة</th>
                <th className="font-medium">أطول</th>
              </tr>
            </thead>
            <tbody>
              {stats.map((row) => (
                <tr key={row.id} className="text-[11.5px]">
                  <td className="max-w-[110px] truncate pe-1 font-semibold">{row.name}</td>
                  <td className="num text-center">{toArabicDigits(row.week)}</td>
                  <td className="num text-center">{toArabicDigits(row.rate)}٪</td>
                  <td className="text-center">
                    <span className="num font-semibold" style={{ color: flameFor(row.current).color }}>
                      {toArabicDigits(row.current)}🔥
                    </span>
                  </td>
                  <td className="num text-center text-muted">{toArabicDigits(row.best)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <SectionTitle>أقوى يوم في الأسبوع</SectionTitle>
      <Card>
        <div className="flex items-end justify-between gap-1">
          {weekdays.map((day) => {
            const height = Math.max(6, Math.round((day.goldenDays / maxGolden) * 54));
            const isBest = day.index === bestWeekday.index && bestWeekday.goldenDays > 0;
            return (
              <div key={day.index} className="flex flex-1 flex-col items-center gap-1">
                <div
                  className={'w-full rounded-t-[5px] ' + (isBest ? 'bg-gold' : 'bg-accent/40')}
                  style={{ height }}
                  aria-label={`${WEEKDAY[day.index]} ${day.goldenDays}`}
                />
                <span className={'text-[9.5px] ' + (isBest ? 'font-bold text-gold' : 'text-muted')}>
                  {WEEKDAY[day.index].slice(0, 3)}
                </span>
              </div>
            );
          })}
        </div>
        <p className="mt-2 text-[10.5px] text-muted">
          {bestWeekday.goldenDays > 0
            ? `أكتر أيام ذهبية عندك يوم ${WEEKDAY[bestWeekday.index]} — ${toArabicDigits(bestWeekday.goldenDays)} يوم في آخر ٦٠ يوم`
            : 'لسه مفيش أيام ذهبية في آخر ٦٠ يوم'}
        </p>
      </Card>

      <SectionTitle>الصلوات</SectionTitle>
      <Card>
        <div className="flex items-center justify-between">
          <p className="text-[12.5px]">
            آخر {toArabicDigits(prayers.days)} يوم:{' '}
            <span className="num font-semibold text-accent">{toArabicDigits(prayers.prayed)}</span> من{' '}
            {toArabicDigits(prayers.possible)} صلاة
          </p>
          <span className="num text-[13px] font-bold">{toArabicDigits(prayers.rate)}٪</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-line/60">
          <div className="h-full rounded-full bg-accent" style={{ width: `${prayers.rate}%` }} />
        </div>
        <p className="mt-1.5 flex items-center gap-1 text-[10.5px] text-muted">
          <Icon name="check" size={11} /> بيتحسب من متتبع الصلوات في الرئيسية
        </p>
      </Card>
    </div>
  );
}
