import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { normaliseAyahSpans, spansFitAyah, type TajweedSpan } from './tajweed';

const quran = JSON.parse(readFileSync('public/data/quran.json', 'utf8')) as {
  surahs: { ayahs: string[] }[];
};

const DIR = 'public/data/quran/tajweed';
const header = JSON.parse(readFileSync(`${DIR}/index.json`, 'utf8')) as {
  attribution: string;
  rules: Record<string, string>;
  plain: string[];
  text: { path: string; sha256: string };
};

const files = readdirSync(DIR).filter((f) => /^surah-\d{3}\.json$/.test(f)).sort();

const ayahText = (surah: number, ayah: number) => quran.surahs[surah - 1]?.ayahs[ayah - 1] ?? '';

describe('tajweed data header', () => {
  it('records the sha256 of our own text file, so a changed text fails closed', () => {
    expect(header.text.path).toBe('data/quran.json');
    const actual = createHash('sha256').update(readFileSync('public/data/quran.json')).digest('hex');
    expect(header.text.sha256).toBe(actual);
  });

  it('carries an attribution line', () => {
    expect(header.attribution.trim().length).toBeGreaterThan(0);
  });

  it('names every rule in Arabic, with no Latin letters', () => {
    expect(Object.keys(header.rules).length).toBeGreaterThan(0);
    for (const [key, name] of Object.entries(header.rules)) {
      expect(name.trim(), key).not.toBe('');
      expect(name, key).not.toMatch(/[A-Za-z]/);
    }
  });

  it('lists the three unsettled ayahs', () => {
    expect(header.plain).toEqual(['11:13', '12:39', '12:41']);
  });
});

describe('tajweed spans against our text', () => {
  it('has one file per surah', () => {
    expect(files.length).toBe(114);
  });

  it('keeps every span inside its own ayah, and never colours an unsettled ayah', () => {
    const plain = new Set(header.plain);
    let spans = 0;
    for (const file of files) {
      const surah = Number(file.slice(6, 9));
      const raw = JSON.parse(readFileSync(`${DIR}/${file}`, 'utf8'));
      const map = normaliseAyahSpans(raw, surah);
      for (const [ayahKey, list] of Object.entries(map)) {
        const text = ayahText(surah, Number(ayahKey));
        expect(text.length, `${surah}:${ayahKey} is not in quran.json`).toBeGreaterThan(0);
        expect(spansFitAyah(list, text.length), `${surah}:${ayahKey} has a span outside its ayah`).not.toBeNull();
        expect(plain.has(`${surah}:${ayahKey}`), `${surah}:${ayahKey} must stay plain`).toBe(false);
        spans += list.length;
      }
    }
    expect(spans).toBeGreaterThan(59000);
  });

  it('only uses rules the header can name', () => {
    const used = new Set<string>();
    for (const file of files) {
      const raw = JSON.parse(readFileSync(`${DIR}/${file}`, 'utf8'));
      const map = normaliseAyahSpans(raw, Number(file.slice(6, 9)));
      for (const list of Object.values(map)) for (const span of list) used.add(span[2]);
    }
    for (const rule of used) expect(header.rules[rule], rule).toBeTruthy();
  });
});

describe('normaliseAyahSpans', () => {
  it('reads the per-ayah object shape', () => {
    const map = normaliseAyahSpans({ n: 1, a: { 1: [[7, 8, 'hamzat_wasl']], 2: [[1, 2, 'madd_2']] } }, 1);
    expect(map['1']).toEqual([[7, 8, 'hamzat_wasl']]);
    expect(map['2']).toEqual([[1, 2, 'madd_2']]);
  });

  it('reads a flat list of spans that name their ayah', () => {
    const flat = [
      { ayah: 3, start: 4, end: 6, rule: 'ghunnah' },
      { ayah: 3, start: 1, end: 2, rule: 'ikhfa' },
      { ayah: 4, start: 0, end: 2, rule: 'qalqalah' },
    ];
    const map = normaliseAyahSpans({ spans: flat }, 2);
    expect(map['3']).toEqual([
      [1, 2, 'ikhfa'],
      [4, 6, 'ghunnah'],
    ]);
    expect(map['4']).toEqual([[0, 2, 'qalqalah']]);
  });

  it('keeps only rows of the surah it was asked for', () => {
    const map = normaliseAyahSpans(
      { spans: [[1, 1, 0, 2, 'madd_2'], [2, 1, 3, 4, 'madd_2']] },
      2,
    );
    expect(Object.keys(map)).toEqual(['1']);
    expect(map['1']).toEqual([[3, 4, 'madd_2']]);
  });

  it('drops empty and negative spans', () => {
    const map = normaliseAyahSpans({ a: { 1: [[5, 5, 'madd_2'], [-1, 3, 'ikhfa'], [2, 4, 'ghunnah']] } }, 1);
    expect(map['1']).toEqual([[2, 4, 'ghunnah']]);
  });
});

describe('spansFitAyah', () => {
  const spans: TajweedSpan[] = [[0, 2, 'madd_2']];

  it('passes spans that sit inside the ayah', () => {
    expect(spansFitAyah(spans, 4)).toBe(spans);
  });

  it('refuses a span that runs past the end of the ayah', () => {
    expect(spansFitAyah(spans, 1)).toBeNull();
  });

  it('refuses an empty or missing list', () => {
    expect(spansFitAyah([], 4)).toBeNull();
    expect(spansFitAyah(undefined, 4)).toBeNull();
  });
});

describe('failing closed', () => {
  const text = readFileSync('public/data/quran.json');
  const bytes = () => text.buffer.slice(text.byteOffset, text.byteOffset + text.byteLength);

  const withHeader = (sha256: string) => {
    const payload = { ...header, text: { path: 'data/quran.json', sha256 } };
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, json: async () => payload, arrayBuffer: async () => bytes() })),
    );
  };

  it('loads when the sha256 in the header matches our text', async () => {
    vi.resetModules();
    withHeader(createHash('sha256').update(text).digest('hex'));
    const mod = await import('./tajweed');
    const index = await mod.loadTajweedIndex();
    expect(index).not.toBeNull();
    expect(index?.rules.madd_2).toBe('مدّ طبيعي');
    vi.unstubAllGlobals();
  });

  it('returns nothing when the text file no longer matches the header', async () => {
    vi.resetModules();
    withHeader('0'.repeat(64));
    const mod = await import('./tajweed');
    expect(await mod.loadTajweedIndex()).toBeNull();
    vi.unstubAllGlobals();
  });
});
