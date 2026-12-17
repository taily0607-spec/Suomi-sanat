// Kiểm thử logic Radio từ vựng: lọc theo cấp, chọn ngẫu nhiên tránh lặp.
import { radioPool, radioPoolRange, nextWord, GUESS_CHOICES, radioGloss } from '../js/radio.js';
import { voiceScore } from '../js/speech.js';
let fail = 0;
const check = (ok, msg) => { if (!ok) { fail++; console.error('LỖI:', msg); } };
const words = [];
for (const [lv, n] of [['A1', 10], ['A2', 10], ['B1', 10]]) for (let i = 0; i < n; i++) words.push({ id: lv + i, fi: 'x' + lv + i, vi: 'y', level: lv });
words.push({ id: 'bad', fi: 'abc', vi: '', level: 'A1' });
check(radioPool(words, 'A2', true).length === 20, 'A2 tích lũy phải có 20 từ');
check(radioPool(words, 'A2', false).length === 10 && radioPool(words, 'A2', false).every((w) => w.level === 'A2'), 'chỉ A2');
check(!radioPool(words, 'B1', true).some((w) => w.id === 'bad'), 'bỏ từ thiếu nghĩa');
check(radioPoolRange(words, 'A1', 'A2').length === 20 && radioPoolRange(words, 'A2', 'A2').length === 10, 'khoảng cấp A1–A2 / A2');
const pool = radioPool(words, 'A1', false);
const recent = [];
let repeat = 0;
for (let i = 0; i < 200; i++) { const w = nextWord(pool, recent); if (recent.slice(-5).includes(w.id)) repeat++; recent.push(w.id); }
check(repeat === 0, 'không lặp trong 5 từ gần nhất: ' + repeat);
check(nextWord([], []) === null, 'pool rỗng trả về null');
check(nextWord([words[0]], ['A10']).id === 'A10', 'pool 1 từ vẫn trả về từ đó');
check(GUESS_CHOICES.includes(3), 'có lựa chọn 3 giây');
check(radioGloss({ vi: 'ăn', pos: 'động từ' }) === 'ăn, động từ', 'nghĩa một từ kèm loại từ');
check(radioGloss({ vi: 'bơ (thực phẩm)', pos: 'danh từ' }) === 'bơ (thực phẩm)', 'nghĩa nhiều từ giữ nguyên');
check(voiceScore({ name: 'Google Tiếng Việt', localService: false }) > voiceScore({ name: 'eSpeak vi', localService: true }), 'ưu tiên giọng tốt');
if (fail) process.exit(1);
console.log('test_radio: OK');
