// Kiểm thử dữ liệu đề thi mô phỏng: cấu trúc, ID duy nhất, đủ 4 phần, đáp án hợp lệ, đủ cấp A2/B1/B2.
import { readFileSync } from 'node:fs';
import { validateExam } from '../js/skills.js';

const e = JSON.parse(readFileSync(new URL('../data/exam.json', import.meta.url), 'utf8'));
let fail = 0;
const check = (ok, msg) => { if (!ok) { fail++; console.error('LỖI:', msg); } };
const errs = validateExam(e);
check(errs.length === 0, 'validateExam: ' + errs.join('; '));
check(e.sets.map((s) => s.level).join(',') === 'A2,B1,B2', 'các cấp: ' + e.sets.map((s) => s.level));
check(e.speakingChecklist.length >= 3 && e.writingChecklist.length >= 3, 'thiếu bảng tự đánh giá');
check(e.sets.every((s) => s.reading.length >= 2 && s.listening.length >= 2), 'mỗi đề cần >= 2 bài đọc và 2 bài nghe');
check(e.sets.every((s) => s.writing.every((w) => w.minWords >= 40)), 'đề viết cần minWords >= 40');
// Đáp án đúng không được luôn ở một vị trí (mã xáo trộn khi hiển thị, nhưng dữ liệu nên đa dạng hoặc được xáo)
check(validateExam({}).length > 0, 'validateExam phải báo lỗi với dữ liệu rỗng');
const bad = structuredClone(e);
bad.sets[0].reading[0].questions[0].answer = 9;
check(validateExam(bad).length > 0, 'phải bắt đáp án ngoài phạm vi');
if (fail) process.exit(1);
const n = e.sets.reduce((a, s) => a + s.reading.length + s.listening.length + s.speaking.length + s.writing.length, 0);
console.log(`test_exam: OK (${e.sets.length} đề, ${n} bài)`);
