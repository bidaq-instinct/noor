import { useEffect, useState, useSyncExternalStore } from 'react';
import { Card, SectionTitle } from '../../components/ui/Card';
import { Toggle } from '../../components/ui/Toggle';
import { useSettings } from '../../app/store';
import { PRAYER_LABELS } from '../../lib/prayer';
import { DhikrRemindersSection, PrayerWidgetCard } from './DhikrRemindersSection';
import { PrePrayerFastingSection } from './PrePrayerFastingSection';
import { resync } from '../../lib/resync';
import { DEFAULT_RAMADAN, IMSAK_MAX, IMSAK_MIN, normaliseRamadan } from '../../lib/ramadan';
import {
  BLOCKED_BY_PHONE,
  DEFAULT_KHATMA,
  daysOfCoverage,
  ensurePermission,
  exactAlarmState,
  getSyncStatusSnapshot,
  isNative,
  notificationPermission,
  openExactAlarmSettings,
  openNotificationSettings,
  sendTestNotification,
  subscribeSyncStatus,
  type ExactState,
  type NotifResult,
  type PhonePermission,
} from '../../lib/notifications';

const KEYS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;

export function NotificationsSection({ bare = false }: { bare?: boolean } = {}) {
  const notif = useSettings((s) => s.notif);
  const setNotif = useSettings((s) => s.setNotif);
  // a stored payload from before this setting existed has no khatma block
  const khatma = notif.khatma ?? DEFAULT_KHATMA;
  const ramadan = normaliseRamadan(notif.ramadan ?? DEFAULT_RAMADAN);
  const [status, setStatus] = useState<NotifResult | ''>('');
  const native = isNative();
  const sync = useSyncExternalStore(subscribeSyncStatus, getSyncStatusSnapshot);
  const [exact, setExact] = useState<ExactState>('unknown');
  const [perm, setPerm] = useState<PhonePermission>('unsupported');
  const [testMsg, setTestMsg] = useState('');

  useEffect(() => {
    if (!native) return;
    const refresh = () => {
      void exactAlarmState().then(setExact);
      void notificationPermission().then(setPerm);
    };
    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, [native]);

  /**
   * Coming back from the phone's notification screen with the permission now
   * allowed: the schedule the switch promises has to be written then, not left
   * for the next time the app happens to be opened.
   */
  useEffect(() => {
    if (native && perm === 'granted' && notif.enabled) void resync().catch(() => undefined);
  }, [native, perm, notif.enabled]);

  /**
   * The phone is refusing this app's notifications: the request came back denied
   * with no way to ask again, or it failed outright, or a saved "on" is sitting
   * over a phone that blocks it. The switch cannot fix any of those, so the screen
   * offers the one thing that can - the phone's own notification screen.
   */
  const blockedByPhone =
    native &&
    (status === 'denied' ||
      status === 'error' ||
      sync.lastSyncError === BLOCKED_BY_PHONE ||
      (perm === 'denied' && notif.enabled));

  const runTest = async () => {
    setTestMsg('');
    try {
      const r = await sendTestNotification(notif);
      setTestMsg(
        r.ok
          ? 'اتجدول إشعار تجريبي بعد ١٥ ثانية. اقفل الشاشة أو اخرج من التطبيق وانتظر.'
          : r.reason === 'denied'
            ? 'إذن الإشعارات مرفوض. فعّله من إعدادات الموبايل.'
            : 'الاختبار مش متاح هنا.',
      );
    } catch {
      setTestMsg('تعذّر جدولة الإشعار التجريبي.');
    }
  };

  const coverage = daysOfCoverage(sync);

  const toggleAll = async (enabled: boolean) => {
    if (!enabled) {
      setNotif({ enabled: false });
      setStatus('');
      return;
    }
    let result: NotifResult;
    try {
      result = await ensurePermission();
    } catch {
      // a thrown plugin call used to leave the switch dead with no message at all
      result = 'error';
    }
    setStatus(result);
    if (result === 'denied' || result === 'unsupported' || result === 'error') {
      void notificationPermission().then(setPerm);
      return;
    }
    // the phone answered granted: the read-only state has to agree, or the notice
    // would sit there claiming the app is blocked right after it was allowed
    setPerm('granted');
    setNotif({ enabled });
  };

  /**
   * A switch that cannot do anything says so instead of looking available.
   * On the web there is no notification channel at all, so the master switch and
   * everything under it are disabled with a reason, and the native app keeps
   * them exactly as they were.
   */
  const row = (label: string, on: boolean, onChange: (v: boolean) => void, disabled = false) => (
    <li>
      <label
        className={
          'flex min-h-[44px] items-center justify-between gap-3 px-3 ' +
          (disabled ? 'opacity-60' : 'cursor-pointer')
        }
      >
        <span className="text-[var(--text-sm)]">{label}</span>
        <Toggle on={on} onChange={onChange} label={label} disabled={disabled} />
      </label>
    </li>
  );

  return (
    <div>
      {!bare && <SectionTitle>الإشعارات والأذان</SectionTitle>}
      <Card className="space-y-3">
        {!native && (
          <p className="rounded-[var(--radius-md)] bg-gold/10 p-2.5 text-[var(--text-sm)] leading-relaxed text-muted">
            إشعارات الأذان بتشتغل في تطبيق الأندرويد (APK) بس. من المتصفح مفيش إشعارات خالص، عشان كده
            المفاتيح تحت مقفولة ومش هتوهمك إنها شغالة.
          </p>
        )}
        <ul className="divide-y divide-line rounded-[var(--radius-md)] border border-line">
          {row(
            'تفعيل إشعارات الصلاة والأذكار',
            // the switch shows the phone's answer too: a saved "on" over a phone
            // that blocks the app would be a switch lying about itself
            notif.enabled && !(native && perm === 'denied'),
            toggleAll,
            !native,
          )}
        </ul>
        {blockedByPhone && (
          <div className="space-y-1.5 rounded-[var(--radius-md)] bg-gold/10 p-2.5">
            <p className="text-[var(--text-sm)] leading-relaxed text-muted">
              {status === 'error'
                ? 'حصلت مشكلة وأنا بطلب إذن الإشعارات، فالمفتاح ده مش هيعرف يشتغل لوحده.'
                : 'الموبايل مش سامح لنور بالإشعارات.'}{' '}
              الموبايل بيسأل مرة واحدة بس، وبعدها مابيرضاش يفتح شاشة السؤال تاني، وشاومي كمان ليها مفتاح
              إشعارات لوحده للتطبيق. شغّلها من إعدادات الموبايل وارجع للتطبيق.
            </p>
            <button
              type="button"
              onClick={() => void openNotificationSettings()}
              className="w-full rounded-[var(--radius-md)] border border-accent px-3 py-2 text-[var(--text-sm)] text-accent"
            >
              افتح إعدادات إشعارات نور
            </button>
          </div>
        )}
        <ul className="divide-y divide-line rounded-[var(--radius-md)] border border-line">
          {row('صوت الأذان (نصر الدين طوبار)', notif.adhanSound, (v) => setNotif({ adhanSound: v }), !native || !notif.enabled)}
          {row('تذكيرات الأذكار', notif.adhkar, (v) => {
            setNotif({ adhkar: v });
            void resync();
          }, !native || !notif.enabled)}
          {row('تذكير ورد الختمة', khatma.enabled, (v) => {
            setNotif({ khatma: { ...khatma, enabled: v } });
            void resync();
          }, !native || !notif.enabled)}
          {khatma.enabled && (
            <li className="flex min-h-[44px] items-center justify-between gap-3 px-3">
              <span className="text-[var(--text-sm)]">وقت التذكير</span>
              <input
                type="time"
                aria-label="وقت تذكير ورد الختمة"
                disabled={!native}
                value={khatma.time}
                onChange={(e) => {
                  setNotif({ khatma: { ...khatma, time: e.target.value } });
                  void resync();
                }}
                className="rounded-[var(--radius-sm)] border border-line bg-card px-2 py-1.5 text-[var(--text-sm)]"
              />
            </li>
          )}
        </ul>
        {notif.adhkar && (
          <div className="space-y-2">
            <p className="text-[var(--text-sm)] text-muted">كل قسم من الأذكار بتذكيره لوحده:</p>
            <DhikrRemindersSection />
          </div>
        )}
        <ul className="divide-y divide-line rounded-[var(--radius-md)] border border-line">
          {row('تنبيه الإمساك (رمضان فقط)', ramadan.imsak, (v) => {
            setNotif({ ramadan: { ...ramadan, imsak: v } });
            void resync();
          })}
          {ramadan.imsak && (
            <li className="flex min-h-[44px] items-center justify-between gap-3 px-3">
              <span className="text-[var(--text-sm)]">قبل الفجر بـ</span>
              <span className="flex items-center gap-1.5">
                <input
                  type="number"
                  aria-label="دقايق الإمساك قبل الفجر"
                  min={IMSAK_MIN}
                  max={IMSAK_MAX}
                  value={ramadan.minutesBefore}
                  onChange={(e) => {
                    const value = Math.min(IMSAK_MAX, Math.max(IMSAK_MIN, Number(e.target.value) || IMSAK_MIN));
                    setNotif({ ramadan: { ...ramadan, minutesBefore: value } });
                    void resync();
                  }}
                  className="num w-16 rounded-[var(--radius-sm)] border border-line bg-card px-2 py-1 text-center"
                />
                <span className="text-[var(--text-xs)] text-muted">دقيقة</span>
              </span>
            </li>
          )}
          {KEYS.map((k) =>
            row(
              PRAYER_LABELS[k],
              notif.prayers[k],
              (v) => setNotif({ prayers: { ...notif.prayers, [k]: v } }),
              !native || !notif.enabled,
            ),
          )}
        </ul>
        <PrePrayerFastingSection />
        {native && notif.enabled && exact === 'denied' && (
          <div className="space-y-1.5 rounded-[var(--radius-md)] bg-gold/10 p-2.5">
            <p className="text-[var(--text-sm)] leading-relaxed text-muted">
              المنبّهات الدقيقة مش مسموحة، فالأذان ممكن يتأخر دقايق. الإشعارات متجدولة بدون دقة لحد ما تسمح.
            </p>
            <button
              type="button"
              onClick={() => void openExactAlarmSettings()}
              className="w-full rounded-[var(--radius-md)] border border-accent px-3 py-2 text-[var(--text-sm)] text-accent"
            >
              افتح إعدادات «المنبّهات والتذكيرات»
            </button>
          </div>
        )}
        {native && notif.enabled && exact === 'unknown' && (
          <p className="text-[var(--text-xs)] text-muted">مش قادر أتأكد من حالة المنبّهات الدقيقة على الجهاز ده.</p>
        )}
        {native && notif.enabled && (
          <div className="space-y-1 text-[var(--text-xs)] leading-relaxed text-muted">
            {sync.count > 0 ? (
              <p>
                متجدول {sync.count} إشعار، يكفي حوالي {coverage} يوم. افتح التطبيق مرة كل أسبوعين على الأقل
                عشان يتجدد الجدول.
              </p>
            ) : (
              <p>لسه ما اتجدولش أي إشعار.</p>
            )}
            {sync.count > 0 && coverage < 5 && (
              <p className="text-danger">الجدول قرّب يخلص. افتح التطبيق دلوقتي عشان يتجدد.</p>
            )}
            {sync.lastSyncError && sync.lastSyncError !== BLOCKED_BY_PHONE && (
              <p className="text-danger">آخر تحديث للجدول فشل. الجدول القديم لسه شغال. جرّب تفتح التطبيق تاني.</p>
            )}
          </div>
        )}
        {native && notif.enabled && (
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => void runTest()}
              className="w-full rounded-[var(--radius-md)] border border-line px-3 py-2 text-[var(--text-sm)]"
            >
              جرّب إشعار الآن (بعد ١٥ ثانية)
            </button>
            {testMsg && <p className="text-[var(--text-xs)] text-muted">{testMsg}</p>}
          </div>
        )}
        {native && <PrayerWidgetCard />}
        {native && (
          <div className="space-y-1 text-[var(--text-xs)] leading-relaxed text-muted">
            <p>لو الإشعارات ما وصلتش على موبايل شاومي (Redmi) جرّب الخطوات دي (الأسماء ممكن تختلف حسب إصدار MIUI/HyperOS):</p>
            <ol className="list-decimal space-y-0.5 pe-4 ps-1">
              <li>الإعدادات &gt; التطبيقات &gt; إدارة التطبيقات &gt; نور &gt; التشغيل التلقائي (Autostart): شغّله.</li>
              <li>نفس الصفحة &gt; توفير البطارية: «بدون قيود».</li>
              <li>الإشعارات &gt; نور: خلّي الأذان بأهمية عالية والصوت شغال.</li>
              <li>من شاشة التطبيقات الأخيرة: اقفل التطبيق (قفل) عشان ما يتشطبش.</li>
            </ol>
            <p>استخدم زر الاختبار بعد كل خطوة. ده مش ضمان إن الأذان هيشتغل، لازم تجربه بنفسك.</p>
          </div>
        )}
      </Card>
    </div>
  );
}

export { resync };
