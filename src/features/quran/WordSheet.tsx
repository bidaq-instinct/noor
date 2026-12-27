import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '../../components/ui/Icon';
import { toArabicDigits } from '../../lib/format';
import { useSettings } from '../../app/store';
import { useAyahAnalysis, useRootCount } from '../../lib/quranAnalysis';
import { TafsirSheet } from '../tafsir/TafsirSheet';

type Tab = 'root' | 'meaning' | 'syntax' | 'tafsir';

const TABS: { id: Tab; label: string }[] = [
  { id: 'root', label: 'الجذر' },
  { id: 'meaning', label: 'المعنى' },
  { id: 'syntax', label: 'الإعراب' },
  { id: 'tafsir', label: 'التفسير' },
];

/**
 * Everything about one word, opened by tapping it in the page: its root and how
 * often that root comes up across the Quran, what the word means here, where it
 * sits in the sentence, and the tafsir of its ayah. The reader can start the
 * recitation from this verse or leave himself a note on it.
 */
export function WordSheet({
  surah,
  ayah,
  wordIndex,
  word,
  surahName,
  ayahText,
  onClose,
  onPlay,
}: {
  surah: number;
  ayah: number;
  wordIndex: number;
  word: string;
  surahName: string;
  ayahText: string;
  onClose: () => void;
  onPlay: () => void;
}) {
  const [tab, setTab] = useState<Tab>('root');
  const [tafsirOpen, setTafsirOpen] = useState(false);
  const [writing, setWriting] = useState(false);
  const notes = useSettings((s) => s.notes);
  const setNote = useSettings((s) => s.setNote);
  const key = `${surah}:${ayah}`;
  const note = notes[key] ?? '';

  const { morph, syntax, meanings, error } = useAyahAnalysis(surah, ayah);
  const analysis = morph?.[wordIndex];
  const rootCount = useRootCount(analysis?.r ?? null);

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/45" onClick={onClose}>
      <div
        className="max-h-[88dvh] w-full max-w-[600px] overflow-auto rounded-t-[var(--radius-xl)] bg-card pb-[calc(10px+env(safe-area-inset-bottom))]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 border-b border-line bg-card px-3 pb-2 pt-3">
          <div className="mb-2 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-[var(--text-lg)] font-bold" style={{ fontFamily: "'Amiri Quran', serif" }}>
                {word}
              </p>
              <p className="mt-0.5 text-[var(--text-xs)] text-muted">
                {analysis?.r ? (
                  <>
                    جذر <span className="font-semibold text-accent">{analysis.r}</span>
                    {rootCount !== null && <> · {toArabicDigits(rootCount)} مرة في القرآن</>}
                  </>
                ) : (
                  'مفيش جذر لكلمة زي دي'
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line text-muted"
            >
              <Icon name="close" size={16} />
            </button>
          </div>

          <div className="flex gap-1 rounded-[var(--radius-md)] border border-line bg-bg p-1">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={tab === t.id}
                onClick={() => setTab(t.id)}
                className={
                  'min-h-[40px] flex-1 rounded-[var(--radius-sm)] text-[var(--text-sm)] ' +
                  (tab === t.id ? 'bg-accent font-semibold text-white' : 'text-muted')
                }
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2 px-3 py-3">
          {error && <p className="text-center text-[var(--text-sm)] text-danger">مش قادر أحمّل التحليل</p>}

          {tab === 'root' && (
            <div className="space-y-2">
              {analysis?.r ? (
                <>
                  <div className="rounded-[var(--radius-md)] border border-line bg-bg p-3 text-center">
                    <p className="text-[var(--text-xs)] text-muted">جذر الكلمة</p>
                    <p className="mt-1 text-[var(--text-lg)] font-bold text-accent">{analysis.r}</p>
                    <p className="mt-1 text-[var(--text-xs)] text-muted">
                      {rootCount === null ? 'بعدّ…' : `${toArabicDigits(rootCount)} مرة في القرآن كله`}
                    </p>
                  </div>
                  <dl className="divide-y divide-line overflow-hidden rounded-[var(--radius-md)] border border-line">
                    {[
                      ['نوع الكلمة', analysis.p],
                      ['إعرابها', analysis.i],
                      ['وزنها', analysis.pat],
                      ['أصلها', analysis.lem],
                    ]
                      .filter(([, v]) => v)
                      .map(([k, v]) => (
                        <div key={k as string} className="flex items-center justify-between px-3 py-2">
                          <dt className="text-[var(--text-xs)] text-muted">{k}</dt>
                          <dd className="text-[var(--text-sm)] font-medium">{v}</dd>
                        </div>
                      ))}
                  </dl>
                </>
              ) : (
                <p className="py-6 text-center text-[var(--text-sm)] text-muted">
                  الكلمة دي زي علامة الوقف، ملهاش جذر.
                </p>
              )}
            </div>
          )}

          {tab === 'meaning' && (
            <div className="space-y-2">
              {analysis?.gl && (
                <div className="rounded-[var(--radius-md)] border border-line bg-bg p-3">
                  <p className="text-[var(--text-xs)] text-muted">معناها بالإنجليزي</p>
                  <p className="mt-1 text-[var(--text-sm)]">{analysis.gl}</p>
                </div>
              )}
              {(meanings ?? []).map((entry) => (
                <div key={entry.book} className="rounded-[var(--radius-md)] border border-line p-3">
                  <p className="mb-1 text-[var(--text-xs)] font-semibold text-accent">{entry.name}</p>
                  <ul className="space-y-1">
                    {entry.words.map((w, i) => (
                      <li key={i} className="text-[var(--text-sm)] leading-relaxed">
                        <span className="font-semibold" style={{ fontFamily: "'Amiri Quran', serif" }}>
                          {w.t}
                        </span>
                        <span className="text-muted"> — {w.m}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              {!analysis?.gl && !(meanings ?? []).length && (
                <p className="py-6 text-center text-[var(--text-sm)] text-muted">مفيش شرح غريب للآية دي.</p>
              )}
            </div>
          )}

          {tab === 'syntax' && (
            <div className="space-y-2">
              {syntax?.length ? (
                <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-md)] border border-line">
                  {syntax.map((w) => (
                    <li key={w.n} className={'px-3 py-2 ' + (w.n === wordIndex + 1 ? 'bg-accent-soft' : '')}>
                      <span className="text-[var(--text-sm)] font-semibold" style={{ fontFamily: "'Amiri Quran', serif" }}>
                        {w.t}
                      </span>
                      <span className="ms-2 text-[var(--text-xs)] text-muted">
                        {w.tok.map((t) => `${t.p ?? ''}${t.r ? ' · ' + t.r : ''}`).join(' / ')}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="py-6 text-center text-[var(--text-sm)] text-muted">مفيش إعراب للآية دي.</p>
              )}
            </div>
          )}

          {tab === 'tafsir' && (
            <div className="space-y-2">
              <p className="text-[var(--text-sm)] leading-relaxed text-muted">
                تفسير الآية كاملة من التفاسير اللي في التطبيق.
              </p>
              <button
                type="button"
                onClick={() => setTafsirOpen(true)}
                className="min-h-[44px] w-full rounded-[var(--radius-md)] bg-accent text-[var(--text-sm)] font-semibold text-white"
              >
                افتح التفسير
              </button>
            </div>
          )}
        </div>

        <div className="sticky bottom-0 border-t border-line bg-card px-3 py-2">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onPlay}
              className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-[var(--radius-md)] border border-line text-[var(--text-sm)]"
            >
              <Icon name="play" size={15} />
              شغّل من الآية
            </button>
            <button
              type="button"
              onClick={() => setWriting((v) => !v)}
              className={
                'flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-[var(--radius-md)] border text-[var(--text-sm)] ' +
                (note ? 'border-accent text-accent' : 'border-line')
              }
            >
              <Icon name="bookmark" size={15} />
              {note ? 'ملاحظتك' : 'اكتب ملاحظة'}
            </button>
          </div>
          {writing && (
            <div className="mt-2">
              <textarea
                autoFocus
                value={note}
                onChange={(e) => setNote(key, e.target.value)}
                rows={3}
                placeholder="اكتب اللي عايز تفتكره عن الآية دي"
                className="w-full rounded-[var(--radius-md)] border border-line bg-bg p-2.5 text-[var(--text-sm)] outline-none"
              />
              <p className="mt-1 text-[var(--text-2xs)] text-muted">بتتحفظ لوحدها على الجهاز.</p>
            </div>
          )}
        </div>
      </div>

      {tafsirOpen && (
        <TafsirSheet
          surah={surah}
          surahName={surahName}
          ayah={ayah}
          ayahText={ayahText}
          onClose={() => setTafsirOpen(false)}
        />
      )}
    </div>,
    document.body,
  );
}
