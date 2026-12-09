#!/usr/bin/env python3
"""Nạp nghĩa từ cho 5 ngôn ngữ vào data/i18n/*.json (khóa words).
Dùng: python3 tools/add_word_meanings.py FILE.txt   (mỗi dòng: fi|en|ru|et|ar|uk, khóa fi viết thường)
       python3 tools/add_word_meanings.py --missing LEVEL [N]   (in N từ thiếu nghĩa của cấp LEVEL, dạng fi|vi)
Từ đã có nghĩa không bị ghi đè. Kiểm tra: khóa phải là từ có trong kho, đủ 5 bản dịch, không rỗng."""
import glob, json, os, sys
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
LANGS = ['en', 'ru', 'et', 'ar', 'uk']

def load(l):
    return json.load(open(f'{ROOT}/data/i18n/{l}.json', encoding='utf8'))

def dump(d):
    f = lambda m: ',\n'.join(f'{json.dumps(k, ensure_ascii=False)}: {json.dumps(v, ensure_ascii=False)}' for k, v in m.items())
    return '{\n"ui": {\n' + f(d['ui']) + '\n},\n"words": {\n' + f(d['words']) + '\n}\n}\n'

def repo_words():
    out = {}
    for p in sorted(glob.glob(f'{ROOT}/data/packs/*.json')):
        d = json.load(open(p, encoding='utf8'))
        for w in (d['words'] if isinstance(d, dict) else d):
            out.setdefault(w['fi'].lower(), w)
    return out

if sys.argv[1] == '--missing':
    lv, n = sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 300
    have = set(load('en')['words'])
    todo = [(k, w['vi']) for k, w in repo_words().items() if w.get('level') == lv and k not in have][:n]
    print(f'# còn {len([1 for k, w in repo_words().items() if w.get("level") == lv and k not in have])} từ {lv} thiếu nghĩa; hiện {len(todo)}')
    for k, vi in todo: print(f'{k}|{vi}')
    sys.exit(0)

rows = [l.rstrip('\n').split('|') for l in open(sys.argv[1], encoding='utf8') if l.strip()]
rw = repo_words()
for r in rows:
    assert len(r) == 6, f'sai số cột: {r}'
    assert r[0] in rw, f'không có trong kho: {r[0]}'
    assert all(x.strip() for x in r), f'ô rỗng: {r}'
assert len({r[0] for r in rows}) == len(rows), 'khóa trùng trong tệp'
for i, l in enumerate(LANGS):
    p = f'{ROOT}/data/i18n/{l}.json'
    raw = open(p, encoding='utf8').read(); d = json.loads(raw)
    assert dump(d) == raw, f'{l}: định dạng tệp không khớp'
    add = 0
    for r in rows:
        if r[0] not in d['words']:
            d['words'][r[0]] = r[1 + i].strip(); add += 1
    open(p, 'w', encoding='utf8').write(dump(d))
    print(l, 'thêm', add, 'tổng words', len(d['words']))
