import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Icon } from '../ui/Icon';
import { useSettings } from '../../app/store';
import { ProfileSwitcher } from '../../features/profiles/ProfileSwitcher';
import { BOTTOM_NAV, HOME_ALL } from '../../lib/navigation';

const TITLES: Record<string, string> = {
  '/': 'مواقيت وأذكار ومصحف',
  '/quran': 'المصحف',
  '/adhkar': 'الأذكار',
  '/qibla': 'القبلة',
  '/settings': 'الإعدادات',
};

export function TopBar() {
  const { pathname } = useLocation();
  const toggleTheme = useSettings((s) => s.toggleTheme);
  const profiles = useSettings((s) => s.profiles);
  const activeProfileId = useSettings((s) => s.activeProfileId);
  const [switcher, setSwitcher] = useState(false);
  const activeName = profiles.find((p) => p.id === activeProfileId)?.name ?? 'أنا';
  const isDark = document.documentElement.dataset.theme === 'dark';
  /**
   * The line under نور names the screen the reader is on. It used to fall back
   * to «نور» itself, which put the app's own name under the app's own name on
   * every route that was not in the short list above. Now the fallback is the
   * route's own name from the navigation list, and an unknown route shows no
   * line at all instead of repeating the word نور.
   */
  const navLabel = [...HOME_ALL, ...BOTTOM_NAV].find((item) => item.to === pathname)?.label;
  const subtitle =
    pathname.startsWith('/quran/') || pathname.startsWith('/mushaf/')
      ? 'المصحف'
      : (TITLES[pathname] ?? navLabel ?? '');

  return (
    <>
    <header className="sticky top-0 z-20 rounded-b-[var(--radius-xl)] bg-gradient-to-b from-hero-from to-hero-to px-3 pb-3.5 min-[360px]:px-4 pt-[calc(10px+env(safe-area-inset-top))] text-white shadow-[var(--shadow-2)]">
      <div className="mx-auto flex w-full max-w-[600px] items-center justify-between gap-2 min-[360px]:gap-3">
        <Link to="/" className="tap flex min-w-0 flex-1 items-center gap-2.5 rounded-[var(--radius-md)]">
          <span className="grid h-9 w-9 place-items-center rounded-[var(--radius-md)] bg-white/15 text-[var(--text-base)] font-semibold">
            ن
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block text-[var(--text-md)] font-bold tracking-tight">نور</span>
            {/* The three pills keep their 44px targets and take about 172px of
                the bar. At 320 that leaves no room for a second line, so the
                subtitle is simply not drawn there; from 360 up it wraps rather
                than running underneath the pills, and at 390 it is one line. */}
            {subtitle && (
              <span className="hidden break-words text-balance text-[var(--text-xs)] font-normal leading-tight text-white/75 min-[360px]:block">
                {subtitle}
              </span>
            )}
          </span>
        </Link>
        <div className="flex shrink-0 gap-1.5 min-[360px]:gap-2">
          {/* وضع العيلة: whose data is on screen right now */}
          <button
            type="button"
            onClick={() => setSwitcher(true)}
            aria-label={`أفراد البيت — الحالي: ${activeName}`}
            className="tap flex h-11 max-w-[68px] items-center gap-1 rounded-full bg-white/12 px-2 min-[360px]:max-w-[104px] min-[360px]:px-3 text-[var(--text-sm)] font-semibold transition-colors active:bg-white/25"
          >
            <span className="truncate">{activeName}</span>
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="تبديل الوضع الليلي"
            className="tap grid h-11 w-11 place-items-center rounded-full bg-white/12 transition-colors active:bg-white/25"
          >
            <Icon name={isDark ? 'sun' : 'moon'} size={18} />
          </button>
          <Link
            to="/settings"
            aria-label="الإعدادات"
            className="tap grid h-11 w-11 place-items-center rounded-full bg-white/12 transition-colors active:bg-white/25"
          >
            <Icon name="settings" size={18} />
          </Link>
        </div>
      </div>
    </header>
    {/* outside the header: the sheet must not inherit the bar's white text or its stacking */}
    {switcher && <ProfileSwitcher onClose={() => setSwitcher(false)} />}
    </>
  );
}
