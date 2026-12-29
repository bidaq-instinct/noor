import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../../components/ui/Icon';
import { toArabicDigits } from '../../lib/format';
import { ayahHref } from '../../lib/links';
import { todayKey, useSettings } from '../../app/store';
import { TOTAL_PAGES } from '../../lib/pages';
import { addDaysToKey } from '../../lib/dayKey';
import { firstUnreadPage, finishBy, portionFor, streak } from '../../lib/khatma';

const DAY_LABELS = ['أحد', 'اثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت'];

const PLANS = [7, 15, 30, 60, 90];
const MAX_DAYS = 604;

export function KhatmaPage() {
  const khatma = useSettings((s) => s.khatma);
  const lastRead = useSettings((s) => s.lastRead);
  const startKhatma = useSettings((s) => s.startKhatma);
  const setKhatmaDays = useSettings((s) => s.setKhatmaDays);
  const finishKhatma = useSettings((s) => s.finishKhatma);
  const stopKhatma = useSettings((s) => s.stopKhatma);
  const markPagesRead = useSettings((s) => s.markPagesRead);
  const [customDays, setCustomDays] = useState(45);

  if (!khatma) {
    return (
      <div className="fade-up space-y-4">
        <div>
          <h1 className="text-[var(--text-md)] font-bold">الختمة والورد</h1>
          <p className="mt-1 text-[var(--text-sm)] text-muted">
            اختار تختم المصحف في كام يوم، ونور يقسّملك الورد اليومي صفحة بصفحة ويتابع معاك.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {PLANS.map((d, i) => (
            <button
              key={d}
              type="button"
              onClick={() => startKhatma(d)}
              className={
                'min-h-[76px] rounded-[var(--radius-lg)] border border-line bg-card p-4 text-center shadow-[var(--shadow-card)] transition-colors active:bg-accent-soft ' +
                (i === PLANS.length - 1 && PLANS.length % 2 === 1 ? 'col-span-2' : '')
              }
            >
              <span className="block text-[var(--text-lg)] font-bold text-accent">{toArabicDigits(d)} يوم</span>
              <span className="block text-[var(--text-xs)] text-muted">
                {toArabicDigits(Math.ceil(TOTAL_PAGES / d))} صفحة في اليوم
              </span>
            </button>
          ))}
        </div>

        <div className="rounded-[var(--radius-lg)] border border-line bg-card p-4 shadow-[var(--shadow-card)]">
          <p className="text-[var(--text-sm)] font-semibold">مدة على مزاجك</p>
          <p className="mt-0.5 text-[var(--text-xs)] text-muted">
            من يوم واحد لحد {toArabicDigits(TOTAL_PAGES)} يوم — الورد بيتوزّع على الأيام اللي فاضلة.
          </p>
          <div className="mx-auto mt-3 flex w-fit items-center justify-center gap-3 rounded-full border border-line bg-bg p-1.5">
            <button
              type="button"
              aria-label="أيام أقل"
              onClick={() => setCustomDays((d) => Math.max(1, d - 5))}
              className="grid h-11 w-11 place-items-center rounded-full bg-card text-[var(--text-lg)] shadow-[var(--shadow-1)] active:scale-95"
            >
              −
            </button>
            <span className="num w-24 text-center text-[var(--text-xl)] font-bold text-accent">
              {toArabicDigits(customDays)}
            </span>
            <button
              type="button"
              aria-label="أيام أكثر"
              onClick={() => setCustomDays((d) => Math.min(MAX_DAYS, d + 5))}
              className="grid h-11 w-11 place-items-center rounded-full bg-card text-[var(--text-lg)] shadow-[var(--shadow-1)] active:scale-95"
            >
              +
            </button>
          </div>
          <p className="mt-2 text-center text-[var(--text-xs)] text-muted">
            يعني {toArabicDigits(Math.ceil(TOTAL_PAGES / customDays))} صفحة في اليوم
          </p>
          <button
            type="button"
            onClick={() => startKhatma(customDays)}
            className="mt-3 w-full rounded-[var(--radius-md)] bg-accent py-3 text-[var(--text-base)] text-white"
          >
            ابدأ الختمة
          </button>
        </div>

        <p className="px-1 text-[var(--text-xs)] text-muted">
          الورد اليومي بيتحسب من أول صفحة لسه مقرتهاش، فلو قريت زيادة النهارده بكرة بيخف عليك.
        </p>
      </div>
    );
  }

  const today = todayKey();
  const portion = portionFor(khatma, today);
  const done = TOTAL_PAGES - portion.remaining;
  const pct = Math.round((done / TOTAL_PAGES) * 100);
  const nextPage = firstUnreadPage(khatma.read);
  const currentStreak = streak(khatma.log, today);
  const finish = finishBy(khatma);
  const finishDate = new Date(`${finish}T12:00:00`);
  const finishLabel = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { day: 'numeric', month: 'long' }).format(
    finishDate,
  );
  const from = portion.pages[0];
  const to = portion.pages[portion.pages.length - 1];
  const last7 = Array.from({ length: 7 }, (_, i) => addDaysToKey(today, i - 6));
  const weekMax = Math.max(portion.target, ...last7.map((d) => khatma.log[d] ?? 0), 1);

  return (
    <div className="fade-up space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-[var(--text-md)] font-bold">الختمة والورد</h1>
          <p className="mt-0.5 text-[var(--text-xs)] text-muted">
            خطة {toArabicDigits(khatma.targetDays)} يوم · تخلص {finishLabel}
          </p>
        </div>
        <button
          type="button"
          onClick={stopKhatma}
          className="-my-2 inline-flex min-h-[44px] items-center px-1 text-[var(--text-sm)] text-danger"
        >
          إلغاء الختمة
        </button>
      </div>

      <div className="rounded-[var(--radius-lg)] border border-line bg-card p-4 shadow-[var(--shadow-card)]">
        <div className="flex items-baseline justify-between">
          <span className="text-[var(--text-sm)] text-muted">تقدم الختمة</span>
          <span className="num text-[var(--text-base)] font-bold text-accent">{toArabicDigits(pct)}٪</span>
        </div>
        <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-accent-soft">
          <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-2 text-[var(--text-sm)] text-muted">
          {toArabicDigits(done)} من {toArabicDigits(TOTAL_PAGES)} صفحة · فاضل{' '}
          {toArabicDigits(portion.remaining)}
        </p>
      </div>

      {lastRead && (
        <Link
          to={ayahHref(lastRead.surah, lastRead.ayah)}
          className="flex items-center justify-between rounded-[var(--radius-md)] border border-line bg-card px-3 py-2.5"
        >
          <span className="flex items-center gap-2 text-[var(--text-sm)] text-muted">
            <Icon name="bookmark" size={15} className="text-accent" />
            آخر موضع قراءة
          </span>
          <span className="text-[var(--text-sm)] font-semibold">
            سورة {lastRead.name ?? toArabicDigits(lastRead.surah)} · آية{' '}
            {toArabicDigits(lastRead.ayah)}
          </span>
        </Link>
      )}

      {portion.complete ? (
        <div className="rounded-[var(--radius-lg)] border border-gold/50 bg-gold/10 p-4 text-center">
          <p className="text-[var(--text-base)] font-bold">ختمت المصحف كامل 🎉</p>
          <p className="mt-1 text-[var(--text-sm)] text-muted">تقبّل الله. تحب تبدأ ختمة جديدة؟</p>
          <button
            type="button"
            onClick={finishKhatma}
            className="mt-3 w-full rounded-[var(--radius-md)] bg-accent py-3 text-[var(--text-base)] text-white"
          >
            ابدأ ختمة جديدة ({toArabicDigits(khatma.targetDays)} يوم)
          </button>
        </div>
      ) : (
        <div className="rounded-[var(--radius-lg)] border border-accent/40 bg-accent-soft/60 p-4">
          <div className="flex items-center justify-between">
            <span className="text-[var(--text-sm)] font-semibold text-accent">ورد النهارده</span>
            <span className="num text-[var(--text-sm)] text-accent">
              {toArabicDigits(Math.min(portion.doneToday, portion.target))}
              <span className="mx-1 font-normal text-muted">من</span>
              {toArabicDigits(portion.target)}
            </span>
          </div>
          <p className="mt-1 text-[var(--text-sm)]">
            {portion.pages.length === 1
              ? `صفحة ${toArabicDigits(from)}`
              : `من صفحة ${toArabicDigits(from)} لصفحة ${toArabicDigits(to)}`}
            <span className="text-muted"> ({toArabicDigits(portion.pages.length)} صفحة)</span>
          </p>
          {portion.behind > 0 && (
            <p className="mt-1 text-[var(--text-xs)] text-danger">
              متأخر {toArabicDigits(portion.behind)} صفحة — الورد اتظبط تلقائي على الأيام الفاضلة.
            </p>
          )}

          <div className="mt-3 flex gap-2">
            {portion.doneTodayEnough ? (
              <span className="flex flex-1 items-center justify-center gap-1.5 rounded-[var(--radius-md)] bg-accent/90 py-3 text-[var(--text-base)] text-white">
                <Icon name="bookmark" size={16} />
                خلصت ورد النهارده ✓
              </span>
            ) : (
              <button
                type="button"
                onClick={() => markPagesRead(portion.pages)}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-[var(--radius-md)] bg-accent py-3 text-[var(--text-base)] text-white"
              >
                <Icon name="bookmark" size={16} />
                علّم ورد النهارده
              </button>
            )}
            <Link
              to={`/mushaf/${portion.pages[0] ?? nextPage}`}
              className="grid place-items-center rounded-[var(--radius-md)] border border-accent px-4 text-[var(--text-sm)] text-accent"
            >
              افتح الورد
            </Link>
          </div>

          {portion.doneTodayEnough && portion.remaining > 0 && (
            <Link
              to={`/mushaf/${nextPage}`}
              className="mt-2 block text-center text-[var(--text-xs)] text-accent"
            >
              عايز تزيد؟ كمّل من صفحة {toArabicDigits(nextPage)}
            </Link>
          )}
        </div>
      )}

      <div className="grid grid-cols-3 gap-2.5 text-center">
        <Stat label="أيام متتالية" value={toArabicDigits(currentStreak)} />
        <Stat label="فاضل أيام" value={toArabicDigits(portion.complete ? 0 : portion.daysLeft)} />
        <Stat label="ختمات خلصت" value={toArabicDigits(khatma.completed)} />
      </div>

      <div className="rounded-[var(--radius-lg)] border border-line bg-card p-4 shadow-[var(--shadow-card)]">
        <p className="text-[var(--text-sm)] font-semibold">آخر 7 أيام</p>
        <div className="mt-2 flex items-end justify-between gap-1.5">
          {last7.map((day) => {
            const value = khatma.log[day] ?? 0;
            const height = Math.max(4, Math.round((value / weekMax) * 44));
            return (
              <div key={day} className="flex flex-1 flex-col items-center gap-1">
                <span className="num text-[var(--text-2xs)] text-muted">{value ? toArabicDigits(value) : ''}</span>
                <div
                  className={'w-full rounded-[5px] ' + (value ? 'bg-accent' : 'bg-line')}
                  style={{ height }}
                  title={`${day}: ${value}`}
                />
                <span className="text-[var(--text-2xs)] text-muted">
                  {DAY_LABELS[new Date(`${day}T12:00:00`).getDay()]}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[var(--text-sm)] text-muted">غيّر المدة:</span>
        {PLANS.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setKhatmaDays(d)}
            className={
              'rounded-full border px-3 py-1 text-[var(--text-sm)] ' +
              (d === khatma.targetDays ? 'border-accent bg-accent-soft text-accent' : 'border-line')
            }
          >
            {toArabicDigits(d)}
          </button>
        ))}
      </div>

      <Link
        to={`/mushaf/${nextPage}`}
        className="flex items-center justify-center gap-2 rounded-[var(--radius-md)] border border-line bg-card py-3 text-[var(--text-sm)] text-accent"
      >
        <Icon name="book" size={17} />
        كمّل من صفحة {toArabicDigits(nextPage)}
      </Link>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[var(--radius-lg)] border border-line bg-card p-3">
      <span className="num block text-[var(--text-md)] font-bold text-accent">{value}</span>
      <span className="block text-[var(--text-2xs)] text-muted">{label}</span>
    </div>
  );
}
