/**
 * A QR code, small and dependency-free.
 *
 * The only payload the app ever draws is its own code ("NOOR1:XXXXX-XXXXX",
 * 17 bytes), so this is fixed to version 2, error correction L, byte mode: one
 * 25x25 symbol, one Reed-Solomon block, 34 data codewords. That is the smallest
 * version that holds the payload with room to spare, and it scans from a phone
 * camera at arm's length.
 *
 * The implementation follows ISO/IEC 18004 and is checked module for module
 * against a reference encoder in qr.test.ts, so a regression shows up as a
 * failed test rather than a code that will not scan.
 */

const VERSION = 2;
const SIZE = 17 + VERSION * 4; // 25
const DATA_CODEWORDS = 34;
const ECC_CODEWORDS = 10;
const ECC_FORMAT_BITS = 1; // L = 01
const PAD = [0xec, 0x11];

/* --------------------------------- GF(256) -------------------------------- */

const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
})();

const mul = (a: number, b: number): number => (a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]]);

/** The generator polynomial for `degree` error-correction codewords. */
function generator(degree: number): number[] {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array<number>(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= mul(poly[j], EXP[i]);
    }
    poly = next;
  }
  return poly;
}

/** Reed-Solomon remainder of the data, `degree` codewords. */
function ecc(data: number[], degree: number): number[] {
  const gen = generator(degree);
  const out = new Array<number>(degree).fill(0);
  for (const byte of data) {
    const factor = byte ^ out[0];
    out.shift();
    out.push(0);
    for (let i = 0; i < degree; i++) out[i] ^= mul(gen[i + 1], factor);
  }
  return out;
}

/* ---------------------------------- data ---------------------------------- */

/** Mode, length, payload, terminator, padding — the 34 data codewords. */
function dataCodewords(text: string): number[] {
  const bytes = [...new TextEncoder().encode(text)];
  if (bytes.length > DATA_CODEWORDS - 2) throw new Error('qr payload too long');
  const bits: number[] = [];
  const push = (value: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((value >>> i) & 1);
  };
  push(0b0100, 4); // byte mode
  push(bytes.length, 8); // version 2 uses an 8-bit length for byte mode
  for (const b of bytes) push(b, 8);
  const capacity = DATA_CODEWORDS * 8;
  push(0, Math.min(4, capacity - bits.length)); // terminator
  while (bits.length % 8 !== 0) bits.push(0);
  const words: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
    words.push(byte);
  }
  let pad = 0;
  while (words.length < DATA_CODEWORDS) words.push(PAD[pad++ % 2]);
  return words;
}

/* --------------------------------- matrix --------------------------------- */

type Cell = boolean | null;

const blank = (): Cell[][] => Array.from({ length: SIZE }, () => new Array<Cell>(SIZE).fill(null));

const inFinderArea = (x: number, y: number): boolean =>
  (x < 8 && y < 8) || (x >= SIZE - 8 && y < 8) || (x < 8 && y >= SIZE - 8);

/** Function modules: finders, timing, alignment, format areas, dark module. */
function isFunction(y: number, x: number): boolean {
  if (inFinderArea(x, y)) return true;
  if (x === 6 || y === 6) return true;
  const c = SIZE - 7;
  if (Math.abs(x - c) <= 2 && Math.abs(y - c) <= 2) return true;
  if (x === 8 && y <= 8) return true;
  if (y === 8 && x <= 8) return true;
  if (x === 8 && y >= SIZE - 7) return true;
  if (y === 8 && x >= SIZE - 8) return true;
  return false;
}

function drawFinder(m: Cell[][], cx: number, cy: number): void {
  for (let dy = -1; dy <= 7; dy++) {
    for (let dx = -1; dx <= 7; dx++) {
      const x = cx + dx;
      const y = cy + dy;
      if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) continue;
      const inRing = dx >= 0 && dx <= 6 && dy >= 0 && dy <= 6;
      const dark =
        inRing && (dx === 0 || dx === 6 || dy === 0 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4));
      m[y][x] = dark;
    }
  }
}

function drawFunctionPatterns(m: Cell[][]): void {
  drawFinder(m, 0, 0);
  drawFinder(m, SIZE - 7, 0);
  drawFinder(m, 0, SIZE - 7);
  // timing patterns
  for (let i = 8; i < SIZE - 8; i++) {
    const dark = i % 2 === 0;
    m[6][i] = dark;
    m[i][6] = dark;
  }
  // the single alignment pattern of version 2
  const c = SIZE - 7; // 18
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) m[c + dy][c + dx] = Math.max(Math.abs(dx), Math.abs(dy)) !== 1;
  }
  // reserve the format areas so the data walk never lands in them
  for (let i = 0; i <= 8; i++) {
    if (m[8][i] === null) m[8][i] = false;
    if (m[i][8] === null) m[i][8] = false;
  }
  for (let i = 0; i <= 7; i++) {
    if (m[8][SIZE - 1 - i] === null) m[8][SIZE - 1 - i] = false;
  }
  for (let i = 0; i <= 6; i++) {
    if (m[SIZE - 1 - i][8] === null) m[SIZE - 1 - i][8] = false;
  }
  // the dark module
  m[SIZE - 8][8] = true;
}

/** The 15-bit format word for level L and a mask. */
function formatWord(mask: number): number {
  const data = (ECC_FORMAT_BITS << 3) | mask;
  let rem = data;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  return (((data << 10) | rem) ^ 0x5412) & 0x7fff;
}

function writeFormat(m: boolean[][], mask: number): void {
  const word = formatWord(mask);
  const bit = (i: number) => ((word >>> i) & 1) === 1;
  // first copy: bits 0..8 run down column 8, bits 9..14 run left along row 8
  for (let i = 0; i <= 5; i++) m[i][8] = bit(i);
  m[7][8] = bit(6);
  m[8][8] = bit(7);
  m[8][7] = bit(8);
  for (let i = 9; i <= 14; i++) m[8][14 - i] = bit(i);
  // second copy: bits 0..7 along row 8 from the right edge, bits 8..14 down column 8
  for (let i = 0; i <= 7; i++) m[8][SIZE - 1 - i] = bit(i);
  for (let i = 8; i <= 14; i++) m[SIZE - 15 + i][8] = bit(i);
}

function placeData(m: Cell[][], bits: number[]): void {
  let index = 0;
  let dir = -1;
  let row = SIZE - 1;
  for (let col = SIZE - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (;;) {
      for (let c = 0; c < 2; c++) {
        const x = col - c;
        if (m[row][x] !== null) continue;
        m[row][x] = index < bits.length ? bits[index] === 1 : false;
        index++;
      }
      row += dir;
      if (row < 0 || row >= SIZE) {
        row -= dir;
        dir = -dir;
        break;
      }
    }
  }
}

const MASK: ((y: number, x: number) => boolean)[] = [
  (y, x) => (y + x) % 2 === 0,
  (y) => y % 2 === 0,
  (_y, x) => x % 3 === 0,
  (y, x) => (y + x) % 3 === 0,
  (y, x) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0,
  (y, x) => ((y * x) % 2) + ((y * x) % 3) === 0,
  (y, x) => (((y * x) % 2) + ((y * x) % 3)) % 2 === 0,
  (y, x) => (((y + x) % 2) + ((y * x) % 3)) % 2 === 0,
];

function penalty(m: boolean[][]): number {
  let score = 0;
  const at = (y: number, x: number) => m[y][x];
  // rule 1: runs of five or more of one colour
  for (let line = 0; line < SIZE; line++) {
    for (const horizontal of [true, false]) {
      let run = 1;
      for (let i = 1; i < SIZE; i++) {
        const same = horizontal ? at(line, i) === at(line, i - 1) : at(i, line) === at(i - 1, line);
        if (same) run++;
        else {
          if (run >= 5) score += 3 + (run - 5);
          run = 1;
        }
      }
      if (run >= 5) score += 3 + (run - 5);
    }
  }
  // rule 2: 2x2 blocks of one colour
  for (let y = 0; y < SIZE - 1; y++) {
    for (let x = 0; x < SIZE - 1; x++) {
      const c = at(y, x);
      if (c === at(y, x + 1) && c === at(y + 1, x) && c === at(y + 1, x + 1)) score += 3;
    }
  }
  // rule 3: the finder-like 1:1:3:1:1 run with four light modules on one side
  const pattern = [true, false, true, true, true, false, true];
  const matches = (get: (i: number) => boolean, start: number): boolean => {
    for (let i = 0; i < 7; i++) if (get(start + i) !== pattern[i]) return false;
    for (let i = -4; i < 0; i++) if (start + i >= 0 && get(start + i)) return false;
    for (let i = 7; i < 11; i++) if (start + i < SIZE && get(start + i)) return false;
    return true;
  };
  for (let line = 0; line < SIZE; line++) {
    for (let start = 0; start <= SIZE - 7; start++) {
      if (matches((i) => at(line, i), start)) score += 40;
      if (matches((i) => at(i, line), start)) score += 40;
    }
  }
  // rule 4: how far from half dark
  const dark = m.reduce((sum, row) => sum + row.filter(Boolean).length, 0);
  const percent = (dark * 100) / (SIZE * SIZE);
  score += Math.floor(Math.abs(percent - 50) / 5) * 10;
  return score;
}

/**
 * The module grid: `true` is a dark module. With `forceMask` the symbol is
 * built for that mask instead of the one the penalty rules pick — the tests use
 * it to compare against a reference encoder mask by mask.
 */
export function qrMatrix(text: string, forceMask?: number): boolean[][] {
  const data = dataCodewords(text);
  const bits: number[] = [];
  for (const word of data) for (let i = 7; i >= 0; i--) bits.push((word >>> i) & 1);
  for (const word of ecc(data, ECC_CODEWORDS)) for (let i = 7; i >= 0; i--) bits.push((word >>> i) & 1);

  let best: boolean[][] | null = null;
  let bestScore = Infinity;
  for (let mask = 0; mask < 8; mask++) {
    if (forceMask !== undefined && mask !== forceMask) continue;
    const cells = blank();
    drawFunctionPatterns(cells);
    placeData(cells, bits);
    const candidate: boolean[][] = cells.map((row, y) =>
      row.map((cell, x) => {
        const dark = cell === true;
        return isFunction(y, x) ? dark : dark !== MASK[mask](y, x);
      }),
    );
    writeFormat(candidate, mask);
    const score = penalty(candidate);
    if (score < bestScore) {
      bestScore = score;
      best = candidate;
    }
  }
  return best as boolean[][];
}

/** The payload a Noor code turns into. */
export const qrPayload = (code: string): string => `NOOR1:${code}`;

/** Debug hook: the matrix right after the function patterns, before any data. */
export function qrFunctionsOnly(): (boolean | null)[][] {
  const cells = blank();
  drawFunctionPatterns(cells);
  return cells;
}

/** Debug hook for the tests: the codewords the symbol is built from. */
export function qrDebug(text: string): { data: number[]; ecc: number[] } {
  const data = dataCodewords(text);
  return { data, ecc: ecc(data, ECC_CODEWORDS) };
}
