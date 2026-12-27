import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { CSSProperties } from 'react';
import { Icon } from '../../components/ui/Icon';
import { parseArabicNumber, toArabicDigits, toLatinDigits } from '../../lib/format';
import { useSettings } from '../../app/store';
import { TOTAL_PAGES } from '../../lib/pages';
import {
  ayahsOnPage,
  pageData,
  pageOfAyah,
  surahsOnPage,
  surahsWithTextOnPage,
  useMushaf,
  type MushafLine,
  type MushafPart,
} from '../../lib/mushaf';
import { useQuran } from './useQuran';
import { ayahHref } from '../../lib/links';
import { AyahMenu } from './AyahMenu';
import { TafsirSheet } from '../tafsir/TafsirSheet';
import { useShareImage } from '../share/ShareImage';
import { useSurahAudio } from '../audio/useSurahAudio';
import { AudioBar } from '../audio/AudioBar';
import { displayAyahText } from '../../lib/quranText';
import { QuranSearch } from './QuranSearch';
import { WordSheet } from './WordSheet';

const LONG_PRESS_MS = 450;
const BASMALA = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';

export function MushafPage() {
  const params = useParams();
  const navigate = useNavigate();
  const page = Math.min(TOTAL_PAGES, Math.max(1, Number(params.page) || 1));
  const { data: quran } = useQuran();
  const { data, error } = useMushaf();
  const [jump, setJump] = useState('');
  const fontPx = useSettings((s) => s.mushafFontPx);
  const setFontPx = useSettings((s) => s.setMushafFontPx);
  const lastPage = useSettings((s) => s.mushafPage);
  const setMushafPage = useSettings((s) => s.setMushafPage);
  // The mushaf lines are set one line per line and never wrap, so a font that is
  // too wide for the screen pushes the text outside the frame. Measure the widest
  // line against the frame and let the page scale down to fit it.
  const bodyRef = useRef<HTMLDivElement>(null);
  const [fitPx, setFitPx] = useState(fontPx);

  useEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    let stopped = false;
    const measure = () => {
      if (stopped) return;
      const lines = Array.from(body.querySelectorAll<HTMLElement>('.mline'));
      if (!lines.length) return;
      const style = getComputedStyle(body);
      const avail =
        body.clientWidth -
        parseFloat(style.paddingLeft) -
        parseFloat(style.paddingRight) -
        1; // a pixel of slack so a rounded edge never clips a letter
      if (avail <= 0) return;
      let widest = 0;
      for (const line of lines) widest = Math.max(widest, line.scrollWidth);
      if (!widest) return;
      const applied = parseFloat(getComputedStyle(lines[0]).fontSize) || fontPx;
      const perPx = widest / applied; // width of the widest line per px of font size
      const target = Math.max(12, Math.min(fontPx, Math.floor((avail / perPx) * 100) / 100));
      setFitPx((prev) => (Math.abs(prev - target) > 0.3 ? target : prev));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(body);
    document.fonts?.ready.then(measure).catch(() => {});
    return () => {
      stopped = true;
      observer.disconnect();
    };
  }, [page, fontPx, data, quran]);

  const khatma = useSettings((s) => s.khatma);
  const bookmarks = useSettings((s) => s.bookmarks);
  const toggleBookmark = useSettings((s) => s.toggleBookmark);
  const markPageRead = useSettings((s) => s.markPageRead);
  const hifz = useSettings((s) => s.hifz);
  const setHifzHideMode = useSettings((s) => s.setHifzHideMode);
  const toggleHifzWord = useSettings((s) => s.toggleHifzWord);
  const toggleHifzAyah = useSettings((s) => s.toggleHifzAyah);
  const unmarkPageRead = useSettings((s) => s.unmarkPageRead);

  const [menu, setMenu] = useState<{ surah: number; ayah: number } | null>(null);
  const [tafsir, setTafsir] = useState<{ surah: number; ayah: number } | null>(null);
  // recitation from inside the page: the surah is whatever ayah the user asked for
  const [audioSurah, setAudioSurah] = useState<number | null>(null);
  const [pendingAyah, setPendingAyah] = useState<number | null>(null);
  const [toast, setToast] = useState('');
  const [searching, setSearching] = useState(false);
  const [wordSheet, setWordSheet] = useState<{ surah: number; ayah: number; index: number; word: string } | null>(null);
  const pressTimer = useRef<number | null>(null);
  const toastTimer = useRef<number | null>(null);
  const touchX = useRef<number | null>(null);
  const { share: shareImage, overlay: shareOverlay } = useShareImage();

  const audioAyahCount = audioSurah ? quran?.surahs[audioSurah - 1]?.ayahs.length ?? 0 : 0;
  const audio = useSurahAudio(audioSurah ?? 1, audioAyahCount || 1);

  useEffect(() => {
    if (pendingAyah === null || audioSurah === null) return;
    audio.playFrom(pendingAyah);
    setPendingAyah(null);
  }, [pendingAyah, audioSurah]);

  const current = data ? pageData(data, page) : undefined;
  const pageSurahs = useMemo(() => (data ? surahsOnPage(data, page) : []), [data, page]);
  const textSurahs = useMemo(() => (data ? surahsWithTextOnPage(data, page) : []), [data, page]);
  const pageAyahs = useMemo(() => (data ? ayahsOnPage(data, page) : []), [data, page]);

  /**
   * Opening a page records the page, and nothing else. It used to overwrite
   * lastRead on every open, which quietly destroyed the position the reader had
   * marked on purpose («علّم موضعي»). Only that explicit action moves lastRead.
   */
  useEffect(() => {
    setMushafPage(page);
    window.scrollTo({ top: 0 });
  }, [page, setMushafPage]);

  /**
   * Reading counts by itself: opening a page of the mushaf adds it to the
   * khatma wird, so the reader never has to mark pages by hand.
   */
  useEffect(() => {
    if (khatma && !khatma.read.includes(page)) markPageRead(page);
  }, [page, khatma, markPageRead]);

  const go = useCallback(
    (p: number) => navigate(`/mushaf/${Math.min(TOTAL_PAGES, Math.max(1, p))}`),
    [navigate],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') go(page + 1);
      if (e.key === 'ArrowRight') go(page - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, page]);

  const notify = (message: string) => {
    setToast(message);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 1800);
  };

  const startPress = (surah: number, ayah: number) => {
    if (pressTimer.current) window.clearTimeout(pressTimer.current);
    pressTimer.current = window.setTimeout(() => {
      setMenu({ surah, ayah });
      pressTimer.current = null;
      if (navigator.vibrate) navigator.vibrate(12);
    }, LONG_PRESS_MS);
  };

  const cancelPress = () => {
    if (pressTimer.current) {
      window.clearTimeout(pressTimer.current);
      pressTimer.current = null;
    }
  };

  const ayahText = (surah: number, ayah: number) =>
    displayAyahText(surah, ayah, quran?.surahs[surah - 1]?.ayahs[ayah - 1] ?? '');
  const surahName = (surah: number) => quran?.surahs[surah - 1]?.name ?? '';

  if (error) return <p className="p-4 text-center text-danger">{error}</p>;
  if (!data || !quran || !current) return <p className="p-4 text-center text-muted">بتحمّل…</p>;

  const isRead = !!khatma && khatma.read.includes(page);
  const lastAyahOfSurah = (surah: number) => quran.surahs[surah - 1]?.ayahs.length ?? 0;
  const centered = (line: MushafLine) => {
    if (!line.length || line[0] !== 't') return false;
    if (pageSurahs.includes(1)) return true; // the Fatiha page is set line by line
    const parts = line.slice(1) as MushafPart[];
    const last = parts[parts.length - 1];
    return last[3] === 1 && last[1] === lastAyahOfSurah(last[0]);
  };

  const renderLine = (line: MushafLine, index: number) => {
    if (!line.length) return <div key={index} className="mline mline--empty" aria-hidden="true" />;
    if (line[0] === 'h') {
      return (
        <div key={index} className="mushaf-band">
          <span>سورة {surahName(line[1] as number)}</span>
        </div>
      );
    }
    if (line[0] === 'b') {
      return (
        <div key={index} className="mline mline--center mushaf-basmala">
          <span className="mword">{BASMALA}</span>
        </div>
      );
    }
    const parts = line.slice(1) as MushafPart[];
    return (
      <div key={index} className={'mline' + (centered(line) ? ' mline--center' : '')}>
        {parts.flatMap((part) => {
          const [surah, ayah, text, ends] = part;
          // keep standalone marks (waqf signs, sajdah marks) attached to their word,
          // otherwise each mark becomes its own flex item and the line's gaps go uneven
          const tokens = text.split(' ').filter(Boolean);
          const words: string[] = [];
          for (const token of tokens) {
            const hasLetter = /[\u0621-\u064A\u0671\u0670]/.test(token);
            if (!hasLetter && words.length) words[words.length - 1] += ' ' + token;
            else words.push(token);
          }
          const isPlaying = audioSurah === surah && audio.ayah === ayah;
          const hiddenValue = hifz.hidden[`${surah}:${ayah}`];
          const wholeHidden = hiddenValue === true;
          return words.map((word, i) => {
            const hidden = wholeHidden || (Array.isArray(hiddenValue) && hiddenValue.includes(i));
            return (
              <span
                key={`${surah}-${ayah}-${i}`}
                className={
                  'mword' +
                  (isPlaying ? ' rounded-[6px] bg-accent-soft' : '') +
                  (hidden ? ' mword--hidden' : '')
                }
                onPointerDown={() => startPress(surah, ayah)}
                onPointerUp={cancelPress}
                onPointerLeave={cancelPress}
                onPointerCancel={cancelPress}
                onContextMenu={(e) => e.preventDefault()}
                onClick={() => {
                  // in وضع الحفظ a tap hides or reveals the word; the long-press menu still works
                  if (hifz.hideMode) {
                    toggleHifzWord(surah, ayah, i);
                    return;
                  }
                  if (hidden) return;
                  setWordSheet({ surah, ayah, index: i, word });
                }}
              >
                {word}
                {i === words.length - 1 && ends === 1 && (
                  <span
                    className="ayah-badge"
                    onClick={(e) => {
                      if (!hifz.hideMode) return;
                      e.stopPropagation();
                      toggleHifzAyah(surah, ayah);
                    }}
                  >
                    {toArabicDigits(ayah)}
                  </span>
                )}
              </span>
            );
          });
        })}
      </div>
    );
  };

  return (
    <div className="fade-up space-y-3">
            <div className="space-y-2 rounded-[var(--radius-lg)] border border-line bg-card p-2.5 shadow-[var(--shadow-1)]">
<div className="flex items-center justify-between gap-2">
        <Link
          to="/quran"
          aria-label="رجوع"
          className="grid h-11 w-11 place-items-center rounded-[var(--radius-md)] border border-line bg-bg"
        >
          <Icon name="back" size={18} />
        </Link>
        <div className="min-w-0 text-center">
          <h1 className="text-[var(--text-base)] font-bold">
            صفحة {toArabicDigits(page)}
            <span className="text-[var(--text-xs)] font-normal text-muted"> · الجزء {toArabicDigits(current.juz)}</span>
          </h1>
          <p className="truncate text-[var(--text-xs)] text-muted">
            {textSurahs.length ? textSurahs.map((s) => `سورة ${surahName(s)}`).join(' · ') : 'المصحف الشريف'}
            {current.sajdah ? ' · بها سجدة' : ''}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSearching(true)}
            aria-label="دور في المصحف"
            className="grid h-11 w-11 place-items-center rounded-[var(--radius-sm)] border border-line bg-bg"
          >
            <Icon name="search" size={17} />
          </button>
          <button
            type="button"
            onClick={() => setFontPx(Math.max(16, fontPx - 1))}
            aria-label="تصغير الخط"
            className="grid h-11 w-11 place-items-center rounded-[var(--radius-sm)] border border-line bg-bg text-[var(--text-sm)]"
          >
            أ−
          </button>
          <button
            type="button"
            onClick={() => setFontPx(Math.min(30, fontPx + 1))}
            aria-label="تكبير الخط"
            className="grid h-11 w-11 place-items-center rounded-[var(--radius-sm)] border border-line bg-bg text-[var(--text-sm)]"
          >
            أ+
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] border border-line bg-card px-3 py-2">
        <p className="text-[var(--text-xs)] leading-relaxed text-muted">
          {hifz.hideMode
            ? 'دوس على أي كلمة تخفيها، وعلى رقم الآية تخفيها كلها. دوس تاني ترجعها.'
            : 'اختبر حفظك: خبّي كلمة أو آية كاملة وارجع اكشفها.'}
        </p>
        <button
          type="button"
          aria-pressed={hifz.hideMode}
          onClick={() => setHifzHideMode(!hifz.hideMode)}
          className={
            'min-h-[44px] shrink-0 rounded-[var(--radius-sm)] border px-3 text-[var(--text-sm)] ' +
            (hifz.hideMode ? 'border-accent bg-accent-soft font-semibold text-accent' : 'border-line bg-bg text-muted')
          }
        >
          {hifz.hideMode ? 'وضع الحفظ ✓' : 'وضع الحفظ'}
        </button>
      </div>

      <div
        className={'mushaf-sheet' + (hifz.hideMode ? ' mushaf-sheet--hide' : '')}
        style={{ '--mushaf-fs': `${fitPx}px` } as CSSProperties}
        onTouchStart={(e) => {
          touchX.current = e.touches[0].clientX;
        }}
        onTouchEnd={(e) => {
          if (touchX.current === null) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          touchX.current = null;
          if (Math.abs(dx) > 70) go(dx > 0 ? page + 1 : page - 1);
        }}
      >
        <div className="mushaf-sheet__head">
          <span>الجزء {toArabicDigits(current.juz)}</span>
          <span className="mushaf-sheet__ornament" aria-hidden="true">
            ❖
          </span>
          <span>
            {textSurahs.length ? `سورة ${surahName(textSurahs[0])}` : 'المصحف'}
          </span>
        </div>
        <div className="mushaf-sheet__body" ref={bodyRef}>{current.lines.filter((l) => l.length).map(renderLine)}</div>
        <div className="mushaf-sheet__foot">
          <span className="mushaf-page-number">{toArabicDigits(page)}</span>
        </div>
      </div>

      <div className="flex flex-nowrap items-center justify-between gap-1.5 min-[360px]:gap-2">
        <button
          type="button"
          onClick={() => go(page + 1)}
          disabled={page >= TOTAL_PAGES}
          className="min-h-[44px] whitespace-nowrap rounded-[var(--radius-md)] border border-line bg-bg px-2.5 py-2.5 text-[var(--text-sm)] disabled:opacity-40 min-[360px]:px-4"
        >
          ‹ التالية
        </button>
        {khatma ? (
          <button
            type="button"
            onClick={() => (isRead ? unmarkPageRead(page) : markPageRead(page))}
            className={
              'min-h-[44px] rounded-[var(--radius-md)] px-3 py-2 text-[var(--text-sm)] ' +
              (isRead ? 'bg-accent text-white' : 'border border-accent text-accent')
            }
          >
            {isRead ? 'اتقرأت ✓' : 'علّم إني قريتها'}
          </button>
        ) : (
          <Link to="/khatma" className="inline-flex min-h-[44px] items-center whitespace-nowrap px-1 text-[var(--text-sm)] text-accent min-[360px]:px-2">
            ابدأ ختمة
          </Link>
        )}
        <button
          type="button"
          onClick={() => go(page - 1)}
          disabled={page <= 1}
          className="min-h-[44px] whitespace-nowrap rounded-[var(--radius-md)] border border-line bg-bg px-2.5 py-2.5 text-[var(--text-sm)] disabled:opacity-40 min-[360px]:px-4"
        >
          السابقة ›
        </button>
      </div>

      <form
        className="flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const n = parseArabicNumber(jump);
          if (n !== null && n >= 1 && n <= TOTAL_PAGES) go(n);
          setJump('');
        }}
      >
        <input
          inputMode="numeric"
          value={jump}
          onChange={(e) => {
            const latin = toLatinDigits(e.target.value).replace(/\D/g, '').slice(0, 3);
            setJump(latin ? toArabicDigits(latin) : '');
          }}
          placeholder={`روح لصفحة (١–${toArabicDigits(TOTAL_PAGES)})`}
          className="num min-h-[44px] min-w-0 flex-1 rounded-[var(--radius-md)] border border-line bg-bg px-3 py-2 text-[var(--text-sm)]"
        />
        <button type="submit" className="min-h-[44px] rounded-[var(--radius-md)] bg-accent px-4 py-2 text-[var(--text-sm)] text-white">
          روح
        </button>
      </form>

      <div className="flex items-center gap-2">
        <label className="flex min-w-0 flex-1 items-center gap-2 rounded-[var(--radius-md)] border border-line bg-bg px-3 py-2">
          <Icon name="book" size={15} className="shrink-0 text-muted" />
          <select
            value=""
            onChange={(e) => {
              const s = Number(e.target.value);
              // land on the page that holds the surah's first ayah: a surah band printed on the
              // page before it would otherwise open a page of the previous surah
              if (s) go(data ? pageOfAyah(data, s, 1) : 1);
            }}
            className="min-h-[44px] w-full bg-transparent text-[var(--text-sm)] outline-none"
          >
            <option value="">انتقل لسورة…</option>
            {quran.surahs.map((s) => (
              <option key={s.n} value={s.n}>
                {s.n}. {s.name}
              </option>
            ))}
          </select>
        </label>
        {lastPage !== page && (
          <button
            type="button"
            onClick={() => go(lastPage)}
            className="shrink-0 text-[var(--text-sm)] text-accent"
          >
            آخر صفحة
          </button>
        )}
      </div>

            </div>

<p className="px-1 text-[var(--text-xs)] text-muted">
        دوس مطول على أي كلمة تفتح خيارات الآية (تفسير، نسخ، علامة، مشاركة).
        {pageAyahs.length > 1 ? ` · ${toArabicDigits(pageAyahs.length)} آية في الصفحة` : ''}
      </p>

      {menu && (
        <AyahMenu
          surah={menu.surah}
          surahName={surahName(menu.surah)}
          ayah={menu.ayah}
          ayahText={ayahText(menu.surah, menu.ayah)}
          bookmarked={bookmarks.some((b) => b.surah === menu.surah && b.ayah === menu.ayah)}
          onClose={() => setMenu(null)}
          onTafsir={() => setTafsir(menu)}
          onGoToAyah={() => navigate(ayahHref(menu.surah, menu.ayah))}
          onListen={() => {
            setAudioSurah(menu.surah);
            setPendingAyah(menu.ayah);
          }}
          onCopy={async () => {
            const text = `${ayahText(menu.surah, menu.ayah)} ﴿${surahName(menu.surah)} · ${toArabicDigits(menu.ayah)}﴾`;
            try {
              await navigator.clipboard.writeText(text);
              notify('اتنسخت الآية');
            } catch {
              notify('المتصفح مش سامح بالنسخ');
            }
          }}
          onBookmark={() => {
            const marked = bookmarks.some((b) => b.surah === menu.surah && b.ayah === menu.ayah);
            toggleBookmark({ surah: menu.surah, ayah: menu.ayah });
            notify(marked ? 'اتشالت العلامة' : 'اتحطت علامة');
          }}
          onShare={() =>
            shareImage({
              text: ayahText(menu.surah, menu.ayah),
              reference: `سورة ${surahName(menu.surah)} · آية ${toArabicDigits(menu.ayah)}`,
              kind: 'ayah',
            })
          }
        />
      )}

      {tafsir && (
        <TafsirSheet
          surah={tafsir.surah}
          surahName={surahName(tafsir.surah)}
          ayah={tafsir.ayah}
          ayahText={ayahText(tafsir.surah, tafsir.ayah)}
          onClose={() => setTafsir(null)}
        />
      )}

      {audio.ayah !== null && audioSurah !== null && (
        <AudioBar
          surahName={surahName(audioSurah)}
          ayah={audio.ayah}
          ayahCount={audioAyahCount || 1}
          playing={audio.playing}
          loading={audio.loading}
          error={audio.error}
          onToggle={audio.toggle}
          onNext={audio.next}
          onPrev={audio.prev}
          onStop={() => {
            audio.stop();
            setAudioSurah(null);
          }}
        />
      )}

      {searching && <QuranSearch onClose={() => setSearching(false)} />}

      {wordSheet && (
        <WordSheet
          surah={wordSheet.surah}
          ayah={wordSheet.ayah}
          wordIndex={wordSheet.index}
          word={wordSheet.word}
          surahName={surahName(wordSheet.surah)}
          ayahText={ayahText(wordSheet.surah, wordSheet.ayah)}
          onClose={() => setWordSheet(null)}
          onPlay={() => {
            setAudioSurah(wordSheet.surah);
            setPendingAyah(wordSheet.ayah);
            setWordSheet(null);
          }}
        />
      )}

      {shareOverlay}

      {toast && (
        <div className="fixed inset-x-0 bottom-24 z-50 flex justify-center">
          <span className="rounded-full bg-ink/90 px-4 py-2 text-[var(--text-sm)] text-bg">{toast}</span>
        </div>
      )}
    </div>
  );
}
