import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { Icon } from '../../components/ui/Icon';
import { useClock } from '../../hooks/useClock';
import { Countdown } from '../../components/ui/Countdown';
import { formatClock, toArabicDigits } from '../../lib/format';
import { ayahHref } from '../../lib/links';
import { portionFor } from '../../lib/khatma';
import { hijriDate, weekdayName } from '../../lib/hijri';
import { isRamadan, nextRamadanEvent, normaliseRamadan, ramadanDay, ramadanTimes } from '../../lib/ramadan';
import { travelSuggestion } from '../../lib/travel';
import { daySlots, nextPrayer, prayerRows } from '../../lib/prayer';
import { getNextAction } from '../../lib/nextAction';
import { dueReviews } from '../../lib/hifz';
import { todayKey, useSettings } from '../../app/store';
import { markFor } from '../../lib/prayerLog';
import { dayScore } from '../../lib/stats';
import { hadithForDay } from '../../lib/hadith';
import { useShareImage } from '../share/ShareImage';
import { CityPicker } from '../location/CityPicker';
import type { City } from '../../types';


export function HomePage() {
  const { now, refresh } = useClock(60_000);
  const city = useSettings((s) => s.city);
  const method = useSettings((s) => s.method);
  const madhab = useSettings((s) => s.madhab);
  const adjustments = useSettings((s) => s.adjustments);
  const hijriOffset = useSettings((s) => s.hijriOffset);
  const lastRead = useSettings((s) => s.lastRead);
  const mushafPage = useSettings((s) => s.mushafPage);
  const khatma = useSettings((s) => s.khatma);
  const prayerLog = useSettings((s) => s.prayerLog);
  const markPrayer = useSettings((s) => s.markPrayer);
  const habits = useSettings((s) => s.habits);
  const habitLog = useSettings((s) => s.habitLog);
  const adhkarDay = useSettings((s) => s.adhkarDay);
  const adhkarProgress = useSettings((s) => s.adhkarProgress);
  const hifz = useSettings((s) => s.hifz);
  const { share: shareImage, overlay: shareOverlay } = useShareImage();
  const [pickerOpen, setPickerOpen] = useState(false);
  const setCity = useSettings((s) => s.setCity);
  const ramadanSetting = normaliseRamadan(useSettings((s) => s.notif.ramadan));
  const [travel, setTravel] = useState<{ city: City; km: number } | null>(null);

  /**
   * Offer to change the city when he is far from it. Only when the phone has
   * already granted location to the app — never a permission prompt on open —
   * and never a silent change: it is one banner he can ignore.
   */
  useEffect(() => {
    let alive = true;
    const dismissedKey = `noor-travel-dismissed-${todayKey()}`;
    if (typeof navigator === 'undefined' || !navigator.geolocation || !navigator.permissions) return;
    if (localStorage.getItem(dismissedKey)) return;
    navigator.permissions
      .query({ name: 'geolocation' as PermissionName })
      .then((permission) => {
        if (permission.state !== 'granted') return;
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            fetch(`${import.meta.env.BASE_URL}data/cities.json`)
              .then((res) => res.json())
              .then((cities: City[]) => {
                if (!alive) return;
                const suggestion = travelSuggestion(city, { lat: pos.coords.latitude, lng: pos.coords.longitude }, cities);
                if (suggestion) setTravel({ city: suggestion.city, km: suggestion.km });
              })
              .catch(() => undefined);
          },
          () => undefined,
          { maximumAge: 600000, timeout: 8000 },
        );
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [city]);

  const [hadithOpen, setHadithOpen] = useState(false);

  const dayKey = now.toDateString();
  const options = { method, madhab, adjustments };
  const slots = useMemo(() => daySlots(now, city, options), [dayKey, city, method, madhab, adjustments]);
  const next = nextPrayer(now, city, options);
  const hijri = hijriDate(now, hijriOffset);

  const todayPortion = khatma ? portionFor(khatma, todayKey(now)) : null;
  const adhkarCountedToday = adhkarDay === todayKey(now) ? Object.keys(adhkarProgress).length : 0;
  const khatmaPagesLeft = todayPortion ? Math.max(0, todayPortion.target - todayPortion.doneToday) : 0;
  const nextAction = getNextAction({
    now,
    prayers: slots
      .filter((slot) => slot.isPrayer && slot.key !== 'sunrise')
      .map((slot) => ({ key: slot.key as Exclude<typeof slot.key, 'sunrise'>, name: slot.name, at: slot.at })),
    prayerLog,
    today: todayKey(now),
    adhkarCountedToday,
    habits,
    habitLog,
    khatma,
    khatmaPagesLeft,
    hifzDue: dueReviews(hifz, todayKey(now)).length,
    hasReading: Boolean(lastRead) || mushafPage > 1,
  });
  const today = todayKey(now);
  const todayScore = dayScore(prayerLog, today);
  /** the one line the home screen says about today */
  const todayLine = [
    `صليت ${toArabicDigits(todayScore.prayed)} من ${toArabicDigits(5)}`,
    khatmaPagesLeft > 0 ? `فاضل ${toArabicDigits(khatmaPagesLeft)} صفحة ختمة` : null,
    adhkarCountedToday === 0 ? 'الأذكار لسه' : null,
  ]
    .filter(Boolean)
    .join(' · ');
  const hadith = hadithForDay(today);

  // the prayer after the next one, so the card answers "and then what?"
  const prayersToday = slots.filter((slot) => slot.isPrayer);
  const tomorrowSlots = daySlots(
    new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 12),
    city,
    options,
  ).filter((slot) => slot.isPrayer);
  const afterNext = next.tomorrow
    ? tomorrowSlots[1] ?? null
    : prayersToday[prayersToday.findIndex((slot) => slot.key === next.slot.key) + 1] ?? tomorrowSlots[0] ?? null;
  const afterNextIsTomorrow = next.tomorrow || prayersToday[prayersToday.length - 1]?.key === next.slot.key;

  const inRamadan = isRamadan(now, hijriOffset);
  const ramadanTimesToday = inRamadan ? ramadanTimes(now, city, options, ramadanSetting.minutesBefore) : null;
  const ramadanEvent = ramadanTimesToday ? nextRamadanEvent(now, ramadanTimesToday) : null;

  return (
    <div className="fade-up space-y-3.5">
      {travel && (
        <Card className="flex items-center justify-between gap-2 border-gold/40 p-3">
          <div className="min-w-0">
            <p className="text-[var(--text-sm)] font-semibold">انت في مدينة تانية</p>
            <p className="text-[var(--text-xs)] text-muted">
              أقرب مدينة عندك: {travel.city.name} (على بعد {toArabicDigits(Math.round(travel.km))} كم). أحدّث المواقيت؟
            </p>
          </div>
          <div className="flex shrink-0 gap-1.5">
            <button
              type="button"
              onClick={() => {
                setCity(travel.city);
                setTravel(null);
              }}
              className="min-h-[44px] rounded-[var(--radius-md)] bg-accent px-3 text-[var(--text-sm)] font-semibold text-white"
            >
              حدّث
            </button>
            <button
              type="button"
              onClick={() => {
                localStorage.setItem(`noor-travel-dismissed-${todayKey()}`, '1');
                setTravel(null);
              }}
              className="min-h-[44px] rounded-[var(--radius-md)] border border-line px-3 text-[var(--text-sm)] text-muted"
            >
              مش دلوقتي
            </button>
          </div>
        </Card>
      )}

      {inRamadan && ramadanTimesToday && ramadanEvent && (
        <Card className="space-y-1.5 border-gold/40 p-3">
          <div className="flex items-center justify-between">
            <p className="text-[var(--text-sm)] font-semibold text-gold-ink">
              رمضان {toArabicDigits(ramadanDay(now, hijriOffset))}
            </p>
            <p className="num text-[var(--text-xs)] text-muted">
              الإمساك {formatClock(ramadanTimesToday.imsak)} · الفطار {formatClock(ramadanTimesToday.iftar)}
            </p>
          </div>
          <p className="text-[var(--text-sm)]">
            فاضل على {ramadanEvent.kind === 'imsak' ? 'الإمساك' : 'الفطار'}:{' '}
            <span className="num font-semibold">
              <Countdown to={ramadanEvent.at} onDone={refresh} />
            </span>
          </p>
        </Card>
      )}

      {/* 1. الصلاة الجاية — the whole card opens the day's times, and the city chip
             sits under it because a button cannot live inside a link */}
      <Link
        to="/times"
        className="relative block overflow-hidden rounded-[var(--radius-xl)] bg-gradient-to-br from-hero-from to-hero-to p-3.5 text-white shadow-[var(--shadow-2)] active:opacity-95"
      >
        <div className="relative">
          <div className="flex items-center justify-between text-[var(--text-sm)] text-white/90">
            <span>الصلاة الجاية</span>
            <span className="text-[var(--text-xs)] text-white/80">المواقيت والتفاصيل ›</span>
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-[var(--text-xl)] font-bold">{next.slot.name}</span>
            <span className="text-[var(--text-lg)] font-semibold text-white">{formatClock(next.slot.at)}</span>
            {next.tomorrow && <span className="text-[var(--text-sm)] text-white/90">بكرة</span>}
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <small className="text-[var(--text-sm)] font-normal text-white/90">فاضل</small>
            <Countdown
              to={new Date(now.getTime() + next.remaining)}
              onDone={refresh}
              className="text-[var(--text-xl)] font-bold tracking-tight"
            />
          </div>
          {afterNext && (
            <p className="mt-1 text-[var(--text-sm)] text-white/85">
              بعدها {afterNext.name} {formatClock(afterNext.at)}
              {afterNextIsTomorrow ? ' بكرة' : ''}
            </p>
          )}
          <div className="mt-2.5 flex items-center justify-between border-t border-white/20 pt-2 text-[var(--text-sm)] text-white/90">
            <span>{weekdayName(now)}</span>
            <span title="تقويم أم القرى، ودار الإفتاء ممكن تختلف يوم">
              {hijri.text}
              <small className="ms-1 text-[var(--text-2xs)] text-white/85">(أم القرى)</small>
            </span>
          </div>
        </div>
      </Link>

      {/* 2. the prayers of the day, all five of them. Nothing is hidden because
          of the clock: what has passed stays on the card, marked as passed, and
          the next prayer is the one that stands out. */}
      <Card className="p-0">
        <div className="flex items-center justify-between px-4 pb-0.5 pt-3">
          <h2 className="text-[var(--text-base)] font-semibold">مواقيت الصلاة</h2>
          <Link to="/times" className="-my-2 inline-flex min-h-[44px] items-center px-1 text-[var(--text-sm)] text-accent">
            كل المواقيت
          </Link>
        </div>
        <ul className="divide-y divide-line">
          {prayerRows(slots, now, next.slot.key).map(({ slot, passed, isCurrent, isNext }) => {
              const nextIsTomorrow = isNext && next.tomorrow;
              return (
                <li
                  key={slot.key}
                  className={
                    'flex min-h-[48px] items-center justify-between gap-2 px-4 py-0.5 ' +
                    (isNext ? 'bg-accent-soft/60' : '')
                  }
                >
                  <span className="flex min-w-0 flex-wrap items-center gap-x-1.5">
                    <span
                      className={
                        'text-[var(--text-sm)] ' +
                        (isNext ? 'font-semibold text-accent' : passed ? 'text-muted' : '')
                      }
                    >
                      {slot.name}
                    </span>
                    <span
                      className={
                        'num shrink-0 whitespace-nowrap text-[var(--text-sm)] ' +
                        (isNext ? 'font-semibold text-accent' : 'text-muted')
                      }
                    >
                      {formatClock(slot.at)}
                    </span>
                    {isCurrent && (
                      <span className="shrink-0 rounded-full bg-accent/10 px-1.5 py-px text-[var(--text-2xs)] leading-4 text-accent">دلوقتي</span>
                    )}
                    {nextIsTomorrow && (
                      <span className="shrink-0 rounded-full bg-accent/10 px-1.5 py-px text-[var(--text-2xs)] leading-4 text-accent">بكرة</span>
                    )}
                  </span>
                  <span className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      aria-label={`${slot.name}: صليتها`}
                      aria-pressed={markFor(prayerLog, today, slot.key) === 'prayed'}
                      onClick={() => {
                        navigator.vibrate?.(15);
                        markPrayer(today, slot.key, 'prayed');
                      }}
                      className="grid h-11 w-11 place-items-center rounded-full"
                    >
                      <span
                        className={
                          'grid h-8 w-8 place-items-center rounded-full border ' +
                          (markFor(prayerLog, today, slot.key) === 'prayed'
                            ? 'border-accent bg-accent text-white'
                            : 'border-line text-muted')
                        }
                      >
                        <Icon name="check" size={13} />
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-label={`${slot.name}: فاتتني`}
                      aria-pressed={markFor(prayerLog, today, slot.key) === 'missed'}
                      onClick={() => {
                        navigator.vibrate?.(15);
                        markPrayer(today, slot.key, 'missed');
                      }}
                      className="grid h-11 w-11 place-items-center rounded-full"
                    >
                      <span
                        className={
                          'grid h-8 w-8 place-items-center rounded-full border ' +
                          (markFor(prayerLog, today, slot.key) === 'missed'
                            ? 'border-danger bg-danger text-white'
                            : 'border-line text-muted')
                        }
                      >
                        <Icon name="close" size={13} />
                      </span>
                    </button>
                  </span>
                </li>
              );
            })}
        </ul>
      </Card>

      {/* 3. the one next step, computed from what the app already knows */}
      {nextAction.id !== 'none' && nextAction.to && (
        <Link
          to={nextAction.to}
          className="flex items-center gap-2.5 rounded-[var(--radius-lg)] border border-accent/40 bg-accent-soft/50 p-3 active:opacity-95"
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[var(--radius-md)] bg-accent/15 text-accent">
            <Icon name="check" size={18} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[var(--text-2xs)] font-semibold text-accent">الخطوة الجاية</span>
            <span className="block text-[var(--text-base)] font-semibold">{nextAction.title}</span>
            <span className="block text-[var(--text-xs)] text-muted">{nextAction.detail}</span>
          </span>
          <Icon name="back" size={14} className="shrink-0 rotate-180 text-muted" />
        </Link>
      )}

      {/* 4. one line about today, and the city it is all calculated for */}
      <Card className="flex items-center justify-between gap-2 p-2.5">
        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          className="flex min-h-[44px] shrink-0 items-center gap-1 rounded-full border border-line px-3 text-[var(--text-sm)] text-accent"
        >
          <Icon name="pin" size={13} />
          {city.name}
        </button>
        <p className="min-w-0 flex-1 text-end text-[var(--text-xs)] leading-relaxed text-muted">
          {todayLine}
        </p>
      </Card>

      {/* 5. حديث اليوم, readable in place instead of only as an exported image */}
      <Card className="border-gold/30 p-3">
        <button
          type="button"
          onClick={() => setHadithOpen((open) => !open)}
          aria-expanded={hadithOpen}
          className="flex w-full items-start gap-2.5 text-start"
        >
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[var(--radius-md)] bg-gold/15 text-gold-ink">
            <Icon name="book" size={16} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[var(--text-xs)] font-semibold text-gold-ink">حديث اليوم</span>
            <span className={'block text-[var(--text-sm)] leading-[1.95] ' + (hadithOpen ? '' : 'line-clamp-2')}>
              {hadith.text}
            </span>
            <span className="mt-0.5 block truncate text-[var(--text-2xs)] text-muted">
              {hadith.narrator} — {hadith.source} · {hadith.grading}
            </span>
            <span className="mt-1 block text-[var(--text-2xs)] text-accent">
              {hadithOpen ? 'اقفل الحديث' : 'اقرا الحديث كامل'}
            </span>
          </span>
        </button>
        {hadithOpen && (
          <div className="mt-2 flex justify-end">
            <button
              type="button"
              onClick={() =>
                shareImage({ text: hadith.text, reference: `${hadith.source} — ${hadith.grading}`, kind: 'hadith' })
              }
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--radius-md)] border border-line px-3 text-[var(--text-xs)] text-muted"
            >
              <Icon name="share" size={13} />
              شارك كصورة
            </button>
          </div>
        )}
      </Card>

      {/* 6. one resume card */}
      <Card className="p-0">
        <div className="space-y-2 px-4 py-3">
          <Link
            to={mushafPage > 1 ? `/mushaf/${mushafPage}` : '/mushaf/1'}
            className="press flex min-h-[52px] items-center justify-between gap-2 rounded-[var(--radius-md)] bg-accent px-4 py-2.5 text-white"
          >
            <span className="min-w-0">
              <span className="block text-[var(--text-base)] font-bold">كمل من هنا</span>
              <span className="block text-[var(--text-xs)] text-white/80">
                {mushafPage > 1 ? `صفحة ${toArabicDigits(mushafPage)}` : 'ابدأ من أول المصحف'}
              </span>
            </span>
            <Icon name="back" size={18} className="rotate-180" />
          </Link>
          <Link
            to={lastRead ? ayahHref(lastRead.surah, lastRead.ayah) : mushafPage > 1 ? `/mushaf/${mushafPage}` : '/quran/1'}
            className="flex items-center gap-2.5 rounded-[var(--radius-md)] border border-line bg-card px-3 py-2.5"
          >
            <Icon name={lastRead ? 'bookmark' : 'book'} size={16} className="shrink-0 text-accent" />
            <span className="min-w-0 flex-1">
              <span className="block break-words text-[var(--text-sm)] font-semibold">
                {lastRead
                  ? `سورة ${lastRead.name ?? toArabicDigits(lastRead.surah)} · آية ${toArabicDigits(lastRead.ayah)}`
                  : mushafPage > 1
                    ? `آخر صفحة فتحتها: ${toArabicDigits(mushafPage)}`
                    : 'لسه ما علّمتش موضع'}
              </span>
              <span className="block text-[var(--text-xs)] text-muted">
                {lastRead
                  ? 'الموضع اللي علّمته — دوس تكمّل منه'
                  : mushafPage > 1
                    ? 'ارجع لنفس الصفحة في المصحف'
                    : 'افتح سورة ودوس على العلامة تحفظ موضعك'}
              </span>
            </span>
            <Icon name="back" size={14} className="rotate-180 text-muted" />
          </Link>
        </div>
      </Card>

      {/* 7. today's prayers at a glance; fills as they are marked */}
      {(() => {
        const prayed = (['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const).filter(
          (key) => markFor(prayerLog, today, key) === 'prayed',
        ).length;
        return (
          <Link to="/stats" className="press block rounded-[var(--radius-lg)] border border-line bg-card p-4">
            <span className="flex justify-between text-[var(--text-sm)] font-semibold">
              <span>متابعتي</span>
              <span className="num text-accent">صليت {toArabicDigits(prayed)} من {toArabicDigits(5)}</span>
            </span>
            <span className="mt-2 block h-2 overflow-hidden rounded-full bg-accent-soft">
              <span
                className="block h-full rounded-full bg-accent transition-[width] duration-500"
                style={{ width: `${prayed * 20}%` }}
              />
            </span>
          </Link>
        );
      })()}

      <p className="px-1 pb-2 text-center text-[var(--text-xs)] text-muted">
        طريقة الحساب: {method === 'egyptian' ? 'الهيئة المصرية العامة للمساحة' : 'حسب الإعدادات'}
      </p>

      {pickerOpen && <CityPicker onClose={() => setPickerOpen(false)} />}
      {shareOverlay}
    </div>
  );
}
