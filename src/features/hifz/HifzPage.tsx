import { useState } from 'react';
import { Card, SectionTitle } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { Icon } from '../../components/ui/Icon';
import { toArabicDigits } from '../../lib/format';
import { todayKey, useSettings } from '../../app/store';
import { dueReviews, hifzSummary, planLabel, todayNew, type HifzPlan } from '../../lib/hifz';
import { useQuran } from '../quran/useQuran';
import { useSurahAudio } from '../audio/useSurahAudio';
import { displayAyahText } from '../../lib/quranText';

/**
 * وضع الحفظ: a plan of a few ayahs a day, each new ayah coming back for review
 * after 1, 3, 7, 14 and 30 days. Everything is local; the page reads the plan
 * from the store and the ayah text from the bundled Quran data.
 */
export function HifzPage() {
  const hifz = useSettings((s) => s.hifz);
  const startHifzPlan = useSettings((s) => s.startHifzPlan);
  const stopHifzPlan = useSettings((s) => s.stopHifzPlan);
  const markHifzMemorised = useSettings((s) => s.markHifzMemorised);
  const markHifzReviewed = useSettings((s) => s.markHifzReviewed);
  const { data: quran } = useQuran();

  const [surah, setSurah] = useState(2);
  const [from, setFrom] = useState(1);
  const [to, setTo] = useState(5);
  const [perDay, setPerDay] = useState(3);

  const today = todayKey();
  const plan = hifz.plan;
  const ayahCount = quran?.surahs[(plan?.surah ?? surah) - 1]?.ayahs.length ?? 0;
  const audio = useSurahAudio(plan?.surah ?? surah, ayahCount || 1);
  const ayahText = (s: number, a: number) =>
    displayAyahText(s, a, quran?.surahs[s - 1]?.ayahs[a - 1] ?? '');
  const surahName = (s: number) => quran?.surahs[s - 1]?.name ?? `سورة ${s}`;

  if (!quran) return <p className="p-4 text-center text-muted">بتحمّل…</p>;

  if (!plan) {
    return (
      <div className="fade-up space-y-3">
        <PageHeader to="/" title="وضع الحفظ" subtitle="خطة يومية للحفظ مع مراجعة متباعدة، كلها على جهازك" />
        <Card className="space-y-3">
          <label className="block">
            <span className="mb-1 block text-[var(--text-sm)] text-muted">السورة</span>
            <select
              value={surah}
              onChange={(e) => {
                const n = Number(e.target.value);
                setSurah(n);
                setFrom(1);
                setTo(Math.min(5, quran.surahs[n - 1].ayahs.length));
              }}
              className="min-h-[44px] w-full rounded-[var(--radius-md)] border border-line bg-bg px-3 py-2.5 text-[var(--text-base)]"
            >
              {quran.surahs.map((s) => (
                <option key={s.n} value={s.n}>
                  {s.n}. {s.name}
                </option>
              ))}
            </select>
          </label>

          <div className="flex items-end gap-2">
            <label className="flex-1">
              <span className="mb-1 block text-[var(--text-sm)] text-muted">من الآية</span>
              <input
                type="number"
                min={1}
                max={quran.surahs[surah - 1].ayahs.length}
                value={from}
                onChange={(e) => setFrom(Math.max(1, Number(e.target.value) || 1))}
                className="num min-h-[44px] w-full rounded-[var(--radius-md)] border border-line bg-bg px-3 text-center"
              />
            </label>
            <label className="flex-1">
              <span className="mb-1 block text-[var(--text-sm)] text-muted">إلى الآية</span>
              <input
                type="number"
                min={1}
                max={quran.surahs[surah - 1].ayahs.length}
                value={to}
                onChange={(e) => setTo(Math.max(1, Number(e.target.value) || 1))}
                className="num min-h-[44px] w-full rounded-[var(--radius-md)] border border-line bg-bg px-3 text-center"
              />
            </label>
          </div>

          <div>
            <span className="mb-1 block text-[var(--text-sm)] text-muted">كام آية جديدة في اليوم</span>
            <div className="flex gap-2">
              {[1, 2, 3, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setPerDay(n)}
                  className={
                    'num min-h-[44px] flex-1 rounded-[var(--radius-md)] border px-2 py-2 text-[var(--text-sm)] ' +
                    (perDay === n ? 'border-accent bg-accent-soft font-semibold text-accent' : 'border-line text-muted')
                  }
                >
                  {toArabicDigits(n)}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              const safeTo = Math.max(from, Math.min(to, quran.surahs[surah - 1].ayahs.length));
              const next: HifzPlan = { surah, from: Math.min(from, safeTo), to: safeTo, perDay, startedAt: today };
              startHifzPlan(next);
            }}
            className="w-full rounded-[var(--radius-md)] bg-accent px-4 py-3 text-[var(--text-base)] font-semibold text-white"
          >
            ابدأ الخطة
          </button>
          <p className="text-[var(--text-xs)] leading-relaxed text-muted">
            كل آية جديدة بترجع للمراجعة بعد يوم، ثم ٣، ثم ٧، ثم ١٤، ثم ٣٠ يوم. تقدر توقف الخطة في أي وقت
            وتقدّمك بيفضل محفوظ.
          </p>
        </Card>
      </div>
    );
  }

  const summary = hifzSummary(hifz, today);
  const fresh = todayNew(hifz, today);
  const due = dueReviews(hifz, today);

  return (
    <div className="fade-up space-y-3">
      <PageHeader
        to="/"
        title="وضع الحفظ"
        subtitle={`${surahName(plan.surah)} · ${planLabel(plan)} · ${toArabicDigits(plan.perDay)} آية في اليوم`}
      />

      <Card className="grid grid-cols-2 gap-2">
        <div className="rounded-[var(--radius-md)] border border-line bg-bg px-3 py-2.5">
          <p className="text-[var(--text-xs)] text-muted">محفوظ</p>
          <p className="num text-[var(--text-md)] font-semibold">
            {toArabicDigits(summary.memorised)} من {toArabicDigits(summary.total)}
          </p>
        </div>
        <div className="rounded-[var(--radius-md)] border border-line bg-bg px-3 py-2.5">
          <p className="text-[var(--text-xs)] text-muted">مراجعة النهارده</p>
          <p className="num text-[var(--text-md)] font-semibold">{toArabicDigits(summary.due)}</p>
        </div>
        <div className="rounded-[var(--radius-md)] border border-line bg-bg px-3 py-2.5">
          <p className="text-[var(--text-xs)] text-muted">التقدم</p>
          <p className="num text-[var(--text-md)] font-semibold">{toArabicDigits(summary.percent)}٪</p>
        </div>
        <div className="rounded-[var(--radius-md)] border border-line bg-bg px-3 py-2.5">
          <p className="text-[var(--text-xs)] text-muted">سلسلة الأيام</p>
          <p className="num text-[var(--text-md)] font-semibold">{toArabicDigits(summary.streak)} يوم</p>
        </div>
      </Card>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() =>
            audio.range
              ? audio.stop()
              : audio.playRange(Math.min(...(fresh.length ? fresh : due).map((i) => i.ayah), plan.from), Math.max(...(fresh.length ? fresh : due).map((i) => i.ayah), plan.from))
          }
          className="min-h-[44px] flex-1 rounded-[var(--radius-md)] border border-accent px-3 py-2 text-[var(--text-sm)] text-accent"
        >
          {audio.range ? 'إيقاف التكرار' : 'اسمع المقطع بتكرار'}
        </button>
        <button
          type="button"
          onClick={() => stopHifzPlan()}
          className="min-h-[44px] rounded-[var(--radius-md)] border border-line px-3 py-2 text-[var(--text-sm)] text-muted"
        >
          وقف الخطة
        </button>
      </div>

      <SectionTitle>آيات جديدة النهارده</SectionTitle>
      <Card className="space-y-2">
        {fresh.length === 0 ? (
          <p className="text-[var(--text-sm)] text-muted">خلصت آيات النهارده. ربنا يوفقك.</p>
        ) : (
          <ul className="space-y-2">
            {fresh.map((item) => (
              <li key={`${item.surah}:${item.ayah}`} className="rounded-[var(--radius-md)] border border-line bg-bg p-3">
                <p className="text-[var(--text-base)] leading-[2.05]">{ayahText(item.surah, item.ayah)}</p>
                <div className="mt-2 flex items-center justify-between">
                  <span className="num text-[var(--text-xs)] text-muted">
                    {surahName(item.surah)} · آية {toArabicDigits(item.ayah)}
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => audio.playFrom(item.ayah)}
                      aria-label="اسمع الآية"
                      className="grid h-10 w-10 place-items-center rounded-full border border-line text-accent"
                    >
                      <Icon name="play" size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => markHifzMemorised(item.surah, item.ayah, today)}
                      className="min-h-[44px] rounded-[var(--radius-md)] bg-accent px-3 text-[var(--text-sm)] font-semibold text-white"
                    >
                      حفظتها
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <SectionTitle>مراجعة مستحقة</SectionTitle>
      <Card className="space-y-2">
        {due.length === 0 ? (
          <p className="text-[var(--text-sm)] text-muted">مفيش مراجعة مستحقة النهارده.</p>
        ) : (
          <ul className="space-y-2">
            {due.map((item) => (
              <li key={item.key} className="rounded-[var(--radius-md)] border border-line bg-bg p-3">
                <p className="text-[var(--text-base)] leading-[2.05]">{ayahText(item.surah, item.ayah)}</p>
                <div className="mt-2 flex items-center justify-between">
                  <span className="num text-[var(--text-xs)] text-muted">
                    {surahName(item.surah)} · آية {toArabicDigits(item.ayah)}
                    {item.late > 0 ? ` · متأخرة ${toArabicDigits(item.late)} يوم` : ''}
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => audio.playFrom(item.ayah)}
                      aria-label="اسمع الآية"
                      className="grid h-10 w-10 place-items-center rounded-full border border-line text-accent"
                    >
                      <Icon name="play" size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => markHifzReviewed(item.surah, item.ayah, today)}
                      className="min-h-[44px] rounded-[var(--radius-md)] border border-accent px-3 text-[var(--text-sm)] font-semibold text-accent"
                    >
                      راجعتها
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <p className="px-1 text-[var(--text-xs)] leading-relaxed text-muted">
        للإخفاء داخل المصحف: افتح المصحف ودوس على «وضع الحفظ»، وبعدها دوس على أي كلمة تخفيها أو على رقم
        الآية تخفيها كلها، وتدوس تاني ترجعها.
      </p>
    </div>
  );
}
