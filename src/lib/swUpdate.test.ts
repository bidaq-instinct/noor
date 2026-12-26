// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  applyPendingUpdate,
  isBusyNow,
  isPending,
  requestUpdate,
  setUpdater,
  subscribePending,
} from './swUpdate';

/** A navigator stand-in: jsdom has no Media Session API. */
function nav(playbackState?: MediaSessionPlaybackState): Navigator {
  return { mediaSession: playbackState ? { playbackState } : undefined } as unknown as Navigator;
}

afterEach(() => {
  document.body.innerHTML = '';
  window.location.hash = '';
  setUpdater(() => Promise.resolve());
});

describe('isBusyNow', () => {
  it('is quiet on an untouched page', () => {
    expect(isBusyNow(document, nav())).toBe(false);
  });

  it('is busy while a sheet is open', () => {
    const sheet = document.createElement('div');
    sheet.setAttribute('role', 'dialog');
    document.body.appendChild(sheet);
    expect(isBusyNow(document, nav())).toBe(true);
  });

  it('is busy while an ayah is playing', () => {
    expect(isBusyNow(document, nav('playing'))).toBe(true);
  });

  it('is not busy when the reciter is paused', () => {
    expect(isBusyNow(document, nav('paused'))).toBe(false);
  });

  it('is busy in memorisation mode', () => {
    window.location.hash = '#/hifz';
    expect(isBusyNow(document, nav())).toBe(true);
  });
});

describe('when a new build arrives', () => {
  it('takes it at once when nothing is in progress', async () => {
    const updater = vi.fn(() => Promise.resolve());
    setUpdater(updater);
    requestUpdate();
    expect(updater).toHaveBeenCalledWith(true);
    expect(isPending()).toBe(false);
  });

  it('asks instead of reloading when the reader is mid-something', () => {
    const updater = vi.fn(() => Promise.resolve());
    setUpdater(updater);
    const sheet = document.createElement('div');
    sheet.setAttribute('role', 'dialog');
    document.body.appendChild(sheet);

    const seen: boolean[] = [];
    const stop = subscribePending((p) => seen.push(p));
    requestUpdate();

    expect(updater).not.toHaveBeenCalled();
    expect(isPending()).toBe(true);
    expect(seen).toEqual([true]);

    applyPendingUpdate();
    expect(updater).toHaveBeenCalledWith(true);
    expect(isPending()).toBe(false);
    stop();
  });
});
