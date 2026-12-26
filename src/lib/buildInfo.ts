/**
 * Which build is running. The commit is injected at build time (vite.config.ts),
 * so a page can say out loud which bundle it is — the server and the page can
 * disagree for a while, and until now nothing in the app could show it.
 */
declare const __BUILD_ID__: string;

export const BUILD_ID = typeof __BUILD_ID__ === 'string' && __BUILD_ID__ ? __BUILD_ID__ : 'dev';
