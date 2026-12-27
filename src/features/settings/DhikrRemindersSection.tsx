import { useState } from 'react';
import { useSettings } from '../../app/store';
import { toArabicDigits } from '../../lib/format';
import {
  ANCHOR_LABELS,
  ANCHOR_OPTIONS,
  DHIKR_REMINDER_ORDER,
  DHIKR_REMINDERS,
  describeReminder,
  normaliseDhikrReminders,
  type DhikrAnchor,
  type DhikrReminder,
  type DhikrReminderId,
} from '../../lib/dhikrReminders';
import { resync } from '../../lib/resync';
import { pushPrayerWidget, widgetSupported } from '../../lib/prayerWidget';
import { Toggle } from '../../components/ui/Toggle';
import { isNative } from '../../lib/notifications';

/**
 * One row per dhikr section: its own switch, its own time. Everything is
 * persisted in the store and re-planned on the device, so it works with no
 * network at all.
 */
export function DhikrRemindersSection() {
  const notif = useSettings((s) => s.notif);
  const setNotif = useSettings((s) => s.setNotif);
  const reminders = normaliseDhikrReminders(notif.dhikrReminders);
  /** a browser cannot deliver these: the switches stay visible but say so */
  const locked = !isNative();

  const update = (id: DhikrReminderId, patch: Partial<DhikrReminder>) => {
    setNotif({ dhikrReminders: { ...reminders, [id]: { ...reminders[id], ...patch } } });
    void resync().catch(() => undefined);
  };

  return (
    <div className="space-y-2">
      {locked && (
        <p className="rounded-[var(--radius-md)] bg-gold/10 p-2.5 text-[var(--text-xs)] leading-relaxed text-muted">
          تذكيرات الأذكار بتتبعت من تطبيق الأندرويد بس. اختياراتك هنا محفوظة زي ما هي، والمفاتيح
          مقفولة عشان متوهمكش إنها شغالة في المتصفح.
        </p>
      )}
      <ul className="divide-y divide-line rounded-[var(--radius-md)] border border-line">
      {DHIKR_REMINDER_ORDER.map((id) => {
        const meta = DHIKR_REMINDERS[id];
        const reminder = reminders[id];
        return (
          <li key={id} className="px-3 py-2">
            <label
              className={
                'flex min-h-[44px] items-center justify-between gap-3 ' + (locked ? 'opacity-70' : 'cursor-pointer')
              }
            >
              <span className="flex flex-col">
                <span className="text-[var(--text-sm)]">{meta.short}</span>
                <span className="text-[var(--text-xs)] text-muted">{describeReminder(reminder, toArabicDigits)}</span>
              </span>
              <Toggle
                on={reminder.enabled}
                label={meta.short}
                disabled={locked}
                onChange={(enabled) => update(id, { enabled })}
              />
            </label>
            {reminder.enabled && (
              <div className="flex flex-wrap items-center gap-2 pb-1 ps-0">
                <select
                  aria-label={`وقت تذكير ${meta.short}`}
                  disabled={locked}
                  value={reminder.anchor}
                  onChange={(e) => update(id, { anchor: e.target.value as DhikrAnchor })}
                  className="min-h-[44px] rounded-[var(--radius-sm)] border border-line bg-bg px-2 text-[var(--text-sm)] disabled:opacity-50"
                >
                  {ANCHOR_OPTIONS.map((anchor) => (
                    <option key={anchor} value={anchor}>
                      {anchor === 'clock' ? 'وقت ثابت' : ANCHOR_LABELS[anchor]}
                    </option>
                  ))}
                </select>
                {reminder.anchor === 'clock' ? (
                  <input
                    type="time"
                    aria-label={`ساعة تذكير ${meta.short}`}
                    disabled={locked}
                    value={reminder.time}
                    onChange={(e) => update(id, { time: e.target.value })}
                    className="min-h-[44px] rounded-[var(--radius-sm)] border border-line bg-bg px-2 py-1.5 text-[var(--text-sm)] disabled:opacity-50"
                  />
                ) : (
                  <label className="flex items-center gap-1.5 text-[var(--text-xs)] text-muted">
                    {reminder.offset < 0 ? 'قبل' : 'بعد'} بـ
                    <input
                      type="number"
                      min={0}
                      max={180}
                      step={5}
                      disabled={locked}
                      aria-label={`دقايق تذكير ${meta.short}`}
                      value={Math.abs(reminder.offset)}
                      onChange={(e) => {
                        const value = Math.abs(Math.round(Number(e.target.value) || 0));
                        update(id, { offset: reminder.offset < 0 ? -value : value });
                      }}
                      className="num w-16 rounded-[var(--radius-sm)] border border-line bg-bg px-2 py-1 text-center disabled:opacity-50"
                    />
                    دقيقة
                  </label>
                )}
              </div>
            )}
          </li>
        );
      })}
      </ul>
    </div>
  );
}

/** The home-screen widget card: what it shows and a way to refresh it by hand. */
export function PrayerWidgetCard() {
  const city = useSettings((s) => s.city);
  const method = useSettings((s) => s.method);
  const madhab = useSettings((s) => s.madhab);
  const adjustments = useSettings((s) => s.adjustments);
  const [note, setNote] = useState('');

  const refresh = async () => {
    const result = await pushPrayerWidget(city, { method, madhab, adjustments });
    setNote(
      result === 'updated'
        ? 'اتحدّث الويدجت بالصلوات الجاية'
        : result === 'unsupported'
          ? 'الويدجت بيشتغل في تطبيق الأندرويد بس.'
          : 'مش قادر أحدّث الويدجت.',
    );
  };

  return (
    <div className="space-y-2 rounded-[var(--radius-md)] border border-line p-3">
      <p className="text-[var(--text-sm)] font-semibold">ويدجت الصلاة على الشاشة الرئيسية</p>
      <p className="text-[var(--text-xs)] leading-relaxed text-muted">
        الصلاة الجاية ووقتها والعدّ التنازلي، من غير إنترنت. ضيفه من شاشة الموبايل: دوس مطوّل على
        الشاشة ← الودجات ← نور.
      </p>
      <button
        type="button"
        onClick={() => void refresh()}
        className="w-full rounded-[var(--radius-md)] border border-line px-3 py-2 text-[var(--text-sm)]"
      >
        {widgetSupported() ? 'حدّث الويدجت دلوقتي' : 'الويدجت في تطبيق الأندرويد فقط'}
      </button>
      {note && <p className="text-[var(--text-xs)] text-muted">{note}</p>}
    </div>
  );
}
