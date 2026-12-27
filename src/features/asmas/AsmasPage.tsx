import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Card } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { Icon } from '../../components/ui/Icon';
import { toArabicDigits } from '../../lib/format';
import { ASMA_COUNT, ASMA_MEANINGS, ASMA_NAMES, ASMA_NOTE, ASMA_SOURCE } from '../../lib/asmas';
import { Toggle } from '../../components/ui/Toggle';
import { useSettings } from '../../app/store';
import { announce } from '../../lib/feedback';
import { useDialog } from '../../lib/useDialog';
import { useShareImage } from '../share/ShareImage';

/**
 * أسماء الله الحسنى, as one transmission prints them. The list ships with the
 * app (lib/asmas.ts), so it reads offline. Tapping a name opens it on its own
 * reading surface — the name large, its place in the list, the narration it
 * comes from — and sharing stays a second action there instead of being what a
 * tap does (audit N-27).
 *
 * What the sheet deliberately does not carry is a meaning for each name: the
 * app has the wording of one narration, and a meaning is a different text that
 * needs its own accepted source. None was invented here.
 */
export function AsmasPage() {
  const { share, overlay } = useShareImage();
  const showMeaning = useSettings((s) => s.asmaMeaning);
  const setShowMeaning = useSettings((s) => s.setAsmaMeaning);
  const [query, setQuery] = useState('');
  /** the name on the reading surface, by its place in the list */
  const [open, setOpen] = useState<number | null>(null);

  const shown = useMemo(() => {
    const q = query.trim();
    return ASMA_NAMES.map((name, i) => ({ name, index: i + 1 })).filter((item) =>
      q ? item.name.includes(q) : true,
    );
  }, [query]);

  const opened = open === null ? null : { name: ASMA_NAMES[open - 1], index: open };

  return (
    <div className="fade-up space-y-3">
      <PageHeader
        to="/"
        title="أسماء الله الحسنى"
        subtitle={`${toArabicDigits(ASMA_COUNT)} اسم — ${ASMA_SOURCE}`}
      />

      <Card className="space-y-1.5 text-[var(--text-xs)] leading-relaxed text-muted">
        <p>{ASMA_NOTE}</p>
        <p>المصدر: {ASMA_SOURCE}. النص منقول زي ما هو، من غير تصرف.</p>
      </Card>

      <div className="flex items-center justify-between gap-3 rounded-[var(--radius-md)] border border-line bg-card px-3.5 py-2.5">
        <span className="min-w-0">
          <span className="block text-[var(--text-sm)] font-semibold">إظهار الشرح</span>
          <span className="mt-0.5 block text-[var(--text-xs)] leading-relaxed text-muted">
            شرح معنى كل اسم، في ورقة الاسم
          </span>
        </span>
        <Toggle on={showMeaning} onChange={setShowMeaning} label="إظهار الشرح" />
      </div>

      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="دوّر على اسم…"
        className="min-h-[44px] w-full rounded-[var(--radius-md)] border border-line bg-card px-3 text-[var(--text-sm)]"
      />

      <div className="grid grid-cols-3 gap-2">
        {shown.map(({ name, index }) => (
          <button
            key={`${name}-${index}`}
            type="button"
            onClick={() => setOpen(index)}
            aria-label={`الاسم ${toArabicDigits(index)}: ${name}`}
            className="flex min-h-[86px] flex-col items-center justify-center gap-1 rounded-[var(--radius-md)] border border-line bg-card px-1.5 py-2 active:scale-[0.99]"
          >
            <span className="text-[var(--text-base)] leading-[1.9]">{name}</span>
            <span className="num text-[var(--text-2xs)] text-muted">{toArabicDigits(index)}</span>
          </button>
        ))}
      </div>

      {shown.length === 0 && <p className="py-6 text-center text-[var(--text-sm)] text-muted">مفيش اسم بالبحث ده.</p>}

      {opened && (
        <AsmaSheet
          name={opened.name}
          index={opened.index}
          showMeaning={showMeaning}
          onClose={() => setOpen(null)}
          onShare={() => {
            void share({
              text: opened.name,
              reference: `${ASMA_SOURCE} — ${toArabicDigits(opened.index)}`,
              kind: 'dhikr',
            });
            setOpen(null);
          }}
        />
      )}
      {overlay}
    </div>
  );
}

/** One name, read on its own: large, numbered, and with the narration it came from. */
function AsmaSheet({
  name,
  index,
  showMeaning,
  onClose,
  onShare,
}: {
  name: string;
  index: number;
  showMeaning: boolean;
  onClose: () => void;
  onShare: () => void;
}) {
  const dialogRef = useDialog(onClose);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(name);
      announce(`اتنسخ «${name}»`);
    } catch {
      announce('مش قادر أنسخ دلوقتي — علّم على الاسم وانسخه');
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40" onClick={onClose}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={`الاسم ${toArabicDigits(index)}: ${name}`}
        className="flex max-h-[88vh] w-full max-w-[560px] flex-col rounded-t-[var(--radius-xl)] bg-card"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <div>
            <h2 className="text-[var(--text-base)] font-bold">الاسم {toArabicDigits(index)}</h2>
            <p className="text-[var(--text-xs)] text-muted">من {toArabicDigits(ASMA_COUNT)} اسم · {ASMA_SOURCE}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="إغلاق" className="grid h-11 w-11 place-items-center text-muted">
            <Icon name="close" size={18} />
          </button>
        </div>

        <div className="overflow-y-auto px-4 pb-6 pt-4">
          <p
            className="rounded-[var(--radius-md)] border border-line bg-bg px-4 py-6 text-center text-[30px] leading-[1.8]"
            style={{ fontFamily: "'Amiri Quran', 'Noto Kufi Arabic', serif" }}
          >
            {name}
          </p>

          {showMeaning ? (
            ASMA_MEANINGS[index] ? (
              <p className="mt-3 rounded-[var(--radius-md)] bg-surface-2 px-3.5 py-3 text-[var(--text-sm)] leading-[1.9]">
                {ASMA_MEANINGS[index].text}
              </p>
            ) : (
              <p className="mt-3 text-[var(--text-xs)] leading-relaxed text-muted">الشرح مش متوفر.</p>
            )
          ) : (
            <p className="mt-3 text-[var(--text-xs)] leading-relaxed text-muted">
              الشرح مقفول دلوقتي. تقدر تفتحه من مفتاح «إظهار الشرح» في قايمة الأسماء.
            </p>
          )}

          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => void copy()}
              className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-[var(--radius-md)] border border-accent px-3 text-[var(--text-sm)] font-semibold text-accent active:bg-accent-soft"
            >
              <Icon name="check" size={15} />
              انسخ الاسم
            </button>
            <button
              type="button"
              onClick={onShare}
              className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-[var(--radius-md)] bg-accent px-3 text-[var(--text-sm)] font-semibold text-white active:opacity-90"
            >
              <Icon name="share" size={15} />
              شارك كصورة
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
