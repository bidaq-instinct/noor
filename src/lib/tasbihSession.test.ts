import { describe, expect, it } from 'vitest';
import {
  EMPTY_SESSION,
  countSessionBead,
  formatSession,
  remainingMs,
  sessionFinished,
  sessionProgress,
  sessionMs,
  startSession,
} from './tasbihSession';

const T0 = Date.UTC(2026, 11, 26, 18, 0, 0);

describe('a tasbih session', () => {
  it('counts down and finishes', () => {
    const session = startSession(5, T0);
    expect(sessionMs(5)).toBe(300000);
    expect(remainingMs(session, T0)).toBe(300000);
    expect(remainingMs(session, T0 + 120000)).toBe(180000);
    expect(sessionFinished(session, T0 + 299999)).toBe(false);
    expect(sessionFinished(session, T0 + 300000)).toBe(true);
    expect(remainingMs(session, T0 + 400000)).toBe(0);
  });

  it('has no countdown when the session is open', () => {
    const session = startSession(0, T0);
    expect(remainingMs(session, T0 + 1000)).toBe(0);
    expect(sessionFinished(session, T0 + 999999)).toBe(false);
    expect(sessionProgress(session, T0 + 999999)).toBe(0);
  });

  it('reports progress from 0 to 1', () => {
    const session = startSession(10, T0);
    expect(sessionProgress(session, T0)).toBe(0);
    expect(sessionProgress(session, T0 + 300000)).toBe(0.5);
    expect(sessionProgress(session, T0 + 600000)).toBe(1);
    expect(sessionProgress(session, T0 + 900000)).toBe(1);
  });

  it('counts the beads inside the session', () => {
    let session = startSession(5, T0);
    session = countSessionBead(session);
    session = countSessionBead(session);
    expect(session.beads).toBe(2);
    expect(EMPTY_SESSION.beads).toBe(0);
  });

  it('formats the clock in Arabic-Indic digits', () => {
    expect(formatSession(272000)).toBe('٤:٣٢');
    expect(formatSession(0)).toBe('٠:٠٠');
  });
});
