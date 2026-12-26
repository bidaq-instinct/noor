// Rewrites the text inside public/data/mushaf.json so the 604-page screen shows
// the same canonical text as the surah screen.
//
// What is NOT touched: the page number, the juz, the line count, which words sit
// on which line, the surah bands, the basmala lines and the ayah endings. The
// break points come from the layout; the words come from the canonical edition.
//
// How a line is filled: each line asks the canonical text for the number of words
// the printed line holds, then takes any sign that follows the last word (ۛ ۚ ۩
// and the rub-el-hizb sign ۞), because a sign belongs to the word before it.
// One printed line breaks a word across two lines (5:52, دَآئِرَ / ةٌ); the build
// finds that boundary and splits the canonical word at the same letters. Anything
// else that does not line up aborts the build instead of shipping a guess.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readVerses } from './fetch-quran-tanzil.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const mushafFile = path.join(root, 'public', 'data', 'mushaf.json');

const BASMALA_WORDS = 4;
const MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
const hasLetter = (token) => /[\u0621-\u064A]/.test(token.replace(MARKS, ''));
const baseLettersOf = (token) => token.replace(MARKS, '').replace(/[^\u0621-\u064A]/g, '').length;
const bare = (token) =>
  token
    .replace(MARKS, '')
    .replace(/[ٱأإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ء/g, '');

function splitAfterBaseLetters(token, count) {
  let seen = 0;
  for (let i = 0; i < token.length; i += 1) {
    if (hasLetter(token[i])) {
      seen += 1;
      if (seen === count) {
        // carry the marks that sit on that letter into the first half
        let end = i + 1;
        while (end < token.length && !hasLetter(token[end])) end += 1;
        return token.slice(0, end);
      }
    }
  }
  return token;
}

const verses = readVerses(path.join(root, '.cache', 'quran-uthmani-tanzil.txt'));
const canonical = new Map();
for (const verse of verses) canonical.set(`${verse.surah}:${verse.ayah}`, verse.text);

function canonicalTokens(surah, ayah) {
  const text = canonical.get(`${surah}:${ayah}`);
  if (!text) throw new Error(`no canonical text for ${surah}:${ayah}`);
  let tokens = text.split(/\s+/).filter(Boolean);
  // the basmala is drawn on its own line in the layout, so ayah 1 starts after it
  if (ayah === 1 && surah !== 1 && surah !== 9) tokens = tokens.slice(BASMALA_WORDS);
  return tokens;
}

const mushaf = JSON.parse(fs.readFileSync(mushafFile, 'utf8'));

// first pass: how many words each segment holds
const plan = [];
for (const page of mushaf.pages) {
  for (const entry of page.lines) {
    if (!Array.isArray(entry) || entry[0] !== 't') continue;
    for (const segment of entry.slice(1)) {
      const [surah, ayah, text] = segment;
      const tokens = text.split(/\s+/).filter(Boolean);
      plan.push({ segment, surah, ayah, tokens, wordCount: tokens.filter(hasLetter).length });
    }
  }
}

// per ayah: layout word total vs canonical, and where a word is split
const layoutWords = new Map();
const segmentsByAyah = new Map();
for (const item of plan) {
  const key = `${item.surah}:${item.ayah}`;
  layoutWords.set(key, (layoutWords.get(key) ?? 0) + item.wordCount);
  if (!segmentsByAyah.has(key)) segmentsByAyah.set(key, []);
  segmentsByAyah.get(key).push(item);
}

// one word can be stored as two tokens inside a line (5:52: دَآئِرَ / ةٌ); find it
// so the canonical word can be split the same way and the lines still line up
const splitWords = new Map(); // key -> { wordIndex, baseLetters }
for (const [key, count] of layoutWords) {
  const [surah, ayah] = key.split(':').map(Number);
  const words = canonicalTokens(surah, ayah).filter(hasLetter);
  if (count === words.length) continue;
  if (count !== words.length + 1) {
    throw new Error(`${key}: layout holds ${count} words, canonical has ${words.length}`);
  }
  const tokens = segmentsByAyah.get(key).flatMap((segment) => segment.tokens.filter(hasLetter));
  let found = null;
  for (let i = 0; i < tokens.length - 1 && !found; i += 1) {
    const joined = bare(tokens[i]) + bare(tokens[i + 1]);
    const wordIndex = words.findIndex((word) => bare(word) === joined);
    if (wordIndex >= 0) found = { wordIndex, baseLetters: baseLettersOf(tokens[i]) };
  }
  if (!found) throw new Error(`${key}: a word is stored as two tokens but the pair was not found`);
  splitWords.set(key, found);
}

// canonical tokens for an ayah, with any split word pre-split the same way
const tokenCache = new Map();
function tokensFor(surah, ayah) {
  const key = `${surah}:${ayah}`;
  if (tokenCache.has(key)) return tokenCache.get(key);
  let tokens = canonicalTokens(surah, ayah);
  const split = splitWords.get(key);
  if (split) {
    const wordTokens = tokens.filter(hasLetter);
    const target = wordTokens[split.wordIndex];
    const at = tokens.indexOf(target);
    const first = splitAfterBaseLetters(target, split.baseLetters);
    tokens = [...tokens.slice(0, at), first, target.slice(first.length), ...tokens.slice(at + 1)];
  }
  tokenCache.set(key, tokens);
  return tokens;
}

// second pass: fill each line from the canonical stream
const cursor = new Map();
let changed = 0;
for (const item of plan) {
  const { segment, surah, ayah, wordCount } = item;
  const key = `${surah}:${ayah}`;
  const tokens = tokensFor(surah, ayah);
  let index = cursor.get(key) ?? 0;
  const out = [];
  let words = 0;

  while (words < wordCount && index < tokens.length) {
    const token = tokens[index];
    if (!hasLetter(token)) {
      out.push(token);
      index += 1;
      continue;
    }
    out.push(token);
    index += 1;
    words += 1;
  }
  // signs that follow the last word of the line belong to it
  while (index < tokens.length && !hasLetter(tokens[index])) {
    out.push(tokens[index]);
    index += 1;
  }
  cursor.set(key, index);
  const nextText = out.join(' ');
  if (nextText !== segment[2]) changed += 1;
  segment[2] = nextText;
}

for (const [key, index] of cursor) {
  const [surah, ayah] = key.split(':').map(Number);
  const left = tokensFor(surah, ayah).slice(index).filter(hasLetter).length;
  if (left !== 0) throw new Error(`${key}: ${left} canonical words were not placed`);
}
for (const verse of verses) {
  const key = `${verse.surah}:${verse.ayah}`;
  if (!cursor.has(key)) throw new Error(`ayah ${key} is missing from the layout`);
}

fs.writeFileSync(mushafFile, JSON.stringify(mushaf));
console.log(`mushaf text aligned: ${changed} segments changed`);
console.log(`words stored as two tokens: ${splitWords.size ? [...splitWords.keys()].join(', ') : 'none'}`);
