// Kiểm thử chế độ Học tổng hợp: node tests/test_mixed.mjs
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import { sampleFetcher } from './fixture.mjs';
import { loadData } from '../js/data.js';
import { memoryBackend } from '../js/db.js';
import { store } from '../js/store.js';
import { startPractice, practiceAction, practiceAreaHtml, scoreOf, assignKinds, mixKinds, MIX_KINDS, _practiceSession } from '../js/practice.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = await loadData('data/', sampleFetcher(root));
const words = data.words;
await store.init?.(memoryBackend());
const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// phân bổ dạng bài
const ks = assignKinds(20, MIX_KINDS, mulberry(1));
assert.equal(ks.length, 20);
for (const k of MIX_KINDS) assert.equal(ks.filter((x) => x === k).length, 5, 'các dạng bài đều nhau');
for (let i = 1; i < ks.length; i++) assert.notEqual(ks[i], ks[i - 1], 'không lặp liền nhau');
assert.ok(new Set(ks.slice(0, 4)).size === 4, 'mỗi khối đủ cả 4 dạng');
assert.deepEqual(mixKinds(words, false), ['flash', 'quiz', 'typing'], 'không có giọng đọc thì bỏ nghe chép');
assert.deepEqual(mixKinds(words.slice(0, 1), true), ['flash', 'typing', 'listen'], 'một từ thì bỏ trắc nghiệm');

// chạy trọn một phiên với đủ 4 dạng
await store.resetProgress();
startPractice({ mode: 'mixed', deck: words.slice(0, 8), allWords: words, dir: 'mix', length: 0, rnd: mulberry(7), speech: true });
const s = () => _practiceSession();
const seen = new Set();
let guard = 0;
while (s().state !== 'done' && guard++ < 50) {
  practiceAreaHtml();
  const it = s().items[s().i];
  seen.add(it.kind);
  const html = practiceAreaHtml();
  const wrong = guard % 5 === 0; // thỉnh thoảng trả lời sai
  if (it.kind === 'flash') {
    assert.equal(practiceAction('rate', 'good'), false, 'phải lật thẻ trước khi chấm');
    assert.match(html, /data-action="flip"/);
    assert.equal(practiceAction('flip'), true);
    assert.match(practiceAreaHtml(), /data-payload="again"/);
    assert.equal(practiceAction('choose', 0), false);
    assert.equal(practiceAction('rate', wrong ? 'again' : 'good'), true);
  } else if (it.kind === 'quiz') {
    assert.equal(practiceAction('flip'), false);
    assert.equal(practiceAction('submit', 'x'), false, 'trắc nghiệm không nhận nhập chữ');
    assert.equal(practiceAction('choose', wrong ? (it.q.correctIndex + 1) % it.q.options.length : it.q.correctIndex), true);
  } else if (it.kind === 'listen') {
    assert.match(html, /Gõ từ bạn nghe được/);
    assert.ok(!html.includes('fc-text'), 'nghe chép không được lộ từ trên màn hình');
    assert.equal(practiceAction('submit', wrong ? 'zzz' : it.word.fi), true);
  } else {
    const exp = it.dir === 'fi-vi' ? it.word.vi : it.word.fi;
    assert.equal(practiceAction('submit', wrong ? 'zzz' : exp), true);
  }
  assert.match(practiceAreaHtml(), /id="next-btn"/);
  assert.equal(practiceAction('next'), true);
}
assert.equal(s().state, 'done');
for (const k of MIX_KINDS) assert.ok(seen.has(k), 'đã gặp dạng ' + k);
const wrongCount = s().results.filter((r) => !r.retry && !r.correct).length;
assert.equal(s().items.length, 8 + wrongCount, 'từ sai được đưa lại một lần');
const retries = s().items.filter((i) => i.retry);
assert.ok(retries.every((r) => r.kind !== s().items.find((i) => !i.retry && i.word.id === r.word.id).kind), 'ôn lại bằng dạng bài khác');
const sc = scoreOf(s().results);
assert.equal(sc.total, 8);
assert.match(practiceAreaHtml(), /Kết quả/);
console.log('test_mixed: OK (', [...seen].join(', '), ')');
