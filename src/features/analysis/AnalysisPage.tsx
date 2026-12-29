import { useMemo, useState } from 'react';
import { Card, SectionTitle } from '../../components/ui/Card';
import { Icon } from '../../components/ui/Icon';
import { PageHeader } from '../../components/ui/PageHeader';
import { formatDayMonth, toArabicDigits } from '../../lib/format';
import { addDaysToKey } from '../../lib/dayKey';
import { todayKey, useSettings } from '../../app/store';
import { habitStats, prayerRate, weekdayStrength } from '../../lib/analysis';
import { flameFor } from '../../lib/flame';
import { Flame } from '../../components/ui/Flame';
import { goldenDay } from '../../lib/habits';
import { canProtect, isProtected, sabrDayUsedIn } from '../../lib/sabrDay';
import { xpSummary } from '../../lib/xp';
import { announce } from '../../lib/feedback';

const WEEKDAY = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];
/** the labels under the weekday bars: short enough to fit, still readable */
const SHORT_WEEKDAY = ['سبت', 'أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة'];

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
  /** the day waiting for its second tap: the allowance is one a month, so one tap is not enough */
  const [confirmDay, setConfirmDay] = useState<string | null>(null);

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
  // seven zero bars are not a chart: with no golden day yet, the card says so instead
  const totalGolden = weekdays.reduce((sum, day) => sum + day.goldenDays, 0);

  return (
    <div className="fade-up space-y-3">
      <PageHeader
        to="/habits"
        title="التحليل"
        subtitle="كل الأرقام دي من بياناتك على الجهاز، مفيش حاجة بتتبعت لأي مكان"
      />

      <Card className="border-gold/50 bg-gold/10">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-[var(--text-sm)] font-semibold">
            المستوى <span className="num text-[var(--text-xl)] font-bold text-gold-ink">{toArabicDigits(xp.level)}</span>
          </p>
          <p className="num text-[var(--text-sm)] text-muted">
            {toArabicDigits(xp.xp)} XP · فاضل {toArabicDigits(Math.max(0, xp.nextAt - xp.xp))} للمستوى{' '}
            {toArabicDigits(xp.level + 1)}
          </p>
        </div>
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-line/60">
          <div className="h-full rounded-full bg-gold" style={{ width: `${Math.round(xp.progress * 100)}%` }} />
        </div>
        <p className="mt-1 text-[var(--text-2xs)] text-muted">
          10 لكل عادة · 5 لكل صلاة · 25 لكل يوم ذهبي
        </p>
      </Card>

      <Card>
        <div className="flex items-center justify-between">
          <p className="text-[var(--text-sm)] font-semibold">يوم الصبر</p>
          <span className="rounded-full border border-line px-2 py-0.5 text-[var(--text-2xs)] text-muted">
            {usedThisMonth ? 'مستخدم الشهر ده' : 'متاح الشهر ده'}
          </span>
        </div>
        <p className="mt-1 text-[var(--text-xs)] leading-relaxed text-muted">
          يوم واحد في الشهر تحميه: السلسلة بتفضل شغالة واليوم مبيتحسبش ذهبي. اختار يوم من آخر أسبوع،
          ودوس تاني للتأكيد — وعندك «تراجع» بعدها.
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
                onClick={() => {
                  if (protectedDay) {
                    clearSabrDay(day);
                    announce(`اتشال حماية ${formatDayMonth(day)} — اليوم رجع عادي`, {
                      undo: () => protectSabrDay(day),
                    });
                    return;
                  }
                  if (confirmDay !== day) {
                    setConfirmDay(day);
                    announce(
                      `هتحمي ${formatDayMonth(day)}؟ عندك يوم واحد في الشهر — دوس تاني للتأكيد`,
                    );
                    return;
                  }
                  setConfirmDay(null);
                  protectSabrDay(day);
                  announce(`اتحمى ${formatDayMonth(day)} — السلسلة بتفضل شغالة`, {
                    undo: () => clearSabrDay(day),
                  });
                }}
                className={
                  'num grid h-11 flex-1 place-items-center rounded-[9px] border text-[var(--text-xs)] ' +
                  (confirmDay === day && !protectedDay ? 'border-accent bg-accent-soft font-bold text-accent ' : '') +
                  (protectedDay
                    ? 'border-gold bg-gold/20 font-bold text-gold-ink'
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
          <p className="mt-1.5 text-[var(--text-2xs)] text-muted">
            محمي: {formatDayMonth(usedThisMonth)}
          </p>
        )}
      </Card>

      <SectionTitle>العادات</SectionTitle>
      <Card className="p-0">
        {stats.length === 0 ? (
          <p className="px-4 py-4 text-[var(--text-sm)] text-muted">لسه مفيش عادات. ضيف واحدة من شاشة العادات.</p>
        ) : (
          <table className="w-full border-separate border-spacing-y-1 px-3 py-2">
            <thead>
              <tr className="text-[var(--text-2xs)] text-muted">
                <th className="text-start font-medium">العادة</th>
                <th className="font-medium">7 أيام</th>
                <th className="font-medium">نسبة 30 يوم</th>
                <th className="font-medium">السلسلة</th>
                <th className="font-medium">أطول</th>
              </tr>
            </thead>
            <tbody>
              {stats.map((row) => (
                <tr key={row.id} className="text-[var(--text-xs)]">
                  <td className="max-w-[110px] break-words pe-1 font-semibold">{row.name}</td>
                  <td className="num text-center">{toArabicDigits(row.week)}</td>
                  <td className="num text-center">{toArabicDigits(row.rate)}٪</td>
                  <td className="text-center">
                    <span
                      className="num inline-flex items-center gap-0.5 font-semibold"
                      style={{ color: flameFor(row.current).color }}
                    >
                      {toArabicDigits(row.current)}
                      <Flame color={flameFor(row.current).color} size={10} />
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
        {totalGolden === 0 ? (
          <div className="py-1">
            <p className="text-[var(--text-sm)] font-semibold">لسه مفيش أيام ذهبية</p>
            <p className="mt-1 text-[var(--text-xs)] leading-relaxed text-muted">
              لما تكمّل يوم كامل — صلوات وعادات — هيبدأ يبان هنا أي يوم في الأسبوع إنت أقوى فيه.
            </p>
          </div>
        ) : (
          <>
            <div className="flex items-end justify-between gap-1.5">
              {weekdays.map((day) => {
                const isBest = day.index === bestWeekday.index && bestWeekday.goldenDays > 0;
                const height = day.goldenDays === 0 ? 2 : Math.max(10, Math.round((day.goldenDays / maxGolden) * 64));
                return (
                  <div key={day.index} className="flex flex-1 flex-col items-center gap-1">
                    <span className={'num text-[var(--text-2xs)] ' + (isBest ? 'font-bold text-gold-ink' : 'text-muted')}>
                      {toArabicDigits(day.goldenDays)}
                    </span>
                    <div className="flex h-[64px] w-full items-end justify-center">
                      <div
                        className={'w-3.5 rounded-t-[4px] ' + (isBest ? 'bg-gold' : 'bg-accent/40')}
                        style={{ height }}
                        aria-label={`${WEEKDAY[day.index]} ${day.goldenDays}`}
                      />
                    </div>
                    <span
                      className={
                        'whitespace-nowrap text-[var(--text-2xs)] leading-none ' + (isBest ? 'font-bold text-gold-ink' : 'text-muted')
                      }
                    >
                      {SHORT_WEEKDAY[day.index]}
                    </span>
                  </div>
                );
              })}
            </div>
            <p className="mt-2 text-[var(--text-2xs)] text-muted">
              {`أكتر أيام ذهبية عندك يوم ${WEEKDAY[bestWeekday.index]} — ${toArabicDigits(bestWeekday.goldenDays)} يوم في آخر 60 يوم`}
            </p>
          </>
        )}
      </Card>

      <SectionTitle>الصلوات</SectionTitle>
      <Card>
        <div className="flex items-center justify-between">
          <p className="text-[var(--text-sm)]">
            آخر {toArabicDigits(prayers.days)} يوم:{' '}
            <span className="num font-semibold text-accent">{toArabicDigits(prayers.prayed)}</span> من{' '}
            {toArabicDigits(prayers.possible)} صلاة
          </p>
          <span className="num text-[var(--text-sm)] font-bold">{toArabicDigits(prayers.rate)}٪</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-line/60">
          <div className="h-full rounded-full bg-accent" style={{ width: `${prayers.rate}%` }} />
        </div>
        <p className="mt-1.5 flex items-center gap-1 text-[var(--text-2xs)] text-muted">
          <Icon name="check" size={11} /> بيتحسب من متتبع الصلوات في الرئيسية
        </p>
      </Card>
    </div>
  );
}
