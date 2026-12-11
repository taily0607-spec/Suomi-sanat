// Kiểm thử ngữ pháp theo giáo trình Suomen mestari: cấu trúc, đủ 5 bản dịch cùng cấu trúc, không lẫn chữ Việt, bảng/câu hỏi chỉ tiếng Phần Lan.
import { readFileSync } from 'node:fs';
import { validateMestari, localizeTopic, MESTARI_LANGS } from '../js/grammar.js';

const m = JSON.parse(readFileSync(new URL('../data/mestari.json', import.meta.url), 'utf8'));
let fail = 0;
const check = (ok, msg) => { if (!ok) { fail++; console.error('LỖI:', msg); } };
// Ký tự riêng của tiếng Việt (không gồm dấu chung với tiếng Phần Lan/Estonia như ä, ö, õ).
const VI = /[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i;
const walk = (v, out = []) => { if (typeof v === 'string') out.push(v); else if (v && typeof v === 'object') Object.values(v).forEach((x) => walk(x, out)); return out; };

check(validateMestari(m).length === 0, 'validateMestari: ' + validateMestari(m).join('; '));
check(m.books.map((b) => b.id).join() === '1,2,3,4', 'bốn quyển 1,2,3,4');
check(validateMestari({}).length > 0, 'phải báo lỗi với dữ liệu rỗng');
const topics = m.books.flatMap((b) => b.topics);
check(topics.length >= 3, 'số chủ điểm: ' + topics.length);
for (const t of topics) {
  check(t.more.length >= 4, `${t.id}: cần ≥ 5 câu kiểm tra`);
  check(t.mistakes.length >= 3 && t.examples.length >= 6 && t.sections.length >= 3, `${t.id}: nội dung quá ít`);
  check(t.sections.some((s) => s.table), `${t.id}: cần ít nhất một bảng chia`);
  const fiOnly = [...t.sections.flatMap((s) => (s.table ? walk(s.table) : [])), ...walk([t.quiz, t.more]), ...t.examples.map((e) => e.fi), ...t.words.map((w) => w.fi)];
  check(fiOnly.every((x) => !VI.test(x)), `${t.id}: bảng/câu hỏi/ví dụ Phần Lan lẫn chữ Việt`);
  for (const q of [t.quiz, ...t.more]) check(new Set(q.options).size === q.options.length, `${t.id}: đáp án trùng nhau`);
  for (const code of MESTARI_LANGS) {
    check(walk(t.tr[code]).every((x) => !VI.test(x)), `${t.id}/${code}: bản dịch còn chữ Việt`);
    const loc = localizeTopic(t, code);
    check(loc.title !== t.title && loc.examples[0].fi === t.examples[0].fi, `${t.id}/${code}: localizeTopic`);
  }
  check(localizeTopic(t, 'vi') === t, `${t.id}: tiếng Việt dùng bản gốc`);
}
const bad = structuredClone(m);
delete bad.books[0].topics[0].tr.ru;
check(validateMestari(bad).length > 0, 'phải bắt thiếu bản dịch');
const bad2 = structuredClone(m);
bad2.books[0].topics[0].tr.en.examples.pop();
check(validateMestari(bad2).length > 0, 'phải bắt bản dịch lệch số ví dụ');
if (fail) process.exit(1);
console.log(`test_mestari: OK (${topics.length} chủ điểm, ${MESTARI_LANGS.length + 1} ngôn ngữ)`);
