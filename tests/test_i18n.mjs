// Kiểm thử đa ngôn ngữ: từ điển giao diện, nghĩa từ A1, không lẫn chữ Việt trong bản dịch.
import { readFileSync } from 'node:fs';
import { compileDictionary, translateText, LANGS } from '../js/i18n.js';
const rd = (f) => JSON.parse(readFileSync(new URL('../data/' + f, import.meta.url), 'utf8'));
let fail = 0;
const check = (ok, msg) => { if (!ok) { fail++; console.error('LỖI:', msg); } };
const VI = /[àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđ]/i;
const base = rd('i18n/en.json');
const uiKeys = Object.keys(base.ui);
const words = [];
for (const f of rd('index.json').packs) for (const w of rd(f).words) words.push(w);
const all = new Set(words.map((w) => w.fi.toLowerCase()));
const a2 = new Set(words.filter((w) => w.level === 'A2').map((w) => w.fi.toLowerCase()));
const a1 = new Set(words.filter((w) => w.level === 'A1').map((w) => w.fi.toLowerCase()));
for (const code of Object.keys(LANGS).filter((c) => c !== 'vi')) {
  const d = rd(`i18n/${code}.json`);
  check(Object.keys(d.ui).length === uiKeys.length && uiKeys.every((k) => d.ui[k]), `${code}: thiếu cụm giao diện`);
  check(Object.values(d.ui).every((v) => !VI.test(v)), `${code}: bản dịch giao diện còn chữ Việt`);
  const miss = [...a1].filter((k) => !d.words[k]);
  check(miss.length === 0, `${code}: thiếu nghĩa từ A1: ${miss.slice(0, 5).join(', ')} (${miss.length})`);
  const orphan = Object.keys(d.words).filter((k) => !all.has(k));
  check(orphan.length === 0, `${code}: nghĩa từ có khóa không có trong kho: ${orphan.slice(0, 5).join(', ')}`);
  check(Object.keys(d.words).length === Object.keys(base.words).length, `${code}: số từ khác en.json`);
  check(Object.values(d.words).every((v) => v && !VI.test(v)), `${code}: nghĩa từ còn chữ Việt hoặc rỗng`);
}
const en = rd('i18n/en.json').ui;
const re = compileDictionary(en);
check(translateText('12 từ đến hạn · 3 từ mới', re, en) === '12 words due · 3 new words', 'dịch cụm có số: ' + translateText('12 từ đến hạn · 3 từ mới', re, en));
check(translateText('Học bài', re, en) === 'Lesson', 'cụm dài ưu tiên');
check(translateText('Không liên quan', re, en) === 'Không liên quan', 'không đổi văn bản lạ');
check(translateText('vesi', re, en) === 'vesi', 'không đụng từ Phần Lan');
if (fail) process.exit(1);
const a2n = [...a2].filter((k) => base.words[k]).length;
console.log('test_i18n: OK (5 ngôn ngữ, ' + a1.size + ' từ A1, ' + a2n + '/' + a2.size + ' từ A2, ' + uiKeys.length + ' cụm giao diện)');
