#!/usr/bin/env python3
"""Verify a tajweed annotations file and split it for the reader.

The source file is one document: `meta`, `rules`, `labels_ar` and `ayahs`
(6,236 flat arrays of [start, end, ruleIndex] in mushaf order, offsets into the
ayah string, end exclusive). This script checks it against our own text before
anything is written, then emits:

  public/data/quran/tajweed/index.json        meta + rules + labels + hashes
  public/data/quran/tajweed/surah-NNN.json    { n, a: { "<ayah>": [[s, e, ruleIndex], ...] } }

Both hashes in meta are asserted against public/data/quran.json: the file's own
sha256, and the sha256 of the 6,236 ayah strings concatenated in order, which is
what the offsets actually depend on. A mismatch stops the build: a wrong colour
on the Qur'an is worse than no colour.

Run: python3 scripts/tajweed-build.py <annotations.json>
"""
import hashlib
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TEXT = ROOT / 'public' / 'data' / 'quran.json'
OUT = ROOT / 'public' / 'data' / 'quran' / 'tajweed'


def main() -> None:
    src = Path(sys.argv[1] if len(sys.argv) > 1 else '/downloads/tajweed-annotations.json')
    data = json.loads(src.read_text(encoding='utf-8'))
    meta, rules, labels, ayahs = data['meta'], data['rules'], data['labels_ar'], data['ayahs']

    raw = TEXT.read_bytes()
    text_sha = hashlib.sha256(raw).hexdigest()
    quran = json.loads(raw)
    strings = [a for s in quran['surahs'] for a in s['ayahs']]
    ayah_sha = hashlib.sha256(''.join(strings).encode('utf-8')).hexdigest()

    report = {
        'text_sha256': text_sha,
        'text_matches': text_sha == meta.get('text_sha256'),
        'ayah_text_sha256': ayah_sha,
        'ayah_text_matches': ayah_sha == meta.get('ayah_text_sha256'),
        'ayahs': len(ayahs),
        'text_ayahs': len(strings),
    }
    if not (report['text_matches'] and report['ayah_text_matches']):
        print(json.dumps({**report, 'written': False}, ensure_ascii=False))
        raise SystemExit('text does not match the hashes in the annotations file; nothing written')

    if len(rules) != len(labels):
        raise SystemExit('rules and labels_ar are not the same length')

    per_surah, bounds, spans, empty = {}, 0, 0, 0
    i = 0
    for n, surah in enumerate(quran['surahs'], 1):
        table = {}
        for ayah in range(1, len(surah['ayahs']) + 1):
            text_len = len(strings[i])
            spans_here = []
            for s, e, r in ayahs[i]:
                if not (0 <= s < e <= text_len) or not (0 <= r < len(rules)):
                    bounds += 1
                    continue
                spans_here.append([s, e, r])
            if spans_here:
                table[str(ayah)] = spans_here
                spans += len(spans_here)
            else:
                empty += 1
            i += 1
        per_surah[n] = table

    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob('surah-*.json'):
        old.unlink()
    total = 0
    for n, table in per_surah.items():
        payload = json.dumps({'n': n, 'a': table}, ensure_ascii=False, separators=(',', ':'))
        (OUT / f'surah-{n:03d}.json').write_text(payload, encoding='utf-8')
        total += len(payload.encode('utf-8'))

    header = {
        'v': 1,
        'meta': {**meta, 'text_sha256': text_sha, 'ayah_text_sha256': ayah_sha},
        'rules': rules,
        'labels_ar': labels,
        'ayah_count': len(strings),
        'span_count': spans,
        'surahs': sorted(per_surah),
    }
    (OUT / 'index.json').write_text(json.dumps(header, ensure_ascii=False, indent=1), encoding='utf-8')
    print(json.dumps({**report, 'written': True, 'spans': spans, 'spans_dropped': bounds,
                      'empty_ayahs': empty, 'bytes': total}, ensure_ascii=False))


if __name__ == '__main__':
    main()
