#!/usr/bin/env python3
"""Thêm chủ điểm vào data/mestari.json (ngữ pháp theo giáo trình Suomen mestari).
Dùng: python3 tools/add_mestari.py BOOK batch.json   (BOOK = 1, 2, 3 hoặc 4; batch.json là mảng chủ điểm)
Chủ điểm đã có (trùng id) bị bỏ qua. Cấu trúc chủ điểm: xem validateMestari trong js/grammar.js."""
import json, os, sys
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
PATH = f'{ROOT}/data/mestari.json'
BOOKS = [
 dict(id='1', level='A0–A1.3', desc='Động từ, bậc phụ âm, mệnh lệnh, partitiivi, genetiivi, hậu vị',
  tr=dict(en=dict(desc='Verbs, consonant gradation, imperative, partitive, genitive, postpositions'),
          ru=dict(desc='Глаголы, чередование ступеней, повелительное наклонение, партитив, генитив, послелоги'),
          et=dict(desc='Verbid, astmevaheldus, käskiv kõneviis, partitiiv, genitiiv, tagasõnad'),
          ar=dict(desc='الأفعال، تدرّج الحروف الساكنة، الأمر، partitiivi، genetiivi، أدوات ما بعد الاسم'),
          uk=dict(desc='Дієслова, чергування ступенів, наказовий спосіб, партитив, генітив, післяйменники'))),
 dict(id='2', level='A1.3–A2.1', desc='Quá khứ, hoàn thành, rektio, infinitiivi 3–4, tân ngữ, số nhiều các cách',
  tr=dict(en=dict(desc='Past tense, perfect, rection, infinitives 3–4, object, plural cases'),
          ru=dict(desc='Прошедшее время, перфект, управление, инфинитивы 3–4, дополнение, падежи множественного числа'),
          et=dict(desc='Minevik, perfekt, rektsioon, 3.–4. infinitiiv, objekt, mitmuse käänded'),
          ar=dict(desc='الماضي، المضارع التام، تعدية الأفعال، المصدر 3–4، المفعول به، حالات الجمع'),
          uk=dict(desc='Минулий час, перфект, керування, інфінітиви 3–4, додаток, відмінки множини'))),
 dict(id='3', level='A2.2–B1.1', desc='Điều kiện, bị động, translatiivi và essiivi, so sánh, ngoại động từ, động từ cảm xúc',
  tr=dict(en=dict(desc='Conditional, passive, translative and essive, comparison, transitivity, feeling verbs'),
          ru=dict(desc='Условное наклонение, пассив, транслатив и эссив, сравнение, переходность, глаголы чувств'),
          et=dict(desc='Tingiv kõneviis, passiiv, translatiiv ja essiiv, võrdlus, transitiivsus, tundeverbid'),
          ar=dict(desc='الشرط، المبني للمجهول، حالتا translatiivi وessiivi، المقارنة، تعدّي الفعل، أفعال المشاعر'),
          uk=dict(desc='Умовний спосіб, пасив, транслатив і ессив, порівняння, перехідність, дієслова почуттів'))),
 dict(id='4', level='B1.2–B2', desc='Phân từ, mệnh đề rút gọn, mệnh đề quan hệ, văn viết trang trọng',
  tr=dict(en=dict(desc='Participles, reduced clauses, relative clauses, formal written style'),
          ru=dict(desc='Причастия, сокращённые придаточные, относительные придаточные, официальный письменный стиль'),
          et=dict(desc='Kesksõnad, lühendatud lauseosad, siduslaused, ametlik kirjakeel'),
          ar=dict(desc='الصفات الفعلية، اختصار الجمل الفرعية، جمل الصلة، الأسلوب الكتابي الرسمي'),
          uk=dict(desc='Дієприкметники, скорочені підрядні, означальні підрядні, офіційний писемний стиль'))),
]
NOTE = ('Ngữ pháp bám theo phạm vi ngữ pháp từng quyển của giáo trình Suomen mestari (Finn Lectura). '
        'Mục lục chi tiết từng bài không công bố nên các chủ điểm được sắp theo phạm vi của quyển; nội dung do AI soạn, không sao chép sách.')

def load():
    if os.path.exists(PATH):
        return json.load(open(PATH, encoding='utf8'))
    return dict(version=1, note=NOTE, books=[dict(b, topics=[]) for b in BOOKS])

def dump(m):
    out = ['{', f'"version": {m["version"]},', f'"note": {json.dumps(m["note"], ensure_ascii=False)},', '"books": [']
    bs = []
    for b in m['books']:
        head = {k: v for k, v in b.items() if k != 'topics'}
        tp = ',\n'.join(json.dumps(t, ensure_ascii=False, separators=(',', ':')) for t in b['topics'])
        h = json.dumps(head, ensure_ascii=False, separators=(',', ':'))[:-1]
        bs.append(f'{h},\n"topics": [\n{tp}\n]}}')
    out.append(',\n'.join(bs))
    out.append(']\n}')
    return '\n'.join(out) + '\n'

if __name__ == '__main__':
    m = load()
    for b in BOOKS:
        if not any(x['id'] == b['id'] for x in m['books']): m['books'].append(dict(b, topics=[]))
    if len(sys.argv) == 3:
        book = next(b for b in m['books'] if b['id'] == sys.argv[1])
        have = {t['id'] for b in m['books'] for t in b['topics']}
        new = [t for t in json.load(open(sys.argv[2], encoding='utf8')) if t['id'] not in have]
        book['topics'].extend(new)
        print('thêm', len(new), 'chủ điểm vào quyển', sys.argv[1])
    open(PATH, 'w', encoding='utf8').write(dump(m))
