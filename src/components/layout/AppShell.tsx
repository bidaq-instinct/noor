import { Suspense } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { TopBar } from './TopBar';
import { BottomNav } from './BottomNav';
import { LiveRegion } from '../ui/LiveRegion';
import { UpdateBar } from '../ui/UpdateBar';
import { ErrorBoundary } from '../ErrorBoundary';
import { ScrollToTop } from './ScrollToTop';

export function AppShell() {
  const { pathname } = useLocation();
  return (
    <div className="min-h-dvh overflow-x-clip bg-bg pb-[calc(78px+env(safe-area-inset-bottom))]">
      <TopBar />
      <main className="mx-auto w-full max-w-[600px] px-4 pt-4">
        {/*
          One broken screen must not take the app down (audit N-40): the shell
          and the bottom bar stay usable, and the boundary is keyed by the
          screen so moving to another one clears the error.
        */}
        <ErrorBoundary key={pathname}>
          <Suspense fallback={<p className="p-6 text-center text-[var(--text-sm)] text-muted">بنحمّل…</p>}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>
      <ScrollToTop />
      <BottomNav />
      <LiveRegion />
      <UpdateBar />
    </div>
  );
}
