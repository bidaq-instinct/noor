import { lazy, useEffect } from 'react';
import { Route, Routes, useNavigate } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomePage } from './features/home/HomePage';
import { QuranPage } from './features/quran/QuranPage';
import { todayKey, useSettings } from './app/store';
import { resync } from './features/settings/NotificationsSection';
import { isNative } from './lib/notifications';
import { destPath, parseNotifDest } from './lib/notifDest';
import { pushPrayerWidget } from './lib/prayerWidget';
import { pushHabitWidget } from './lib/habitWidget';
import { HubPage } from './features/hub/HubPage';
import { FirstRun } from './features/onboarding/FirstRun';
import { NotFoundPage } from './features/notfound/NotFoundPage';

const MushafPage = lazy(() => import('./features/quran/MushafPage').then((m) => ({ default: m.MushafPage })));
const DownloadsPage = lazy(() => import('./features/downloads/DownloadsPage').then((m) => ({ default: m.DownloadsPage })));
const KhatmaPage = lazy(() => import('./features/khatma/KhatmaPage').then((m) => ({ default: m.KhatmaPage })));
const SurahPage = lazy(() => import('./features/quran/SurahPage').then((m) => ({ default: m.SurahPage })));
const BookmarksPage = lazy(() => import('./features/quran/BookmarksPage').then((m) => ({ default: m.BookmarksPage })));
const TasbihPage = lazy(() => import('./features/tasbih/TasbihPage').then((m) => ({ default: m.TasbihPage })));
const CalendarPage = lazy(() => import('./features/calendar/CalendarPage').then((m) => ({ default: m.CalendarPage })));
const AdhkarPage = lazy(() => import('./features/adhkar/AdhkarPage').then((m) => ({ default: m.AdhkarPage })));
const QiblaPage = lazy(() => import('./features/qibla/QiblaPage').then((m) => ({ default: m.QiblaPage })));
const SettingsPage = lazy(() => import('./features/settings/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const MonthTimesPage = lazy(() => import('./features/times/MonthTimesPage').then((m) => ({ default: m.MonthTimesPage })));
const StatsPage = lazy(() => import('./features/stats/StatsPage').then((m) => ({ default: m.StatsPage })));
const FamilyPage = lazy(() => import('./features/family/FamilyPage').then((m) => ({ default: m.FamilyPage })));
const FamilyAccountPage = lazy(() =>
  import('./features/family/AccountPage').then((m) => ({ default: m.AccountPage })),
);
const FamilyCodePage = lazy(() => import('./features/family/CodePage').then((m) => ({ default: m.CodePage })));
const FamilySignUpPage = lazy(() =>
  import('./features/family/EmailAuth').then((m) => ({ default: m.SignUpPage })),
);
const FamilySignInPage = lazy(() =>
  import('./features/family/EmailAuth').then((m) => ({ default: m.SignInPage })),
);
const FamilyVerifyPage = lazy(() =>
  import('./features/family/EmailAuth').then((m) => ({ default: m.VerifyPage })),
);
const FamilyResetPage = lazy(() =>
  import('./features/family/EmailAuth').then((m) => ({ default: m.ResetPage })),
);
const FamilyAddPage = lazy(() =>
  import('./features/family/AddPersonPage').then((m) => ({ default: m.AddPersonPage })),
);
const FamilyPersonPage = lazy(() =>
  import('./features/family/PersonPage').then((m) => ({ default: m.PersonPage })),
);
const FamilyRequestPage = lazy(() =>
  import('./features/family/RequestPage').then((m) => ({ default: m.RequestPage })),
);
const HabitsPage = lazy(() => import('./features/habits/HabitsPage').then((m) => ({ default: m.HabitsPage })));
const GoldenDayPage = lazy(() => import('./features/habits/GoldenDayPage').then((m) => ({ default: m.GoldenDayPage })));
const TasksPage = lazy(() => import('./features/tasks/TasksPage').then((m) => ({ default: m.TasksPage })));
const RewardsPathPage = lazy(() => import('./features/tasks/TasksPage').then((m) => ({ default: m.RewardsPathPage })));
const AnalysisPage = lazy(() => import('./features/analysis/AnalysisPage').then((m) => ({ default: m.AnalysisPage })));
const TawbaPage = lazy(() => import('./features/tawba/TawbaPage').then((m) => ({ default: m.TawbaPage })));
const DuaPage = lazy(() => import('./features/dua/DuaPage').then((m) => ({ default: m.DuaPage })));
const GardenPage = lazy(() => import('./features/garden/GardenPage').then((m) => ({ default: m.GardenPage })));
const SalihPage = lazy(() => import('./features/salih/SalihPage').then((m) => ({ default: m.SalihPage })));
const MosquesPage = lazy(() => import('./features/mosques/MosquesPage').then((m) => ({ default: m.MosquesPage })));
const HifzPage = lazy(() => import('./features/hifz/HifzPage').then((m) => ({ default: m.HifzPage })));
const AsmasPage = lazy(() => import('./features/asmas/AsmasPage').then((m) => ({ default: m.AsmasPage })));

function useTheme() {
  const theme = useSettings((s) => s.theme);
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const resolved = theme === 'auto' ? (media.matches ? 'dark' : 'light') : theme;
      document.documentElement.dataset.theme = resolved;
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', resolved === 'dark' ? '#12433d' : '#0f766e');
    };
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [theme]);
}

function useNotificationSync() {
  const city = useSettings((s) => s.city);
  const method = useSettings((s) => s.method);
  const madhab = useSettings((s) => s.madhab);
  const adjustments = useSettings((s) => s.adjustments);
  const hijriOffset = useSettings((s) => s.hijriOffset);
  const notif = useSettings((s) => s.notif);
  const habits = useSettings((s) => s.habits);
  const habitLog = useSettings((s) => s.habitLog);
  const prayerLog = useSettings((s) => s.prayerLog);
  useEffect(() => {
    resync().catch(() => undefined);
    // keep the home-screen widget fed with the same locally computed times
    pushPrayerWidget(city, { method, madhab, adjustments }).catch(() => undefined);
    pushHabitWidget(habits, habitLog, prayerLog, todayKey()).catch(() => undefined);
  }, [city, method, madhab, adjustments, hijriOffset, notif, habits, habitLog, prayerLog]);
  // Re-plan when the app comes back to the foreground (extends the 30-day window and picks up a
  // changed exact-alarm permission). Unchanged items are skipped inside the sync.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      resync().catch(() => undefined);
      pushPrayerWidget(city, { method, madhab, adjustments }).catch(() => undefined);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [city, method, madhab, adjustments]);
}

/**
 * A tap on a notification opens the screen it is about.
 *
 * The destination rides in the notification's `extra` (lib/notifDest.ts). The
 * plugin hands the tap over through `localNotificationActionPerformed`, and it
 * keeps the event until a listener is attached, so this also covers the cold
 * start where the tap is what launched the app. A notification from an older
 * build, or one with no `extra` at all, opens the home screen.
 */
function useNotificationDeepLink() {
  const navigate = useNavigate();
  useEffect(() => {
    if (!isNative()) return;
    let cancelled = false;
    let detach: (() => void) | undefined;
    void (async () => {
      try {
        const { LocalNotifications } = await import('@capacitor/local-notifications');
        const handle = await LocalNotifications.addListener('localNotificationActionPerformed', (action) => {
          navigate(destPath(parseNotifDest(action.notification?.extra)));
        });
        if (cancelled) void handle.remove();
        else detach = () => void handle.remove();
      } catch {
        // no plugin on this platform (web build): there are no notifications to tap
      }
    })();
    return () => {
      cancelled = true;
      detach?.();
    };
  }, [navigate]);
}

export default function App() {
  useTheme();
  useNotificationSync();
  useNotificationDeepLink();
  const onboarded = useSettings((s) => s.onboarded);
  return (
    <ErrorBoundary>
      {!onboarded ? (
        <FirstRun />
      ) : (
      <Routes>
      <Route element={<AppShell />}>
        <Route index element={<HomePage />} />
        <Route path="hub/:hub" element={<HubPage />} />
        <Route path="quran" element={<QuranPage />} />
        <Route path="quran/:surah" element={<SurahPage />} />
        <Route path="mushaf/:page" element={<MushafPage />} />
        <Route path="downloads" element={<DownloadsPage />} />
        <Route path="khatma" element={<KhatmaPage />} />
        <Route path="bookmarks" element={<BookmarksPage />} />
        <Route path="adhkar" element={<AdhkarPage />} />
        <Route path="qibla" element={<QiblaPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="times" element={<MonthTimesPage />} />
        <Route path="tasbih" element={<TasbihPage />} />
        <Route path="calendar" element={<CalendarPage />} />
        <Route path="habits" element={<HabitsPage />} />
        <Route path="golden" element={<GoldenDayPage />} />
        <Route path="tasks" element={<TasksPage />} />
        <Route path="path" element={<RewardsPathPage />} />
        <Route path="analysis" element={<AnalysisPage />} />
        <Route path="tawba" element={<TawbaPage />} />
        <Route path="dua" element={<DuaPage />} />
        <Route path="oasis" element={<GardenPage />} />
        <Route path="salih" element={<SalihPage />} />
        <Route path="mosques" element={<MosquesPage />} />
        <Route path="stats" element={<StatsPage />} />
        <Route path="family" element={<FamilyPage />} />
        <Route path="family/account" element={<FamilyAccountPage />} />
        <Route path="family/signup" element={<FamilySignUpPage />} />
        <Route path="family/signin" element={<FamilySignInPage />} />
        <Route path="family/verify" element={<FamilyVerifyPage />} />
        <Route path="family/reset" element={<FamilyResetPage />} />
        <Route path="family/code" element={<FamilyCodePage />} />
        <Route path="family/add" element={<FamilyAddPage />} />
        <Route path="family/person/:id" element={<FamilyPersonPage />} />
        <Route path="family/request/:id" element={<FamilyRequestPage />} />
        <Route path="hifz" element={<HifzPage />} />
        <Route path="asmas" element={<AsmasPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
      </Routes>
      )}
    </ErrorBoundary>
  );
}
