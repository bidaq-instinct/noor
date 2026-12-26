// Downloads the canonical Quran text Noor ships: Tanzil's Uthmani edition,
// version 1.1 (published February 2021), with pause marks, sajdah signs,
// superscript alefs and tatweel — the same options the app displays.
//
// The file is fetched into .cache/ and checked before anything is built from it:
// the verse count, the surah count, and the SHA-256 of the exact bytes we took.
// Tanzil publishes the text under CC BY 3.0 with a notice that must travel with
// the text (public/data/quran-text-LICENSE.txt); changing the text is not allowed,
// so build-quran.mjs copies every verse verbatim.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const cacheDir = path.join(root, '.cache');
const outFile = path.join(cacheDir, 'quran-uthmani-tanzil.txt');

/** The exact request that produced the file this repository verified. */
export const SOURCE = {
  name: 'Tanzil Quran Text — Uthmani',
  version: '1.1 (February 2021)',
  url: 'https://tanzil.net/pub/download/index.php?quranType=uthmani&outType=txt-2&marks=true&sajdah=true&rub=true&alef=true&tatweel=true&agree=true',
  licence: 'Creative Commons Attribution 3.0 — see public/data/quran-text-LICENSE.txt',
  /** SHA-256 of the 1,396,087-byte file fetched on 2026-12-27 */
  sha256: '7f30c647331a61100ebf24a80507dc0fcdd9f2df97f1312b5b2dfcb982a7f326',
  bytes: 1396684,
  verses: 6236,
  surahs: 114,
  fetchedOn: '2026-12-27',
};

export function readVerses(file) {
  const rows = [];
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const parts = trimmed.split('|');
    if (parts.length < 3) continue;
    rows.push({ surah: Number(parts[0]), ayah: Number(parts[1]), text: parts.slice(2).join('|') });
  }
  return rows;
}

async function main() {
  fs.mkdirSync(cacheDir, { recursive: true });
  if (!fs.existsSync(outFile) || process.argv.includes('--force')) {
    const res = await fetch(SOURCE.url);
    if (!res.ok) throw new Error(`download failed: HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    fs.writeFileSync(outFile, buf);
  }
  const bytes = fs.readFileSync(outFile);
  const hash = crypto.createHash('sha256').update(bytes).digest('hex');
  const verses = readVerses(outFile);
  const surahs = new Set(verses.map((v) => v.surah));
  const problems = [];
  if (hash !== SOURCE.sha256) problems.push(`sha256 ${hash} != ${SOURCE.sha256}`);
  if (bytes.length !== SOURCE.bytes) problems.push(`bytes ${bytes.length} != ${SOURCE.bytes}`);
  if (verses.length !== SOURCE.verses) problems.push(`verses ${verses.length} != ${SOURCE.verses}`);
  if (surahs.size !== SOURCE.surahs) problems.push(`surahs ${surahs.size} != ${SOURCE.surahs}`);
  if (problems.length) {
    console.error('canonical text check FAILED:\n  ' + problems.join('\n  '));
    console.error('Delete .cache/quran-uthmani-tanzil.txt and re-run with --force to re-download.');
    process.exit(1);
  }
  console.log(`canonical text OK: ${verses.length} verses, ${surahs.size} surahs, sha256 ${hash.slice(0, 16)}…`);
  console.log(`  ${SOURCE.name}, version ${SOURCE.version}, fetched ${SOURCE.fetchedOn}`);
  console.log(`  ${SOURCE.licence}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
