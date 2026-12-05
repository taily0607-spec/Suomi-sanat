// Kiểm thử logic thuần của giai đoạn 2: node tests/test_logic.mjs
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import { sampleFetcher } from './fixture.mjs';
import { loadData } from '../js/data.js';
import { normalize, searchWords } from '../js/search.js';
import { buildDeck, shuffle, studyChooserView } from '../js/flashcard.js';
import { isSpeechSupported, speak, hasFinnishVoice } from '../js/speech.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = await loadData('data/', sampleFetcher(root));

// normalize
assert.equal(normalize('  Ýêu  Đời '), 'yeu doi');
assert.equal(normalize('ÄÖå'), 'aoa');

// tìm kiếm
const ids = (q) => searchWords(data.words, q).map((w) => w.id);
assert.deepEqual(ids('vesi'), ['a1-003']);                 // từ Phần Lan
assert.deepEqual(ids('nuoc'), ['a1-003']);                 // nghĩa Việt, không dấu
assert.deepEqual(ids('NƯỚC'), ['a1-003']);                 // hoa + có dấu
assert.equal(ids('paattaa')[0], 'b1-003');                 // päättää gõ không dấu ä
assert.equal(ids('sa')[0], 'a2-005');                      // "sää" bắt đầu bằng "sa" được xếp trước
assert.deepEqual(ids(''), []);
assert.deepEqual(ids('zzzzqq'), []);
assert.ok(ids('chuyen di').includes('a2-002'));            // cụm nhiều từ
assert.ok(ids('Helsinki').includes('b1-003'));             // tìm trong câu ví dụ

// bộ thẻ
assert.equal(buildDeck(data.words, 'all').length, 30);
assert.equal(buildDeck(data.words, 'level-C1').length, 5);
assert.equal(buildDeck(data.words, 'topic-greetings').length, 2);
assert.equal(buildDeck(data.words, 'level-Z9'), null);
assert.equal(buildDeck(data.words, 'bogus'), null);
assert.equal(buildDeck(data.words, 'all-x'), null);
assert.deepEqual(buildDeck(data.words, 'topic-nonexistent'), []);

// shuffle: giữ nguyên tập phần tử, không sửa mảng gốc, xác định khi cố định rnd
const src = [1, 2, 3, 4, 5, 6];
const sh = shuffle(src);
assert.deepEqual([...sh].sort(), src);
assert.deepEqual(src, [1, 2, 3, 4, 5, 6]);
assert.deepEqual(shuffle(src, () => 0), [2, 3, 4, 5, 6, 1]);

// màn hình chọn: tùy chọn rỗng bị vô hiệu hóa, có đủ 3 chiều học
const chooser = studyChooserView({ data }).html;
assert.equal((chooser.match(/name="study-dir"/g) || []).length, 3);
assert.match(chooser, /value="topic-shopping"/);

// phát âm: Node không có Web Speech -> không lỗi, trả false
assert.equal(isSpeechSupported(), false);
assert.equal(speak('kiitos'), false);
assert.equal(hasFinnishVoice(), false);

console.log('OK: kiểm thử logic giai đoạn 2 đều đạt');
