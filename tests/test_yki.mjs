// Kiểm thử bộ từ vựng YKI: node tests/test_yki.mjs
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import { loadData, LEVELS } from '../js/data.js';
import { makeQuestion } from '../js/practice.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const real = async (u) => JSON.parse(await readFile(path.join(root, u), 'utf8'));
const data = await loadData('data/', real);
assert.deepEqual(data.warnings, [], 'bộ dữ liệu thật không được có cảnh báo');
const extra = data.words.filter((w) => !/^[a-c][12]-\d+$/.test(w.id)); // mọi từ ngoài bộ mẫu
assert.ok(extra.length >= 700, `chỉ có ${extra.length} từ`);
assert.equal(data.words.length, 30 + extra.length);
assert.ok(extra.filter((w) => w.id.startsWith('yki-')).length >= 261);
const topicIds = new Set(data.topics.map((t) => t.id));
const fiSeen = new Set(data.words.slice(0, 30).map((w) => w.fi.toLowerCase()));
for (const w of extra) {
  assert.ok(LEVELS.includes(w.level), w.id);
  assert.ok(topicIds.has(w.topic), `${w.id}: chủ đề lạ ${w.topic}`);
  assert.ok(w.pos, `${w.id}: thiếu loại từ`);
  assert.ok(!fiSeen.has(w.fi.toLowerCase()), `trùng từ ${w.fi}`); fiSeen.add(w.fi.toLowerCase());
  assert.ok(!/[|]/.test(w.fi + w.vi), `${w.id}: ký tự lạ`);
  assert.equal(w.fi, w.fi.trim()); assert.equal(w.vi, w.vi.trim());
}
const ids = new Set(data.words.map((w) => w.id)); assert.equal(ids.size, data.words.length, 'ID trùng');
for (const w of data.words) for (const dir of ['fi-vi', 'vi-fi']) {
  const q = makeQuestion(w, data.words, dir);
  assert.equal(new Set(q.options).size, 4, `${w.id} ${dir}: đáp án trùng`);
}
console.log(`OK: ${extra.length} từ ngoài bộ mẫu hợp lệ; tổng ${data.words.length} từ, ${data.topics.length} chủ đề`);
