// Kiểm thử dữ liệu ngữ pháp: cấu trúc, ID duy nhất, đủ 7 cấp A0–C2, mỗi chủ điểm có ví dụ và câu kiểm tra hợp lệ.
import { readFileSync } from 'node:fs';
import { validateGrammar } from '../js/grammar.js';

const g = JSON.parse(readFileSync(new URL('../data/grammar.json', import.meta.url), 'utf8'));
const errors = validateGrammar(g);
const ids = g.levels.map((l) => l.id).join(',');
const total = g.levels.reduce((n, l) => n + l.topics.length, 0);
let fail = 0;
const check = (ok, msg) => { if (!ok) { fail++; console.error('LỖI:', msg); } };
check(errors.length === 0, 'validateGrammar: ' + errors.join('; '));
check(ids === 'A0,A1,A2,B1,B2,C1,C2', 'thứ tự cấp độ: ' + ids);
check(g.levels.every((l) => l.topics.length >= 3), 'mỗi cấp cần ít nhất 3 chủ điểm');
check(total >= 30, 'tổng chủ điểm: ' + total);
check(validateGrammar({}).length > 0, 'validateGrammar phải báo lỗi với dữ liệu rỗng');
const bad = structuredClone(g);
bad.levels[0].topics[0].quiz.answer = 9;
check(validateGrammar(bad).length > 0, 'validateGrammar phải bắt đáp án ngoài phạm vi');
check(g.levels.every((l) => l.topics.every((t) => t.tip && t.mistakes && t.mistakes.length && t.more && t.more.length >= 2)), 'mỗi chủ điểm cần mẹo, lỗi thường gặp và ≥ 3 câu kiểm tra');
const bad2 = structuredClone(g);
bad2.levels[0].topics[0].more[0].answer = 9;
check(validateGrammar(bad2).length > 0, 'validateGrammar phải bắt câu kiểm tra thêm sai');
if (fail) process.exit(1);
console.log(`test_grammar: OK (${total} chủ điểm, ${g.levels.length} cấp)`);
