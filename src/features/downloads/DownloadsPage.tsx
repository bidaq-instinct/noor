import { useCallback, useEffect, useMemo, useState } from 'react';
import { Icon } from '../../components/ui/Icon';
import { Card, SectionTitle } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { toArabicDigits } from '../../lib/format';
import { cachedBytes } from '../../lib/audioCache';
import { surahAudioUrls } from '../../lib/reciters';
import { loadPageMeta } from '../../lib/pages';
import type { Surah } from '../../types';
import { useSettings } from '../../app/store';
import { reciterById, RECITERS } from '../../lib/reciters';
import { useQuran } from '../quran/useQuran';
import { useDownloadQueue } from './queue';
import { TAFSIR_EDITIONS } from '../tafsir/useTafsir';
import { isNative } from '../../lib/notifications';
import {
  cacheFiles,
  clearFiles,
  countCached,
  mushafUrls,
  offlineLabel,
  tafsirUrls,
} from '../../lib/offlineData';

/** Counts are said in words: the Arabic-Indic zero glyph is a dot, so a bare ٠ reads as a bullet. */
export function savedLabel(count: number) {
  if (count === 0) return 'مفيش سور محمّلة';
  if (count === 1) return 'سورة واحدة';
  if (count === 2) return 'سورتين';
  if (count <= 10) return `${toArabicDigits(count)} سور`;
  return `${toArabicDigits(count)} سورة`;
}

function mb(bytes: number) {
  return toArabicDigits((bytes / 1048576).toFixed(0));
}

export function DownloadsPage() {
  const { data } = useQuran();
  const reciter = useSettings((s) => s.reciter);
  const setReciter = useSettings((s) => s.setReciter);
  const downloaded = useSettings((s) => s.downloaded);
  const { running, current, queued, error, enqueue, cancel, remove, refresh } = useDownloadQueue();
  const [usage, setUsage] = useState<{ used: number; quota: number } | null>(null);
  const [offline, setOffline] = useState<{ mushaf: number; tafsir: number } | null>(null);
  const [offlineBusy, setOfflineBusy] = useState<'' | 'mushaf' | 'tafsir'>('');
  const [offlineMsg, setOfflineMsg] = useState('');
  /** the surah list is searchable and grouped by juz: 114 rows was 7,413 px (audit N-33) */
  const [query, setQuery] = useState('');
  const [openJuz, setOpenJuz] = useState<number[]>([]);
  const [juzOf, setJuzOf] = useState<Record<number, number>>({});
  const [sizes, setSizes] = useState<Record<number, number>>({});

  const tafsirFiles = useMemo(() => tafsirUrls(TAFSIR_EDITIONS.map((e) => e.id)), []);
  const mushafFiles = useMemo(() => mushafUrls(), []);

  const refreshOffline = useCallback(async () => {
    const [mushaf, tafsir] = await Promise.all([countCached(mushafFiles), countCached(tafsirFiles)]);
    setOffline({ mushaf, tafsir });
  }, [mushafFiles, tafsirFiles]);

  useEffect(() => {
    void refreshOffline();
  }, [refreshOffline]);

  useEffect(() => {
    void refresh();
  }, [reciter, refresh]);

  useEffect(() => {
    void navigator.storage?.estimate?.().then((e) => {
      if (e.usage !== undefined && e.quota !== undefined) setUsage({ used: e.usage, quota: e.quota });
    });
  }, [running, downloaded]);

  const surahs = data?.surahs ?? [];
  const doneCount = surahs.filter((s) => downloaded[`${reciter}:${s.n}`]).length;

  useEffect(() => {
    let alive = true;
    loadPageMeta()
      .then((meta) => {
        if (!alive) return;
        const map: Record<number, number> = {};
        for (let s = 1; s <= meta.juz.length; s++) map[s] = meta.juz[s - 1]?.[0] ?? 1;
        setJuzOf(map);
      })
      .catch(() => {
        // without the page map the list still works: one group, every surah
      });
    return () => {
      alive = false;
    };
  }, []);
  const donePercent = surahs.length ? Math.round((doneCount / surahs.length) * 100) : 0;

  const downloadOffline = async (id: 'mushaf' | 'tafsir', files: string[]) => {
    setOfflineBusy(id);
    setOfflineMsg('');
    const run = await cacheFiles(files, (saved, total) => {
      setOfflineMsg(`بيحمّل… ${toArabicDigits(saved)} من ${toArabicDigits(total)}`);
    });
    setOfflineBusy('');
    await refreshOffline();
    // the mushaf layout is one file: counting it as "1 ملف" reads like a page, so say it plainly
    const single = run.total === 1;
    setOfflineMsg(
      run.ok
        ? single
          ? 'تمام، اتحفظ أوفلاين'
          : `تمام، ${toArabicDigits(run.saved)} ملف محفوظ فعليًا أوفلاين`
        : single
          ? 'مش قادر أحفظه — اتأكد من النت وجرّب تاني'
          : `وقف عند ${toArabicDigits(run.saved)} من ${toArabicDigits(run.total)} — اتأكد من النت وجرّب تاني`,
    );
  };

  const removeOffline = async (id: 'mushaf' | 'tafsir', files: string[]) => {
    setOfflineBusy(id);
    await clearFiles(files);
    setOfflineBusy('');
    setOfflineMsg('');
    await refreshOffline();
  };

  /** Arabic-Indic digits typed on an Arabic keyboard search the same as Latin ones */
  const searchTerm = query.trim().replace(/[\u0660-\u0669]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  const searching = searchTerm.length > 0;
  const filtered = useMemo(
    () => (searching ? surahs.filter((s) => s.name.includes(searchTerm) || String(s.n) === searchTerm) : []),
    [searching, searchTerm, surahs],
  );

  /** every surah, under the juz it opens in */
  const groups = useMemo(() => {
    const byJuz = new Map<number, Surah[]>();
    for (const surah of surahs) {
      const juz = juzOf[surah.n] ?? 1;
      byJuz.set(juz, [...(byJuz.get(juz) ?? []), surah]);
    }
    return [...byJuz.entries()].sort((a, b) => a[0] - b[0]);
  }, [surahs, juzOf]);

  /** the rows on screen right now: search hits, or the groups that are open */
  const visibleKey = (
    searching ? filtered : groups.filter(([juz]) => openJuz.includes(juz)).flatMap(([, list]) => list)
  )
    .map((s) => s.n)
    .join(',');

  // a size is only shown for a surah the cache really holds, and only for rows on screen
  useEffect(() => {
    if (!data || !visibleKey) return;
    const wanted = visibleKey
      .split(',')
      .map(Number)
      .filter((n) => downloaded[`${reciter}:${n}`] && sizes[n] === undefined);
    if (!wanted.length) return;
    let alive = true;
    void (async () => {
      const found: Record<number, number> = {};
      for (const n of wanted) {
        const count = data.surahs[n - 1]?.ayahs.length ?? 0;
        const bytes = await cachedBytes(surahAudioUrls(reciter, n, count));
        if (bytes !== null) found[n] = bytes;
      }
      if (alive) setSizes((prev) => ({ ...prev, ...found }));
    })();
    return () => {
      alive = false;
    };
  }, [visibleKey, data, reciter, downloaded, sizes]);

  const surahRow = (s: Surah) => {
    const isDone = Boolean(downloaded[`${reciter}:${s.n}`]);
    const isCurrent = current?.surah === s.n;
    const isQueued = queued.includes(s.n);
    return (
      <li key={s.n} className="flex min-h-[56px] items-center justify-between gap-2 px-3 py-1.5">
        <span className="flex min-w-0 items-center gap-2">
          <span className="num grid h-7 w-7 shrink-0 place-items-center rounded-full bg-surface-2 text-[var(--text-xs)] text-muted">
            {toArabicDigits(s.n)}
          </span>
          <span className="truncate text-[var(--text-base)]">{s.name}</span>
        </span>
        {isDone ? (
          <span className="flex shrink-0 items-center gap-1">
            <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 text-[var(--text-xs)] text-accent">
              <Icon name="check" size={12} />
              محمّلة
            </span>
            {sizes[s.n] !== undefined && (
              <span className="num text-[var(--text-2xs)] text-muted">{mb(sizes[s.n])} ميجا</span>
            )}
            <button
              type="button"
              onClick={() => void remove(s.n)}
              aria-label={`احذف تحميل سورة ${s.name}`}
              className="grid h-11 w-11 place-items-center rounded-[var(--radius-sm)] text-muted active:bg-surface-2"
            >
              <Icon name="trash" size={16} />
            </button>
          </span>
        ) : isCurrent ? (
          <span className="num text-[var(--text-sm)] text-muted">
            {toArabicDigits(current!.done)}/{toArabicDigits(current!.total)}
          </span>
        ) : isQueued ? (
          <span className="text-[var(--text-xs)] text-muted">في الانتظار</span>
        ) : (
          <button
            type="button"
            onClick={() => enqueue([s.n])}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--radius-sm)] border border-line px-2.5 text-[var(--text-xs)] text-accent active:bg-accent-soft"
          >
            <Icon name="download" size={14} />
            تحميل
          </button>
        )}
      </li>
    );
  };

  return (
    <div className="fade-up space-y-3">
      <PageHeader
        to="/settings"
        title="التحميل أوفلاين"
        subtitle={reciterById(reciter).name}
      />

      <Card className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-[var(--radius-md)] bg-surface-2 px-3 py-2.5">
            <p className="text-[var(--text-xs)] text-muted">جاهز أوفلاين</p>
            <p className="mt-0.5 text-[var(--text-base)] font-bold leading-tight text-accent">{savedLabel(doneCount)}</p>
            <p className="num mt-0.5 text-[var(--text-2xs)] text-muted">من {toArabicDigits(surahs.length || 114)} سورة</p>
          </div>
          <div className="rounded-[var(--radius-md)] bg-surface-2 px-3 py-2.5">
            <p className="text-[var(--text-xs)] text-muted">المساحة المستخدمة</p>
            <p className="num mt-0.5 text-[var(--text-md)] font-bold">
              {/* the two cells must never contradict each other: a surah count with
                  «no files saved» beside it reads as a bug, so an unmeasured size is
                  said as unmeasured, and only a real empty state says «none» */}
              {usage ? (
                usage.used > 0 ? (
                  `${mb(usage.used)} ميجا`
                ) : doneCount > 0 ? (
                  <span className="text-[var(--text-sm)] font-semibold text-muted">مش مقاس</span>
                ) : (
                  <span className="text-[var(--text-sm)] font-semibold text-muted">مفيش ملفات محفوظة</span>
                )
              ) : (
                '—'
              )}
            </p>
            {usage && usage.used === 0 && doneCount > 0 && (
              <p className="text-[var(--text-2xs)] leading-snug text-muted">المتصفح مش بيدّي حجم التخزين</p>
            )}
          </div>
        </div>

        <div className="h-1.5 overflow-hidden rounded-full bg-line">
          <div
            className="h-full rounded-full bg-accent transition-[width] duration-300"
            style={{ width: `${donePercent}%` }}
          />
        </div>

        <label className="block">
          <span className="mb-1.5 block text-[var(--text-sm)] font-medium text-muted">القارئ</span>
          <select
            value={reciter}
            onChange={(e) => setReciter(e.target.value)}
            className="min-h-[44px] w-full rounded-[var(--radius-md)] border border-line bg-bg px-3 text-[var(--text-base)]"
          >
            {RECITERS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </label>

        {usage && (
          <p className="num text-[var(--text-xs)] text-muted">
            من أصل {mb(usage.quota)} ميجا متاحة للتطبيق.
          </p>
        )}

        <p className="rounded-[var(--radius-md)] border border-gold/25 bg-gold/[0.07] p-2.5 text-[var(--text-xs)] leading-relaxed text-muted">
          القرآن كله بصوت قارئ واحد ممكن يوصل لمئات الميجابايت. لو النت عندك محدود، حمّل على الواي فاي
          وابدأ بسور قليلة.
        </p>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={running}
            onClick={() => enqueue(surahs.map((s) => s.n))}
            className="min-h-[48px] rounded-[var(--radius-md)] bg-accent px-3 text-[var(--text-sm)] font-semibold text-white active:opacity-90 disabled:opacity-50"
          >
            تحميل المصحف كله
          </button>
          <button
            type="button"
            disabled={running}
            onClick={() => enqueue(surahs.filter((s) => s.n >= 78).map((s) => s.n))}
            className="min-h-[48px] rounded-[var(--radius-md)] border border-accent px-3 text-[var(--text-sm)] font-semibold text-accent active:bg-accent-soft disabled:opacity-50"
          >
            جزء عمّ (٧٨–١١٤)
          </button>
        </div>

        {running && (
          <div className="space-y-2 rounded-[var(--radius-md)] border border-line bg-surface-2 p-3">
            <p className="text-[var(--text-sm)]">
              بيحمّل سورة {current ? surahs[current.surah - 1]?.name : ''}{' '}
              {current && (
                <span className="num text-muted">
                  ({toArabicDigits(current.done)}/{toArabicDigits(current.total)})
                </span>
              )}{' '}
              · باقي {toArabicDigits(queued.length)} سورة
            </p>
            <button
              type="button"
              onClick={cancel}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--radius-md)] border border-danger/40 px-3 text-[var(--text-sm)] text-danger"
            >
              <Icon name="close" size={14} />
              وقّف التحميل
            </button>
          </div>
        )}
        {error && <p className="text-[var(--text-sm)] text-danger">{error}</p>}
      </Card>

      <div>
        <SectionTitle>بيانات أوفلاين</SectionTitle>
        <Card className="space-y-2.5">
          {(
            [
              {
                id: 'mushaf' as const,
                title: 'صفحات المصحف (٦٠٤ صفحة)',
                note: '١٫٦ ميجا · شكل الصفحة المطبوعة',
                saved: offline?.mushaf ?? 0,
                files: mushafFiles,
              },
              {
                id: 'tafsir' as const,
                title: 'التفاسير الثلاثة',
                note: '٢٢ ميجا · المنتخب والميسر والوسيط',
                saved: offline?.tafsir ?? 0,
                files: tafsirFiles,
              },
            ] as const
          ).map((row) => {
            const full = row.files.length > 0 && row.saved >= row.files.length;
            const busy = offlineBusy === row.id;
            return (
              <div
                key={row.id}
                className="flex items-start justify-between gap-2 rounded-[var(--radius-md)] border border-line bg-surface-2 p-3"
              >
                <div className="min-w-0">
                  <p className="text-[var(--text-sm)] font-semibold">{row.title}</p>
                  <p className="mt-0.5 text-[var(--text-xs)] text-muted">{row.note}</p>
                  <p className={'mt-1 text-[var(--text-xs)] ' + (full ? 'text-accent' : 'text-muted')}>
                    {busy ? 'بيتحمّل…' : offlineLabel(row.saved, row.files.length)}
                  </p>
                </div>
                {full ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void removeOffline(row.id, [...row.files])}
                    aria-label={`امسح ${row.title} من أوفلاين`}
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-[var(--radius-sm)] text-muted active:bg-bg disabled:opacity-40"
                  >
                    <Icon name="trash" size={16} />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busy || offlineBusy !== ''}
                    onClick={() => void downloadOffline(row.id, [...row.files])}
                    className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-[var(--radius-md)] border border-accent px-3 text-[var(--text-sm)] font-semibold text-accent active:bg-accent-soft disabled:opacity-40"
                  >
                    <Icon name="download" size={15} />
                    تحميل
                  </button>
                )}
              </div>
            );
          })}
          {offlineMsg && <p className="text-[var(--text-sm)] text-muted">{offlineMsg}</p>}
          {isNative() && (
            <p className="text-[var(--text-xs)] leading-relaxed text-muted">
              جوه التطبيق الملفات دي متضمّنة أصلًا، فالتحميل هنا للمتصفح بس.
            </p>
          )}
        </Card>
      </div>

      <div>
        <div className="flex items-end justify-between gap-2">
          <SectionTitle>السور</SectionTitle>
          {!searching && groups.length > 1 && (
            <button
              type="button"
              onClick={() => setOpenJuz(openJuz.length ? [] : groups.map(([juz]) => juz))}
              className="mb-1 inline-flex min-h-[44px] items-center px-1 text-[var(--text-xs)] text-accent"
            >
              {openJuz.length ? 'اقفل الكل' : 'افتح الكل'}
            </button>
          )}
        </div>

        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="دوّر على سورة بالاسم أو الرقم…"
          aria-label="دوّر على سورة"
          className="mb-2 min-h-[44px] w-full rounded-[var(--radius-md)] border border-line bg-card px-3 text-[var(--text-sm)]"
        />

        {searching ? (
          filtered.length ? (
            <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-lg)] border border-line bg-card shadow-[var(--shadow-1)]">
              {filtered.map(surahRow)}
            </ul>
          ) : (
            <p className="rounded-[var(--radius-lg)] border border-line bg-card px-4 py-6 text-center text-[var(--text-sm)] text-muted">
              مفيش سورة بالاسم ده.
            </p>
          )
        ) : (
          <ul className="space-y-1.5">
            {groups.map(([juz, list]) => {
              const isOpen = openJuz.includes(juz);
              const ready = list.filter((s) => downloaded[`${reciter}:${s.n}`]).length;
              return (
                <li
                  key={juz}
                  className="overflow-hidden rounded-[var(--radius-lg)] border border-line bg-card shadow-[var(--shadow-1)]"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setOpenJuz((open) => (open.includes(juz) ? open.filter((j) => j !== juz) : [...open, juz]))
                    }
                    aria-expanded={isOpen}
                    className="flex min-h-[52px] w-full items-center justify-between gap-2 px-3 text-start active:bg-surface-2"
                  >
                    <span className="min-w-0">
                      <span className="block text-[var(--text-sm)] font-semibold">الجزء {toArabicDigits(juz)}</span>
                      <span className="num block text-[var(--text-2xs)] text-muted">
                        {toArabicDigits(list.length)} سور · {toArabicDigits(ready)} جاهزة
                      </span>
                    </span>
                    <Icon
                      name="back"
                      size={14}
                      className={'shrink-0 text-muted ' + (isOpen ? 'rotate-90' : 'rotate-180')}
                    />
                  </button>
                  {isOpen && <ul className="divide-y divide-line border-t border-line">{list.map(surahRow)}</ul>}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
