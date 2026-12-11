// Kiểm thử dữ liệu đề thi mô phỏng: cấu trúc, ID duy nhất, đủ 4 phần, đáp án hợp lệ, đủ cấp A2/B1/B2.
import { readFileSync } from 'node:fs';
import { validateExam } from '../js/skills.js';

const e = JSON.parse(readFileSync(new URL('../data/exam.json', import.meta.url), 'utf8'));
let fail = 0;
const check = (ok, msg) => { if (!ok) { fail++; console.error('LỖI:', msg); } };
const errs = validateExam(e);
check(errs.length === 0, 'validateExam: ' + errs.join('; '));
const lv = e.sets.map((s) => s.level); check(['A2', 'B1', 'B2', 'C1'].every((l) => lv.filter((x) => x === l).length >= (l === 'C1' ? 1 : 3)), 'mỗi cấp A2/B1/B2 cần >= 3 đề và có C1: ' + lv);
check(e.speakingChecklist.length >= 3 && e.writingChecklist.length >= 3, 'thiếu bảng tự đánh giá');
check(e.sets.every((s) => s.reading.length >= 2 && s.listening.length >= 2), 'mỗi đề cần >= 2 bài đọc và 2 bài nghe');
check(e.sets.every((s) => s.writing.every((w) => w.minWords >= 40)), 'đề viết cần minWords >= 40');
// Đáp án đúng không được luôn ở một vị trí (mã xáo trộn khi hiển thị, nhưng dữ liệu nên đa dạng hoặc được xáo)
check(validateExam({}).length > 0, 'validateExam phải báo lỗi với dữ liệu rỗng');
const bad = structuredClone(e);
bad.sets[0].reading[0].questions[0].answer = 9;
check(validateExam(bad).length > 0, 'phải bắt đáp án ngoài phạm vi');
for (const k of ['reading', 'listening', 'speaking', 'writing']) check((e.bank?.[k] || []).length >= 12, 'ngân hàng bài luyện ' + k + ' cần >= 12 bài');
check(['A1', 'A2', 'B1', 'B2', 'C1'].every((l) => ['reading', 'listening', 'speaking', 'writing'].every((k) => e.bank[k].some((x) => x.level === l))), 'ngân hàng cần đủ cấp A1–C1 cho mỗi kỹ năng');
if (fail) process.exit(1);
const n = e.sets.reduce((a, s) => a + s.reading.length + s.listening.length + s.speaking.length + s.writing.length, 0);
console.log(`test_exam: OK (${e.sets.length} đề, ${n} bài)`);
