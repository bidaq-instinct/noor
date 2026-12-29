import { useState } from 'react';
import { Icon } from '../../components/ui/Icon';
import { useSettings } from '../../app/store';
import { MAX_PROFILES } from '../../lib/profiles';
import { seedsBalanceNow, type TaskSeeds } from '../../lib/taskSeeds';
import { STRUCTURES, type GardenState } from '../../lib/garden';
import { toArabicDigits } from '../../lib/format';
import { useDialog } from '../../lib/useDialog';

/**
 * أفراد البيت: the sheet that switches between the people sharing this phone.
 *
 * Everything it does is local — a name, a switch, a rename, a delete. The data
 * each person keeps never leaves the device and never meets the other person's.
 */
export function ProfileSwitcher({ onClose }: { onClose: () => void }) {
  const profiles = useSettings((s) => s.profiles);
  const activeId = useSettings((s) => s.activeProfileId);
  const switchProfile = useSettings((s) => s.switchProfile);
  const addProfile = useSettings((s) => s.addProfile);
  const renameProfile = useSettings((s) => s.renameProfile);
  const removeProfile = useSettings((s) => s.removeProfile);
  const profileData = useSettings((s) => s.profileData);
  const taskSeeds = useSettings((s) => s.taskSeeds);
  const garden = useSettings((s) => s.garden);

  /**
   * بذور وحديقة: what one person has. The active person's numbers are the live
   * ones; everybody else's are read from the snapshot that waits for them, so
   * the line never shows one person's seeds under another person's name.
   */
  const seedsLine = (id: string): string => {
    const live = id === activeId;
    const seeds = (live ? taskSeeds : (profileData[id]?.taskSeeds as TaskSeeds | undefined)) ?? null;
    const theirGarden = (live ? garden : (profileData[id]?.garden as GardenState | undefined)) ?? null;
    if (!seeds) return 'لسه مفيش بذور';
    const balance = seedsBalanceNow(seeds, theirGarden ?? { built: [], decor: [] });
    const built = (theirGarden?.built ?? []).length;
    const structures = STRUCTURES.length;
    return `بذور ${toArabicDigits(balance)} · الحديقة ${toArabicDigits(built)}/${toArabicDigits(structures)}`;
  };

  const [name, setName] = useState('');
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [confirming, setConfirming] = useState<string | null>(null);
  const dialogRef = useDialog(onClose);

  const canAdd = profiles.length < MAX_PROFILES;
  const canRemove = profiles.length > 1;

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/45" onClick={onClose}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="أفراد البيت"
        onClick={(e) => e.stopPropagation()}
        className="safe-b w-full max-w-[560px] rounded-t-[var(--radius-xl)] border-t border-line bg-card p-4 shadow-[var(--shadow-2)]"
      >
        <div className="flex items-center justify-between">
          <p className="text-[var(--text-base)] font-bold">أفراد البيت</p>
          {/* a text control, like «اسم» beside it: an icon-only square read as a
              placeholder next to the sheet's other buttons, and the sheet closes
              on a tap outside anyway */}
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-[var(--radius-sm)] border border-line px-2.5 py-1.5 text-[var(--text-xs)] text-muted"
          >
            إغلاق
          </button>
        </div>
        <p className="mt-1 text-[var(--text-xs)] leading-relaxed text-muted">
          كل فرد له عاداته وصلواته وأيامه الذهبية، وكله على الجهاز. ولو حبيت تربط أهلك، ده في
          «بيتنا» بحساب اختياري — والسلسلة بس هي اللي بتتشارك.
        </p>

        <ul className="mt-3 space-y-1.5">
          {profiles.map((profile) => {
            const active = profile.id === activeId;
            return (
              <li
                key={profile.id}
                className={
                  'rounded-[var(--radius-md)] border px-3 py-2 ' +
                  (active ? 'border-accent bg-accent/10' : 'border-line')
                }
              >
                {renaming === profile.id ? (
                  <div className="flex items-center gap-2">
                    <input
                      value={renameValue}
                      autoFocus
                      aria-label="اسم الفرد"
                      onChange={(e) => setRenameValue(e.target.value)}
                      className="min-w-0 flex-1 rounded-[var(--radius-sm)] border border-line bg-bg px-2 py-1.5 text-[var(--text-sm)]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        renameProfile(profile.id, renameValue);
                        setRenaming(null);
                      }}
                      className="rounded-[var(--radius-sm)] bg-accent px-2.5 py-1.5 text-[var(--text-sm)] font-semibold text-white"
                    >
                      حفظ
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        switchProfile(profile.id);
                        onClose();
                      }}
                      className="min-w-0 flex-1 text-start"
                    >
                      <span className="block truncate text-[var(--text-sm)] font-semibold">{profile.name}</span>
                      <span className="mt-0.5 block text-[var(--text-2xs)] text-muted">
                        {seedsLine(profile.id)}
                      </span>
                      <span className="mt-0.5 block text-[var(--text-2xs)] text-muted">
                        {active ? 'الفرد الحالي' : 'دوس للتبديل'}
                      </span>
                    </button>
                    {active && <Icon name="check" size={15} className="shrink-0 text-accent" />}
                    <button
                      type="button"
                      aria-label={`غيّر اسم ${profile.name}`}
                      onClick={() => {
                        setRenaming(profile.id);
                        setRenameValue(profile.name);
                      }}
                      className="shrink-0 rounded-[var(--radius-sm)] border border-line px-2 py-1.5 text-[var(--text-xs)] text-muted"
                    >
                      اسم
                    </button>
                    {canRemove && (
                      <button
                        type="button"
                        aria-label={`امسح ${profile.name}`}
                        onClick={() => setConfirming(confirming === profile.id ? null : profile.id)}
                        className="grid h-11 w-11 shrink-0 place-items-center rounded-[var(--radius-sm)] border border-danger/50 text-danger"
                      >
                        <Icon name="trash" size={13} />
                      </button>
                    )}
                  </div>
                )}

                {confirming === profile.id && (
                  <div className="mt-2 flex items-center justify-between gap-2 border-t border-line pt-2">
                    <span className="text-[var(--text-xs)] text-muted">
                      هتمسح بيانات {profile.name} من الجهاز. مش هينفع نرجّعها.
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        removeProfile(profile.id);
                        setConfirming(null);
                      }}
                      className="shrink-0 rounded-[var(--radius-sm)] bg-danger px-2.5 py-1.5 text-[var(--text-xs)] font-semibold text-white"
                    >
                      امسح
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        {canAdd && (
          <div className="mt-3 flex items-center gap-2 border-t border-line pt-3">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' || !name.trim()) return;
                addProfile(name);
                setName('');
                onClose();
              }}
              placeholder="اسم فرد جديد، مثلاً: ماما"
              aria-label="اسم فرد جديد"
              className="min-w-0 flex-1 rounded-[var(--radius-md)] border border-line bg-bg px-3 py-2 text-[var(--text-sm)]"
            />
            <button
              type="button"
              aria-label="أضف فرد"
              onClick={() => {
                addProfile(name);
                setName('');
                onClose();
              }}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-[var(--radius-md)] bg-accent text-white"
            >
              <Icon name="plus" size={16} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
