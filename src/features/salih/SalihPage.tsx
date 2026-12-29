import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { Icon } from '../../components/ui/Icon';
import { PageHeader } from '../../components/ui/PageHeader';
import { todayKey } from '../../app/store';
import { HADITHS } from '../../lib/hadith';
import { SALIH_THEMES, themeById, themeOfDay, verseLabel, type SalihTheme } from '../../lib/salih';
import { useQuran } from '../quran/useQuran';
import { displayAyahText } from '../../lib/quranText';

/**
 * صالح — وضع التأمّل. One theme at a time: a verse from the app's own Qur'an
 * file, a hadith from the صحيح set, and a question to sit with.
 *
 * Nothing here is generated, fetched or guessed at runtime: no chat, no model,
 * no API key, no network. The verse is the same text the mushaf shows, and the
 * hadith carries its collection and number under it.
 */
export function SalihPage() {
  const { data, error } = useQuran();
  const [selected, setSelected] = useState<string>(() => themeOfDay(todayKey()).id);
  const theme = themeById(selected) ?? SALIH_THEMES[0];

  const verse = useMemo(() => {
    if (!theme.verse || !data) return null;
    const surah = data.surahs.find((s) => s.n === theme.verse!.surah);
    if (!surah) return null;
    const from = theme.verse.from;
    const to = theme.verse.to ?? from;
    const ayahs = surah.ayahs.slice(from - 1, to);
    if (!ayahs.length) return null;
    return {
      name: surah.name,
      label: verseLabel(theme.verse, surah.name),
      text: ayahs
        .map((text, i) => displayAyahText(surah.n, from + i, text))
        .join(' ﴿ '),
    };
  }, [theme, data]);

  const hadith = theme.hadithId ? HADITHS.find((h) => h.id === theme.hadithId) : undefined;

  return (
    <div className="fade-up space-y-3">
      <PageHeader to="/" title="صالح" subtitle="آية وحديث وسؤال — من غير إنترنت" />

      <div className="flex flex-wrap gap-1.5">
        {SALIH_THEMES.map((t: SalihTheme) => {
          const active = t.id === theme.id;
          return (
            <button
              key={t.id}
              type="button"
              aria-pressed={active}
              onClick={() => setSelected(t.id)}
              className={
                'min-h-[44px] rounded-full border px-3 text-[var(--text-sm)] ' +
                (active
                  ? 'border-accent bg-accent/10 font-semibold text-accent'
                  : 'border-line text-muted active:bg-surface-2')
              }
            >
              {t.label}
            </button>
          );
        })}
      </div>

      <Card>
        <p className="text-[var(--text-xs)] text-muted">{theme.hint}</p>
        {error && <p className="mt-2 text-[var(--text-sm)] text-danger">{error}</p>}
        {!error && !verse && <p className="mt-2 text-[var(--text-sm)] text-muted">بنحمّل الآية…</p>}
        {verse && (
          <>
            <p
              dir="rtl"
              className="mt-2 text-[var(--text-lg)] leading-[2.1] font-medium"
              style={{ fontFamily: "'Amiri Quran', 'Noto Kufi Arabic', serif" }}
            >
              {verse.text}
            </p>
            <p className="mt-2 text-[var(--text-xs)] text-muted">سورة {verse.label}</p>
          </>
        )}
      </Card>

      {hadith && (
        <Card>
          <p className="text-[var(--text-base)] leading-relaxed">{hadith.text}</p>
          <p className="mt-2 text-[var(--text-xs)] text-muted">{hadith.narrator}</p>
          <p className="mt-0.5 text-[var(--text-xs)] text-muted">{hadith.source}</p>
        </Card>
      )}

      <Card>
        <p className="text-[var(--text-sm)] font-semibold">اقعد معاها شوية</p>
        <p className="mt-1 text-[var(--text-sm)] leading-relaxed text-muted">{theme.prompt}</p>
        <Link
          to={`/tawba?draft=${encodeURIComponent(theme.prompt)}`}
          className="mt-3 inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--radius-md)] border border-line px-3 text-[var(--text-sm)] text-accent"
        >
          <Icon name="beads" size={14} />
          اكتب خاطرة في يومياتي
        </Link>
      </Card>

      <p className="px-1 text-[var(--text-2xs)] leading-relaxed text-muted">
        التأمّل هنا من غير أي نموذج ذكاء اصطناعي: آية من مصحف التطبيق نفسه، وحديث من صحيح البخاري ومسلم
        بالرقم اللي فيه، والسؤال سؤال مفتوح تقعد معاه — مفيش جواب جاهز مكتوب من عندنا.
      </p>
    </div>
  );
}
