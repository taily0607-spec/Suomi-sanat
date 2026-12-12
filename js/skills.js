// Luyện 4 kỹ năng (nghe, nói, đọc, viết) và đề thi mô phỏng YKI. Dữ liệu: data/exam.json.
// Nghe dùng giọng đọc của thiết bị (Web Speech API); ghi âm dùng MediaRecorder (bản ghi chỉ nằm trong bộ nhớ trang, không gửi đi).

import { esc, emptyState } from './ui.js';
import { store } from './store.js';
import { speak, isSpeechSupported, hasFinnishVoice } from './speech.js';
import { LEVELS } from './data.js';

export const EXAM_KEY = 'examResults';

/** Kiểm tra cấu trúc dữ liệu đề thi; trả về danh sách lỗi. */
export function validateExam(e) {
  const errors = [];
  if (!e || !Array.isArray(e.sets) || !e.sets.length) return ['Thiếu danh sách sets'];
  const ids = new Set();
  const qcheck = (where, qs) => {
    if (!Array.isArray(qs) || !qs.length) errors.push(`${where}: thiếu câu hỏi`);
    (qs || []).forEach((q, i) => {
      if (!q.q || !Array.isArray(q.options) || q.options.length < 2 || !Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.options.length) {
        errors.push(`${where} câu ${i + 1}: không hợp lệ`);
      }
    });
  };
  for (const s of e.sets) {
    if (!s.id || !LEVELS.includes(s.level)) errors.push(`Đề lỗi: ${s.id}`);
    for (const kind of ['reading', 'listening']) {
      for (const it of s[kind] || []) {
        if (!it.id || ids.has(it.id)) errors.push(`ID thiếu hoặc trùng: ${it.id}`);
        ids.add(it.id);
        if (!it.title || !(it.text || it.script)) errors.push(`${it.id}: thiếu nội dung`);
        qcheck(it.id, it.questions);
      }
    }
    for (const kind of ['speaking', 'writing']) {
      for (const it of s[kind] || []) {
        if (!it.id || ids.has(it.id)) errors.push(`ID thiếu hoặc trùng: ${it.id}`);
        ids.add(it.id);
        if (!it.prompt || !it.model) errors.push(`${it.id}: thiếu đề hoặc bài mẫu`);
      }
    }
    for (const kind of ['reading', 'listening', 'speaking', 'writing']) {
      if (!Array.isArray(s[kind]) || !s[kind].length) errors.push(`${s.id}: thiếu phần ${kind}`);
    }
  }
  for (const kind of ['reading', 'listening', 'speaking', 'writing']) {
    for (const it of e.bank?.[kind] || []) {
      if (!it.id || ids.has(it.id)) errors.push(`ID thiếu hoặc trùng: ${it.id}`);
      ids.add(it.id);
      if (!it.topic || !LEVELS.includes(it.level)) errors.push(`${it.id}: thiếu chủ đề hoặc cấp`);
      if (kind === 'reading' || kind === 'listening') {
        if (!it.title || !(it.text || it.script)) errors.push(`${it.id}: thiếu nội dung`);
        qcheck(it.id, it.questions);
      } else if (!it.prompt || !it.model) errors.push(`${it.id}: thiếu đề hoặc bài mẫu`);
    }
  }
  return errors;
}

export async function loadExam(base = 'data/') {
  try {
    const res = await fetch(base + 'exam.json');
    if (!res.ok) return null;
    const e = await res.json();
    const errs = validateExam(e);
    if (errs.length) console.warn('Dữ liệu đề thi có lỗi:', errs);
    return e;
  } catch (err) {
    console.warn('Không tải được đề thi:', err);
    return null;
  }
}

const shuffle = (a) => {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
};
const stripDia = (s) => s.replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/å/g, 'a');
const spokenText = (script) => script.replace(/^– /gm, '').replace(/\n/g, '. ');
const countWords = (t) => t.trim().split(/\s+/).filter(Boolean).length;

function allItems(ctx, kind) {
  const out = [];
  for (const s of ctx.exam.sets) for (const it of s[kind] || []) out.push({ ...it, level: s.level, setId: s.id });
  for (const it of ctx.exam.bank?.[kind] || []) out.push({ ...it });
  return out.sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level));
}
function findItem(ctx, kind, id) {
  return allItems(ctx, kind).find((x) => x.id === id);
}

// ---------- Hiển thị ----------
function questionsHtml(qs) {
  return qs
    .map((q) => {
      const order = shuffle(q.options.map((_, i) => i));
      return `<div class="gram-quiz sk-q" data-answer="${q.answer}"><p><strong>${esc(q.q)}</strong></p>${order
        .map((i) => `<button type="button" class="gram-opt sk-opt" data-skill="pick" data-i="${i}">${esc(q.options[i])}</button>`)
        .join('')}</div>`;
    })
    .join('');
}
const voiceNote = () =>
  !isSpeechSupported()
    ? '<p class="warnings">Thiết bị này không hỗ trợ giọng đọc, nên phần nghe không phát được. Hãy thử Chrome hoặc Safari bản mới.</p>'
    : !hasFinnishVoice()
      ? '<p class="muted">Nếu nghe không ra tiếng Phần Lan: hãy cài giọng “Suomi / fi-FI” trong cài đặt giọng nói của thiết bị.</p>'
      : '';
const topicBadge = (it) => (it.topic ? ` <span class="badge">${esc(it.topic)}</span>` : '');
const viBox = (vi) => (vi ? `<details class="sk-after" hidden><summary>Tóm tắt nội dung bằng tiếng Việt</summary><p>${esc(vi)}</p></details>` : '');

function readingHtml(it) {
  return `<details class="card gram-topic sk-item" data-kind="reading"><summary>${esc(it.title)} <span class="badge badge-level">${esc(it.level)}</span>${topicBadge(it)}</summary>
    <div class="gram-body"><p lang="fi" class="sk-text">${esc(it.text)}</p>${questionsHtml(it.questions)}${viBox(it.vi)}</div></details>`;
}
function listeningHtml(it, exam) {
  return `<details class="card gram-topic sk-item" data-kind="listening"><summary>${esc(it.title)} <span class="badge badge-level">${esc(it.level)}</span>${topicBadge(it)}</summary>
    <div class="gram-body"><p><button type="button" class="btn" data-skill="play" data-id="${esc(it.id)}">🔊 Nghe</button>
      <span class="muted sk-plays">${exam ? 'Nghe tối đa 2 lần, như trong kỳ thi.' : 'Nghe bao nhiêu lần cũng được.'}</span></p>
      ${questionsHtml(it.questions)}
      <details class="sk-after" hidden><summary>Xem văn bản nghe</summary><p lang="fi" class="sk-text">${esc(it.script).replace(/\n/g, '<br>')}</p></details>${viBox(it.vi)}</div></details>`;
}
function recorderHtml() {
  return `<div class="sk-rec"><p><button type="button" class="btn btn-ghost" data-skill="rec">⏺ Ghi âm</button>
    <span class="muted sk-rec-msg">Bản ghi chỉ nằm trên máy bạn, không gửi đi.</span></p><audio controls hidden></audio></div>`;
}
function checklistHtml(items) {
  return `<fieldset class="sk-check"><legend>Tự đánh giá</legend>${items
    .map((c) => `<label class="radio"><input type="checkbox"> ${esc(c)}</label>`)
    .join('')}</fieldset>`;
}
function speakingHtml(it, ctx) {
  return `<details class="card gram-topic sk-item" data-kind="speaking"><summary>${esc(it.prompt)} <span class="badge badge-level">${esc(it.level)}</span>${topicBadge(it)}</summary>
    <div class="gram-body"><p lang="fi"><strong>${esc(it.prompt)}</strong></p><p class="muted">${esc(it.vi)} · chuẩn bị ${it.prepare}s, nói khoảng ${it.seconds}s.</p>
      <p><button type="button" class="btn btn-ghost" data-skill="speak-text" data-text="${esc(it.prompt)}">🔊 Nghe đề</button></p>
      ${recorderHtml()}${checklistHtml(ctx.exam.speakingChecklist)}
      <details><summary>Bài mẫu</summary><p lang="fi">${esc(it.model)}</p>
        <p><button type="button" class="btn btn-ghost" data-skill="speak-text" data-text="${esc(it.model)}">🔊 Nghe bài mẫu</button></p></details></div></details>`;
}
function writingHtml(it, ctx) {
  return `<details class="card gram-topic sk-item" data-kind="writing"><summary>${esc(it.prompt.slice(0, 70))}… <span class="badge badge-level">${esc(it.level)}</span>${topicBadge(it)}</summary>
    <div class="gram-body"><p lang="fi"><strong>${esc(it.prompt)}</strong></p><p class="muted">${esc(it.vi)} · tối thiểu ${it.minWords} từ.</p>
      <textarea class="search sk-write" rows="8" lang="fi" aria-label="Bài viết của bạn" data-min="${it.minWords}"></textarea>
      <p class="muted sk-count">0 / ${it.minWords} từ</p>${checklistHtml(ctx.exam.writingChecklist)}
      <details><summary>Bài mẫu</summary><p lang="fi">${esc(it.model).replace(/\n/g, '<br>')}</p></details></div></details>`;
}
function byLevel(items, render) {
  const levels = [...new Set(items.map((i) => i.level))];
  return levels.map((lv) => `<h2>${esc(lv)}</h2>${items.filter((i) => i.level === lv).map(render).join('')}`).join('');
}
const noExam = (title) => ({
  title,
  html: `<a class="back" href="#/skills">‹ Luyện kỹ năng</a><h1>${esc(title)}</h1>${emptyState('Chưa tải được dữ liệu', 'Kiểm tra kết nối rồi tải lại trang.')}`,
});
const back = '<a class="back" href="#/skills">‹ Luyện kỹ năng</a>';

// ---------- Màn hình ----------
export function skillsView() {
  const card = (href, icon, name, text) =>
    `<li><a class="card row-card" href="${href}"><span class="level-code" aria-hidden="true">${icon}</span><span class="row-text"><strong>${name}</strong><span class="muted">${text}</span></span><span aria-hidden="true">›</span></a></li>`;
  return {
    title: 'Luyện kỹ năng',
    html: `<h1>Luyện 4 kỹ năng &amp; bài luyện dạng YKI</h1>
      <p class="muted">Ôn từ vựng chưa đủ để thi: cần nghe, nói, đọc, viết. Làm đều mỗi ngày một ít.</p>
      <ul class="list">
        ${card('#/listen', '🎧', 'Nghe', 'Nghe – chép từ và nghe hiểu đoạn hội thoại')}
        ${card('#/speak', '🗣️', 'Nói', 'Nhại phát âm, ghi âm trả lời đề nói')}
        ${card('#/read', '📖', 'Đọc hiểu', 'Đọc văn bản ngắn và trả lời câu hỏi')}
        ${card('#/write', '✍️', 'Viết', 'Đề viết kiểu YKI kèm bài mẫu và bảng tự chấm')}
        ${card('#/yki', '🧭', 'Hướng dẫn kỳ thi YKI', 'Cấu trúc kỳ thi, mẹo từng phần, câu mẫu và kế hoạch ôn 4 tuần')}
        ${card('#/exam', '📝', 'Bài luyện trọn bộ dạng YKI', 'Làm trọn bộ 4 phần theo cấp A2, B1, B2, C1')}
      </ul>
      <p class="muted">Đề do AI soạn theo cấu trúc YKI, không phải đề chính thức.</p>`,
  };
}
export function readView(ctx) {
  if (!ctx.exam) return noExam('Đọc hiểu');
  return { title: 'Đọc hiểu', html: `${back}<h1>📖 Đọc hiểu</h1><p class="muted">Đọc rồi chọn đáp án; bấm một lần là biết đúng hay sai.</p>${byLevel(allItems(ctx, 'reading'), readingHtml)}` };
}
export function listenView(ctx) {
  if (!ctx.exam) return noExam('Nghe');
  dict = null;
  return {
    title: 'Nghe',
    html: `${back}<h1>🎧 Nghe</h1>${voiceNote()}
      <section class="card"><h2>Nghe – chép từ</h2><p class="muted">Nghe một từ rồi gõ lại. Luyện cả chính tả (chữ đôi, ä, ö).</p><div id="sk-dict">${dictHtml(ctx)}</div></section>
      <h2>Nghe hiểu</h2>${byLevel(allItems(ctx, 'listening'), (it) => listeningHtml(it, false))}`,
  };
}
export function speakView(ctx) {
  if (!ctx.exam) return noExam('Nói');
  shadow = null;
  return {
    title: 'Nói',
    html: `${back}<h1>🗣️ Nói</h1>${voiceNote()}
      <section class="card"><h2>Nhại phát âm</h2><p class="muted">Nghe từ, ghi âm lại, rồi nghe bản ghi của bạn để so sánh.</p><div id="sk-shadow">${shadowHtml(ctx)}</div></section>
      <h2>Đề nói kiểu YKI</h2>${byLevel(allItems(ctx, 'speaking'), (it) => speakingHtml(it, ctx))}`,
  };
}
export function writeView(ctx) {
  if (!ctx.exam) return noExam('Viết');
  return { title: 'Viết', html: `${back}<h1>✍️ Viết</h1><p class="muted">Viết xong hãy so với bài mẫu và tự chấm theo bảng.</p>${byLevel(allItems(ctx, 'writing'), (it) => writingHtml(it, ctx))}` };
}
export function examListView(ctx) {
  if (!ctx.exam) return noExam('Bài luyện trọn bộ');
  const results = store.getSetting(EXAM_KEY, {}) || {};
  const rowOf = (s) => {
    {
      const r = results[s.id];
      const last = r ? `Lần gần nhất: đọc ${r.reading[0]}/${r.reading[1]}, nghe ${r.listening[0]}/${r.listening[1]}` : 'Chưa làm';
      const mins = Object.values(s.minutes || {}).reduce((a, b) => a + b, 0);
      return `<li><a class="card row-card" href="#/exam/${esc(s.id)}"><span class="level-code">${esc(s.level)}</span>
        <span class="row-text"><strong>${esc(s.title)}</strong><span class="muted">Khoảng ${mins} phút · ${last}</span></span><span aria-hidden="true">›</span></a></li>`;
    }
  };
  const rows = [...new Set(ctx.exam.sets.map((s) => s.level))]
    .map((lv) => `<h2>${esc(lv)}</h2><ul class="list">${ctx.exam.sets.filter((s) => s.level === lv).map(rowOf).join('')}</ul>`)
    .join('');
  return { title: 'Bài luyện trọn bộ', html: `${back}<h1>📝 Bài luyện trọn bộ dạng YKI</h1><p class="muted">${esc(ctx.exam.note)}</p><p><a class="btn btn-ghost" href="#/yki">Hướng dẫn kỳ thi YKI</a></p>${rows}` };
}
export function examView(ctx, { id }) {
  if (!ctx.exam) return noExam('Bài luyện trọn bộ');
  const s = ctx.exam.sets.find((x) => x.id === id);
  if (!s) return { title: 'Đề thi', html: `<a class="back" href="#/exam">‹ Đề thi</a>${emptyState('Không có đề này', 'Hãy chọn một đề trong danh sách.')}` };
  const tag = (arr) => arr.map((x) => ({ ...x, level: s.level }));
  const m = s.minutes || {};
  return {
    title: s.title,
    html: `<a class="back" href="#/exam">‹ Đề thi</a><h1>${esc(s.title)}</h1>${voiceNote()}
      <p class="muted">Làm lần lượt 4 phần, rồi bấm “Nộp bài” ở cuối để xem kết quả. Phần nghe chỉ được phát 2 lần. Thời gian gợi ý: đọc ${m.reading}′, nghe ${m.listening}′, nói ${m.speaking}′, viết ${m.writing}′.</p>
      <p class="sk-timer"><button type="button" class="btn btn-ghost" data-skill="timer" data-total="${(m.reading || 0) + (m.listening || 0) + (m.speaking || 0) + (m.writing || 0)}">▶ Bắt đầu bấm giờ</button>
        <span class="muted">Thời gian đã dùng:</span> <strong class="sk-time" aria-live="off">00:00</strong></p>
      <div data-mode="exam" data-set="${esc(s.id)}">
        <h2>1. Đọc hiểu</h2>${tag(s.reading).map(readingHtml).join('')}
        <h2>2. Nghe hiểu</h2>${tag(s.listening).map((it) => listeningHtml(it, true)).join('')}
        <h2>3. Nói</h2>${tag(s.speaking).map((it) => speakingHtml(it, ctx)).join('')}
        <h2>4. Viết</h2>${tag(s.writing).map((it) => writingHtml(it, ctx)).join('')}
        <p><button type="button" class="btn" data-skill="exam-submit">Nộp bài và xem kết quả</button></p>
        <div id="exam-result" aria-live="polite"></div>
      </div>`,
  };
}

// ---------- Nghe – chép từ ----------
let dict = null;
function dictPool(ctx, level) {
  const pool = ctx.data.words.filter((w) => w.level === level && w.fi.split(' ').length <= 2 && w.fi.length <= 18);
  return shuffle(pool).slice(0, 10);
}
function dictHtml(ctx) {
  if (!dict) {
    return `<p><label for="dict-level">Cấp độ </label><select id="dict-level" class="select" data-skill="dict-level">${LEVELS.map(
      (l) => `<option${l === (dictLevel || 'A1') ? ' selected' : ''}>${l}</option>`
    ).join('')}</select></p><p><button type="button" class="btn" data-skill="dict-start">Bắt đầu 10 từ</button></p>`;
  }
  if (dict.done) {
    return `<p><strong>Đúng ${dict.ok}/${dict.items.length}</strong></p><p class="muted">${dict.wrong.length ? 'Từ cần ôn lại: ' + dict.wrong.map((w) => esc(w.fi)).join(', ') : 'Tuyệt vời, không sai từ nào.'}</p>
      <p><button type="button" class="btn" data-skill="dict-start">Lượt mới</button></p>`;
  }
  const w = dict.items[dict.i];
  const head = `<p class="muted">Từ ${dict.i + 1}/${dict.items.length}</p>`;
  if (dict.res) {
    const r = dict.res;
    const msg = r.kind === 'ok' ? 'Đúng rồi!' : r.kind === 'near' ? 'Gần đúng, nhớ dấu ä/ö:' : 'Chưa đúng. Đáp án:';
    return `${head}<p><strong lang="fi">${esc(w.fi)}</strong> · ${esc(w.vi)}</p><p class="${r.kind === 'bad' ? 'warnings' : ''}" role="status">${msg} ${r.kind === 'ok' ? '' : esc(w.fi)}</p>
      <p><button type="button" class="btn" data-skill="dict-next">${dict.i + 1 >= dict.items.length ? 'Xem kết quả' : 'Từ tiếp'}</button></p>`;
  }
  return `${head}<p><button type="button" class="btn" data-skill="dict-play">🔊 Nghe từ</button></p>
    <input id="dict-input" class="search" autocomplete="off" autocapitalize="none" spellcheck="false" aria-label="Gõ từ bạn nghe được" placeholder="Gõ từ bạn nghe được">
    <p><button type="button" class="btn btn-ghost" data-skill="dict-ins" data-ch="ä">ä</button> <button type="button" class="btn btn-ghost" data-skill="dict-ins" data-ch="ö">ö</button>
    <button type="button" class="btn" data-skill="dict-check">Kiểm tra</button></p>`;
}
let dictLevel = 'A1';

// ---------- Nhại phát âm ----------
let shadow = null;
function shadowHtml(ctx) {
  if (!shadow) shadow = { level: shadowLevel, items: shuffle(ctx.data.words.filter((w) => w.level === shadowLevel && w.fi.split(' ').length <= 3)).slice(0, 6) };
  const rows = shadow.items
    .map(
      (w) => `<li class="word"><div class="word-main"><span class="word-fi" lang="fi">${w.emoji ? esc(w.emoji) + ' ' : ''}${esc(w.fi)}</span><span class="word-vi">${esc(w.vi)}</span></div>
        <p><button type="button" class="btn btn-ghost" data-skill="speak-text" data-text="${esc(w.fi)}">🔊 Nghe</button></p>${recorderHtml()}</li>`
    )
    .join('');
  return `<p><label for="shadow-level">Cấp độ </label><select id="shadow-level" class="select" data-skill="shadow-level">${LEVELS.map(
    (l) => `<option${l === shadow.level ? ' selected' : ''}>${l}</option>`
  ).join('')}</select> <button type="button" class="btn btn-ghost" data-skill="shadow-more">Bộ từ khác</button></p><ul class="list">${rows}</ul>`;
}
let shadowLevel = 'A1';

// ---------- Ghi âm ----------
let recorder = null;
let recBtn = null;
async function toggleRecord(btn) {
  const box = btn.closest('.sk-rec');
  const msg = box.querySelector('.sk-rec-msg');
  if (recorder && recorder.state === 'recording') {
    recorder.stop();
    return;
  }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
    msg.textContent = 'Thiết bị hoặc trình duyệt này không hỗ trợ ghi âm.';
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const chunks = [];
    recorder = new MediaRecorder(stream);
    recBtn = btn;
    recorder.ondataavailable = (e) => chunks.push(e.data);
    recorder.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      const audio = box.querySelector('audio');
      if (audio.dataset.url) URL.revokeObjectURL(audio.dataset.url);
      const url = URL.createObjectURL(new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }));
      audio.src = url;
      audio.dataset.url = url;
      audio.hidden = false;
      btn.textContent = '⏺ Ghi lại';
      msg.textContent = 'Nghe lại bản ghi và so với bài mẫu.';
    };
    recorder.start();
    btn.textContent = '⏹ Dừng';
    msg.textContent = 'Đang ghi âm…';
  } catch (err) {
    msg.textContent = 'Không dùng được micro. Hãy cho phép quyền micro cho trang này.';
  }
}

// ---------- Chấm câu hỏi ----------
function lockQuestion(q, pick) {
  q.dataset.locked = '1';
  q.dataset.pick = String(pick);
  q.querySelectorAll('.sk-opt').forEach((o) => {
    o.classList.remove('sel', 'ok', 'no');
    if (o.dataset.i === q.dataset.answer) o.classList.add('ok');
    else if (o.dataset.i === String(pick)) o.classList.add('no');
  });
  return String(pick) === q.dataset.answer;
}
function revealIfDone(item) {
  if (!item) return;
  const qs = [...item.querySelectorAll('.sk-q')];
  if (qs.length && qs.every((q) => q.dataset.locked)) item.querySelectorAll('.sk-after').forEach((el) => (el.hidden = false));
}
function tally(scope, kind) {
  const qs = [...scope.querySelectorAll(`.sk-item[data-kind="${kind}"] .sk-q`)];
  let right = 0;
  qs.forEach((q) => {
    if (lockQuestion(q, q.dataset.pick ?? '-1')) right++;
  });
  return [right, qs.length];
}
function ticks(scope, kind) {
  const boxes = [...scope.querySelectorAll(`.sk-item[data-kind="${kind}"] .sk-check input`)];
  return [boxes.filter((b) => b.checked).length, boxes.length];
}
const grade = (r) => (r[1] === 0 ? '' : r[0] / r[1] >= 0.7 ? 'tốt' : r[0] / r[1] >= 0.5 ? 'tạm đạt' : 'cần ôn thêm');

function submitExam(scope) {
  const reading = tally(scope, 'reading');
  const listening = tally(scope, 'listening');
  scope.querySelectorAll('.sk-after').forEach((el) => (el.hidden = false));
  const speaking = ticks(scope, 'speaking');
  const writing = ticks(scope, 'writing');
  const words = [...scope.querySelectorAll('.sk-write')].map((t) => countWords(t.value));
  const results = { ...(store.getSetting(EXAM_KEY, {}) || {}) };
  results[scope.dataset.set] = { date: new Date().toISOString().slice(0, 10), reading, listening, speaking, writing };
  store.setSetting(EXAM_KEY, results);
  const line = (name, r, extra = '') => `<tr><th scope="row">${name}</th><td>${r[0]}/${r[1]}</td><td>${grade(r)}${extra}</td></tr>`;
  scope.querySelector('#exam-result').innerHTML = `<section class="card"><h2>Kết quả</h2>
    <div class="gram-table-wrap"><table class="gram-table"><tbody>
      ${line('Đọc hiểu (tự chấm tự động)', reading)}${line('Nghe hiểu (tự chấm tự động)', listening)}
      ${line('Nói (bạn tự đánh giá)', speaking)}${line('Viết (bạn tự đánh giá)', writing, words.length ? ` · ${words.join(', ')} từ` : '')}
    </tbody></table></div>
    <p class="muted">Đây chỉ là ước lượng tham khảo, không phải điểm YKI chính thức. Phần nói và viết nên nhờ người bản ngữ hoặc giáo viên nhận xét. Bản dịch tóm tắt và văn bản nghe đã hiện trong từng bài; xem lại các câu sai.</p>
    <p><a class="btn btn-ghost" href="#/exam">Về danh sách đề</a></p></section>`;
  scope.querySelector('#exam-result').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ---------- Bấm giờ làm đề ----------
let timer = null;
function toggleTimer(btn) {
  const out = btn.parentElement.querySelector('.sk-time');
  if (timer && timer.btn === btn) {
    clearInterval(timer.id);
    timer = null;
    btn.textContent = '▶ Tiếp tục bấm giờ';
    return;
  }
  if (timer) clearInterval(timer.id);
  const base = Number(btn.dataset.elapsed || 0);
  const t0 = Date.now() - base * 1000;
  const total = Number(btn.dataset.total || 0) * 60;
  const tick = () => {
    const sec = Math.floor((Date.now() - t0) / 1000);
    btn.dataset.elapsed = String(sec);
    out.textContent = String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
    out.classList.toggle('sk-over', total > 0 && sec > total);
  };
  timer = { btn, id: setInterval(tick, 1000) };
  btn.textContent = '⏸ Tạm dừng';
  tick();
}

// ---------- Hướng dẫn kỳ thi YKI ----------
const YKI_TIPS = [
  ['📖 Đọc hiểu', ['Đọc câu hỏi trước, rồi mới đọc bài để biết cần tìm gì.', 'Không cần hiểu từng từ: tìm từ khoá, số, ngày và tên trong bài.', 'Đáp án sai thường có từ giống bài nhưng nghĩa khác; hãy so sánh kỹ ý nghĩa.']],
  ['🎧 Nghe hiểu', ['Đọc các câu hỏi trong thời gian chờ trước khi nghe.', 'Ghi nhanh số, giờ và tên khi nghe; đừng dừng lại ở một từ chưa hiểu.', 'Ở lần nghe thứ hai, chỉ kiểm tra các câu bạn chưa chắc.']],
  ['🗣️ Nói', ['Trả lời đủ ý và nói tiếp tục, ngắt nghỉ ngắn còn hơn im lặng lâu.', 'Dùng khung: ý kiến, lý do, ví dụ, kết luận.', 'Nói câu đơn giản và đúng tốt hơn câu dài và sai; nếu nói sai hãy tự sửa rồi đi tiếp.']],
  ['✍️ Viết', ['Đọc kỹ đề: người nhận là ai, cần nêu những ý nào, cần bao nhiêu từ.', 'Mở đầu và kết thư phù hợp với người nhận (thân mật hoặc trang trọng).', 'Dành vài phút cuối đọc lại: chữ đôi, ä, ö, đuôi cách và dấu phẩy.']],
];
const YKI_PHRASES = [
  ['Mở thư trang trọng', 'Hyvä vastaanottaja, / Arvoisa toimitus,'],
  ['Mở thư thân mật', 'Hei Mari! / Moi!'],
  ['Nêu lý do viết thư', 'Kirjoitan, koska haluaisin kysyä / Otan yhteyttä asiassa …'],
  ['Nêu ý kiến', 'Mielestäni … / Minusta … / Olen sitä mieltä, että …'],
  ['Đưa lý do', 'Ensinnäkin … Toiseksi … Lisäksi …'],
  ['Nêu đối lập', 'Toisaalta … Toisaalta … / Kuitenkin … / Vaikka …'],
  ['Kết luận', 'Yhteenvetona voi sanoa, että … / Kaiken kaikkiaan …'],
  ['Yêu cầu lịch sự', 'Voisitteko … / Pyydän, että … / Olisin kiitollinen, jos …'],
  ['Xin lỗi', 'Pahoittelen vaivaa. / Olen pahoillani asiasta.'],
  ['Kết thư trang trọng', 'Ystävällisin terveisin, / Kunnioittaen,'],
  ['Kết thư thân mật', 'Terveisin, / Nähdään pian! / Halaus,'],
  ['Nhờ nhắc lại khi nói', 'Anteeksi, voitko toistaa? / Tarkoitatko, että …?'],
  ['Câu kéo dài thời gian khi nói', 'Hmm, mietitäänpä … / Se on hyvä kysymys. / Toisin sanoen …'],
];
const YKI_PLAN = [
  ['Tuần 1', 'Làm một đề A2 hoặc B1 để biết trình độ; ôn ngữ pháp cơ bản và từ vựng từng ngày.'],
  ['Tuần 2', 'Tập trung đọc và nghe: mỗi ngày 2 bài, ghi lại câu sai và nguyên nhân.'],
  ['Tuần 3', 'Tập trung nói và viết: ghi âm đề nói, viết một bài mỗi ngày rồi so với bài mẫu.'],
  ['Tuần 4', 'Làm trọn bộ đề mô phỏng có bấm giờ, rồi ôn lại các lỗi hay gặp.'],
];
export function ykiGuideView() {
  const list = (items) => `<ul>${items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
  return {
    title: 'Hướng dẫn kỳ thi YKI',
    html: `${back}<h1>🧭 Hướng dẫn kỳ thi YKI</h1>
      <p class="muted">YKI là kỳ thi tiếng Phần Lan phổ thông gồm 4 phần: nói, nghe hiểu, đọc hiểu và viết.</p>
      <p class="muted">Đây là hướng dẫn chung do AI soạn. Hãy kiểm tra lệ phí, lịch thi và quy định mới nhất trên trang chính thức của Opetushallitus (oph.fi).</p>
      <h2>Các cấp thi</h2>
      <div class="gram-table-wrap"><table class="gram-table"><thead><tr><th>Cấp thi</th><th>Tương đương</th><th>Dành cho</th></tr></thead><tbody>
        <tr><td>Perustaso (1–2)</td><td>A1–A2</td><td>Giao tiếp cơ bản trong đời sống hằng ngày</td></tr>
        <tr><td>Keskitaso (3–4)</td><td>B1–B2</td><td>Công việc, học tập và nhiều hồ sơ cư trú, quốc tịch</td></tr>
        <tr><td>Ylin taso (5–6)</td><td>C1–C2</td><td>Công việc chuyên môn và học thuật</td></tr>
      </tbody></table></div>
      <h2>Mẹo cho từng phần</h2>
      ${YKI_TIPS.map(([h, items]) => `<section class="card"><h3>${esc(h)}</h3>${list(items)}</section>`).join('')}
      <h2>Câu mẫu hữu ích</h2>
      <div class="gram-table-wrap"><table class="gram-table"><thead><tr><th>Mục đích</th><th>Câu mẫu</th></tr></thead><tbody>
        ${YKI_PHRASES.map(([k, v]) => `<tr><td>${esc(k)}</td><td lang="fi">${esc(v)}</td></tr>`).join('')}
      </tbody></table></div>
      <h2>Kế hoạch ôn 4 tuần</h2>
      <ul class="list">${YKI_PLAN.map(([k, v]) => `<li class="card"><strong>${esc(k)}</strong><p>${esc(v)}</p></li>`).join('')}</ul>
      <p><a class="btn" href="#/exam">Làm đề mô phỏng</a> <a class="btn btn-ghost" href="#/skills">Luyện kỹ năng</a></p>`,
  };
}

// ---------- Xử lý sự kiện ----------
export function initSkills(root, getCtx) {
  const area = (id, html) => {
    const el = root.querySelector('#' + id);
    if (el) el.innerHTML = html;
  };
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-skill]');
    if (!b || b.tagName === 'SELECT') return;
    const ctx = getCtx();
    if (!ctx) return;
    switch (b.dataset.skill) {
      case 'pick': {
        const q = b.closest('.sk-q');
        if (q.dataset.locked) return;
        if (b.closest('[data-mode="exam"]')) {
          q.querySelectorAll('.sk-opt').forEach((o) => o.classList.toggle('sel', o === b));
          q.dataset.pick = b.dataset.i;
        } else {
          lockQuestion(q, b.dataset.i);
          revealIfDone(b.closest('.sk-item'));
        }
        return;
      }
      case 'play': {
        const it = findItem(ctx, 'listening', b.dataset.id);
        if (!it) return;
        if (b.closest('[data-mode="exam"]')) {
          const n = Number(b.dataset.plays || 0);
          if (n >= 2) return;
          b.dataset.plays = String(n + 1);
          const label = b.parentElement.querySelector('.sk-plays');
          if (label) label.textContent = n + 1 >= 2 ? 'Đã nghe đủ 2 lần.' : 'Còn 1 lần nghe.';
        }
        speak(spokenText(it.script));
        return;
      }
      case 'speak-text':
        speak(b.dataset.text);
        return;
      case 'timer':
        toggleTimer(b);
        return;
      case 'rec':
        toggleRecord(b);
        return;
      case 'exam-submit':
        submitExam(b.closest('[data-mode="exam"]'));
        b.disabled = true;
        return;
      case 'dict-start':
        dict = { items: dictPool(ctx, dictLevel), i: 0, ok: 0, wrong: [], res: null, done: false };
        if (!dict.items.length) dict = null;
        area('sk-dict', dictHtml(ctx));
        if (dict) {
          speak(dict.items[0].fi);
          root.querySelector('#dict-input')?.focus();
        }
        return;
      case 'dict-play':
        if (dict) speak(dict.items[dict.i].fi);
        return;
      case 'dict-ins': {
        const input = root.querySelector('#dict-input');
        if (input) {
          input.value += b.dataset.ch;
          input.focus();
        }
        return;
      }
      case 'dict-check':
        checkDict(ctx, area);
        return;
      case 'dict-next':
        dict.i++;
        dict.res = null;
        if (dict.i >= dict.items.length) dict.done = true;
        area('sk-dict', dictHtml(ctx));
        if (!dict.done) {
          speak(dict.items[dict.i].fi);
          root.querySelector('#dict-input')?.focus();
        }
        return;
      case 'shadow-more':
        shadow = null;
        area('sk-shadow', shadowHtml(ctx));
        return;
      default:
    }
  });
  root.addEventListener('change', (e) => {
    const s = e.target.closest('select[data-skill]');
    if (!s) return;
    const ctx = getCtx();
    if (s.dataset.skill === 'dict-level') dictLevel = s.value;
    if (s.dataset.skill === 'shadow-level') {
      shadowLevel = s.value;
      shadow = null;
      area('sk-shadow', shadowHtml(ctx));
    }
  });
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.id === 'dict-input') {
      e.preventDefault();
      checkDict(getCtx(), area);
    }
  });
  root.addEventListener('input', (e) => {
    if (!e.target.classList.contains('sk-write')) return;
    const n = countWords(e.target.value);
    const min = Number(e.target.dataset.min);
    const el = e.target.parentElement.querySelector('.sk-count');
    if (el) el.textContent = `${n} / ${min} từ${n >= min ? ' ✓' : ''}`;
  });
}

function checkDict(ctx, area) {
  const input = document.getElementById('dict-input');
  if (!dict || !input || dict.res) return;
  const typed = input.value.trim().toLowerCase();
  if (!typed) return;
  const w = dict.items[dict.i];
  const answer = w.fi.toLowerCase();
  const kind = typed === answer ? 'ok' : stripDia(typed) === stripDia(answer) ? 'near' : 'bad';
  if (kind === 'ok') dict.ok++;
  else dict.wrong.push(w);
  dict.res = { kind };
  area('sk-dict', dictHtml(ctx));
}
