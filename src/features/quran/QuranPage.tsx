import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ayahHref } from '../../lib/links';
import { Icon } from '../../components/ui/Icon';
import { toArabicDigits } from '../../lib/format';
import { queryWords } from '../../lib/arabic';
import { useQuran } from './useQuran';
import { useAyahSearch } from './useAyahSearch';
import { loadPageMeta, pageOfAyah } from '../../lib/pages';
import { HighlightedAyah } from './HighlightedAyah';

type Mode = 'surahs' | 'ayahs';

export function QuranPage() {
  const { data, loading, error } = useQuran();
  const [mode, setMode] = useState<Mode>('surahs');
  const [query, setQuery] = useState('');
  const { hits, total, ready, searching, search, loadMore, clear } = useAyahSearch(data);

  // page numbers come from the same generated index the mushaf and the khatma use
  const [pageOf, setPageOf] = useState<((surah: number, ayah: number) => number) | null>(null);
  useEffect(() => {
    let alive = true;
    loadPageMeta()
      .then((meta) => {
        if (alive) setPageOf(() => (surah: number, ayah: number) => pageOfAyah(meta, surah, ayah));
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (mode !== 'ayahs') return;
    const q = query.trim();
    if (q.length < 2) {
      clear();
      return;
    }
    const id = window.setTimeout(() => search(q), 280);
    return () => window.clearTimeout(id);
  }, [query, mode, search, clear]);

  const words = useMemo(() => queryWords(query), [query]);

  const surahs = useMemo(() => {
    if (!data) return [];
    const q = query.trim();
    if (!q || mode === 'ayahs') return data.surahs;
    return data.surahs.filter(
      (s) => s.name.includes(q) || String(s.n) === q || toArabicDigits(s.n) === q,
    );
  }, [data, query, mode]);

  return (
    <div className="fade-up space-y-3">
      <div className="flex gap-1.5 rounded-[var(--radius-md)] border border-line bg-card p-1">
        {(
          [
            { id: 'surahs', label: 'السور' },
            { id: 'ayahs', label: 'الآيات' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setMode(tab.id);
              clear();
            }}
            className={
              'flex-1 min-h-[44px] rounded-[var(--radius-md)] px-3 py-1.5 text-[var(--text-sm)] ' +
              (mode === tab.id ? 'bg-accent-soft font-semibold text-accent' : 'text-muted')
            }
          >
            {tab.label}
          </button>
        ))}
      </div>

      <label className="flex items-center gap-2 rounded-[var(--radius-lg)] border border-line bg-card px-3.5 py-2.5 shadow-[var(--shadow-card)]">
        <Icon name="search" size={18} className="text-muted" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={mode === 'surahs' ? 'دوّر على سورة…' : 'دوّر على كلمة في القرآن…'}
          className="min-h-[44px] w-full bg-transparent text-[var(--text-base)] outline-none placeholder:text-muted"
        />
        {query && (
          <button type="button" onClick={() => setQuery('')} aria-label="مسح" className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted">
            <Icon name="close" size={15} />
          </button>
        )}
      </label>

      {loading && (
        <div className="space-y-2">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-[62px] animate-pulse rounded-[var(--radius-lg)] bg-card" />
          ))}
        </div>
      )}

      {error && <p className="rounded-[var(--radius-lg)] bg-card p-4 text-center text-[var(--text-sm)] text-danger">{error}</p>}

      {mode === 'ayahs' && data && (
        <>
          {searching && <p className="px-1 text-[var(--text-xs)] text-muted">بيدوّر…</p>}
          {!searching && query.trim().length >= 2 && (
            <p className="px-1 text-[var(--text-xs)] text-muted">
              {toArabicDigits(total)} نتيجة{ready ? '' : ' · لسه بيفهرس'}
            </p>
          )}
          <ul className="space-y-2">
            {hits.map((hit) => {
              const page = pageOf ? pageOf(hit.surah, hit.ayah) : null;
              return (
                <li key={`${hit.surah}-${hit.ayah}`} className="rounded-[var(--radius-lg)] border border-line bg-card shadow-[var(--shadow-card)]">
                  <Link to={`/mushaf/${page ?? 1}`} className="block px-3.5 pb-1.5 pt-3">
                    <span className="mb-1 flex items-center justify-between text-[var(--text-xs)] text-accent">
                      <span>
                        سورة {hit.surahName} · آية {toArabicDigits(hit.ayah)}
                      </span>
                      <span className="num text-muted">
                        {page ? `صفحة ${toArabicDigits(page)}` : 'المصحف'}
                      </span>
                    </span>
                    <span className="line-clamp-2 block text-[var(--text-base)] leading-[2]">
                      <HighlightedAyah text={hit.text} words={words} />
                    </span>
                  </Link>
                  <div className="flex items-center justify-between px-3.5 pb-2">
                    <Link to={ayahHref(hit.surah, hit.ayah)} className="inline-flex min-h-[44px] items-center text-[var(--text-xs)] text-accent">
                      افتح في السورة
                    </Link>
                    <Link to={`/mushaf/${page ?? 1}`} className="inline-flex min-h-[44px] items-center text-[var(--text-xs)] text-muted">
                      صفحة المصحف
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
          {!searching && hits.length > 0 && hits.length < total && (
            <button
              type="button"
              onClick={loadMore}
              className="w-full rounded-[var(--radius-md)] border border-line bg-card px-3 py-3 text-[var(--text-sm)] text-accent"
            >
              اعرض المزيد ({toArabicDigits(total - hits.length)} كمان)
            </button>
          )}
          {!searching && query.trim().length >= 2 && hits.length === 0 && (
            <p className="rounded-[var(--radius-lg)] bg-card p-4 text-center text-[var(--text-sm)] text-muted">
              مفيش آية فيها الكلمة دي. جرّب كلمة أقصر.
            </p>
          )}
        </>
      )}

      {mode === 'surahs' && data && (
        <ul className="overflow-hidden rounded-[var(--radius-lg)] border border-line bg-card shadow-[var(--shadow-1)]">
          {surahs.map((s) => (
            <li key={s.n} className="border-b border-line last:border-b-0">
              <Link
                to={`/quran/${s.n}`}
                className="flex min-h-[60px] items-center gap-3 px-3.5 py-2.5 active:bg-accent-soft/40"
              >
                <span className="num grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent-soft text-[var(--text-sm)] font-semibold text-accent">
                  {toArabicDigits(s.n)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[var(--text-base)] font-semibold">{s.name}</span>
                  <span className="block text-[var(--text-xs)] text-muted">
                    {s.type} · {toArabicDigits(s.ayahs.length)} آية
                  </span>
                </span>
                <Icon name="back" size={16} className="rotate-180 text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      )}

      {mode === 'surahs' && data && surahs.length === 0 && (
        <p className="rounded-[var(--radius-lg)] bg-card p-4 text-center text-[var(--text-sm)] text-muted">مفيش سورة بالاسم ده</p>
      )}

      <div className="grid grid-cols-2 gap-2">
        <Link
          to="/mushaf/1"
          className="flex items-center justify-center gap-2 rounded-[var(--radius-md)] border border-line bg-card px-3 py-2.5 min-h-[44px] text-[var(--text-sm)] text-accent"
        >
          <Icon name="book" size={15} />
          المصحف بالصفحات
        </Link>
        <Link
          to="/khatma"
          className="flex items-center justify-center gap-2 rounded-[var(--radius-md)] border border-line bg-card px-3 py-2.5 min-h-[44px] text-[var(--text-sm)] text-accent"
        >
          <Icon name="bookmark" size={15} />
          الختمة والورد
        </Link>
      </div>

      <Link
        to="/bookmarks"
        className="flex items-center justify-center gap-2 rounded-[var(--radius-md)] border border-line bg-card px-3 py-2.5 min-h-[44px] text-[var(--text-sm)] text-accent"
      >
        <Icon name="bookmark" size={15} />
        العلامات المرجعية
      </Link>
    </div>
  );
}
