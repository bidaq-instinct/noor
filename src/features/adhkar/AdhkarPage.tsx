import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../../components/ui/Icon';
import { toArabicDigits } from '../../lib/format';
import { useSettings } from '../../app/store';
import type { AdhkarSection } from '../../types';
import { useShareImage } from '../share/ShareImage';
import { adhkarNote } from '../../lib/adhkarRulings';
import { sectionFromHash } from '../../lib/notifDest';
import {
  HALVES_SECTION_TITLE,
  adhkarHalves,
  halfKey,
  halfSetKey,
  type AdhkarHalf,
} from '../../lib/adhkarHalves';
import {
  ADHKAR_SOURCE_SUBTITLE,
  ADHKAR_SOURCE_TITLE,
  adhkarSource,
  formatSource,
} from '../../lib/adhkarSources';

interface Row {
  id: string;
  text: string;
  count: number;
  section: string;
  sectionIndex: number;
  itemIndex: number;
  custom?: boolean;
}

export function AdhkarPage() {
  const [sections, setSections] = useState<AdhkarSection[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  /** whether the copy the service worker precached is actually on this device */
  const [copyOnDevice, setCopyOnDevice] = useState(false);
  // every section starts closed: the morning/evening one alone is thousands of
  // pixels, and opening with it expanded hid the rest of the screen
  const [open, setOpen] = useState<number | null>(null);
  const [tab, setTab] = useState<'all' | 'favorites'>('all');
  /**
   * أذكار الصباح والمساء is one merged list, said twice a day. The switch picks
   * which pass the counters belong to; the items themselves are the same, and
   * the evening's wording is his to settle, not this screen's to invent.
   */
  const [half, setHalf] = useState<AdhkarHalf>('morning');
  // a notification tap opens the section it was about: "#/adhkar?section=3"
  const [focusSection, setFocusSection] = useState<number | null>(() => sectionFromHash(window.location.hash));
  const [highlight, setHighlight] = useState<number | null>(null);
  const sectionRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState('');
  const [draftCount, setDraftCount] = useState(1);

  const progress = useSettings((s) => s.adhkarProgress);
  const favorites = useSettings((s) => s.favorites);
  const showRulings = useSettings((s) => s.adhkarRulings);
  const custom = useSettings((s) => s.custom);
  const countDhikr = useSettings((s) => s.countDhikr);
  const markAdhkarSet = useSettings((s) => s.markAdhkarSet);
  const resetDhikr = useSettings((s) => s.resetDhikr);
  const toggleFavorite = useSettings((s) => s.toggleFavorite);
  const addCustom = useSettings((s) => s.addCustom);
  const removeCustom = useSettings((s) => s.removeCustom);
  const { share: shareImage, overlay: shareOverlay } = useShareImage();

  useEffect(() => {
    const onHash = () => setFocusSection(sectionFromHash(window.location.hash));
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // open and briefly mark the section a notification asked for
  useEffect(() => {
    if (focusSection === null || !sections || focusSection >= sections.length) return;
    setTab('all');
    setOpen(focusSection);
    setHighlight(focusSection);
    const timer = window.setTimeout(() => setHighlight(null), 2600);
    return () => window.clearTimeout(timer);
  }, [focusSection, sections]);

  // Scroll only once the section is open: opening it collapses another one, so
  // scrolling in the effect above would land on a layout that is about to move.
  useEffect(() => {
    if (highlight === null) return;
    // scroll-mt on the section keeps it clear of the sticky header
    sectionRefs.current[highlight]?.scrollIntoView?.({ block: 'start' });
  }, [highlight]);

  useEffect(() => {
    const url = `${import.meta.env.BASE_URL}data/adhkar.json`;
    fetch(url)
      .then((res) => res.json())
      .then((data: AdhkarSection[]) => setSections(data))
      .catch(async () => {
        // the adhkar ship in the service worker's precache, so "no connection" is
        // not the whole story: say whether a copy is on the device before blaming
        // the network, and never imply the adhkar need a connection to open
        let saved = false;
        try {
          saved = typeof caches !== 'undefined' && Boolean(await caches.match(url));
        } catch {
          saved = false;
        }
        setCopyOnDevice(saved);
        setSections([]);
        setLoadFailed(true);
      });
  }, []);

  const customRows: Row[] = useMemo(
    () =>
      custom.map((item) => ({
        id: item.id,
        text: item.text,
        count: item.count,
        section: 'أذكاري',
        sectionIndex: -1,
        itemIndex: 0,
        custom: true,
      })),
    [custom],
  );

  const rowsBySection = useMemo(() => {
    if (!sections) return [];
    return sections.map((section, sectionIndex) => ({
      section,
      rows: section.items.map((item, itemIndex) => ({
        id: section.t === HALVES_SECTION_TITLE ? halfKey(itemIndex, half) : `${section.t}#${itemIndex}`,
        text: item.x,
        count: item.r,
        section: section.t,
        sectionIndex,
        itemIndex,
      })) as Row[],
    }));
  }, [sections, half]);

  // a set is finished when every dhikr in it is — the same test the closed
  // section header runs — and it is recorded once so the day's tasks can read it
  useEffect(() => {
    for (const group of rowsBySection) {
      // the halves section is recorded per pass, never as one set
      if (group.section.t === HALVES_SECTION_TITLE) continue;
      if (group.rows.length && group.rows.every((row) => (progress[row.id] ?? 0) >= row.count)) {
        markAdhkarSet(group.section.t);
      }
    }
  }, [rowsBySection, progress, markAdhkarSet]);

  // each pass of the halves section is recorded on its own, once it is finished
  const halves = useMemo(() => adhkarHalves(progress), [progress]);
  useEffect(() => {
    if (halves.morningDone) markAdhkarSet(halfSetKey('morning'));
    if (halves.eveningDone) markAdhkarSet(halfSetKey('evening'));
  }, [halves, markAdhkarSet]);

  const favoriteRows = useMemo(() => {
    const all = [...customRows, ...rowsBySection.flatMap((group) => group.rows)];
    return all.filter((row) => favorites.includes(row.id));
  }, [customRows, rowsBySection, favorites]);

  const totalToday = Object.values(progress).reduce((a, b) => a + b, 0);

  const renderRow = (row: Row) => {
    const done = progress[row.id] ?? 0;
    const complete = done >= row.count;
    const isFav = favorites.includes(row.id);
    const note = row.custom ? null : adhkarNote(row.sectionIndex, row.itemIndex);
    const source = row.custom ? null : adhkarSource(row.sectionIndex, row.itemIndex);
    return (
      <li key={row.id} className="rounded-[var(--radius-md)] border-s-2 border-accent/30 bg-bg px-3.5 py-3">
        <p className="text-[var(--text-base)] leading-[2.1]">{row.text}</p>
        {note && showRulings && (
          <div className="mt-1.5">
            <p className="flex flex-wrap items-center gap-1.5 text-[var(--text-xs)] leading-relaxed">
              <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[var(--text-xs)] font-semibold text-accent">
                {note.verdict}
              </span>
              {note.lean && <span className="text-muted">{note.lean}</span>}
            </p>
            <details className="mt-1 rounded-[var(--radius-sm)] border border-line bg-bg p-2 text-[var(--text-xs)] leading-relaxed text-muted">
              <summary className="cursor-pointer text-[var(--text-xs)]">المصادر والكلام</summary>
              <div className="mt-1 space-y-1">
                <p>المصدر: {note.refs.join(' ، ')}</p>
                {note.caveat && <p className="text-ink">{note.caveat}</p>}
                <ul className="space-y-1">
                  {note.quotes.map((q) => (
                    <li key={`${q.who}-${q.source}`}>
                      <span className="font-medium text-ink">{q.who}</span> — {q.source}: «{q.verdict}»
                    </li>
                  ))}
                </ul>
              </div>
            </details>
          </div>
        )}
        {source && (
          <p className="mt-1 text-[var(--text-2xs)] text-muted">
            {formatSource(source)}
            {source.note ? ` — ${source.note}` : ''}
          </p>
        )}
        <div className="mt-2 flex items-center justify-between gap-2">
          <span className="text-[var(--text-xs)] text-muted">
            {row.count > 1 ? `تتقال ${toArabicDigits(row.count)} مرات` : 'تتقال مرة'}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => shareImage({ text: row.text, reference: row.section, kind: 'dhikr' })}
              aria-label="مشاركة كصورة"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted"
            >
              <Icon name="share" size={15} />
            </button>
            <button
              type="button"
              onClick={() => toggleFavorite(row.id)}
              aria-label="مفضلة"
              className={'grid h-11 w-11 shrink-0 place-items-center rounded-full ' + (isFav ? 'text-gold-ink' : 'text-muted')}
            >
              <Icon name="bookmark" size={16} />
            </button>
            {row.custom && (
              <button
                type="button"
                onClick={() => removeCustom(row.id)}
                aria-label="حذف"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted"
              >
                <Icon name="close" size={15} />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                countDhikr(row.id);
                if (navigator.vibrate && (done + 1) % row.count === 0) navigator.vibrate(20);
              }}
              className={'press grid h-[76px] w-[76px] shrink-0 place-items-center rounded-full p-1.5 ' + (complete ? 'done-burst' : '')}
              style={{
                background: `conic-gradient(var(--accent) ${Math.min(done / row.count, 1) * 360}deg, var(--accent-soft) 0)`,
              }}
            >
              <span
                className={
                  'grid h-full w-full place-items-center rounded-full text-[var(--text-sm)] font-semibold ' +
                  (complete ? 'bg-accent text-white' : 'bg-card text-accent')
                }
              >
                {complete ? 'تم ✓' : `${toArabicDigits(done)} من ${toArabicDigits(row.count)}`}
              </span>
            </button>
            {done > 0 && (
              <button
                type="button"
                onClick={() => resetDhikr(row.id)}
                aria-label="تصفير"
                className="text-[var(--text-xs)] text-muted"
              >
                صفّر
              </button>
            )}
          </div>
        </div>
      </li>
    );
  };

  if (!sections) return <p className="p-4 text-center text-muted">بتحمّل…</p>;
  if (loadFailed)
    return (
      <div className="space-y-3 p-4 text-center">
        <p className="text-[var(--text-base)] text-danger">
          {copyOnDevice
            ? 'الأذكار محفوظة على الجهاز، بس مش قادر أقراها دلوقتي. جرّب تحديث الصفحة.'
            : 'الأذكار بتتحفظ على الجهاز أول مرة تفتحها والنت شغال، وبعد كده بتشتغل أوفلاين. النسخة المحفوظة مش موجودة دلوقتي.'}
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-[var(--radius-md)] border border-accent/40 px-4 py-2 text-[var(--text-sm)] text-accent"
        >
          إعادة المحاولة
        </button>
      </div>
    );

  return (
    <div className="fade-up space-y-3">
      <div className="rounded-[var(--radius-md)] border border-line bg-card px-3.5 py-2.5">
        <p className="text-[var(--text-sm)] font-semibold">{ADHKAR_SOURCE_TITLE}</p>
        <p className="mt-0.5 text-[var(--text-xs)] leading-relaxed text-muted">{ADHKAR_SOURCE_SUBTITLE}</p>
      </div>

      <div className="flex items-center justify-between rounded-[var(--radius-md)] border border-line bg-card px-3.5 py-2.5">
        <span className="text-[var(--text-sm)] text-muted">أذكار النهارده</span>
        <span className="num text-[var(--text-sm)] font-semibold text-accent">
          {toArabicDigits(totalToday)} مرة
        </span>
      </div>

      <div className="flex gap-1.5 rounded-[var(--radius-md)] border border-line bg-card p-1">
        {(
          [
            { id: 'all', label: 'الأقسام' },
            { id: 'favorites', label: 'المفضلة' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={
              'flex-1 min-h-[44px] rounded-[var(--radius-md)] px-3 py-1.5 text-[var(--text-sm)] ' +
              (tab === item.id ? 'bg-accent-soft font-semibold text-accent' : 'text-muted')
            }
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'all' && (
        <>
          <div className="rounded-[var(--radius-lg)] border border-line bg-card p-3">
            <button
              type="button"
              onClick={() => setAdding((v) => !v)}
              className="flex min-h-[44px] w-full items-center justify-between text-[var(--text-sm)] font-semibold"
            >
              <span>أذكاري الخاصة</span>
              <span className="text-accent">{adding ? '−' : '+'}</span>
            </button>
            {adding && (
              <div className="mt-2 space-y-2">
                <textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  rows={3}
                  placeholder="اكتب الذكر هنا…"
                  className="w-full rounded-[var(--radius-md)] border border-line bg-bg p-2.5 text-[var(--text-base)] outline-none"
                />
                <div className="flex items-center gap-2">
                  <label className="flex items-center gap-2 text-[var(--text-sm)] text-muted">
                    عدد المرات
                    <input
                      type="number"
                      min={1}
                      max={1000}
                      value={draftCount}
                      onChange={(e) => setDraftCount(Math.max(1, Number(e.target.value)))}
                      className="num w-16 rounded-[var(--radius-sm)] border border-line bg-bg px-2 py-1 text-center"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      if (!draft.trim()) return;
                      addCustom(draft.trim(), draftCount);
                      setDraft('');
                      setDraftCount(1);
                      setAdding(false);
                    }}
                    className="ms-auto rounded-[var(--radius-md)] bg-accent px-4 py-1.5 text-[var(--text-sm)] font-semibold text-white"
                  >
                    أضف
                  </button>
                </div>
              </div>
            )}
            {customRows.length > 0 && <ul className="mt-2 space-y-2">{customRows.map(renderRow)}</ul>}
          </div>

          {rowsBySection.map((group, i) => {
            const isOpen = open === i;
            // how far into this section he is, shown on the closed header so the
            // reader knows where he stands without opening 24 items to find out
            const finished = group.rows.filter((row) => (progress[row.id] ?? 0) >= row.count).length;
            const total = group.rows.length;
            const isHalves = group.section.t === HALVES_SECTION_TITLE;
            const sectionDone = total > 0 && finished === total;
            return (
              <div
                key={group.section.t}
                ref={(node) => {
                  sectionRefs.current[i] = node;
                }}
                className={
                  'scroll-mt-[84px] rounded-[var(--radius-lg)] border border-line bg-card' +
                  (highlight === i ? ' ring-2 ring-accent' : '')
                }
              >
                <button
                  type="button"
                  onClick={() => setOpen(isOpen ? null : i)}
                  className="flex w-full items-center justify-between gap-2 px-4 py-3.5 text-start"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="truncate text-[var(--text-base)] font-semibold">{group.section.t}</span>
                    <span
                      className={
                        'num shrink-0 rounded-full px-2 py-0.5 text-[var(--text-2xs)] ' +
                        (sectionDone ? 'bg-gold/20 font-semibold text-gold-ink' : 'bg-accent-soft text-accent')
                      }
                    >
                      {finished > 0
                        ? `${toArabicDigits(finished)} من ${toArabicDigits(total)}`
                        : toArabicDigits(total)}
                    </span>
                    {sectionDone && <Icon name="check" size={13} className="shrink-0 text-gold-ink" />}
                  </span>
                  <span className={'text-[var(--text-sm)] text-muted transition-transform ' + (isOpen ? 'rotate-90' : '')}>
                    ‹
                  </span>
                </button>
                {isOpen && isHalves && (
                  <div className="flex items-center gap-1.5 border-t border-line px-4 pt-3">
                    {(
                      [
                        { id: 'morning' as const, label: 'الصبح', part: halves.morning },
                        { id: 'evening' as const, label: 'المسا', part: halves.evening },
                      ]
                    ).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setHalf(item.id)}
                        aria-pressed={half === item.id}
                        className={
                          'min-h-[44px] flex-1 whitespace-nowrap rounded-[var(--radius-md)] px-3 py-1.5 text-[var(--text-sm)] ' +
                          (half === item.id
                            ? 'bg-accent-soft font-semibold text-accent'
                            : 'border border-line text-muted')
                        }
                      >
                        {`${item.label} ${toArabicDigits(item.part.done)}/${toArabicDigits(item.part.total)}`}
                      </button>
                    ))}
                  </div>
                )}
                {isOpen && (
                  <>
                    <ul className="space-y-2.5 border-t border-line px-4 py-3">{group.rows.map(renderRow)}</ul>
                    {sectionDone && (
                      <p className="border-t border-line px-4 py-2.5 text-[var(--text-sm)] text-gold-ink">
                        خلصت القسم ده — تقبّل الله. تقدر تقفله وتكمّل اللي بعده.
                      </p>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </>
      )}

      {tab === 'favorites' && (
        <div className="rounded-[var(--radius-lg)] border border-line bg-card p-3">
          {favoriteRows.length === 0 ? (
            <p className="py-4 text-center text-[var(--text-sm)] text-muted">
              مفيش مفضلة لسه. دوس على أيقونة العلامة جنب أي ذكر.
            </p>
          ) : (
            <ul className="space-y-2">{favoriteRows.map(renderRow)}</ul>
          )}
        </div>
      )}
      {shareOverlay}
    </div>
  );
}
