// Bốn khoá luyện song song: từ vựng, ngữ pháp, đọc hiểu, nghe hiểu.
// Mỗi khoá có "Học bài" (~10 phút, có giải thích) và "Test 3 phút" (đếm ngược, chấm điểm).
// Tiến độ lưu trong cài đặt (meta 'tracks'), nên đi theo sao lưu/khôi phục.

import { esc, emptyState } from './ui.js';
import { store } from './store.js';
import { speak } from './speech.js';
import { LEVELS } from './data.js';

export const TRACKS_KEY = 'tracks';
export const QUICK_SECONDS = 180;
const ORDER = ['A0', ...LEVELS];
const LESSON_UNITS = { grammar: 8, reading: 2, listening: 3, vocab: 8 };

export const TRACK_INFO = {
  vocab: { name: 'Từ vựng', icon: '🔤', desc: 'Chọn nghĩa đúng của từ Phần Lan.' },
  grammar: { name: 'Ngữ pháp', icon: '📖', desc: 'Câu hỏi ngắn về chia động từ, cách (case) và cấu trúc câu.' },
  reading: { name: 'Đọc hiểu', icon: '📰', desc: 'Đọc đoạn ngắn rồi trả lời câu hỏi, giống bài đọc YKI.' },
  listening: { name: 'Nghe hiểu', icon: '🎧', desc: 'Nghe đoạn ngắn (giọng đọc của thiết bị) rồi trả lời câu hỏi.' },
};

const spoken = (s) => s.replace(/^– /gm, '').replace(/\n/g, '. ');
const shuffle = (a) => {
  const x = [...a];
  for (let i = x.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [x[i], x[j]] = [x[j], x[i]];
  }
  return x;
};

/** Kiểm tra dữ liệu bài đọc/nghe. Trả về danh sách lỗi. */
export function validateTracks(t) {
  const errors = [];
  if (!t) return ['Thiếu dữ liệu'];
  const ids = new Set();
  for (const kind of ['reading', 'listening']) {
    if (!Array.isArray(t[kind]) || !t[kind].length) { errors.push(`Thiếu ${kind}`); continue; }
    for (const u of t[kind]) {
      if (!u.id || ids.has(u.id)) errors.push(`ID thiếu hoặc trùng: ${u.id}`);
      ids.add(u.id);
      if (!ORDER.includes(u.level)) errors.push(`${u.id}: cấp độ lạ`);
      if (!(kind === 'reading' ? u.text : u.script)) errors.push(`${u.id}: thiếu nội dung`);
      if (!Array.isArray(u.questions) || !u.questions.length) errors.push(`${u.id}: thiếu câu hỏi`);
      for (const q of u.questions || []) {
        if (!q.q || !Array.isArray(q.options) || q.options.length < 2 || !Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.options.length) {
          errors.push(`${u.id}: câu hỏi không hợp lệ`);
        }
      }
    }
  }
  return errors;
}

export async function loadTracks(base = 'data/') {
  try {
    const res = await fetch(base + 'tracks.json');
    if (!res.ok) return null;
    const t = await res.json();
    const errs = validateTracks(t);
    if (errs.length) console.warn('Dữ liệu bài luyện có lỗi:', errs);
    return t;
  } catch (err) {
    console.warn('Không tải được bài luyện:', err);
    return null;
  }
}

/** Ngân hàng bài của một khoá: mảng "đơn vị" {id, level, title, text?, script?, vi?, questions[]}. */
export function buildBank(track, ctx) {
  const out = [];
  if (track === 'grammar') {
    // Mỗi quyển Mestari tương ứng một cấp luyện: 1 → A1, 2 → A2, 3 → B1, 4 → B2.
    for (const b of ctx.mestari?.books || []) {
      const level = { 1: 'A1', 2: 'A2', 3: 'B1', 4: 'B2' }[b.id] || 'A1';
      for (const t of b.topics) {
        [t.quiz, ...(t.more || [])].forEach((q, i) => {
          out.push({ id: `g:${t.id}:${i}`, level, title: t.title, explain: t.explain, questions: [q] });
        });
      }
    }
  } else if (track === 'reading' || track === 'listening') {
    for (const u of ctx.tracks?.[track] || []) out.push(u);
    for (const s of ctx.exam?.sets || []) for (const u of s[track] || []) out.push({ ...u, level: s.level });
  } else if (track === 'vocab') {
    const words = ctx.data.words;
    const byLevel = new Map();
    for (const w of words) {
      if (!byLevel.has(w.level)) byLevel.set(w.level, []);
      byLevel.get(w.level).push(w);
    }
    for (const w of words) {
      const pool = byLevel.get(w.level);
      const wrong = [];
      for (let k = 0; k < 40 && wrong.length < 2; k++) {
        const c = pool[(w.id.length * 31 + k * 97 + out.length * 13) % pool.length];
        if (c.vi !== w.vi && !wrong.includes(c.vi)) wrong.push(c.vi);
      }
      if (wrong.length < 2) continue;
      out.push({ id: `v:${w.id}`, level: w.level, title: 'Từ vựng', questions: [{ q: `«${w.fi}» nghĩa là gì?`, options: [w.vi, ...wrong], answer: 0 }] });
    }
  }
  return out;
}

const state = () => {
  const v = store.getSetting(TRACKS_KEY, {});
  return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
};
export function trackProgress(track) {
  const p = state()[track] || {};
  return { start: p.start || null, ok: p.ok || {}, bad: p.bad || {}, quick: Array.isArray(p.quick) ? p.quick : [] };
}
function saveProgress(track, p) {
  store.setSetting(TRACKS_KEY, { ...state(), [track]: p });
}
const qidOf = (u, i) => `${u.id}#${i}`;
const unitDone = (u, ok) => u.questions.every((_, i) => ok[qidOf(u, i)]);

export function defaultStart(bank) {
  const present = ORDER.filter((l) => bank.some((u) => u.level === l));
  const course = store.activeCourse?.();
  if (course && present.includes(course.startLevel)) return course.startLevel;
  return present.includes('A1') ? 'A1' : present[0];
}

export function courseOf(track, bank) {
  const p = trackProgress(track);
  const start = p.start && bank.some((u) => u.level === p.start) ? p.start : defaultStart(bank);
  const units = bank.filter((u) => ORDER.indexOf(u.level) >= ORDER.indexOf(start));
  const done = units.filter((u) => unitDone(u, p.ok)).length;
  return { start, units, done, total: units.length, pct: units.length ? Math.round((done / units.length) * 100) : 0, progress: p };
}

/** Chọn các đơn vị cho một bài học: câu từng sai trước, rồi đến bài chưa làm theo thứ tự cấp độ. */
export function pickLesson(track, bank) {
  const c = courseOf(track, bank);
  const todo = c.units.filter((u) => !unitDone(u, c.progress.ok));
  const wrongFirst = todo.filter((u) => u.questions.some((_, i) => c.progress.bad[qidOf(u, i)]));
  const fresh = todo.filter((u) => !wrongFirst.includes(u));
  return [...wrongFirst, ...fresh].slice(0, LESSON_UNITS[track] || 5);
}

function flatten(units, shuffleUnits) {
  const list = shuffleUnits ? shuffle(units) : units;
  const out = [];
  for (const u of list) u.questions.forEach((q, i) => out.push({ u, q, qid: qidOf(u, i), first: i === 0 }));
  return out;
}

let run = null;
let timer = null;

function stopTimer() {
  if (timer) clearInterval(timer);
  timer = null;
}

function questionHtml() {
  const it = run.items[run.i];
  const { u, q } = it;
  it.order = it.order || shuffle(q.options.map((o, i) => ({ o, ok: i === q.answer })));
  const track = run.track;
  const passage = track === 'reading'
    ? `<p class="tr-text" lang="fi">${esc(u.text)}</p>`
    : track === 'listening'
      ? `<p><button type="button" class="btn" data-tr="play">🔊 Nghe đoạn văn</button> <span class="muted">${esc(u.title)}</span></p>`
      : '';
  const opts = it.order.map((x, i) => `<button type="button" class="gram-opt tr-opt" data-tr="pick" data-i="${i}">${esc(x.o)}</button>`).join('');
  const timerHtml = run.mode === 'quick' ? `<span class="tr-timer" id="tr-timer">${fmt(run.endAt - Date.now())}</span>` : '';
  return `<div class="card tr-card">
    <p class="muted tr-head"><span>${esc(TRACK_INFO[track].name)} · ${esc(u.level)} · câu ${run.i + 1}${run.mode === 'learn' ? '/' + run.items.length : ''}</span>${timerHtml}</p>
    ${passage}
    <p class="tr-q"><strong>${esc(q.q)}</strong></p>
    <div class="tr-opts">${opts}</div>
    <div class="tr-feedback" id="tr-feedback" aria-live="polite"></div>
  </div>`;
}

const fmt = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

function resultHtml() {
  const { score, answered, mode, track } = run;
  const pct = answered ? Math.round((score / answered) * 100) : 0;
  const msg = pct >= 80 ? 'Rất tốt! Bạn có thể thử cấp độ cao hơn.' : pct >= 50 ? 'Khá ổn. Hãy ôn lại những câu sai.' : 'Cần luyện thêm. Làm lại bài học ở cấp này.';
  const again = mode === 'quick' ? `<a class="btn" href="#/practice/${track}/quick" data-tr="again">Làm test mới</a>` : `<a class="btn" href="#/practice/${track}/learn" data-tr="again">Bài học tiếp</a>`;
  return `<div class="card tr-card center"><h2>${score}/${answered} đúng (${pct}%)</h2><p>${msg}</p>
    <p>${again} <a class="btn btn-ghost" href="#/practice/${track}">Về khoá ${esc(TRACK_INFO[track].name)}</a></p></div>`;
}

function finish(root) {
  stopTimer();
  if (!run || run.done) return;
  run.done = true;
  const p = trackProgress(run.track);
  if (run.mode === 'quick' && run.answered) {
    p.quick = [...p.quick, { t: Date.now(), score: run.score, total: run.answered, level: run.level }].slice(-10);
  }
  saveProgress(run.track, { start: p.start, ok: p.ok, bad: p.bad, quick: p.quick });
  const area = root.querySelector('#tr-area');
  if (area) area.innerHTML = resultHtml();
}

function next(root) {
  run.i += 1;
  const area = root.querySelector('#tr-area');
  if (!area) return;
  if (run.i >= run.items.length || (run.mode === 'quick' && Date.now() >= run.endAt)) finish(root);
  else area.innerHTML = questionHtml();
}

function startRun(ctx, track, mode) {
  stopTimer();
  const bank = buildBank(track, ctx);
  const c = courseOf(track, bank);
  let units;
  if (mode === 'learn') units = pickLesson(track, bank);
  else units = shuffle(c.units.length ? c.units : bank);
  let items = flatten(units, mode === 'quick');
  if (mode === 'quick') items = items.slice(0, 60);
  run = { track, mode, items, i: 0, score: 0, answered: 0, level: c.start, done: false, endAt: Date.now() + QUICK_SECONDS * 1000 };
  return items.length;
}

function overviewHtml(ctx, track) {
  const info = TRACK_INFO[track];
  const bank = buildBank(track, ctx);
  if (!bank.length) return `<a class="back" href="#/practice">‹ Luyện tập</a><h1>${info.name}</h1>${emptyState('Chưa có bài', 'Dữ liệu chưa tải được; kiểm tra kết nối rồi tải lại trang.')}`;
  const c = courseOf(track, bank);
  const levels = ORDER.filter((l) => bank.some((u) => u.level === l));
  const chips = levels.map((l) => `<button type="button" class="seg${l === c.start ? ' active' : ''}" data-tr="start" data-track="${track}" data-level="${l}" aria-pressed="${l === c.start}">${l}</button>`).join(' ');
  const hist = c.progress.quick.slice(-5).reverse()
    .map((r) => `<li>${new Date(r.t).toLocaleDateString('vi-VN')}: <strong>${r.score}/${r.total}</strong> (${r.level})</li>`).join('');
  const learn = track === 'vocab'
    ? '<a class="btn" href="#/review">Ôn từ vựng 10 phút</a> <a class="btn btn-ghost" href="#/courses">📘 Khoá từ vựng</a>'
    : `<a class="btn" href="#/practice/${track}/learn">▶ Học bài (~10 phút)</a>`;
  return `<a class="back" href="#/practice">‹ Luyện tập</a>
    <h1>${info.icon} Khoá ${info.name}</h1>
    <p class="muted">${info.desc}</p>
    <div class="card"><p><strong>Bắt đầu từ cấp:</strong></p><div class="segmented">${chips}</div>
      <div class="bar" role="img" aria-label="${c.pct}%"><span class="seg-l" style="width:${c.pct}%"></span></div>
      <p class="muted">${c.done}/${c.total} bài đã làm đúng · ${c.pct}%</p></div>
    <p>${learn} <a class="btn" href="#/practice/${track}/quick">⏱ Test 3 phút</a></p>
    ${hist ? `<h2>Kết quả test 3 phút gần đây</h2><ul class="list-plain">${hist}</ul>` : ''}`;
}

export function practiceHubView(ctx) {
  const cards = Object.keys(TRACK_INFO).map((t) => {
    const info = TRACK_INFO[t];
    const bank = buildBank(t, ctx);
    const c = bank.length ? courseOf(t, bank) : null;
    return `<a class="card tr-hub" href="#/practice/${t}"><span class="tr-icon" aria-hidden="true">${info.icon}</span>
      <span><strong>${info.name}</strong><span class="muted"> ${c ? `${c.pct}% · ${bank.length} bài` : 'chưa có bài'}</span><br><span class="muted">${esc(info.desc)}</span></span></a>`;
  }).join('');
  return { title: 'Luyện tập', html: `<a class="back" href="#/">‹ Trang chủ</a><h1>Luyện tập 4 khoá</h1>
    <p class="muted">Mỗi khoá có bài học ~10 phút và test nhanh 3 phút. Nội dung do AI soạn, nên đối chiếu với giáo trình.</p><div class="grid tr-grid">${cards}</div>` };
}

export function trackView(ctx, params) {
  const track = params.track;
  if (!TRACK_INFO[track]) return { title: 'Luyện tập', html: `<a class="back" href="#/practice">‹ Luyện tập</a>${emptyState('Không có khoá này', 'Hãy chọn một khoá trong danh sách.')}` };
  if (!params.mode) return { title: TRACK_INFO[track].name, html: overviewHtml(ctx, track) };
  const mode = params.mode === 'quick' ? 'quick' : 'learn';
  const n = startRun(ctx, track, mode);
  const back = `<a class="back" href="#/practice/${track}">‹ Khoá ${esc(TRACK_INFO[track].name)}</a>`;
  if (!n) return { title: TRACK_INFO[track].name, html: `${back}${emptyState('Hết bài', 'Bạn đã làm đúng hết bài ở cấp này. Chọn cấp cao hơn.')}` };
  if (mode === 'quick') {
    timer = setInterval(() => {
      const el = document.getElementById('tr-timer');
      if (!el || !run || run.done) return stopTimer();
      el.textContent = fmt(run.endAt - Date.now());
      if (Date.now() >= run.endAt) finish(document.getElementById('view') || document.body);
    }, 500);
  }
  return { title: `${TRACK_INFO[track].name} · ${mode === 'quick' ? 'Test 3 phút' : 'Học bài'}`, html: `${back}<div id="tr-area">${questionHtml()}</div>` };
}

export function initTracks(root, getCtx) {
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tr]');
    if (!b) return;
    const ctx = getCtx();
    if (!ctx) return;
    const act = b.dataset.tr;
    if (act === 'start') {
      const p = trackProgress(b.dataset.track);
      saveProgress(b.dataset.track, { start: b.dataset.level, ok: p.ok, bad: p.bad, quick: p.quick });
      // Hash không đổi nên router không tự vẽ lại: kích hoạt thủ công.
      window.dispatchEvent(new HashChangeEvent('hashchange'));
      return;
    }
    if (!run || run.done) return;
    if (act === 'play') {
      speak(spoken(run.items[run.i].u.script || ''));
      return;
    }
    if (act === 'pick') {
      const it = run.items[run.i];
      if (it.picked != null) return;
      it.picked = Number(b.dataset.i);
      const ok = it.order[it.picked].ok;
      run.answered += 1;
      if (ok) run.score += 1;
      const p = trackProgress(run.track);
      if (ok) { p.ok[it.qid] = 1; delete p.bad[it.qid]; } else { p.bad[it.qid] = 1; }
      saveProgress(run.track, p);
      b.closest('.tr-opts').querySelectorAll('.tr-opt').forEach((o, i) => {
        o.classList.toggle('ok', Boolean(it.order[i].ok));
        if (i === it.picked && !ok) o.classList.add('no');
      });
      const fb = root.querySelector('#tr-feedback');
      const extra = run.mode === 'learn'
        ? (run.track === 'grammar' ? `<p class="muted">${esc(it.u.explain || '')}</p>` : '') +
          (it.u.vi ? `<p class="muted">${run.track === 'listening' ? `<span lang="fi">${esc(it.u.script)}</span><br>` : ''}${esc(it.u.vi)}</p>` : '')
        : '';
      if (fb) fb.innerHTML = `<p>${ok ? '✅ Đúng' : '❌ Chưa đúng'}</p>${extra}${run.mode === 'learn' ? '<p><button type="button" class="btn" data-tr="next">Tiếp ›</button></p>' : ''}`;
      if (run.mode === 'quick') setTimeout(() => { if (run && !run.done && run.items[run.i] === it) next(root); }, ok ? 700 : 1400);
      return;
    }
    if (act === 'next') next(root);
  });
}
