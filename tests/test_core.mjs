// Kiểm thử logic lõi (giai đoạn 3-7): node tests/test_core.mjs
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import { sampleFetcher } from './fixture.mjs';
import { loadData, applyUserWords } from '../js/data.js';
import { newCard, review, nextIntervalLabel, buildReviewQueue, summarize, streakDays, localDate, isDue, isMastered } from '../js/srs.js';
import { makeQuestion, checkTyping, splitMeanings, startPractice, practiceAction, practiceAreaHtml, scoreOf, _practiceSession } from '../js/practice.js';
import { parseCsv, parseVocabFile, wordsToCsv, wordsToPackJson, slug } from '../js/io.js';
import { memoryBackend } from '../js/db.js';
import { store, sanitizeCard } from '../js/store.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = await loadData('data/', sampleFetcher(root));
const words = data.words;
const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const DAY = 86400000, MIN = 60000;
let n = 0;
const ok = async (name, fn) => { try { await fn(); } catch (e) { e.message = `[${name}] ${e.message}`; throw e; } n++; };

// ===== SRS =====
const T0 = new Date(2026, 11, 3, 12, 0, 0).getTime();
await ok('srs: good tăng dần 1 -> 3 -> 8 ngày', () => {
  let c = review(newCard('x'), 'good', T0);
  assert.equal(c.interval, 1); assert.equal(c.due, T0 + DAY); assert.equal(c.reps, 1);
  c = review(c, 'good', T0); assert.equal(c.interval, 3);
  c = review(c, 'good', T0); assert.equal(c.interval, 8);
  assert.equal(c.ok, 3); assert.equal(c.seen, 3);
});
await ok('srs: again hẹn 10 phút, reset reps, giảm ease, có sàn 1.3', () => {
  let c = review(review(newCard('x'), 'good', T0), 'good', T0);
  c = review(c, 'again', T0);
  assert.equal(c.due, T0 + 10 * MIN); assert.equal(c.reps, 0); assert.equal(c.interval, 0); assert.equal(c.lapses, 1); assert.equal(c.bad, 1);
  assert.ok(Math.abs(c.ease - 2.3) < 1e-9);
  for (let i = 0; i < 20; i++) c = review(c, 'again', T0);
  assert.equal(c.ease, 1.3);
  assert.equal(review(c, 'good', T0).interval, 1, 'sau again, good bắt đầu lại từ 1 ngày');
});
await ok('srs: easy và hard', () => {
  const e = review(newCard('x'), 'easy', T0); assert.equal(e.interval, 4); assert.ok(e.ease > 2.5);
  const h = review(newCard('x'), 'hard', T0); assert.equal(h.interval, 1); assert.ok(h.ease < 2.5);
  assert.equal(review(h, 'hard', T0).interval, 2, 'hard luôn tăng ít nhất 1 ngày');
});
await ok('srs: không sửa thẻ gốc, báo lỗi khi đánh giá sai', () => {
  const c = newCard('x'); review(c, 'good', T0);
  assert.deepEqual(c, newCard('x'));
  assert.throws(() => review(c, 'meh'), /không hợp lệ/);
});
await ok('srs: nhãn khoảng thời gian', () => {
  assert.equal(nextIntervalLabel(null, 'again', T0), '10 phút');
  assert.equal(nextIntervalLabel(null, 'good', T0), '1 ngày');
  assert.equal(nextIntervalLabel(null, 'easy', T0), '4 ngày');
});
await ok('srs: isDue / isMastered', () => {
  const c = review(newCard('x'), 'good', T0);
  assert.equal(isDue(c, T0), false); assert.equal(isDue(c, T0 + DAY), true); assert.equal(isDue(newCard('x'), T0), false);
  assert.equal(isMastered({ ...c, interval: 21 }), true); assert.equal(isMastered({ ...c, interval: 20 }), false);
});
await ok('srs: hàng đợi ôn tập', () => {
  const w = ['w1', 'w2', 'w3', 'w4', 'w5'].map((id) => ({ id, level: 'A1' }));
  const p = new Map([
    ['w1', { ...newCard('w1'), seen: 1, due: T0 - 1000 }],
    ['w2', { ...newCard('w2'), seen: 1, due: T0 + DAY }],
    ['w3', { ...newCard('w3'), seen: 1, due: T0 - 5000 }],
  ]);
  const q = buildReviewQueue(w, p, T0, { newLimit: 1 });
  assert.deepEqual(q.due.map((x) => x.id), ['w3', 'w1'], 'quá hạn lâu nhất trước');
  assert.deepEqual(q.fresh.map((x) => x.id), ['w4']);
  assert.equal(q.all.length, 3);
  assert.deepEqual(buildReviewQueue(w, p, T0, { newLimit: 5, limit: 2 }).all.map((x) => x.id), ['w3', 'w1']);
  assert.equal(buildReviewQueue(w, p, T0, { newLimit: 0 }).fresh.length, 0);
});
await ok('srs: thống kê và chuỗi ngày', () => {
  const w = [{ id: 'a', level: 'A1' }, { id: 'b', level: 'A1' }, { id: 'c', level: 'B1' }];
  const p = new Map([
    ['a', { ...newCard('a'), seen: 2, ok: 2, interval: 30, due: T0 - 1 }],
    ['b', { ...newCard('b'), seen: 1, ok: 0, bad: 1, interval: 0, due: T0 - 1 }],
  ]);
  const s = summarize(w, p, T0);
  assert.deepEqual([s.total, s.mastered, s.learning, s.fresh, s.due, s.ok, s.bad], [3, 1, 1, 1, 2, 2, 1]);
  assert.equal(s.byLevel.A1.mastered, 1); assert.equal(s.byLevel.B1.fresh, 1);
  const d = (...dates) => new Map(dates.map((x) => [x, { date: x, n: 1 }]));
  assert.equal(localDate(T0), '2026-12-03');
  assert.equal(streakDays(d('2026-12-03', '2026-12-02', '2026-12-01'), T0), 3);
  assert.equal(streakDays(d('2026-12-02', '2026-12-01'), T0), 2, 'chưa học hôm nay vẫn giữ chuỗi');
  assert.equal(streakDays(d('2026-11-30'), T0), 0);
  assert.equal(streakDays(new Map(), T0), 0);
});

// ===== Trắc nghiệm / nhập từ =====
const byFi = (fi) => words.find((w) => w.fi === fi);
await ok('quiz: câu hỏi hợp lệ, ưu tiên cùng loại từ + cấp độ', () => {
  const q = makeQuestion(byFi('vesi'), words, 'fi-vi', mulberry(1));
  assert.equal(q.options.length, 4); assert.equal(new Set(q.options).size, 4);
  assert.equal(q.options[q.correctIndex], 'nước'); assert.equal(q.prompt, 'vesi'); assert.equal(q.promptLang, 'fi');
  assert.ok(q.options.includes('ngôi nhà') && q.options.includes('bạn bè'), 'talo, ystävä cùng danh từ A1');
  const r = makeQuestion(byFi('vesi'), words, 'vi-fi', mulberry(2));
  assert.equal(r.prompt, 'nước'); assert.equal(r.optionLang, 'fi'); assert.equal(r.options[r.correctIndex], 'vesi');
});
await ok('quiz: mọi từ đều ra câu hỏi hợp lệ ở cả hai chiều', () => {
  for (const w of words) for (const dir of ['fi-vi', 'vi-fi']) {
    const q = makeQuestion(w, words, dir, mulberry(7));
    assert.equal(q.options.length, 4); assert.equal(new Set(q.options).size, 4);
    assert.equal(q.options[q.correctIndex], dir === 'fi-vi' ? w.vi : w.fi);
  }
});
await ok('quiz: bộ nhỏ và đáp án trùng nghĩa không bị lặp', () => {
  const ws = [{ id: '1', fi: 'a', vi: 'x', level: 'A1' }, { id: '2', fi: 'b', vi: 'x', level: 'A1' }, { id: '3', fi: 'c', vi: 'y', level: 'A1' }];
  assert.deepEqual(makeQuestion(ws[0], ws, 'fi-vi', mulberry(1)).options.sort(), ['x', 'y']);
  assert.equal(makeQuestion(ws[0], ws.slice(0, 2), 'fi-vi', mulberry(1)).options.length, 1);
});
await ok('nhập từ: chấm đúng/gần đúng/sai', () => {
  const vesi = byFi('vesi'), pa = byFi('päättää'), si = byFi('sisäistää');
  assert.equal(checkTyping('  VESI ', vesi, 'vi-fi').result, 'correct');
  assert.equal(checkTyping('paattaa', pa, 'vi-fi').result, 'almost');
  assert.equal(checkTyping('päättää', pa, 'vi-fi').result, 'correct');
  assert.equal(checkTyping('quyết định', pa, 'fi-vi').result, 'correct');
  assert.equal(checkTyping('quyet dinh', pa, 'fi-vi').result, 'almost');
  assert.equal(checkTyping('thấm nhuần', si, 'fi-vi').result, 'correct');
  assert.equal(checkTyping('nội hóa', si, 'fi-vi').result, 'correct');
  assert.equal(checkTyping('thấm nhuần, nội hóa', si, 'fi-vi').result, 'correct');
  assert.equal(checkTyping('', vesi, 'vi-fi').result, 'wrong');
  assert.equal(checkTyping('xyz', vesi, 'vi-fi').result, 'wrong');
  assert.equal(checkTyping('vesi', vesi, 'vi-fi').expected, 'vesi');
  assert.deepEqual(splitMeanings('a, b ; c/d'), ['a', 'b', 'c', 'd']);
});

// ===== Kho dữ liệu =====
const backend = memoryBackend();
await store.init(backend);

await ok('store: ghi tiến độ + thống kê ngày + lưu xuống backend', async () => {
  store.recordReview('a1-001', 'good', T0);
  store.recordReview('a1-001', 'again', T0);
  await store.flush();
  const saved = await backend.getAll('progress');
  assert.equal(saved.length, 1); assert.equal(saved[0].seen, 2); assert.equal(saved[0].bad, 1);
  const day = (await backend.getAll('daily'))[0];
  assert.deepEqual([day.date, day.n, day.ok, day.bad], ['2026-12-03', 2, 1, 1]);
});
await ok('store: yêu thích bật/tắt và lưu', async () => {
  assert.equal(store.toggleFavorite('a1-002'), true); assert.equal(store.isFavorite('a1-002'), true);
  await store.flush(); assert.deepEqual(await backend.getAll('favorites'), [{ id: 'a1-002' }]);
  assert.equal(store.toggleFavorite('a1-002'), false);
  await store.flush(); assert.equal((await backend.getAll('favorites')).length, 0);
  store.toggleFavorite('a1-002'); store.toggleFavorite('a1-003');
});
await ok('store: cài đặt', async () => {
  assert.equal(store.getSetting('quizLength', 10), 10);
  await store.setSetting('quizLength', 5); assert.equal(store.getSetting('quizLength', 10), 5);
  assert.deepEqual(await backend.getAll('meta'), [{ key: 'quizLength', value: 5 }]);
});
await ok('store: nạp lại từ backend khi khởi động', async () => {
  const saved = { p: [...store.progress.values()], f: [...store.favorites] };
  const fresh = await Object.create(store).init(backend); // bản sao dùng cùng backend
  assert.equal(fresh.progress.size, saved.p.length); assert.equal(fresh.favorites.size, saved.f.length);
  assert.equal(fresh.getSetting('quizLength'), 5);
});

// ===== Sao lưu / khôi phục =====
await ok('backup: xuất rồi khôi phục sau khi xóa', async () => {
  store.addUserWords([{ id: 'imp-a1-kahvi', fi: 'kahvi', vi: 'cà phê', level: 'A1' }]);
  const snap = JSON.parse(JSON.stringify(store.exportBackup(new Date(T0))));
  assert.equal(snap.app, 'finnish-vocab'); assert.equal(snap.version, 1); assert.equal(snap.exportedAt, new Date(T0).toISOString());
  await store.resetProgress(); await store.clearUserWords();
  assert.equal(store.progress.size, 0); assert.equal(store.userWords.length, 0);
  const r = await store.importBackup(snap);
  assert.deepEqual([r.progress, r.words], [1, 1]);
  assert.equal(store.getProgress('a1-001').seen, 2); assert.equal(store.userWords.length, 1);
  assert.equal(store.isFavorite('a1-003'), true);
  await store.flush(); assert.equal((await backend.getAll('progress')).length, 1);
});
await ok('backup: gộp theo lần ôn gần nhất, không ghi đè bằng bản cũ', async () => {
  const cur = store.getProgress('a1-001');
  const mk = (last, seen) => ({ app: 'finnish-vocab', version: 1, progress: [{ ...cur, last, seen }] });
  await store.importBackup(mk(cur.last - 1000, 99)); assert.equal(store.getProgress('a1-001').seen, cur.seen, 'bản cũ hơn bị bỏ qua');
  await store.importBackup(mk(cur.last + 1000, 99)); assert.equal(store.getProgress('a1-001').seen, 99, 'bản mới hơn được nhận');
});
await ok('backup: từ chối tệp sai, làm sạch dữ liệu bẩn', async () => {
  await assert.rejects(store.importBackup({}), /không phải tệp sao lưu/);
  await assert.rejects(store.importBackup({ app: 'finnish-vocab', progress: 'x' }), /không phải tệp sao lưu/);
  await assert.rejects(store.importBackup({ app: 'finnish-vocab', version: 99, progress: [] }), /phiên bản mới hơn/);
  await assert.rejects(store.importBackup(null), /không phải tệp sao lưu/);
  const r = await store.importBackup({ app: 'finnish-vocab', version: 1, progress: [{ id: '' }, null, { id: 'z', ease: 99, interval: -5, reps: 'x' }], favorites: [1, '', 'ok'], daily: [{ date: 'bad' }, { date: '2026-01-01', n: 3 }] });
  assert.equal(r.progress, 1); assert.equal(r.favorites, 1); assert.equal(r.days, 1);
  assert.equal(store.getProgress('z').ease, 5); assert.equal(store.getProgress('z').interval, 0); assert.equal(store.getProgress('z').reps, 0);
  assert.equal(sanitizeCard({ id: '' }), null); assert.equal(sanitizeCard(undefined), null);
});

// ===== Phiên luyện tập (dùng kho thật ở trên) =====
await ok('phiên trắc nghiệm: đúng/sai, ôn lại từ sai, tính điểm, ghi SRS', async () => {
  await store.resetProgress();
  const deck = words.slice(0, 3);
  startPractice({ mode: 'quiz', deck, allWords: words, dir: 'fi-vi', length: 0, rnd: mulberry(3) });
  const s = () => _practiceSession();
  const answer = (correct) => {
    practiceAreaHtml(); // tạo câu hỏi
    const q = s().items[s().i].q;
    assert.equal(practiceAction('choose', correct ? q.correctIndex : (q.correctIndex + 1) % q.options.length), true);
    assert.equal(practiceAction('choose', 0), false, 'không chọn lần hai');
    assert.equal(practiceAction('submit', 'x'), false, 'không dùng thao tác nhập trong trắc nghiệm');
  };
  assert.equal(practiceAction('next'), false, 'chưa trả lời không được qua câu');
  answer(true); assert.equal(s().last.correct, true); practiceAction('next');
  answer(false); assert.equal(s().last.correct, false); assert.equal(s().items.length, 4, 'từ sai được đưa lại cuối phiên');
  const wrongId = s().items[1].word.id;
  assert.equal(store.getProgress(wrongId).bad, 1);
  assert.ok(store.getProgress(wrongId).due > Date.now(), 'hẹn ôn lại sau 10 phút');
  practiceAction('next'); answer(true); practiceAction('next');
  assert.equal(s().items[s().i].retry, true); assert.match(practiceAreaHtml(), /ôn lại từ sai/);
  answer(true); practiceAction('next');
  assert.equal(s().state, 'done');
  assert.deepEqual(scoreOf(s().results), { correct: 2, total: 3 }, 'lần ôn lại không tính điểm');
  const html = practiceAreaHtml();
  assert.match(html, /Kết quả: 2 \/ 3 \(67%\)/); assert.match(html, /Từ cần ôn lại \(1\)/);
  assert.equal(store.getProgress(wrongId).seen, 2, 'sai rồi ôn lại đúng: 2 lượt ghi nhận');
  assert.equal(practiceAction('restart'), true); assert.equal(s().state, 'asking'); assert.equal(s().i, 0); assert.equal(s().items.length, 3);
});
await ok('phiên nhập từ: đúng, gần đúng, sai, bỏ qua', async () => {
  const deck = [byFi('vesi'), byFi('päättää'), byFi('talo')];
  startPractice({ mode: 'typing', deck, allWords: words, dir: 'vi-fi', length: 0, rnd: mulberry(4) });
  const s = () => _practiceSession();
  assert.equal(practiceAction('submit', '   '), false);
  const cur = () => s().items[s().i].word;
  practiceAction('submit', cur().fi.toUpperCase()); assert.equal(s().last.result, 'correct'); practiceAction('next');
  const asciiFold = cur().fi.normalize('NFD').replace(/[̀-ͯ]/g, '');
  practiceAction('submit', asciiFold);
  assert.equal(s().last.correct, true);
  assert.equal(s().last.result, asciiFold === cur().fi ? 'correct' : 'almost'); practiceAction('next');
  practiceAction('submit', 'sai hoàn toàn'); assert.equal(s().last.result, 'wrong'); assert.match(practiceAreaHtml(), /Đáp án/);
  practiceAction('next');
  assert.equal(practiceAction('skip'), true); assert.equal(s().last.correct, false); assert.equal(s().last.typed, '');
  assert.equal(s().results.filter((r) => !r.retry && r.correct).length, 2);
});
await ok('xuất HTML: chuỗi người dùng được escape', async () => {
  const evil = [{ id: 'e', fi: '<img src=x onerror=1>', vi: '<b>x</b>', level: 'A1' }, ...words.slice(0, 3)];
  startPractice({ mode: 'quiz', deck: [evil[0]], allWords: evil, dir: 'fi-vi', length: 0, rnd: mulberry(5) });
  const html = practiceAreaHtml();
  assert.ok(!html.includes('<img') && !html.includes('<b>x</b>'));
});

// ===== Nhập/xuất =====
await ok('csv: ngoặc kép, dấu phẩy trong ô, xuống dòng, CRLF, BOM, dấu chấm phẩy', () => {
  assert.deepEqual(parseCsv('﻿a,b\r\n"x, y","He said ""hi"""\r\n"line1\nline2",z\r\n'), [['a', 'b'], ['x, y', 'He said "hi"'], ['line1\nline2', 'z']]);
  assert.deepEqual(parseCsv('a;b\n1;2'), [['a', 'b'], ['1', '2']]);
  assert.deepEqual(parseCsv('a\tb\n1\t2'), [['a', 'b'], ['1', '2']]);
  assert.deepEqual(parseCsv('a,b\n\n1,2\n   \n'), [['a', 'b'], ['1', '2']]);
  assert.equal(slug('Đồ uống & Cà phê'), 'do-uong-ca-phe');
});
await ok('nhập CSV: tên cột tiếng Việt, id tự sinh, chủ đề tự tạo, báo lỗi theo dòng', () => {
  const csv = 'Tiếng Phần Lan;Nghĩa;Cấp độ;Chủ đề;Loại từ;example_fi;example_vi\nkahvi;cà phê;a1;Đồ uống;danh từ;Haluan kahvia.;Tôi muốn cà phê.\nkirja;cuốn sách;Z1;;;;\n;trống;A1;;;;\nilta;buổi tối;A2;;;;\n';
  const r = parseVocabFile(csv, 'mau.csv');
  assert.equal(r.words.length, 2); assert.equal(r.errors.length, 2);
  assert.match(r.errors[0], /Dòng 3.*cấp độ/); assert.match(r.errors[1], /Dòng 4/);
  const k = r.words[0];
  assert.deepEqual([k.id, k.level, k.topic, k.topicLabel, k.pos], ['imp-a1-kahvi-danh-tu', 'A1', 'do-uong', 'Đồ uống', 'danh từ']);
  assert.deepEqual(k.example, { fi: 'Haluan kahvia.', vi: 'Tôi muốn cà phê.' });
  assert.equal(r.words[1].id, 'imp-a2-ilta');
  assert.match(parseVocabFile('fi,vi\na,b').errors[0], /Thiếu cột bắt buộc: level/);
  assert.match(parseVocabFile('fi,vi,level\n').errors[0], /trống/);
  assert.match(parseVocabFile('   ').errors[0], /trống/);
});
await ok('nhập/xuất: vòng khứ hồi CSV và JSON giữ nguyên 30 từ', () => {
  for (const [text, name] of [[wordsToCsv(words), 'x.csv'], [wordsToPackJson(words), 'x.json']]) {
    const r = parseVocabFile(text, name);
    assert.deepEqual(r.errors, []); assert.equal(r.words.length, 30);
    r.words.forEach((w, i) => {
      const o = words[i];
      assert.deepEqual([w.id, w.fi, w.vi, w.level, w.pos, w.topic, w.example?.fi, w.example?.vi], [o.id, o.fi, o.vi, o.level, o.pos, o.topic, o.example?.fi, o.example?.vi]);
    });
  }
  assert.equal(wordsToCsv(words)[0], '﻿');
  assert.equal(parseVocabFile(JSON.stringify(words.slice(0, 2)), 'a.json').words.length, 2, 'JSON dạng mảng');
  assert.match(parseVocabFile('{oops', 'a.json').errors[0], /JSON không hợp lệ/);
  assert.match(parseVocabFile('{"a":1}', 'a.json').errors[0], /mảng từ/);
  assert.equal(parseVocabFile(wordsToCsv([{ id: 'q', fi: 'a,b', vi: 'x "y"\nz', level: 'A1' }]), 'q.csv').words[0].vi, 'x "y"\nz');
});
await ok('nhập 20.000 từ: nhanh và đúng', async () => {
  const rows = ['fi,vi,level,topic'];
  for (let i = 0; i < 20000; i++) rows.push(`tu${i},nghia ${i},${['A1', 'A2', 'B1', 'B2', 'C1', 'C2'][i % 6]},chu-de-${i % 50}`);
  const t = performance.now();
  const r = parseVocabFile(rows.join('\n'), 'big.csv');
  assert.equal(r.words.length, 20000); assert.equal(r.errors.length, 0);
  assert.ok(performance.now() - t < 3000, `quá chậm: ${Math.round(performance.now() - t)}ms`);
  const d = await loadData('data/', sampleFetcher(root));
  const t2 = performance.now();
  const a = applyUserWords(d, r.words);
  assert.equal(a.added, 20000); assert.equal(d.words.length, 20030); assert.equal(d.topics.length, data.topics.length + 50);
  assert.ok(performance.now() - t2 < 1000);
});
await ok('gộp từ người dùng vào dữ liệu', () => {
  const d = { words: [...words], byId: new Map(words.map((w) => [w.id, w])), topics: [...data.topics] };
  const r = applyUserWords(d, [
    { id: 'imp-a1-kahvi', fi: 'kahvi', vi: 'cà phê', level: 'A1', topic: 'do-uong', topicLabel: 'Đồ uống' },
    { id: 'a1-001', fi: 'dup', vi: 'dup', level: 'A1' },          // trùng ID
    { id: 'bad', fi: '', vi: 'x', level: 'A1' },                    // không hợp lệ
  ]);
  assert.deepEqual(r, { added: 1, skipped: 2 });
  const k = d.byId.get('imp-a1-kahvi');
  assert.equal(k.user, true); assert.equal('topicLabel' in k, false);
  assert.deepEqual(d.topics.at(-1), { id: 'do-uong', vi: 'Đồ uống', icon: '🏷️' });
});

console.log(`OK: ${n} nhóm kiểm thử lõi đều đạt`);
