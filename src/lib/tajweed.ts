import { useEffect, useState } from 'react';

const BASE = import.meta.env.BASE_URL;
const DIR = `${BASE}data/quran/tajweed/`;

/** One coloured range inside one ayah: [start, end, rule] over that ayah's own text. */
export type TajweedSpan = [number, number, string];

/** What the data file says about itself. Word for word, never edited here. */
export type TajweedHeader = {
  meta: {
    about_ar?: string;
    source?: string;
    text_sha256?: string;
    ayah_text_sha256?: string;
    plain?: string[];
  };
  rules: string[];
  labels_ar: string[];
};

export type TajweedIndex = {
  /** the data file's rule table, in its own order */
  ruleKeys: string[];
  attribution: string;
  /** the source the attribution names, so the about screen can link to it */
  source: string;
  /** rule key -> Arabic label, straight from the data file */
  rules: Record<string, string>;
  /** "surah:ayah" the data does not settle yet; they are drawn plain */
  plain: Set<string>;
};

export type TajweedStatus = 'off' | 'loading' | 'ready' | 'unavailable';

export type TajweedState = {
  status: TajweedStatus;
  spans: Map<number, Record<string, TajweedSpan[]>>;
  index: TajweedIndex | null;
};

const pad = (n: number) => String(n).padStart(3, '0');

const num = (v: unknown): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) ? v : undefined;

/** A bare [start, end, rule] span, in any of the shapes a file may use. */
function spanOf(raw: unknown, ruleKeys?: string[]): TajweedSpan | null {
  if (Array.isArray(raw)) {
    const [s, e, rule] = raw;
    const start = num(s);
    const end = num(e);
    const key = ruleName(rule, ruleKeys);
    if (start === undefined || end === undefined || !key) return null;
    return [start, end, key];
  }
  if (raw && typeof raw === 'object') {
    const o = raw as Record<string, unknown>;
    const start = num(o.start ?? o.s);
    const end = num(o.end ?? o.e);
    const key = ruleName(o.rule ?? o.type, ruleKeys);
    if (start === undefined || end === undefined || !key) return null;
    return [start, end, key];
  }
  return null;
}

type Row = { surah?: number; ayah: number; start: number; end: number; rule: string };

/** A rule is either its key or its index into the data file's rule table. */
function ruleName(raw: unknown, ruleKeys?: string[]): string | null {
  if (typeof raw === 'string' && raw) return raw;
  const index = num(raw);
  if (index !== undefined && ruleKeys && ruleKeys[index]) return ruleKeys[index];
  return null;
}

/** A row that carries its own ayah number: [ayah, s, e, rule] or [surah, ayah, s, e, rule]. */
function rowOf(raw: unknown, ruleKeys?: string[]): Row | null {
  if (Array.isArray(raw)) {
    if (raw.length === 5) {
      const [surah, ayah, start, end, rule] = raw;
      const s = num(surah);
      const a = num(ayah);
      const b = num(start);
      const c = num(end);
      if (s === undefined || a === undefined || b === undefined || c === undefined) return null;
      const key = ruleName(rule, ruleKeys);
      if (!key) return null;
      return { surah: s, ayah: a, start: b, end: c, rule: key };
    }
    if (raw.length === 4) {
      const [ayah, start, end, rule] = raw;
      const a = num(ayah);
      const b = num(start);
      const c = num(end);
      const key = ruleName(rule, ruleKeys);
      if (a === undefined || b === undefined || c === undefined || !key) return null;
      return { ayah: a, start: b, end: c, rule: key };
    }
    return null;
  }
  if (raw && typeof raw === 'object') {
    const o = raw as Record<string, unknown>;
    const a = num(o.ayah ?? o.aya ?? o.number);
    const b = num(o.start ?? o.s);
    const c = num(o.end ?? o.e);
    const key = ruleName(o.rule ?? o.type, ruleKeys);
    if (a === undefined || b === undefined || c === undefined || !key) return null;
    return { surah: num(o.surah), ayah: a, start: b, end: c, rule: key };
  }
  return null;
}

/**
 * Turn one surah's payload into `ayah -> spans`, whatever shape it arrived in:
 * an object keyed by ayah, or a flat list of spans that each name their ayah.
 * A span that is empty or starts before the ayah is dropped here; a span that
 * runs past the end of its ayah is caught by `spansFitAyah` before painting.
 */
export function normaliseAyahSpans(
  payload: unknown,
  surah: number,
  ruleKeys?: string[],
): Record<string, TajweedSpan[]> {
  const out: Record<string, TajweedSpan[]> = {};
  const add = (ayah: number, span: TajweedSpan | null) => {
    if (!span) return;
    const [start, end, rule] = span;
    if (start < 0 || end <= start) return;
    const key = String(ayah);
    (out[key] ??= []).push([start, end, rule]);
  };

  const root = (payload ?? {}) as Record<string, unknown>;
  const table = root.a ?? root.ayahs ?? root.spans ?? payload;

  if (Array.isArray(table)) {
    for (const item of table) {
      const row = rowOf(item, ruleKeys);
      if (!row) continue;
      if (row.surah !== undefined && row.surah !== surah) continue;
      add(row.ayah, [row.start, row.end, row.rule]);
    }
  } else if (table && typeof table === 'object') {
    for (const [key, list] of Object.entries(table as Record<string, unknown>)) {
      const ayah = Number(key);
      if (!Number.isFinite(ayah)) continue;
      if (!Array.isArray(list)) continue;
      for (const item of list) add(ayah, spanOf(item, ruleKeys));
    }
  }

  for (const list of Object.values(out)) list.sort((x, y) => x[0] - y[0]);
  return out;
}

/**
 * Spans are only trusted when every one of them sits inside this ayah's own
 * text. One that crosses the boundary means the data and the text disagree,
 * and the whole ayah is drawn plain instead of coloured in the wrong place.
 */
export function spansFitAyah(spans: TajweedSpan[] | undefined, length: number): TajweedSpan[] | null {
  if (!spans || !spans.length) return null;
  for (const [start, end] of spans) {
    if (!(start >= 0 && end > start && end <= length)) return null;
  }
  return spans;
}

let headerPromise: Promise<TajweedHeader | null> | null = null;

/** The data file's own header: attribution, rule names, unsettled ayahs. */
export function loadTajweedHeader(): Promise<TajweedHeader | null> {
  headerPromise ??= fetch(`${DIR}index.json`)
    .then((res) => {
      if (!res.ok) throw new Error(String(res.status));
      return res.json() as Promise<TajweedHeader>;
    })
    .catch(() => null);
  return headerPromise;
}

const hex = (buffer: ArrayBuffer) =>
  Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, '0')).join('');

/**
 * Both hashes the data records are checked against the file the app actually
 * loads: the bytes themselves, and the 6,236 ayah strings concatenated in
 * order, which is what the offsets depend on.
 */
async function textMatches(want: string, wantAyahs: string): Promise<boolean> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) return false;
  const res = await fetch(`${BASE}data/quran.json`, { cache: 'force-cache' });
  if (!res.ok) return false;
  const bytes = await res.arrayBuffer();
  if (hex(await subtle.digest('SHA-256', bytes)) !== want.toLowerCase()) return false;
  const parsed = JSON.parse(new TextDecoder().decode(bytes)) as { surahs: { ayahs: string[] }[] };
  const joined = parsed.surahs.flatMap((s) => s.ayahs).join('');
  const ayahDigest = hex(await subtle.digest('SHA-256', new TextEncoder().encode(joined)));
  return ayahDigest === wantAyahs.toLowerCase();
}

let indexPromise: Promise<TajweedIndex | null> | null = null;

/**
 * The header, but only once the sha256 it records matches our own text file.
 * If the text ever changes under the annotations, this returns null and the
 * mushaf is drawn plain: a wrong colour on the Qur'an is worse than no colour.
 */
export function loadTajweedIndex(): Promise<TajweedIndex | null> {
  indexPromise ??= (async () => {
    const header = await loadTajweedHeader();
    const meta = header?.meta;
    if (!meta?.text_sha256 || !meta.ayah_text_sha256) return null;
    try {
      if (!(await textMatches(meta.text_sha256, meta.ayah_text_sha256))) return null;
    } catch {
      return null;
    }
    const keys = Array.isArray(header?.rules) ? header.rules : [];
    const labels = Array.isArray(header?.labels_ar) ? header.labels_ar : [];
    const rules: Record<string, string> = {};
    keys.forEach((key, i) => {
      rules[key] = labels[i] ?? key;
    });
    return {
      ruleKeys: keys,
      attribution: meta.about_ar ?? '',
      source: meta.source ?? '',
      rules,
      plain: new Set(Array.isArray(meta.plain) ? meta.plain.map(String) : []),
    };
  })();
  return indexPromise;
}

const surahCache = new Map<number, Promise<Record<string, TajweedSpan[]>>>();

function loadSurah(surah: number, index: TajweedIndex): Promise<Record<string, TajweedSpan[]>> {
  const hit = surahCache.get(surah);
  if (hit) return hit;
  const pending = fetch(`${DIR}surah-${pad(surah)}.json`)
    .then((res) => {
      if (!res.ok) throw new Error(`${res.status} ${surah}`);
      return res.json();
    })
    .then((raw) => {
      const map = normaliseAyahSpans(raw, surah, index.ruleKeys);
      for (const key of index.plain) {
        const [s, a] = key.split(':');
        if (Number(s) === surah && a) delete map[a];
      }
      return map;
    });
  surahCache.set(surah, pending);
  return pending;
}

const EMPTY_SPANS = new Map<number, Record<string, TajweedSpan[]>>();
const OFF: TajweedState = { status: 'off', spans: EMPTY_SPANS, index: null };

/** Tajweed spans for the surahs on screen, loaded one surah at a time. */
export function useTajweed(surahs: number[], enabled: boolean): TajweedState {
  const [state, setState] = useState<TajweedState>(OFF);
  const key = surahs.join(',');

  useEffect(() => {
    if (!enabled) {
      setState(OFF);
      return;
    }
    let live = true;
    setState((prev) => ({ ...prev, status: 'loading' }));
    void (async () => {
      const index = await loadTajweedIndex();
      if (!live) return;
      if (!index) {
        setState({ status: 'unavailable', spans: EMPTY_SPANS, index: null });
        return;
      }
      const wanted = key ? key.split(',').map(Number) : [];
      const list = await Promise.all(wanted.map((n) => loadSurah(n, index).catch(() => null)));
      if (!live) return;
      const spans = new Map<number, Record<string, TajweedSpan[]>>();
      list.forEach((map, i) => {
        if (map) spans.set(wanted[i], map);
      });
      setState({ status: 'ready', spans, index });
    })();
    return () => {
      live = false;
    };
  }, [key, enabled]);

  return state;
}

/** The licence line for the settings screen, exactly as the data file words it. */
export function useTajweedAttribution(): string {
  const [text, setText] = useState('');
  useEffect(() => {
    let live = true;
    void loadTajweedHeader().then((header) => {
      if (live && header?.meta?.about_ar) setText(header.meta.about_ar);
    });
    return () => {
      live = false;
    };
  }, []);
  return text;
}

/** The source the data's own attribution names, for the about screen. */
export function useTajweedSource(): string {
  const [text, setText] = useState('');
  useEffect(() => {
    let live = true;
    void loadTajweedHeader().then((header) => {
      if (live && header?.meta?.source) setText(header.meta.source);
    });
    return () => {
      live = false;
    };
  }, []);
  return text;
}
