import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './App';
import { registerSW } from 'virtual:pwa-register';
import { installGlobalErrorLog } from './lib/errorLog';
import { BUILD_ID } from './lib/buildInfo';
import { requestUpdate, setUpdater } from './lib/swUpdate';
import './styles/index.css';
import { applyAccent } from './lib/accent';

applyAccent();

installGlobalErrorLog();

/** How often an open tab asks whether a newer build was published. */
const UPDATE_CHECK_MS = 45 * 60 * 1000;

/*
  prompt, not autoUpdate: a new build is fetched as soon as it exists, but the
  page only reloads onto it when nothing is in progress (swUpdate.ts decides).
  autoUpdate reloaded under the reader's hands, which on this app means mid-recitation.
*/
const updateSW = registerSW({
  immediate: true,
  onNeedRefresh() {
    requestUpdate();
  },
  onRegisteredSW(_swUrl, registration) {
    if (!registration) return;
    const check = () => {
      if (document.visibilityState !== 'visible') return;
      void registration.update().catch(() => {});
    };
    // an installed app can stay open for days: ask on the way back in, and on a timer
    document.addEventListener('visibilitychange', check);
    window.setInterval(check, UPDATE_CHECK_MS);
  },
});
setUpdater((reload) => updateSW(reload));

// which bundle this page is actually running, for anyone checking from outside
(window as unknown as { __NOOR_BUILD__?: string }).__NOOR_BUILD__ = BUILD_ID;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
);
