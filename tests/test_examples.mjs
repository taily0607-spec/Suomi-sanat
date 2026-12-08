// Kiểm thử câu ví dụ: node tests/test_examples.mjs
import { readFile, readdir } from 'node:fs/promises';
import assert from 'node:assert/strict';

const ex = JSON.parse(await readFile('data/examples.json', 'utf8'));
const keys = new Set();
for (const f of await readdir('data/packs')) {
  const d = JSON.parse(await readFile(`data/packs/${f}`, 'utf8'));
  for (const w of d.words) keys.add(w.fi.toLowerCase());
}
let n = 0;
for (const [k, v] of Object.entries(ex)) {
  assert.equal(k, k.toLowerCase(), `khóa phải viết thường: ${k}`);
  assert.ok(keys.has(k), `ví dụ cho từ không có trong kho: ${k}`);
  assert.ok(v && typeof v.fi === 'string' && v.fi.trim(), `${k}: thiếu câu Phần Lan`);
  assert.ok(typeof v.vi === 'string' && v.vi.trim(), `${k}: thiếu bản dịch`);
  assert.ok(!v.fi.includes('|') && !v.vi.includes('|'), `${k}: có ký tự |`);
  assert.ok(!/\s{2,}/.test(v.fi + v.vi), `${k}: có khoảng trắng thừa`);
  n++;
}
console.log(`test_examples: OK (${n} câu ví dụ)`);
