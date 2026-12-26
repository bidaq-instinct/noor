// Builds public/data/quran.json from the canonical Tanzil text.
//
// The verse text is copied verbatim, including the basmala that Tanzil keeps at
// the head of ayah 1 in every surah except 1 and 9. The app draws that basmala
// as its own header line, so the screens remove it at render time
// (src/lib/quranText.ts) instead of removing it from the stored text — Tanzil's
// licence does not allow changing the text.
//
// Surah names and the مكية/مدنية label are display data that the canonical text
// file does not carry; they are read from the current quran.json and kept.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readVerses } from './fetch-quran-tanzil.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const cacheFile = path.join(root, '.cache', 'quran-uthmani-tanzil.txt');
const outFile = path.join(root, 'public', 'data', 'quran.json');

const verses = readVerses(cacheFile);
const current = JSON.parse(fs.readFileSync(outFile, 'utf8'));

const bySurah = new Map();
for (const verse of verses) {
  if (!bySurah.has(verse.surah)) bySurah.set(verse.surah, []);
  bySurah.get(verse.surah).push(verse);
}

const surahs = current.surahs.map((surah) => {
  const rows = bySurah.get(surah.n);
  if (!rows) throw new Error(`canonical text has no surah ${surah.n}`);
  return { ...surah, ayahs: rows.sort((a, b) => a.ayah - b.ayah).map((r) => r.text) };
});

const total = surahs.reduce((sum, s) => sum + s.ayahs.length, 0);
if (surahs.length !== 114) throw new Error(`expected 114 surahs, got ${surahs.length}`);
if (total !== 6236) throw new Error(`expected 6236 ayahs, got ${total}`);

fs.writeFileSync(outFile, JSON.stringify({ surahs }));
console.log(`wrote ${outFile}: ${surahs.length} surahs, ${total} ayahs`);
console.log('verse text copied verbatim from the Tanzil file (basmala kept in ayah 1)');
