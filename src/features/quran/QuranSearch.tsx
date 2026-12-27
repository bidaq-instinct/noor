import { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../../components/ui/Icon';
import { toArabicDigits, toLatinDigits } from '../../lib/format';
import { useQuran } from './useQuran';
import { useMushaf, pageOfAyah, surahStartPages } from '../../lib/mushaf';

type Hit =
  | { kind: 'surah'; surah: number; name: string; page: number }
  | { kind: 'ayah'; surah: number; ayah: number; name: string; page: number; text: string }
  | { kind: 'page'; page: number };

/** Drop the marks that only matter for recitation, so a typed word still matches. */
function bare(text: string) {
  return text.replace(/[\u064B-\u0652\u0670\u06D6-\u06ED\u0640]/g, '').replace(/[أإآٱ]/g, 'ا');
}

/**
 * Find a place in the mushaf: a surah by name, a page by number, or a word in
 * the text. It answers with a page, because that is what the reader is holding.
 */
export function QuranSearch({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const { data: quran } = useQuran();
  const { data: mushaf } = useMushaf();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const hits = useMemo<Hit[]>(() => {
    const q = query.trim();
    if (!q || !quran || !mushaf) return [];
    const starts = surahStartPages(mushaf);

    const asNumber = Number(toLatinDigits(q));
    if (Number.isFinite(asNumber) && asNumber >= 1 && asNumber <= 604) {
      return [{ kind: 'page', page: asNumber }];
    }

    const out: Hit[] = [];
    const nq = bare(q);
    quran.surahs.forEach((s) => {
      if (bare(s.name).includes(nq)) {
        out.push({ kind: 'surah', surah: s.n, name: s.name, page: starts.get(s.n) ?? 1 });
      }
    });
    if (out.length) return out.slice(0, 8);

    for (const s of quran.surahs) {
      for (let a = 0; a < s.ayahs.length; a++) {
        const text = s.ayahs[a] as unknown as string;
        if (bare(text).includes(nq)) {
          out.push({
            kind: 'ayah',
            surah: s.n,
            ayah: a + 1,
            name: s.name,
            page: pageOfAyah(mushaf, s.n, a + 1),
            text,
          });
          break;
        }
      }
      if (out.length >= 12) break;
    }
    return out;
  }, [query, quran, mushaf]);

  const open = (hit: Hit) => {
    const page = hit.kind === 'page' ? hit.page : hit.page;
    onClose();
    navigate(`/mushaf/${page}`);
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40" onClick={onClose}>
      <div
        className="max-h-[85dvh] w-full max-w-[600px] overflow-auto rounded-t-[var(--radius-xl)] bg-card p-3 pb-[calc(12px+env(safe-area-inset-bottom))]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-[var(--text-base)] font-bold">دور في المصحف</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="grid h-9 w-9 place-items-center rounded-full border border-line text-muted"
          >
            <Icon name="close" size={16} />
          </button>
        </div>
        <div className="flex items-center gap-2 rounded-[var(--radius-md)] border border-line bg-bg px-3">
          <Icon name="search" size={16} className="shrink-0 text-muted" />
          <input
            ref={inputRef}
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="اسم سورة، رقم صفحة، أو كلمة"
            className="min-h-[44px] w-full bg-transparent text-[var(--text-sm)] outline-none"
          />
        </div>

        {query.trim() && (
          <ul className="mt-2 divide-y divide-line overflow-hidden rounded-[var(--radius-md)] border border-line">
            {hits.length === 0 && (
              <li className="px-3 py-4 text-center text-[var(--text-sm)] text-muted">مفيش نتيجة</li>
            )}
            {hits.map((hit) => (
              <li key={hit.kind + ':' + (hit.kind === 'page' ? hit.page : hit.kind === 'surah' ? hit.surah : `${hit.surah}:${hit.ayah}`)}>
                <button
                  type="button"
                  onClick={() => open(hit)}
                  className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-start"
                >
                  <span className="min-w-0">
                    {hit.kind === 'page' && <span className="text-[var(--text-sm)]">صفحة {toArabicDigits(hit.page)}</span>}
                    {hit.kind === 'surah' && (
                      <span className="text-[var(--text-sm)] font-semibold">سورة {hit.name}</span>
                    )}
                    {hit.kind === 'ayah' && (
                      <>
                        <span className="block text-[var(--text-sm)] font-semibold">
                          {hit.name} · {toArabicDigits(hit.ayah)}
                        </span>
                        <span className="mt-0.5 block truncate text-[var(--text-sm)] text-muted" style={{ fontFamily: "'Amiri Quran', serif" }}>
                          {hit.text}
                        </span>
                      </>
                    )}
                  </span>
                  <span className="shrink-0 text-[var(--text-xs)] text-accent">
                    صفحة {toArabicDigits(hit.page)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>,
    document.body,
  );
}
