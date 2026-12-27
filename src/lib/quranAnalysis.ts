import { useEffect, useState } from 'react';

const BASE = import.meta.env.BASE_URL;

export type MorphWord = {
  n: number;
  t: string;
  r: string | null;
  p: string | null;
  i: string | null;
  pat: string | null;
  lem: string | null;
  gl: string | null;
};
export type MorphAyah = { a: number; w: MorphWord[] };

export type SyntaxToken = { n: number; t: string; p: string | null; r: string | null };
export type SyntaxWord = { n: number; t: string; tok: SyntaxToken[] };
export type SyntaxAyah = { a: number; s: { n: number; w: SyntaxWord[] }[] };

export type MeaningEntry = { book: number; name: string; author: string; words: { t: string; m: string }[] };
export type MeaningAyah = { a: number; e: MeaningEntry[] };

export type Roots = Record<string, number>;

const cache = new Map<string, unknown>();

async function loadJson<T>(path: string): Promise<T> {
  const hit = cache.get(path);
  if (hit) return hit as T;
  const res = await fetch(BASE + path);
  if (!res.ok) throw new Error(`${res.status} ${path}`);
  const json = (await res.json()) as T;
  cache.set(path, json);
  return json;
}

const pad = (n: number) => String(n).padStart(3, '0');

export const loadMorph = (surah: number) => loadJson<MorphAyah[]>(`data/quran/morph/surah-${pad(surah)}.json`);
export const loadSyntax = (surah: number) => loadJson<SyntaxAyah[]>(`data/quran/syntax/surah-${pad(surah)}.json`);
export const loadMeanings = (surah: number) => loadJson<MeaningAyah[]>(`data/quran/meanings/surah-${pad(surah)}.json`);
export const loadRoots = () => loadJson<Roots>('data/quran/roots.json');

/** One ayah's analysis, loaded on demand and kept for the session. */
export function useAyahAnalysis(surah: number | null, ayah: number | null) {
  const [state, setState] = useState<{ morph?: MorphWord[]; syntax?: SyntaxWord[]; meanings?: MeaningEntry[]; error?: string }>({});

  useEffect(() => {
    if (surah === null || ayah === null) {
      setState({});
      return;
    }
    let live = true;
    setState({});
    Promise.all([loadMorph(surah), loadSyntax(surah), loadMeanings(surah)])
      .then(([m, s, g]) => {
        if (!live) return;
        setState({
          morph: m.find((x) => x.a === ayah)?.w,
          syntax: s.find((x) => x.a === ayah)?.s.flatMap((sentence) => sentence.w),
          meanings: g.find((x) => x.a === ayah)?.e,
        });
      })
      .catch((error: Error) => live && setState({ error: error.message }));
    return () => {
      live = false;
    };
  }, [surah, ayah]);

  return state;
}

/** How many times a root appears across the whole Quran, from the prebuilt index. */
export function useRootCount(root: string | null) {
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    if (!root) {
      setCount(null);
      return;
    }
    let live = true;
    loadRoots()
      .then((roots) => live && setCount(roots[root] ?? 0))
      .catch(() => live && setCount(null));
    return () => {
      live = false;
    };
  }, [root]);
  return count;
}
