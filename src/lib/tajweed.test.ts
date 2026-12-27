import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { normaliseAyahSpans, spansFitAyah, type TajweedSpan } from './tajweed';

const quran = JSON.parse(readFileSync('public/data/quran.json', 'utf8')) as {
  surahs: { ayahs: string[] }[];
};
const strings = quran.surahs.flatMap((s) => s.ayahs);

const DIR = 'public/data/quran/tajweed';
const header = JSON.parse(readFileSync(`${DIR}/index.json`, 'utf8')) as {
  meta: { about_ar: string; source: string; text_sha256: string; ayah_text_sha256: string };
  rules: string[];
  labels_ar: string[];
};

const files = readdirSync(DIR).filter((f) => /^surah-\d{3}\.json$/.test(f)).sort();
const ayahText = (surah: number, ayah: number) => quran.surahs[surah - 1]?.ayahs[ayah - 1] ?? '';

describe('tajweed data header', () => {
  it('records the sha256 of our own text file, so a changed text fails closed', () => {
    const actual = createHash('sha256').update(readFileSync('public/data/quran.json')).digest('hex');
    expect(header.meta.text_sha256).toBe(actual);
  });

  it('records the sha256 of the ayah strings the offsets depend on', () => {
    const actual = createHash('sha256').update(strings.join(''), 'utf8').digest('hex');
    expect(header.meta.ayah_text_sha256).toBe(actual);
  });

  it('carries an attribution line and its source', () => {
    expect(header.meta.about_ar.trim().length).toBeGreaterThan(0);
    expect(header.meta.source).toContain('github.com');
  });

  it('names every rule in Arabic, with no Latin letters', () => {
    expect(header.rules.length).toBe(18);
    expect(header.labels_ar.length).toBe(header.rules.length);
    for (const label of header.labels_ar) {
      expect(label.trim()).not.toBe('');
      expect(label).not.toMatch(/[A-Za-z]/);
    }
  });
});

describe('tajweed spans against our text', () => {
  it('has one file per surah', () => {
    expect(files.length).toBe(114);
  });

  it('keeps every span inside its own ayah and inside the rule table', () => {
    let spans = 0;
    for (const file of files) {
      const surah = Number(file.slice(6, 9));
      const map = normaliseAyahSpans(JSON.parse(readFileSync(`${DIR}/${file}`, 'utf8')), surah, header.rules);
      for (const [ayahKey, list] of Object.entries(map)) {
        const text = ayahText(surah, Number(ayahKey));
        expect(text.length, `${surah}:${ayahKey} is not in quran.json`).toBeGreaterThan(0);
        expect(spansFitAyah(list, text.length), `${surah}:${ayahKey} has a span outside its ayah`).not.toBeNull();
        spans += list.length;
      }
    }
    expect(spans).toBe(60061);
  });

  it('colours the three ayahs the audit resolved', () => {
    for (const [surah, ayah, count] of [[11, 13, 18], [12, 39, 11], [12, 41, 18]] as const) {
      const map = normaliseAyahSpans(
        JSON.parse(readFileSync(`${DIR}/surah-${String(surah).padStart(3, '0')}.json`, 'utf8')),
        surah,
        header.rules,
      );
      expect(map[String(ayah)]?.length, `${surah}:${ayah}`).toBe(count);
    }
  });

  it('only uses rules the header can name', () => {
    for (const file of files) {
      const map = normaliseAyahSpans(JSON.parse(readFileSync(`${DIR}/${file}`, 'utf8')), Number(file.slice(6, 9)), header.rules);
      for (const list of Object.values(map)) for (const span of list) expect(header.rules).toContain(span[2]);
    }
  });
});

describe('normaliseAyahSpans', () => {
  it('reads the per-ayah object shape', () => {
    const map = normaliseAyahSpans({ n: 1, a: { 1: [[7, 8, 'hamzat_wasl']], 2: [[1, 2, 'madd_2']] } }, 1);
    expect(map['1']).toEqual([[7, 8, 'hamzat_wasl']]);
    expect(map['2']).toEqual([[1, 2, 'madd_2']]);
  });

  it('turns a rule index into the rule key', () => {
    const map = normaliseAyahSpans({ n: 1, a: { 1: [[7, 8, 15]] } }, 1, header.rules);
    expect(map['1']).toEqual([[7, 8, header.rules[15]]]);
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
    const map = normaliseAyahSpans({ spans: [[1, 1, 0, 2, 'madd_2'], [2, 1, 3, 4, 'madd_2']] }, 2);
    expect(Object.keys(map)).toEqual(['1']);
    expect(map['1']).toEqual([[3, 4, 'madd_2']]);
  });

  it('drops empty, negative and unknown spans', () => {
    const map = normaliseAyahSpans(
      { a: { 1: [[5, 5, 'madd_2'], [-1, 3, 'ikhfa'], [2, 4, 'ghunnah'], [3, 6, 99]] } },
      1,
      header.rules,
    );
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

  const withHeader = (textSha: string, ayahSha: string) => {
    const payload = { ...header, meta: { ...header.meta, text_sha256: textSha, ayah_text_sha256: ayahSha } };
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, json: async () => payload, arrayBuffer: async () => bytes() })),
    );
  };

  it('loads when both hashes match our text', async () => {
    vi.resetModules();
    withHeader(
      createHash('sha256').update(text).digest('hex'),
      createHash('sha256').update(strings.join(''), 'utf8').digest('hex'),
    );
    const mod = await import('./tajweed');
    const index = await mod.loadTajweedIndex();
    expect(index).not.toBeNull();
    expect(index?.rules.madd_2).toBe('مدّ طبيعي (حركتان)');
    vi.unstubAllGlobals();
  });

  it('returns nothing when the file hash no longer matches', async () => {
    vi.resetModules();
    withHeader('0'.repeat(64), createHash('sha256').update(strings.join(''), 'utf8').digest('hex'));
    const mod = await import('./tajweed');
    expect(await mod.loadTajweedIndex()).toBeNull();
    vi.unstubAllGlobals();
  });

  it('returns nothing when the ayah strings no longer match', async () => {
    vi.resetModules();
    withHeader(createHash('sha256').update(text).digest('hex'), '0'.repeat(64));
    const mod = await import('./tajweed');
    expect(await mod.loadTajweedIndex()).toBeNull();
    vi.unstubAllGlobals();
  });
});
