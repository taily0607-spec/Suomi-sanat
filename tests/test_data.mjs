// Kiểm thử module dữ liệu bằng Node (không cần trình duyệt): node tests/test_data.mjs
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import { sampleFetcher } from './fixture.mjs';
import { loadData, validateWord, wordsByLevel, wordsByTopic, countBy, LEVELS } from '../js/data.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fetcher = sampleFetcher(root);

const data = await loadData('data/', fetcher);

assert.equal(data.words.length, 30, 'phải có đúng 30 từ mẫu');
assert.deepEqual(data.warnings, [], 'không được có cảnh báo dữ liệu');
assert.equal(new Set(data.words.map((w) => w.id)).size, 30, 'ID phải duy nhất');

const perLevel = countBy(data.words, 'level');
for (const lv of LEVELS) assert.equal(perLevel[lv], 5, `${lv} phải có 5 từ`);
assert.equal(wordsByLevel(data.words, 'B1').length, 5);

// Mọi chủ đề được dùng phải tồn tại trong topics.json
const topicIds = new Set(data.topics.map((t) => t.id));
for (const w of data.words) {
  assert.ok(!w.topic || topicIds.has(w.topic), `${w.id}: chủ đề không tồn tại "${w.topic}"`);
  assert.ok(w.id.startsWith(w.level.toLowerCase()), `${w.id}: ID không khớp cấp độ`);
}
assert.ok(wordsByTopic(data.words, 'greetings').length >= 2);

// Kiểm tra xác thực & xử lý dữ liệu xấu
assert.match(validateWord({ id: 'x', fi: 'a', vi: 'b', level: 'Z9' }), /cấp độ/);
assert.match(validateWord({ id: 'x', fi: '', vi: 'b', level: 'A1' }), /fi/);
assert.equal(validateWord({ id: 'x', fi: 'a', vi: 'b', level: 'A1' }), null);

const bad = await loadData('d/', async (u) => {
  if (u.endsWith('index.json')) return { packs: ['p.json', 'missing.json'] };
  if (u.endsWith('p.json')) return { words: [
    { id: '1', fi: 'a', vi: 'b', level: 'A1' },
    { id: '1', fi: 'c', vi: 'd', level: 'A1' },   // trùng ID
    { id: '2', fi: 'e', vi: '', level: 'A1' },    // thiếu nghĩa
  ] };
  throw new Error('404');
});
assert.equal(bad.words.length, 1);
assert.equal(bad.warnings.length, 3);

console.log('OK: tất cả kiểm thử dữ liệu đều đạt (%d từ, %d chủ đề)', data.words.length, data.topics.length);
