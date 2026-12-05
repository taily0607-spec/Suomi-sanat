import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sessionPlan, estimateDays, formatDuration, buildCourse, courseStats, courseQueue, SESSION_SECONDS, REVIEW_CAP } from '../js/courses.js';
import { scorePlacement } from '../js/placement.js';
import { store } from '../js/store.js';
import { LEVELS } from '../js/data.js';
import { openBackend } from '../js/db.js';
import { review, newCard } from '../js/srs.js';

const idx = JSON.parse(readFileSync('data/index.json', 'utf8'));
const words = idx.packs.flatMap((p) => { const j = JSON.parse(readFileSync('data/' + p, 'utf8')); return j.words ?? j; });
await store.init(await openBackend(undefined));

// phiên 10 phút không vượt thời gian
for (const due of [0, 5, 30, 200]) for (const n of [5, 8, 12]) {
  const p = sessionPlan(due, n);
  assert.ok(p.seconds <= SESSION_SECONDS, `due=${due} n=${n} seconds=${p.seconds}`);
  assert.ok(p.reviews <= REVIEW_CAP && p.news <= n);
}
assert.equal(sessionPlan(0, 8).news, 8);
assert.ok(sessionPlan(200, 12).news < 12); // nhiều từ ôn thì giảm từ mới
assert.equal(estimateDays(784, 8, 1), 98);
assert.equal(estimateDays(784, 8, 2), 49);
assert.equal(formatDuration(20), '20 ngày');
assert.match(formatDuration(98), /3\.3 tháng|khoảng 3/);

// khoá học
const per = (okByLevel) => LEVELS.flatMap((lv, i) => Array.from({ length: 6 }, (_, k) => ({ level: lv, correct: k < okByLevel[i] })));
const result = scorePlacement(per([6, 6, 5, 2, 6, 0])); // B1 đạt -> bắt đầu B2
const course = buildCourse(words, store.progress, result, { perSession: 8, sessionsPerDay: 1 }, 1_700_000_000_000);
assert.equal(course.startLevel, 'B2');
assert.equal(course.targetIds.length, words.filter((w) => w.level === 'B2').length);
assert.equal(course.perLevel.A1, '6/6');
store.addCourse(course);
assert.equal(store.activeCourse().id, course.id);

// hàng đợi: lần đầu 8 từ mới thuộc B2, không có từ ôn
let q = courseQueue(words, store.progress, 1_700_000_000_000);
assert.equal(q.fresh.length, 8); assert.equal(q.due.length, 0);
assert.ok(q.fresh.every((w) => w.level === 'B2'));
// học 8 từ (đánh giá 'good') -> mốc tiến độ cập nhật, từ mới tiếp theo khác
const now = 1_700_000_000_000;
for (const w of q.fresh) store.progress.set(w.id, review(newCard(w.id), 'good', now));
const st = courseStats(course, store.progress);
assert.equal(st.learned, 8); assert.equal(st.left, course.targetIds.length - 8);
// ngày hôm sau: 8 từ đến hạn ôn + 8 từ mới khác
q = courseQueue(words, store.progress, now + 2 * 86400000);
assert.equal(q.due.length, 8); assert.equal(q.fresh.length, 8);
assert.ok(q.fresh.every((w) => !q.due.some((d) => d.id === w.id)));
assert.ok(q.plan.seconds <= SESSION_SECONDS);

// thêm khoá mới giữ khoá cũ và tiến độ; xóa khoá không mất tiến độ từ
const c2 = buildCourse(words, store.progress, scorePlacement(per([6, 6, 6, 6, 3, 0])), {}, now + 1000);
store.addCourse(c2);
assert.equal(store.getCourses().length, 2); assert.equal(store.activeCourse().id, c2.id);
assert.equal(c2.targetIds.length, words.filter((w) => w.level === 'C1').length);
store.deleteCourse(c2.id);
assert.equal(store.activeCourse().id, course.id);
assert.equal(courseStats(course, store.progress).learned, 8);

// sao lưu có chứa khoá và khôi phục gộp không trùng
const backup = JSON.parse(JSON.stringify(store.exportBackup()));
assert.equal(backup.settings.courses.length, 1);
store.deleteCourse(course.id);
assert.equal(store.getCourses().length, 0);
await store.importBackup(backup);
assert.equal(store.getCourses().length, 1);
await store.importBackup(backup);
assert.equal(store.getCourses().length, 1);
console.log('OK: khoá học và phiên 10 phút đạt');
