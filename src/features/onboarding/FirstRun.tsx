import { useState, type ReactNode } from 'react';
import { Icon } from '../../components/ui/Icon';
import { useSettings } from '../../app/store';
import { METHODS } from '../../lib/prayer';
import { ensurePermission, openNotificationSettings, sendTestNotification } from '../../lib/notifications';
import { FIRST_RUN_STEPS, STEP_TITLES, nextStep, stepNumber, type FirstRunStep } from '../../lib/onboarding';
import {
  EMPTY_ANSWERS,
  FOCUS_OPTIONS,
  QURAN_OPTIONS,
  TIME_OPTIONS,
  buildHabitPlan,
  planCountLabel,
  reminderFor,
  toggleFocus,
  type PlanAnswers,
} from '../../lib/habitPlan';
import { reminderLabel } from '../../lib/habitReminders';
import { toArabicDigits } from '../../lib/format';
import { CityPicker } from '../location/CityPicker';

/**
 * Four optional steps, no welcome carousel: the user can pick a city, see which
 * calculation the times use, turn on prayer notifications, and answer three
 * questions that turn into a starter habit plan. Every step can be skipped, and
 * nothing here gates the Quran or the adhkar.
 */
export function FirstRun() {
  const city = useSettings((s) => s.city);
  const method = useSettings((s) => s.method);
  const notif = useSettings((s) => s.notif);
  const setOnboarded = useSettings((s) => s.setOnboarded);
  const applyHabitPlan = useSettings((s) => s.applyHabitPlan);
  const setHabitReminderOn = useSettings((s) => s.setHabitReminderOn);
  const [step, setStep] = useState<FirstRunStep>('city');
  const [answers, setAnswers] = useState<PlanAnswers>(EMPTY_ANSWERS);
  /** the city the first run opened with: nothing is assumed until the reader says so */
  const [openingCity] = useState(() => city);
  const [cityConfirmed, setCityConfirmed] = useState(false);
  const [remindOn, setRemindOn] = useState(true);
  const [picker, setPicker] = useState(false);
  const [notifMsg, setNotifMsg] = useState('');
  /** the phone refused, or could not be asked: only its own screen can fix that */
  const [needSettings, setNeedSettings] = useState(false);
  const [busy, setBusy] = useState(false);

  /**
   * The prayer times are the one thing this app cannot guess: the city has to be
   * the reader's own. Opening on Cairo is fine as a suggestion, but the step is
   * not done until they either confirm it or pick another one — otherwise a
   * fresh install silently prays on Cairo's times.
   */
  const cityChosen =
    cityConfirmed || city.name !== openingCity.name || city.lat !== openingCity.lat;
  const plan = buildHabitPlan(answers);
  const planReminder = reminderFor(answers.time);

  const finish = () => setOnboarded(true);

  /**
   * The plan is written once, on the way out of the last step: the habits land
   * in the tracker with their reminder times, and the reminder switch only goes
   * on when the phone actually grants the permission.
   */
  const finishPlan = async () => {
    if (plan.length) applyHabitPlan(plan);
    if (plan.length && planReminder && remindOn) {
      const res = await ensurePermission();
      if (res === 'ok') setHabitReminderOn(true);
    }
    finish();
  };

  const goNext = () => {
    const n = nextStep(step);
    if (n === 'done') void finishPlan();
    else setStep(n);
  };

  const methodName = METHODS.find((m) => m.id === method)?.name ?? METHODS[0].name;

  const enableNotif = async () => {
    setBusy(true);
    setNotifMsg('');
    setNeedSettings(false);
    try {
      const res = await ensurePermission();
      if (res === 'unsupported') {
        setNotifMsg('المتصفح ده مش بيدعم إشعارات النظام. على أندرويد بيشتغل.');
      } else if (res === 'denied' || res === 'error') {
        setNotifMsg(
          res === 'error'
            ? 'حصلت مشكلة وأنا بطلب الإذن. جرّبه من إعدادات الموبايل.'
            : 'الموبايل مافتحش إذن الإشعارات. بعد أول رفض مابيسألش تاني، فشغّلها من إعداداته.',
        );
        setNeedSettings(true);
      } else {
        const test = await sendTestNotification(notif);
        setNotifMsg(
          test.ok
            ? 'تمام، هتوصلك تجربة بعد ١٥ ثانية. لو ما وصلتش، شوف خطوات شاومي في الإعدادات.'
            : 'الإذن اتفتح بس التجربة ما اتبعتتش. جرّب تاني من الإعدادات.',
        );
      }
    } catch {
      setNotifMsg('حصلت مشكلة. تقدر تجرب تاني من الإعدادات.');
    }
    setBusy(false);
  };

  return (
    <div className="safe-p mx-auto flex min-h-dvh w-full max-w-[560px] flex-col px-4 py-5">
      {/* the mark, once, so the first screen says what app this is */}
      <div className="mb-4 flex items-center gap-2.5">
        <img
          src={`${import.meta.env.BASE_URL}icons/icon-192.png`}
          alt=""
          width={40}
          height={40}
          className="h-10 w-10 shrink-0 rounded-[var(--radius-md)]"
        />
        <div className="min-w-0">
          <p className="text-[var(--text-base)] font-bold leading-tight">نور</p>
          <p className="text-[var(--text-xs)] text-muted">مواقيت وأذكار ومصحف</p>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <p className="text-[var(--text-xs)] text-muted">
          خطوة {toArabicDigits(stepNumber(step))} من {toArabicDigits(FIRST_RUN_STEPS.length)}
        </p>
        <button
          type="button"
          onClick={finish}
          className="inline-flex min-h-[44px] items-center px-1 text-[var(--text-sm)] text-muted"
        >
          تخطي الآن
        </button>
      </div>

      <h1 className="mt-1 text-[var(--text-lg)] font-bold">{STEP_TITLES[step]}</h1>

      {step === 'city' && (
        <div className="mt-3 space-y-3">
          <p className="text-[var(--text-sm)] leading-relaxed text-muted">
            المواقيت بتتحسب من إحداثيات مدينتك على جهازك، مفيش نت مطلوب للحساب. اختارها الأول عشان
            المواقيت تطلع صح من أول يوم.
          </p>

          {cityChosen ? (
            <>
              <div className="flex min-h-[56px] w-full items-center gap-2.5 rounded-[var(--radius-lg)] border border-accent/50 bg-accent/5 px-4 shadow-[var(--shadow-1)]">
                <Icon name="pin" size={18} className="shrink-0 text-accent" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[var(--text-base)] font-semibold">{city.name}</span>
                  <span className="num block text-[var(--text-xs)] text-muted">
                    {toArabicDigits(city.lat.toFixed(2))} · {toArabicDigits(city.lng.toFixed(2))}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setPicker(true)}
                  className="shrink-0 text-[var(--text-sm)] text-accent"
                >
                  غيّر المدينة
                </button>
              </div>
              <p className="text-[var(--text-xs)] text-muted">المواقيت هتتحسب لـ{city.name}. تقدر تغيّرها في أي وقت.</p>
            </>
          ) : (
            <>
              <div className="rounded-[var(--radius-lg)] border border-line bg-card px-4 py-3 shadow-[var(--shadow-1)]">
                <p className="text-[var(--text-sm)] font-semibold">إنت في {city.name}؟</p>
                <p className="mt-0.5 text-[var(--text-xs)] leading-relaxed text-muted">
                  دي المدينة اللي هنحسب بيها المواقيت لحد ما تقول غير كده.
                </p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCityConfirmed(true)}
                    className="min-h-[44px] rounded-[var(--radius-md)] bg-accent px-4 text-[var(--text-sm)] font-semibold text-white"
                  >
                    أيوه، أنا في {city.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPicker(true)}
                    className="min-h-[44px] rounded-[var(--radius-md)] border border-line px-4 text-[var(--text-sm)] text-accent"
                  >
                    اختار مدينة تانية
                  </button>
                </div>
              </div>
              <p className="text-[var(--text-xs)] leading-relaxed text-muted">
                مش عارف إحداثياتك؟ دوس «اختار مدينة تانية» واختار من القايمة أو استخدم موقعك.
              </p>
            </>
          )}
        </div>
      )}

      {step === 'method' && (
        <div className="mt-3 space-y-3">
          <p className="text-[var(--text-sm)] leading-relaxed text-muted">
            المواقيت اللي هتشوفها محسوبة بـ«{methodName}»، وهي الطريقة المعتمدة في مصر.
          </p>
          <div className="rounded-[var(--radius-lg)] border border-line bg-card p-3.5 text-[var(--text-sm)] leading-relaxed text-muted shadow-[var(--shadow-1)]">
            تقدر تغيّرها في أي وقت من الإعدادات، ومعاها تعديل دقايق لكل صلاة لو مواقيت مسجدك بتختلف.
          </div>
        </div>
      )}

      {step === 'notif' && (
        <div className="mt-3 space-y-3">
          <p className="text-[var(--text-sm)] leading-relaxed text-muted">
            لو شغّلت التنبيهات، هيوصلك تنبيه عند دخول وقت كل صلاة (بصوت أذان طوبار لو حبيت)، وتذكير
            بأذكار الصباح والمساء. الإذن بيتطلب بس لما تدوس الزرار، ومش بيتفتح إعداد المنبهات الدقيقة
            لوحده.
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => void enableNotif()}
            className="min-h-[48px] w-full rounded-[var(--radius-md)] bg-accent px-4 text-[var(--text-base)] font-semibold text-white disabled:opacity-60"
          >
            {busy ? 'بنجهّز…' : 'شغّل التنبيهات وجرّبها'}
          </button>
          {notifMsg && <p className="text-[var(--text-sm)] text-muted">{notifMsg}</p>}
          {needSettings && (
            <button
              type="button"
              onClick={() => void openNotificationSettings()}
              className="min-h-[44px] w-full rounded-[var(--radius-md)] border border-accent px-3 text-[var(--text-sm)] text-accent"
            >
              افتح إعدادات إشعارات نور
            </button>
          )}
          <p className="text-[var(--text-xs)] text-muted">
            مش دلوقتي؟ عادي — القرآن والأذكار شغالين من غير أي إذن.
          </p>
        </div>
      )}

      {step === 'plan' && (
        <div className="mt-3 space-y-3.5">
          <p className="text-[var(--text-sm)] leading-relaxed text-muted">
            تلات أسئلة صغيرة، وهنجهّزلك عادات تبدأ بيها من بكرة. تقدر تغيّرها أو تمسحها في أي وقت من
            صفحة العادات.
          </p>

          <div>
            <p className="text-[var(--text-sm)] font-semibold">قرآن كل يوم؟</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {QURAN_OPTIONS.map((option) => (
                <Chip
                  key={option.id}
                  selected={answers.quran === option.id}
                  onClick={() => setAnswers((a) => ({ ...a, quran: option.id }))}
                >
                  {option.label}
                </Chip>
              ))}
            </div>
          </div>

          <div>
            <p className="text-[var(--text-sm)] font-semibold">
              إيه كمان عايز تبنيه؟{' '}
              <span className="text-[var(--text-xs)] font-normal text-muted">(تقدر تختار أكتر من واحدة)</span>
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {FOCUS_OPTIONS.map((option) => (
                <Chip
                  key={option.id}
                  selected={answers.focus.includes(option.id)}
                  onClick={() => setAnswers((a) => ({ ...a, focus: toggleFocus(a.focus, option.id) }))}
                >
                  {option.label}
                </Chip>
              ))}
            </div>
          </div>

          <div>
            <p className="text-[var(--text-sm)] font-semibold">إمتى تحب التذكير؟</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {TIME_OPTIONS.map((option) => (
                <Chip
                  key={option.id}
                  selected={answers.time === option.id}
                  onClick={() => setAnswers((a) => ({ ...a, time: option.id }))}
                >
                  {option.label}
                </Chip>
              ))}
            </div>
          </div>

          <div className="rounded-[var(--radius-lg)] border border-line bg-card p-3.5 shadow-[var(--shadow-1)]">
            <p className="text-[var(--text-sm)] font-semibold">{planCountLabel(plan.length)} في خطتك</p>
            {plan.length ? (
              <ul className="mt-1.5 space-y-1">
                {plan.map((habit) => (
                  <li key={habit.name} className="flex items-center justify-between gap-2">
                    <span className="min-w-0 flex-1 break-words text-start text-[var(--text-sm)] text-muted">{habit.name}</span>
                    {habit.reminder && (
                      <span className="num shrink-0 text-[var(--text-xs)] text-muted">
                        {reminderLabel(habit.reminder)}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-[var(--text-xs)] leading-relaxed text-muted">
                مفيش حاجة مختارة — عادي، تقدر تبدأ بعادة واحدة من صفحة العادات وقت ما تحب.
              </p>
            )}

            {plan.length > 0 && planReminder && (
              <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-line pt-2.5">
                <div className="min-w-0">
                  <p className="text-[var(--text-sm)] font-semibold">شغّل تذكير العادات</p>
                  <p className="mt-0.5 text-[var(--text-2xs)] text-muted">
                    إشعار يومي في الوقت اللي اخترته، من غير إنترنت
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={remindOn}
                  aria-label="شغّل تذكير العادات"
                  onClick={() => setRemindOn((on) => !on)}
                  className={
                    'relative h-6 w-11 shrink-0 rounded-full border transition-colors ' +
                    (remindOn ? 'border-accent bg-accent' : 'border-line bg-surface-2')
                  }
                >
                  <span
                    className={
                      'absolute top-0.5 h-[18px] w-[18px] rounded-full bg-white transition-all ' +
                      (remindOn ? 'start-0.5' : 'end-0.5')
                    }
                  />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="mt-auto space-y-2 pt-5">
        <button
          type="button"
          onClick={goNext}
          disabled={step === 'city' && !cityChosen}
          className="min-h-[50px] w-full rounded-[var(--radius-md)] bg-accent px-4 text-[var(--text-base)] font-semibold text-white active:opacity-90 disabled:opacity-50"
        >
          {nextStep(step) === 'done' ? 'ابدأ' : 'التالي'}
        </button>
        {step === 'city' && !cityChosen && (
          <p className="text-center text-[var(--text-xs)] text-muted">قول لنا مدينتك الأول، أو تخطى الخطوات كلها من فوق.</p>
        )}
      </div>

      {picker && <CityPicker onClose={() => setPicker(false)} />}
    </div>
  );
}

function Chip({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={
        'min-h-[44px] rounded-full border px-3 text-[var(--text-sm)] ' +
        (selected
          ? 'border-accent bg-accent/10 font-semibold text-accent'
          : 'border-line text-muted active:bg-surface-2')
      }
    >
      {children}
    </button>
  );
}
