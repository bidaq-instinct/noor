import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Card, SectionTitle } from '../../components/ui/Card';
import { Icon } from '../../components/ui/Icon';
import { PageHeader } from '../../components/ui/PageHeader';
import { formatDayMonth, toArabicDigits } from '../../lib/format';
import { todayKey, useSettings } from '../../app/store';
import { MOODS, TAWBA_PROMPTS, moodCounts, moodStreak, promptLabel } from '../../lib/tawba';
import { SUNAN, isSunnahDone, sunanProgress } from '../../lib/sunan';
import { ayahForDay } from '../../lib/ayahsOfDay';

/**
 * يوميات التوبة: today's mood, the sunan checklist and a private journal.
 *
 * Nothing here leaves the phone and nothing here is religious text: the prompts
 * are plain questions and the words are the user's own.
 */
export function TawbaPage() {
  const tawba = useSettings((s) => s.tawba);
  const setMood = useSettings((s) => s.setMood);
  const addTawba = useSettings((s) => s.addTawba);
  const removeTawba = useSettings((s) => s.removeTawba);
  const sunan = useSettings((s) => s.sunan);
  const toggleSunnah = useSettings((s) => s.toggleSunnah);

  const today = todayKey();
  // a question carried in from another screen (صالح's reflection prompt) opens
  // the composer with it already in the field, so he answers it instead of
  // landing at the top of the page and looking for the box
  const [params] = useSearchParams();
  const draft = params.get('draft') ?? '';
  const [prompt, setPrompt] = useState(TAWBA_PROMPTS[0].id);
  const [text, setText] = useState(draft);
  const composer = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!draft) return;
    setText(draft);
    composer.current?.scrollIntoView?.({ block: 'center' });
  }, [draft]);

  const counts = useMemo(() => moodCounts(tawba), [tawba]);
  const streak = useMemo(() => moodStreak(tawba, today), [tawba, today]);
  const progress = sunanProgress(sunan, today);
  const ayah = ayahForDay(today);
  const activePrompt = TAWBA_PROMPTS.find((p) => p.id === prompt) ?? TAWBA_PROMPTS[0];
  const recent = tawba.entries.slice(0, 10);

  const submit = () => {
    if (!text.trim()) return;
    addTawba(today, prompt, text);
    setText('');
  };

  return (
    <div className="fade-up space-y-3">
      <PageHeader to="/" title="يومياتي" subtitle="بينك وبين ربنا — كل حاجة على الجهاز، مفيش حاجة بتتبعت لأي مكان" />

      <Card>
        <div className="flex items-center justify-between">
          <p className="text-[var(--text-sm)] font-semibold">حالك النهارده؟</p>
          {streak > 0 && <span className="text-[var(--text-2xs)] text-muted">سلسلة {toArabicDigits(streak)} يوم</span>}
        </div>
        <div className="mt-2 grid grid-cols-3 gap-1.5">
          {MOODS.map((option) => {
            const active = tawba.mood[today] === option.id;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={active}
                onClick={() => setMood(today, active ? null : option.id)}
                className={
                  'flex min-h-[46px] items-center justify-center gap-1.5 rounded-[var(--radius-md)] border text-[var(--text-sm)] ' +
                  (active ? 'border-accent bg-accent-soft font-semibold text-accent' : 'border-line text-muted')
                }
              >
                <span aria-hidden>{option.glyph}</span>
                {option.label}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-[var(--text-2xs)] text-muted">
          شاكر {toArabicDigits(counts.grateful)} · رايق {toArabicDigits(counts.calm)} · تقيل{' '}
          {toArabicDigits(counts.heavy)}
        </p>
      </Card>

      <SectionTitle>سنن اليوم</SectionTitle>
      <Card>
        <div className="flex items-center justify-between">
          <p className="text-[var(--text-sm)] font-semibold">
            {toArabicDigits(progress.done)} من {toArabicDigits(progress.total)}
          </p>
          <span className="text-[var(--text-2xs)] text-muted">اختياري — مش واجب</span>
        </div>
        <ul className="mt-1.5 divide-y divide-line">
          {SUNAN.map((item) => {
            const done = isSunnahDone(sunan, today, item.id);
            return (
              <li key={item.id}>
                <button
                  type="button"
                  aria-pressed={done}
                  aria-label={item.label}
                  onClick={() => toggleSunnah(today, item.id)}
                  className="flex min-h-[44px] w-full items-center gap-2 py-1.5 text-start"
                >
                  <span
                    className={
                      'grid h-6 w-6 shrink-0 place-items-center rounded-[7px] border ' +
                      (done ? 'border-accent bg-accent text-white' : 'border-line text-transparent')
                    }
                  >
                    <Icon name="check" size={12} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={'block text-[var(--text-sm)] ' + (done ? 'text-muted line-through' : '')}>
                      {item.label}
                    </span>
                    {item.hint && <span className="block text-[var(--text-2xs)] text-muted">{item.hint}</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </Card>

      <SectionTitle>آية اليوم</SectionTitle>
      <Card>
        <p className="text-[var(--text-base)] leading-[2]">{ayah.text}</p>
        <p className="mt-1 text-[var(--text-2xs)] text-muted">
          سورة {ayah.surahName} · آية {toArabicDigits(ayah.ayah)}
        </p>
      </Card>

      <SectionTitle>خواطر</SectionTitle>
      <div ref={composer}>
      <Card>
        <div className="flex flex-wrap gap-1.5">
          {TAWBA_PROMPTS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={prompt === item.id}
              onClick={() => setPrompt(item.id)}
              className={
                'rounded-full border px-2.5 py-1 text-[var(--text-xs)] ' +
                (prompt === item.id ? 'border-accent bg-accent-soft font-semibold text-accent' : 'border-line text-muted')
              }
            >
              {item.label}
            </button>
          ))}
        </div>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={activePrompt.hint}
          aria-label="خاطرة"
          rows={3}
          autoFocus={Boolean(draft)}
          maxLength={600}
          className="mt-2 w-full resize-none rounded-[var(--radius-md)] border border-line bg-bg px-3 py-2 text-[var(--text-sm)] leading-relaxed"
        />
        <div className="mt-1.5 flex items-center justify-between">
          <span className="text-[var(--text-2xs)] text-muted">{toArabicDigits(text.length)} / ٦٠٠</span>
          <button
            type="button"
            onClick={submit}
            disabled={!text.trim()}
            className="rounded-[var(--radius-md)] bg-accent px-3 py-1.5 text-[var(--text-sm)] font-semibold text-white disabled:opacity-40"
          >
            احفظ
          </button>
        </div>
      </Card>
      </div>

      {recent.length > 0 && (
        <Card className="p-0">
          <ul className="divide-y divide-line">
            {recent.map((entry) => (
              <li key={entry.id} className="flex items-start gap-2 px-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-[var(--text-2xs)] text-muted">
                    {promptLabel(entry.prompt)} · {formatDayMonth(entry.day)}
                  </p>
                  <p className="mt-0.5 whitespace-pre-wrap break-words text-[var(--text-sm)] leading-relaxed">{entry.text}</p>
                </div>
                <button
                  type="button"
                  aria-label="امسح الخاطرة"
                  onClick={() => removeTawba(entry.id)}
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted"
                >
                  <Icon name="trash" size={13} />
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
