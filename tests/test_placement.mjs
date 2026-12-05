import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { buildPlacement, scorePlacement, planFrom, PER_LEVEL } from '../js/placement.js';
import { store } from '../js/store.js';
import { LEVELS } from '../js/data.js';
import { openBackend } from '../js/db.js';

const idx = JSON.parse(readFileSync('data/index.json', 'utf8'));
const words = idx.packs.flatMap((p) => JSON.parse(readFileSync('data/' + p, 'utf8')).words ?? JSON.parse(readFileSync('data/' + p, 'utf8')));
await store.init(await openBackend(undefined)); // bộ nhớ tạm khi không có IndexedDB

// buildPlacement: đúng số câu mỗi cấp, không trùng, mỗi câu có đáp án đúng
const items = buildPlacement(words, new Map());
assert.equal(items.length, PER_LEVEL * LEVELS.length);
assert.equal(new Set(items.map((i) => i.word.id)).size, items.length);
for (const it of items) assert.equal(it.q.options[it.q.correctIndex], it.word.vi);
// bỏ qua từ đã học
const seen = new Map([[items[0].word.id, { seen: 1 }]]);
assert.ok(!buildPlacement(words, seen).some((i) => i.word.id === items[0].word.id));

const mk = (okByLevel) => LEVELS.flatMap((lv, i) => Array.from({ length: 6 }, (_, k) => ({ level: lv, correct: k < okByLevel[i] })));
let r = scorePlacement(mk([6, 6, 5, 2, 6, 0]));
assert.equal(r.reached, 'B1'); assert.equal(r.startLevel, 'B2'); // dừng ở cấp đầu tiên không đạt
r = scorePlacement(mk([1, 0, 0, 0, 0, 0]));
assert.equal(r.reached, null); assert.equal(r.startLevel, 'A1');
r = scorePlacement(mk([6, 6, 6, 6, 6, 6]));
assert.equal(r.reached, 'C2'); assert.equal(r.startLevel, 'C2');

// kế hoạch
r = scorePlacement(mk([6, 6, 5, 2, 6, 0]));
const plan = planFrom(words, new Map(), r, 10);
assert.equal(plan.left, words.filter((w) => w.level === 'B2').length);
assert.equal(plan.days, Math.ceil(plan.left / 10));
assert.equal(plan.skippable.length, words.filter((w) => ['A1', 'A2', 'B1'].includes(w.level)).length);

// markKnown / unmarkKnown
const ids = items.slice(0, 5).map((i) => i.word.id);
store.progress.set(ids[0], { id: ids[0], seen: 3 }); // đã học thật: không bị ghi đè
assert.equal(store.markKnown(ids), 4);
assert.equal(store.progress.get(ids[0]).seen, 3);
assert.equal(store.knownCount(), 4);
assert.ok(store.progress.get(ids[1]).interval >= 21); // tính là đã thuộc
assert.equal(store.unmarkKnown(), 4);
assert.equal(store.knownCount(), 0);
assert.equal(store.progress.get(ids[0]).seen, 3);
console.log('OK: bài kiểm tra trình độ đạt');
