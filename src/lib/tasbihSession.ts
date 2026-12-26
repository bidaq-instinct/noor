/**
 * Tasbīḥ sessions: a timed sitting, or none at all.
 *
 * Plain timer arithmetic, kept pure so the page can render it and the tests can
 * pin it. Nothing here is stored: a session lives as long as the screen does.
 */
export const SESSION_LENGTHS = [5, 10, 20, 30] as const;
export type SessionMinutes = (typeof SESSION_LENGTHS)[number] | 0;
/** 0 means "بلا وقت": no countdown at all. */
export const SESSION_OPEN: SessionMinutes = 0;

export const sessionMs = (minutes: SessionMinutes): number => (minutes > 0 ? minutes * 60000 : 0);

export interface SessionState {
  minutes: SessionMinutes;
  /** epoch ms the session started, 0 before it starts */
  startedAt: number;
  /** beads counted inside this session */
  beads: number;
}

export const EMPTY_SESSION: SessionState = { minutes: SESSION_OPEN, startedAt: 0, beads: 0 };

/** Milliseconds left, or 0 for an open session or a finished one. */
export function remainingMs(session: SessionState, now: number): number {
  const total = sessionMs(session.minutes);
  if (!total || !session.startedAt) return 0;
  return Math.max(0, session.startedAt + total - now);
}

export function sessionFinished(session: SessionState, now: number): boolean {
  const total = sessionMs(session.minutes);
  if (!total || !session.startedAt) return false;
  return now >= session.startedAt + total;
}

/** 0..1 of the session that has elapsed. */
export function sessionProgress(session: SessionState, now: number): number {
  const total = sessionMs(session.minutes);
  if (!total || !session.startedAt) return 0;
  return Math.min(1, Math.max(0, (now - session.startedAt) / total));
}

const AR = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
const digits = (value: number | string) => String(value).replace(/[0-9]/g, (d) => AR[Number(d)]);

/** "٤:٣٢" in Arabic-Indic digits. */
export function formatSession(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${digits(minutes)}:${digits(String(seconds).padStart(2, '0'))}`;
}

export function startSession(minutes: SessionMinutes, now: number): SessionState {
  return { minutes, startedAt: now, beads: 0 };
}

export function countSessionBead(session: SessionState): SessionState {
  return { ...session, beads: session.beads + 1 };
}
