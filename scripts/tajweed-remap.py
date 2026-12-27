#!/usr/bin/env python3
"""Re-derive cpfair/quran-tajweed annotations onto our own text.

The annotations in data/tajweed.json index the Tanzil Uthmani 2017 text. Our
quran.json is a different orthography (tatweel before the superscript alef, the
hamza written as a combining mark, extra pause marks), so the indices cannot be
used as they are.

For every ayah: normalise both strings the same way (NFC, drop tatweel), align
them character by character, and carry each annotation's span across. A span is
kept only when the letters it covers in our text are the same letters it covered
in the source. Pause marks are then cut out of the span so a waqf sign never
takes a colour.

Output: public/data/quran/tajweed/surah-NNN.json  ->  { n, a: { "<ayah>": [[start, end, rule], ...] } }

Run: python3 scripts/tajweed-remap.py <dump-dir>
"""
import hashlib
import json
import sys
import unicodedata
from difflib import SequenceMatcher
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DUMP = Path(sys.argv[1] if len(sys.argv) > 1 else '/workspace/data')
OUT = ROOT / 'public' / 'data' / 'quran' / 'tajweed'
TEXT = ROOT / 'public' / 'data' / 'quran.json'

# rule key -> Arabic name. Every key that can appear in a span is named here, so
# the reader's colour guide is built from this table and never from the code.
RULES = {
    'hamzat_wasl': 'همزة الوصل',
    'lam_shamsiyyah': 'لام شمسية',
    'madd_2': 'مدّ طبيعي',
    'madd_246': 'مدّ جائز',
    'madd_6': 'مدّ لازم',
    'madd_munfasil': 'مدّ منفصل',
    'madd_muttasil': 'مدّ متصل',
    'ghunnah': 'غنّة',
    'ikhfa': 'إخفاء',
    'ikhfa_shafawi': 'إخفاء شفوي',
    'idghaam_ghunnah': 'إدغام بغنّة',
    'idghaam_no_ghunnah': 'إدغام بغير غنّة',
    'idghaam_shafawi': 'إدغام شفوي',
    'idghaam_mutajanisayn': 'إدغام متجانسين',
    'idghaam_mutaqaribayn': 'إدغام متقاربين',
    'iqlab': 'إقلاب',
    'qalqalah': 'قلقلة',
    'silent': 'حرف لا يُنطق',
}

# The three ayahs where our text differs from the reference by a real edit rather
# than an inserted mark: the annotations are not settled there, so they stay plain.
PLAIN = ['11:13', '12:39', '12:41']

# rule order and Arabic labels, fixed by the annotations format
RULE_ORDER = ['ghunnah', 'idghaam_ghunnah', 'idghaam_no_ghunnah', 'idghaam_mutajanisayn',
              'idghaam_mutaqaribayn', 'idghaam_shafawi', 'ikhfa', 'ikhfa_shafawi', 'iqlab',
              'madd_2', 'madd_246', 'madd_muttasil', 'madd_munfasil', 'madd_6', 'qalqalah',
              'hamzat_wasl', 'lam_shamsiyyah', 'silent']
LABELS = ['غُنّة', 'إدغام بغُنّة', 'إدغام بغير غُنّة', 'إدغام متجانسين', 'إدغام متقاربين',
          'إدغام شفوي', 'إخفاء', 'إخفاء شفوي', 'إقلاب', 'مدّ طبيعي (حركتان)',
          'مدّ عارض للسكون (٢ أو ٤ أو ٦)', 'مدّ متصل (واجب)', 'مدّ منفصل (جائز)',
          'مدّ لازم (٦ حركات)', 'قلقلة', 'همزة وصل', 'لام شمسية', 'حرف لا يُنطق']

ATTRIBUTION = ('أحكام التجويد مأخوذة من مشروع quran-tajweed (github.com/cpfair/quran-tajweed). '
               'يذكر ملف README في المشروع أن ملف البيانات مرخّص برخصة Creative Commons '
               'Attribution 4.0، وإن لم يكن في المستودع ملف ترخيص. النص القرآني من مشروع تنزيل '
               '(tanzil.net) وفق شروط استخدامه. أُعيد احتساب مواضع الأحكام على نص هذا التطبيق '
               'ومقارنتها بمخرجات مولّد المشروع.')

TATWEEL = '\u0640'
PAUSE = set(range(0x06D6, 0x06EE))

def is_mark(c):
    o = ord(c)
    return (c == TATWEEL or 0x064B <= o <= 0x065F or o == 0x0670
            or 0x06D6 <= o <= 0x06ED or 0x0610 <= o <= 0x061A or unicodedata.combining(c))

def letters(s):
    return ''.join(c for c in s if not is_mark(c) and not c.isspace())

def normalise(raw):
    """NFC + drop tatweel, and remember where each raw index landed."""
    s = unicodedata.normalize('NFC', raw)
    if len(s) != len(raw):
        s = raw
    out, index = [], []
    for ch in s:
        if ch == TATWEEL:
            index.append(None)
        else:
            index.append(len(out))
            out.append(ch)
    return ''.join(out), index

def alignment(src, tgt):
    """src index -> tgt index, with proportional pairing inside replaced runs."""
    m = {}
    for tag, i1, i2, j1, j2 in SequenceMatcher(None, src, tgt, autojunk=False).get_opcodes():
        if tag == 'equal':
            for k in range(i2 - i1):
                m[i1 + k] = j1 + k
        elif tag == 'replace' and i2 > i1 and j2 > j1:
            n, o = i2 - i1, j2 - j1
            for k in range(n):
                m[i1 + k] = min(j1 + (k * o) // n, j2 - 1)
    return m

def cut_pause_marks(tgt, q0, q1):
    """Split a span so no waqf sign is painted."""
    out, start = [], None
    for i in range(q0, q1):
        if ord(tgt[i]) in PAUSE:
            if start is not None:
                out.append((start, i))
                start = None
        elif start is None:
            start = i
    if start is not None:
        out.append((start, q1))
    return out

def main():
    quran = json.load(open(ROOT / 'public' / 'data' / 'quran.json', encoding='utf-8'))
    ours = {(s['n'], i): a for s in quran['surahs'] for i, a in enumerate(s['ayahs'], 1)}
    annotations = json.load(open(DUMP / 'tajweed.json', encoding='utf-8'))
    source = {}
    for line in open(DUMP / 'quran-uthmani-2017.txt', encoding='utf-8'):
        parts = line.rstrip('\n').split('|', 2)
        if len(parts) == 3:
            source[(int(parts[0]), int(parts[1]))] = parts[2]

    per_surah = {}
    kept = dropped = bad = plain_skipped = 0
    for entry in annotations:
        key = (entry['surah'], entry['ayah'])
        tgt, _ = normalise(ours[key])
        src, index = normalise(source[key])
        m = {i: i for i in range(len(src))} if src == tgt else alignment(src, tgt)
        spans = []
        for a in entry['annotations']:
            raw = [index[i] for i in range(a['start'], min(a['end'], len(index))) if index[i] is not None]
            if not raw:
                continue
            got = [m[i] for i in range(min(raw), max(raw) + 1) if i in m]
            if not got:
                dropped += 1
                continue
            q0, q1 = min(got), max(got) + 1
            if letters(src[min(raw):max(raw) + 1]) != letters(tgt[q0:q1]):
                dropped += 1
                continue
            for s, e in cut_pause_marks(tgt, q0, q1):
                # a span that does not sit inside this ayah's own text is a bug:
                # drop it rather than colour the wrong letters
                if not (0 <= s < e <= len(ours[key])):
                    bad += 1
                    continue
                spans.append([s, e, a['rule']])
            kept += 1
        if f"{entry['surah']}:{entry['ayah']}" in PLAIN:
            plain_skipped += len(spans)
            spans = []
        if spans:
            per_surah.setdefault(entry['surah'], {})[str(entry['ayah'])] = spans

    OUT.mkdir(parents=True, exist_ok=True)
    header = {
        'v': 1,
        'text': {
            'path': 'data/quran.json',
            'sha256': hashlib.sha256(TEXT.read_bytes()).hexdigest(),
        },
        'attribution': ATTRIBUTION,
        'rules': RULES,
        'plain': PLAIN,
        'surahs': sorted(per_surah),
    }
    (OUT / 'index.json').write_text(
        json.dumps(header, ensure_ascii=False, indent=1), encoding='utf-8')
    total = 0
    for n, ayahs in per_surah.items():
        path = OUT / f'surah-{n:03d}.json'
        payload = json.dumps({'n': n, 'a': ayahs}, ensure_ascii=False, separators=(',', ':'))
        path.write_text(payload, encoding='utf-8')
        total += len(payload.encode('utf-8'))
    # one document in the annotations format: meta, rules, labels_ar, ayahs
    quran = json.loads(TEXT.read_text(encoding='utf-8'))
    index = {r: i for i, r in enumerate(RULE_ORDER)}
    flat = []
    for surah in quran['surahs']:
        for ayah_no in range(1, len(surah['ayahs']) + 1):
            flat.append([[a, b, index[r]] for a, b, r in per_surah.get(surah['n'], {}).get(str(ayah_no), [])])
    strings = [a for s in quran['surahs'] for a in s['ayahs']]
    document = {
        'meta': {
            'format': 'tajweed-annotations/1',
            'text': 'public/data/quran.json (Noor, as shipped)',
            'text_sha256': header['text']['sha256'],
            'ayah_text_sha256': hashlib.sha256(''.join(strings).encode('utf-8')).hexdigest(),
            'ayah_count': len(flat),
            'rule_count': len(RULE_ORDER),
            'span_count': sum(len(a) for a in flat),
            'order': 'mushaf order; ayahs[i] is the (i+1)-th ayah, 1:1 first, 114:6 last',
            'span': '[start, end, rule] codepoint offsets into the ayah string, end exclusive',
            'source': 'quran-tajweed (github.com/cpfair/quran-tajweed)',
            'source_licence': 'README states CC BY 4.0 for the data file; no LICENSE file in the repository',
            'about_ar': ATTRIBUTION,
            'notes': ('Spans come from the upstream annotations on the upstream reference text, remapped by '
                      'character alignment onto our own quran.json; pause marks are cut out of every span and a '
                      'span is kept only when the letters it covers are the same letters it covered upstream. '
                      'The three ayahs whose text differs by a real edit (11:13, 12:39, 12:41) stay plain.'),
        },
        'rules': RULE_ORDER,
        'labels_ar': LABELS,
        'ayahs': flat,
    }
    (ROOT / 'data' / 'tajweed-annotations.json').write_text(
        json.dumps(document, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(json.dumps({'surahs': len(per_surah), 'spans_kept': kept, 'spans_dropped': dropped,
                      'spans_out_of_bounds': bad, 'spans_on_unsettled_ayahs': plain_skipped, 'bytes': total,
                      'text_sha256': header['text']['sha256']}, ensure_ascii=False))

if __name__ == '__main__':
    main()
