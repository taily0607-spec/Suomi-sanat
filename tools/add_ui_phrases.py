#!/usr/bin/env python3
"""Thêm cụm giao diện vào data/i18n/*.json (khóa ui). Dùng: python3 tools/add_ui_phrases.py FILE.txt
Mỗi dòng: vi|en|ru|et|ar|uk (cụm tiếng Việt đúng như trong mã nguồn). Cụm đã có không bị ghi đè."""
import json, os, sys
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
LANGS = ['en', 'ru', 'et', 'ar', 'uk']
def dump(d):
    f = lambda m: ',\n'.join(f'{json.dumps(k, ensure_ascii=False)}: {json.dumps(v, ensure_ascii=False)}' for k, v in m.items())
    return '{\n"ui": {\n' + f(d['ui']) + '\n},\n"words": {\n' + f(d['words']) + '\n}\n}\n'
rows = [l.rstrip('\n').split('|') for l in open(sys.argv[1], encoding='utf8') if l.strip()]
for r in rows:
    assert len(r) == 6 and all(x.strip() for x in r), f'dòng sai: {r}'
for i, l in enumerate(LANGS):
    p = f'{ROOT}/data/i18n/{l}.json'
    raw = open(p, encoding='utf8').read(); d = json.loads(raw)
    assert dump(d) == raw, f'{l}: định dạng không khớp'
    n = 0
    for r in rows:
        if r[0] not in d['ui']: d['ui'][r[0]] = r[1 + i].strip(); n += 1
    open(p, 'w', encoding='utf8').write(dump(d))
    print(l, 'thêm', n, 'tổng ui', len(d['ui']))
