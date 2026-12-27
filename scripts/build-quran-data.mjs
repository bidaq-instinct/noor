#!/usr/bin/env node
/**
 * Turns the Quranpedia dumps into the small per-surah files the app loads.
 *
 *   node scripts/build-quran-data.mjs <dir-with-dumps>
 *
 * Reads morphology.json.gz, syntax.json.gz, meanings.json.gz from <dir>.
 * Writes public/data/quran/{roots.json,morph,syntax,meanings}/.
 *
 * The Quran text itself is never touched: this is analysis about the text,
 * keyed by surah and ayah, and the page still renders public/data/quran.json.
 */
import { readFileSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { join } from 'node:path';

const src = process.argv[2];
if (!src) {
  console.error('usage: node scripts/build-quran-data.mjs <dir-with-dumps>');
  process.exit(1);
}
const OUT = 'public/data/quran';
/** الخضيري is deliberately absent: the user's sourcing rule excludes him. */
const EXCLUDED_MEANING_BOOKS = new Set([491]);

const read = (name) => JSON.parse(gunzipSync(readFileSync(join(src, name))).toString('utf8'));

const morph = read('morphology.json.gz');
const syntax = read('syntax.json.gz');
const meanings = read('meanings.json.gz');

for (const dir of ['morph', 'syntax', 'meanings']) rmSync(join(OUT, dir), { recursive: true, force: true });
for (const dir of ['', 'morph', 'syntax', 'meanings']) mkdirSync(join(OUT, dir), { recursive: true });

const roots = new Map();
const bySurah = (n) => {
  const out = {};
  for (let s = 1; s <= n; s++) out[s] = [];
  return out;
};
const morphOut = bySurah(114);
const syntaxOut = bySurah(114);
const meaningsOut = bySurah(114);

for (const entry of morph.data) {
  const words = (entry.morphology?.words ?? []).map((w) => {
    const stem = w.segments?.find((s) => s.role === 'stem') ?? w.segments?.[0] ?? {};
    const root = stem.root ?? null;
    if (root) roots.set(root, (roots.get(root) ?? 0) + 1);
    return {
      n: w.number,
      t: w.text,
      r: root,
      p: stem.pos ?? null,
      i: stem.inflection ?? null,
      pat: stem.pattern ?? null,
      lem: stem.lemma ?? null,
      gl: w.translation ?? null,
    };
  });
  morphOut[entry.surah].push({ a: entry.ayah, w: words });
}

for (const entry of syntax.data) {
  const sentences = (entry.syntax?.sentences ?? []).map((sent) => ({
    n: sent.number,
    w: (sent.words ?? []).map((word) => ({
      n: word.number,
      t: word.text,
      tok: (word.tokens ?? []).map((tok) => ({
        n: tok.number,
        t: tok.text,
        p: tok.pos ?? null,
        r: tok.rel_ar ?? null,
      })),
    })),
  }));
  syntaxOut[entry.surah].push({ a: entry.ayah, s: sentences });
}

for (const entry of meanings.data) {
  const entries = (entry.meanings ?? [])
    .filter((m) => !EXCLUDED_MEANING_BOOKS.has(m.book_info?.id))
    .map((m) => ({
      book: m.book_info?.id,
      name: m.book_info?.name ?? '',
      author: m.book_info?.author ?? '',
      words: (m.words ?? []).map((w) => ({ t: w.text, m: w.meaning })),
    }))
    .filter((m) => m.words.length);
  if (entries.length) meaningsOut[entry.surah].push({ a: entry.ayah, e: entries });
}

const pad = (n) => String(n).padStart(3, '0');
let total = 0;
const write = (path, obj) => {
  const text = JSON.stringify(obj);
  writeFileSync(path, text);
  total += text.length;
};
for (let s = 1; s <= 114; s++) {
  write(join(OUT, 'morph', `surah-${pad(s)}.json`), morphOut[s]);
  write(join(OUT, 'syntax', `surah-${pad(s)}.json`), syntaxOut[s]);
  write(join(OUT, 'meanings', `surah-${pad(s)}.json`), meaningsOut[s]);
}
const rootIndex = Object.fromEntries([...roots.entries()].sort((a, b) => b[1] - a[1]));
write(join(OUT, 'roots.json'), rootIndex);

const rootsWithCount = Object.keys(rootIndex).length;
console.log(`roots: ${rootsWithCount}`);
console.log(`ayahs with morphology: ${morph.data.length}, with syntax: ${syntax.data.length}, with meanings: ${meanings.data.length}`);
console.log(`written: ${(total / 1024 / 1024).toFixed(1)} MB`);
