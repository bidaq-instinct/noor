import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Card, SectionTitle } from '../../components/ui/Card';
import { Icon } from '../../components/ui/Icon';
import { PageHeader } from '../../components/ui/PageHeader';
import { ChoiceGroup } from '../../components/ui/Choice';
import { toArabicDigits } from '../../lib/format';
import { todayKey, useSettings } from '../../app/store';
import { useNow } from '../../hooks/useNow';
import { goalFor, goalNote } from '../../lib/tasbihGoal';
import {
  EMPTY_SESSION,
  SESSION_LENGTHS,
  countSessionBead,
  formatSession,
  remainingMs,
  sessionFinished,
  sessionProgress,
  startSession,
  type SessionMinutes,
  type SessionState,
} from '../../lib/tasbihSession';

const TARGETS = [33, 99, 100, 1000];

export function TasbihPage() {
  const tasbih = useSettings((s) => s.tasbih);
  const countTasbih = useSettings((s) => s.countTasbih);
  const resetTasbih = useSettings((s) => s.resetTasbih);
  const setTasbihTarget = useSettings((s) => s.setTasbihTarget);

  /*
   * A tap shows up immediately but does not write to storage immediately: the
   * whole settings object is serialised on every write, and a burst of beads
   * rewrote it once per bead. Taps add up here and reach the store once, at the
   * end of the burst — and at once if the page is hidden, closed or left, so
   * the last bead before the app goes away is never lost.
   */
  const [pending, setPending] = useState(0);
  const pendingRef = useRef(0);
  const timerRef = useRef<number | undefined>(undefined);
  const mountedRef = useRef(true);

  const flush = useCallback(() => {
    if (timerRef.current !== undefined) {
      window.clearTimeout(timerRef.current);
      timerRef.current = undefined;
    }
    const beads = pendingRef.current;
    if (beads === 0) return;
    pendingRef.current = 0;
    if (mountedRef.current) setPending(0);
    countTasbih(beads);
  }, [countTasbih]);

  useEffect(() => {
    mountedRef.current = true;
    const onHide = () => flush();
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      mountedRef.current = false;
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onVisibility);
      flush();
    };
  }, [flush]);

  const nowDate = useNow(1000);
  const now = nowDate.getTime();
  const [session, setSession] = useState<SessionState>(EMPTY_SESSION);
  const today = todayKey();
  const goal = useMemo(() => goalFor(tasbih.history ?? {}, today, tasbih.target), [tasbih.history, today, tasbih.target]);
  const count = tasbih.count + pending;
  const goalProgress = Math.min(1, count / Math.max(1, goal.goal));
  const sessionLeft = remainingMs(session, now);
  const sessionOver = sessionFinished(session, now);
  const rounds = useMemo(() => Math.floor(count / tasbih.target), [count, tasbih.target]);
  const progress = useMemo(
    () => Math.min(1, (count % tasbih.target) / tasbih.target || (count > 0 ? 1 : 0)),
    [count, tasbih.target],
  );

  const tap = () => {
    pendingRef.current += 1;
    setPending(pendingRef.current);
    if (timerRef.current !== undefined) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(flush, 350);
    if (session.startedAt) setSession((current) => countSessionBead(current));
    if (navigator.vibrate && (count + 1) % tasbih.target === 0) navigator.vibrate(30);
  };

  // Resetting is starting over: beads that had not been written yet belong to
  // the count being thrown away, so they go with it.
  const reset = () => {
    if (timerRef.current !== undefined) {
      window.clearTimeout(timerRef.current);
      timerRef.current = undefined;
    }
    pendingRef.current = 0;
    setPending(0);
    resetTasbih();
  };

  const chooseSession = (minutes: SessionMinutes) => {
    setSession(minutes > 0 ? startSession(minutes, Date.now()) : EMPTY_SESSION);
  };

  return (
    <div className="fade-up space-y-3">
      <PageHeader
        to="/"
        title="السبحة"
        subtitle={tasbih.total > 0 ? `إجمالي النهارده ${toArabicDigits(tasbih.total)}` : 'ابدأ عدّاد النهارده'}
      />

      <Card className="text-center">
        {/*
          One tap target: the button is the whole circle, and the ring is drawn
          inside it. It used to be the other way round — a decorative SVG laid
          over a smaller button — and the SVG took the taps, so the counter never
          moved. The SVG is pointer-events-none and aria-hidden now, and the
          pressed feedback is on the circle the finger actually lands on.
        */}
        <button
          type="button"
          onClick={tap}
          aria-label="عدّ التسبيحة"
          className="relative mx-auto grid h-60 w-60 touch-manipulation select-none place-items-center rounded-full transition-transform active:scale-[0.97]"
        >
          <svg
            viewBox="0 0 120 120"
            aria-hidden
            focusable="false"
            className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
          >
            <circle cx="60" cy="60" r="54" fill="none" stroke="var(--line)" strokeWidth="6" />
            {progress > 0 && (
              <circle
                cx="60"
                cy="60"
                r="54"
                fill="none"
                stroke="var(--accent)"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={`${progress * 339} 339`}
                className="transition-[stroke-dasharray] duration-200"
              />
            )}
          </svg>
          <span className="pointer-events-none grid h-44 w-44 place-items-center rounded-full border border-line bg-surface-2 shadow-[var(--shadow-1)]">
            <span>
              <span
                className={
                  'num block font-bold leading-none text-accent ' +
                  (count === 0 ? 'text-[var(--text-xl)]' : 'text-[44px]')
                }
              >
                {count === 0 ? 'ابدأ' : toArabicDigits(count)}
              </span>
              <span className="num mt-1 block text-[var(--text-xs)] text-muted">
                من {toArabicDigits(tasbih.target)}
              </span>
            </span>
          </span>
        </button>

        <p className="mt-1 text-[var(--text-sm)] text-muted">
          {rounds > 0 ? `خلّصت ${toArabicDigits(rounds)} دورة · ` : ''}دوس في أي مكان في الدايرة
        </p>

        <div className="mt-2.5 rounded-[var(--radius-md)] border border-line bg-bg px-3 py-2.5">
          <div className="flex items-center justify-between">
            <p className="text-[var(--text-xs)] font-semibold">هدف النهارده</p>
            <p className="num text-[var(--text-sm)] text-accent">
              {toArabicDigits(count)} / {toArabicDigits(goal.goal)}
            </p>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line/60">
            <div className="h-full rounded-full bg-accent" style={{ width: `${Math.round(goalProgress * 100)}%` }} />
          </div>
          <p className="mt-1.5 text-[var(--text-2xs)] leading-relaxed text-muted">{goalNote(goal)}</p>
        </div>

        <div className="mt-4">
          <ChoiceGroup
            columns={4}
            label="الهدف"
            value={tasbih.target}
            options={TARGETS.map((target) => ({ id: target, label: toArabicDigits(target) }))}
            onChange={setTasbihTarget}
          />
        </div>

        <div className="mt-3 rounded-[var(--radius-md)] border border-line bg-bg px-3 py-2.5">
          <div className="flex items-center justify-between">
            <p className="text-[var(--text-xs)] font-semibold">جلسة</p>
            {session.startedAt > 0 && session.minutes > 0 && (
              <p className={'num text-[var(--text-sm)] ' + (sessionOver ? 'text-gold-ink' : 'text-accent')}>
                {sessionOver ? 'خلصت الجلسة' : formatSession(sessionLeft)}
              </p>
            )}
          </div>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {SESSION_LENGTHS.map((minutes) => (
              <button
                key={minutes}
                type="button"
                aria-pressed={session.minutes === minutes && session.startedAt > 0}
                onClick={() => chooseSession(minutes)}
                className={
                  'inline-flex min-h-[44px] items-center rounded-full border px-3 text-[var(--text-xs)] ' +
                  (session.minutes === minutes && session.startedAt > 0
                    ? 'border-accent bg-accent-soft font-semibold text-accent'
                    : 'border-line text-muted')
                }
              >
                {toArabicDigits(minutes)} د
              </button>
            ))}
            <button
              type="button"
              aria-pressed={session.startedAt > 0 && session.minutes === 0}
              onClick={() => chooseSession(0)}
              className={
                'inline-flex min-h-[44px] items-center rounded-full border px-3 text-[var(--text-xs)] ' +
                (session.startedAt > 0 && session.minutes === 0
                  ? 'border-accent bg-accent-soft font-semibold text-accent'
                  : 'border-line text-muted')
              }
            >
              بلا وقت
            </button>
          </div>
          {session.startedAt > 0 && (
            <div className="mt-2 flex items-center justify-between">
              <p className="text-[var(--text-2xs)] text-muted">
                في الجلسة: {toArabicDigits(session.beads)} تسبيحة
                {session.minutes > 0 ? ` · ${toArabicDigits(Math.round(sessionProgress(session, now) * 100))}٪` : ''}
              </p>
              <button type="button" onClick={() => setSession(EMPTY_SESSION)} className="inline-flex min-h-[44px] items-center text-[var(--text-xs)] text-muted underline">
                اقفل الجلسة
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={reset}
          className="mt-3 inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--radius-md)] border border-line px-4 text-[var(--text-sm)] text-muted active:bg-surface-2"
        >
          <Icon name="refresh" size={15} />
          ابدأ من جديد
        </button>
      </Card>

      <div>
        <SectionTitle>بعد الصلاة</SectionTitle>
        <Card className="text-[var(--text-sm)] leading-relaxed text-muted">
          <p className="mb-1 font-semibold text-ink">أذكار بعد الصلاة</p>
          <p>سبحان الله (٣٣) · الحمد لله (٣٣) · الله أكبر (٣٣) — اجمعهم في دورة واحدة باختيار ٩٩.</p>
        </Card>
      </div>
    </div>
  );
}
