/**
 * The QR is checked the way a phone checks it: an independent decoder reads the
 * modules back. A symbol that fails here is a symbol that would not scan, which
 * is exactly the failure a screenshot cannot catch.
 */
import { describe, expect, it } from 'vitest';
import jsQR from 'jsqr';
import { qrMatrix, qrPayload } from './qr';

function decode(matrix: boolean[][]): string | null {
  const quiet = 4;
  const scale = 8;
  const size = (matrix.length + quiet * 2) * scale;
  const pixels = new Uint8ClampedArray(size * size * 4).fill(255);
  matrix.forEach((row, y) =>
    row.forEach((dark, x) => {
      if (!dark) return;
      for (let dy = 0; dy < scale; dy++) {
        for (let dx = 0; dx < scale; dx++) {
          const at = (((y + quiet) * scale + dy) * size + (x + quiet) * scale + dx) * 4;
          pixels[at] = 0;
          pixels[at + 1] = 0;
          pixels[at + 2] = 0;
        }
      }
    }),
  );
  return jsQR(pixels, size, size)?.data ?? null;
}

describe('the linking QR', () => {
  it('is a version 2 symbol, 25 modules square', () => {
    expect(qrMatrix(qrPayload('3H8X-2KQ7'))).toHaveLength(25);
  });

  it('decodes back to the payload', () => {
    for (const code of ['3H8X-2KQ7', 'ABCDE-12345', 'ZZZZZ-00000', 'M0HAM-MED12', '00000-00000']) {
      const payload = qrPayload(code);
      expect(decode(qrMatrix(payload))).toBe(payload);
    }
  });

  it('decodes for every mask the penalty rules may choose', () => {
    const payload = qrPayload('3H8X-2KQ7');
    for (let mask = 0; mask < 8; mask++) expect(decode(qrMatrix(payload, mask))).toBe(payload);
  });

  it('puts the finders where a camera looks for them', () => {
    const m = qrMatrix(qrPayload('3H8X-2KQ7'));
    for (const [ox, oy] of [
      [0, 0],
      [18, 0],
      [0, 18],
    ]) {
      expect(m[oy][ox]).toBe(true);
      expect(m[oy + 1][ox + 1]).toBe(false);
      expect(m[oy + 3][ox + 3]).toBe(true);
      expect(m[oy + 6][ox + 6]).toBe(true);
    }
    expect(m[17][8]).toBe(true);
  });
});
