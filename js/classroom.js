// Lớp học: học theo bài như một lớp trực tuyến, tự điều chỉnh nhịp theo kết quả của học viên.
// Mỗi bài gồm: ôn từ đến hạn → từ mới → ngữ pháp → nghe → đọc → nói/viết → kiểm tra cuối bài.
// Học nhanh (điểm cao) thì nhịp tăng và có thể "Kiểm tra vượt bài"; học chậm (điểm thấp) thì lặp lại bài và giảm tải.
// Phần logic thuần (pickFresh, applyResult, levelStatus...) tách khỏi phần vẽ để dễ kiểm thử.

import { LEVELS, LEVEL_INFO } from './data.js';
import { esc, emptyState } from './ui.js';
import { store } from './store.js';
import { isDue } from './srs.js';
import { speak } from './speech.js';
import { buildBank } from './tracks.js';
import { localizeTopic, grammarDone, toggleGrammarDone } from './grammar.js';

export const CLASS_KEY = 'class';
export const PACES = [
  { name: 'Chậm', news: 5, every: 4 },
  { name: 'Vừa', news: 8, every: 3 },
  { name: 'Nhanh', news: 12, every: 2 },
];
export const BOOK_OF = { A1: '1', A2: '2', B1: '3', B2: '4' };
export const PASS_PCT = 60; // dưới mức này: lặp lại bài
export const HIGH_PCT = 90; // từ mức này: tính là học nhanh
export const SKIP_PCT = 90; // điểm kiểm tra vượt bài
export const LEVELUP_SEEN = 0.85;
export const DUE_CAP = 8;
export const TEST_SIZE = 8;

const PROMPTS = {
  A1: ['Esittele itsesi: nimi, kotimaa, työ ja perhe.', 'Kirjoita 3–4 lausetta omasta päivästäsi.'],
  A2: ['Kerro, mitä teit eilen.', 'Kirjoita viesti ystävälle ja kutsu hänet kahville.'],
  B1: ['Kerro työstäsi tai opiskelustasi ja miksi pidät siitä.', 'Kirjoita sähköposti vuokranantajalle: pesukone on rikki. Pyydä korjausta.'],
  B2: ['Kerro mielipiteesi: pitäisikö työskennellä kotona kaksi päivää viikossa? Perustele.', 'Kirjoita mielipidekirjoitus (noin 150 sanaa): Autoton keskusta – hyvä vai huono idea?'],
  C1: ['Esitä kannanotto ja vastaväitteet aiheesta: sosiaalinen media ja nuoret.', 'Kirjoita asiallinen kirje kaupungille ja ehdota parannuksia julkiseen liikenteeseen (noin 200 sanaa).'],
  C2: ['Keskustele kriittisesti aiheesta: kuinka paljon yksilön vastuulla on ilmastonmuutoksen hillintä?', 'Kirjoita analyyttinen kirjoitus aiheesta: koulutuksen merkitys tulevaisuuden työmarkkinoilla (noin 250 sanaa).'],
};

// Không import flashcard.js / practice.js: chúng import views.js (vòng phụ thuộc với trang chủ).
function shuffle(arr, rnd = Math.random) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Câu trắc nghiệm Phần Lan → Việt: 3 đáp án nhiễu cùng cấp (ưu tiên cùng loại từ). */
export function makeQ(word, allWords, rnd = Math.random) {
  const seen = new Set([word.vi]);
  const picks = [];
  const tiers = [(c) => c.pos === word.pos && c.level === word.level, (c) => c.level === word.level, () => true];
  for (const tier of tiers) {
    for (const c of shuffle(allWords.filter((x) => x.id !== word.id && tier(x)), rnd)) {
      if (!seen.has(c.vi)) { seen.add(c.vi); picks.push(c.vi); if (picks.length === 3) break; }
    }
    if (picks.length === 3) break;
  }
  return { q: `«${word.fi}»`, options: [word.vi, ...picks], answer: 0, word };
}

// ---------- Logic thuần ----------
export function defaultState(level = 'A1') {
  return { level, lesson: 1, pace: 1, high: 0, low: 0, log: [], units: [] };
}

export function normalizeState(v) {
  if (!v || typeof v !== 'object' || !LEVELS.includes(v.level)) return null;
  const s = { ...defaultState(v.level), ...v };
  s.pace = Math.min(PACES.length - 1, Math.max(0, Number(s.pace) || 0));
  s.lesson = Math.max(1, Number(s.lesson) || 1);
  s.log = Array.isArray(s.log) ? s.log.slice(-30) : [];
  s.units = Array.isArray(s.units) ? s.units.slice(-300) : [];
  return s;
}

const seenCard = (progress, id) => (progress.get(id)?.seen || 0) > 0;

/** Chọn n từ chưa học của cấp: ưu tiên cùng một chủ đề (chủ đề còn nhiều từ nhất) để bài học liền mạch. */
export function pickFresh(words, progress, level, n) {
  const pool = words.filter((w) => w.level === level && !seenCard(progress, w.id));
  const byTopic = new Map();
  for (const w of pool) {
    const k = w.topic || '';
    if (!byTopic.has(k)) byTopic.set(k, []);
    byTopic.get(k).push(w);
  }
  let best = [];
  for (const list of byTopic.values()) if (list.length > best.length) best = list;
  const out = best.slice(0, n);
  for (const w of pool) {
    if (out.length >= n) break;
    if (!out.includes(w)) out.push(w);
  }
  return out;
}

export function pickDue(words, progress, now = Date.now(), cap = DUE_CAP) {
  return words
    .filter((w) => isDue(progress.get(w.id), now))
    .sort((a, b) => progress.get(a.id).due - progress.get(b.id).due)
    .slice(0, cap);
}

/** Chủ điểm ngữ pháp mới của cấp (chủ điểm đầu tiên chưa học); null nếu hết hoặc cấp chưa có sách. */
export function pickGrammar(mestari, level, done) {
  const book = mestari?.books?.find((b) => b.id === BOOK_OF[level]);
  return book?.topics.find((t) => !done[t.id]) || null;
}

/** Bài này có dạy chủ điểm ngữ pháp mới không (nhịp nhanh thì dạy dày hơn). */
export function grammarDue(state) {
  return (state.lesson - 1) % PACES[state.pace].every === 0;
}

export function levelStatus(words, progress, mestari, level, done) {
  const all = words.filter((w) => w.level === level);
  const seen = all.filter((w) => seenCard(progress, w.id)).length;
  const book = mestari?.books?.find((b) => b.id === BOOK_OF[level]);
  const gTotal = book ? book.topics.length : 0;
  const gDone = book ? book.topics.filter((t) => done[t.id]).length : 0;
  const pct = all.length ? seen / all.length : 1;
  return { total: all.length, seen, pct, gTotal, gDone, ready: pct >= LEVELUP_SEEN && gDone >= gTotal };
}

/** Áp kết quả một bài (pct 0–100). Trả về {state, outcome, paceChange}. outcome: 'advance' | 'repeat'. */
export function applyResult(state, pct, now = Date.now()) {
  const s = { ...state, log: [...state.log, { lesson: state.lesson, level: state.level, pct, t: now }].slice(-30) };
  let paceChange = 0;
  if (pct < PASS_PCT) {
    s.low = state.low + 1;
    s.high = 0;
    if (s.low >= 2 && s.pace > 0) { s.pace -= 1; s.low = 0; paceChange = -1; }
    return { state: s, outcome: 'repeat', paceChange };
  }
  s.low = 0;
  s.high = pct >= HIGH_PCT ? state.high + 1 : 0;
  if (s.high >= 2 && s.pace < PACES.length - 1) { s.pace += 1; s.high = 0; paceChange = 1; }
  s.lesson = state.lesson + 1;
  return { state: s, outcome: 'advance', paceChange };
}

export function nextLevel(level) {
  const i = LEVELS.indexOf(level);
  return i >= 0 && i < LEVELS.length - 1 ? LEVELS[i + 1] : null;
}

export function promptFor(level, lesson) {
  const [speakP, writeP] = PROMPTS[level] || PROMPTS.A1;
  return lesson % 2 === 1 ? { kind: 'speak', text: speakP } : { kind: 'write', text: writeP };
}

function pickUnit(bank, state) {
  const used = new Set(state.units);
  const rank = (u) => (u.level === state.level ? 0 : LEVELS.indexOf(u.level) < LEVELS.indexOf(state.level) ? 1 : 2);
  return bank.filter((u) => !used.has(u.id) && rank(u) < 2).sort((a, b) => rank(a) - rank(b))[0] || null;
}

/** Dựng nội dung một bài (không ghi vào kho). */
export function buildLesson(ctx, state, now = Date.now()) {
  const words = ctx.data.words;
  const done = grammarDone();
  const fresh = pickFresh(words, store.progress, state.level, PACES[state.pace].news);
  const due = pickDue(words, store.progress, now);
  const topic = grammarDue(state) ? pickGrammar(ctx.mestari, state.level, done) : null;
  const listen = pickUnit(buildBank('listening', ctx), state);
  const read = pickUnit(buildBank('reading', ctx), state);
  const steps = [];
  if (due.length) steps.push('warm');
  if (fresh.length) steps.push('learn');
  if (topic) steps.push('grammar');
  if (listen) steps.push('listen');
  if (read) steps.push('read');
  steps.push('output', 'test');
  return { fresh, due, topic, listen, read, prompt: promptFor(state.level, state.lesson), steps };
}

const STEP_NAME = {
  warm: 'Khởi động: ôn từ cũ',
  learn: 'Từ mới',
  grammar: 'Ngữ pháp',
  listen: 'Nghe hiểu',
  read: 'Đọc hiểu',
  output: 'Nói hoặc viết',
  test: 'Kiểm tra cuối bài',
};

// ---------- Trạng thái phiên (trong bộ nhớ) ----------
let CTX = null;
let run = null;
let setupLevel = 'A1';

export const loadState = () => normalizeState(store.getSetting(CLASS_KEY, null));
const saveState = (s) => store.setSetting(CLASS_KEY, s);

function qOf(w) {
  return makeQ(w, CTX.data.words);
}

function startLesson(skip = false) {
  const state = loadState();
  const plan = buildLesson(CTX, state);
  run = { state, plan, skip, i: 0, sub: null, score: { ok: 0, total: 0 }, wrong: [], result: null };
  if (skip) {
    run.steps = ['test'];
    run.testWords = plan.fresh.slice(0, TEST_SIZE);
  } else {
    run.steps = plan.steps;
  }
  enterStep();
}

function enterStep() {
  const step = run.steps[run.i];
  const p = run.plan;
  run.sub = { i: 0, shown: false, picked: null, order: null, good: 0 };
  if (step === 'warm') run.sub.items = p.due;
  else if (step === 'learn') run.sub.items = p.fresh;
  else if (step === 'grammar') run.sub.items = [p.topic.quiz, ...(p.topic.more || [])].slice(0, 3).map((q) => ({ ...q }));
  else if (step === 'listen') run.sub.items = p.listen.questions.slice(0, 3);
  else if (step === 'read') run.sub.items = p.read.questions.slice(0, 3);
  else if (step === 'test') {
    let words = run.testWords || p.fresh.slice(0, TEST_SIZE);
    if (words.length < 5) {
      const extra = shuffle(CTX.data.words.filter((w) => w.level === run.state.level && !words.includes(w) && (store.progress.get(w.id)?.seen || 0) > 0));
      words = [...words, ...extra.slice(0, 5 - words.length)];
    }
    run.sub.items = words.map(qOf);
  }
}

function nextStep() {
  run.i += 1;
  if (run.i >= run.steps.length) return finishLesson();
  enterStep();
}

function finishLesson() {
  const pct = run.score.total ? Math.round((run.score.ok / run.score.total) * 100) : 0;
  const st = run.state;
  const out = { pct, mode: run.skip ? 'skip' : 'lesson' };
  if (run.skip) {
    if (pct >= SKIP_PCT && run.sub.items.length) {
      store.markKnown(run.sub.items.map((x) => x.word.id));
      const r = applyResult(st, pct);
      saveState(promoted(r.state));
      Object.assign(out, { outcome: 'advance', paceChange: r.paceChange, skipped: true });
    } else {
      Object.assign(out, { outcome: 'noskip', paceChange: 0 });
    }
  } else {
    const r = applyResult(st, pct);
    let ns = r.state;
    if (run.plan.listen && r.outcome === 'advance') ns.units = [...ns.units, run.plan.listen.id];
    if (run.plan.read && r.outcome === 'advance') ns.units = [...ns.units, run.plan.read.id];
    if (r.outcome === 'advance') ns = promoted(ns);
    saveState(ns);
    Object.assign(out, { outcome: r.outcome, paceChange: r.paceChange });
  }
  const after = loadState();
  out.leveled = after.level !== st.level ? after.level : null;
  out.wrong = run.wrong.slice(0, 8);
  run.result = out;
}

/** Nếu đã học đủ cấp hiện tại (từ + ngữ pháp) thì lên cấp kế. */
function promoted(state) {
  const done = grammarDone();
  const status = levelStatus(CTX.data.words, store.progress, CTX.mestari, state.level, done);
  const nl = nextLevel(state.level);
  if (status.ready && nl) return { ...state, level: nl, lesson: 1, units: [] };
  return state;
}

// ---------- Vẽ ----------
function optionsHtml(q, sub) {
  sub.order = sub.order || shuffle(q.options.map((o, i) => ({ o, ok: i === q.answer })));
  return sub.order
    .map((x, i) => {
      const cls = sub.picked == null ? '' : x.ok ? ' ok' : i === sub.picked ? ' no' : '';
      return `<button type="button" class="gram-opt tr-opt${cls}" data-cl="pick" data-i="${i}" ${sub.picked == null ? '' : 'disabled'}>${esc(x.o)}</button>`;
    })
    .join('');
}

function questionStep(q, sub, extraTop = '') {
  const fb = sub.picked == null ? '' : `<p>${sub.order[sub.picked].ok ? '✅ Đúng' : '❌ Chưa đúng'}</p><p><button type="button" class="btn" data-cl="next">Tiếp ›</button></p>`;
  return `<div class="card tr-card">${extraTop}<p class="tr-q"><strong lang="fi">${esc(q.q)}</strong></p><div class="tr-opts">${optionsHtml(q, sub)}</div><div aria-live="polite">${fb}</div></div>`;
}

function stepHtml() {
  const step = run.steps[run.i];
  const sub = run.sub;
  const p = run.plan;
  const head = `<p class="muted">Bài học số ${run.state.lesson} · Bước ${run.i + 1}/${run.steps.length}: ${STEP_NAME[step]}${run.skip ? ' (vượt bài)' : ''}</p><progress max="${run.steps.length}" value="${run.i}"></progress>`;
  let body = '';
  if (step === 'warm') {
    const w = sub.items[sub.i];
    body = `<div class="card tr-card center"><p class="muted">Ôn tập ${sub.i + 1}/${sub.items.length}</p>
      <p class="fc-text" lang="fi">${esc(w.fi)} <button type="button" class="btn btn-ghost" data-cl="say" data-t="${esc(w.fi)}" aria-label="Nghe">🔊</button></p>
      ${sub.shown ? `<p><strong>${esc(w.vi)}</strong></p><p><button type="button" class="btn btn-ghost" data-cl="grade" data-g="again">Chưa nhớ</button> <button type="button" class="btn" data-cl="grade" data-g="good">Nhớ</button></p>`
        : '<p><button type="button" class="btn" data-cl="show">Hiện nghĩa</button></p>'}</div>`;
  } else if (step === 'learn') {
    const w = sub.items[sub.i];
    body = `<div class="card tr-card center"><p class="muted">Từ mới ${sub.i + 1}/${sub.items.length}</p>
      <p class="fc-text" lang="fi">${esc(w.fi)} <button type="button" class="btn btn-ghost" data-cl="say" data-t="${esc(w.fi)}" aria-label="Nghe">🔊</button></p>
      <p><strong>${esc(w.vi)}</strong></p>${w.pos ? `<p class="muted">${esc(w.pos)}</p>` : ''}
      <p><button type="button" class="btn" data-cl="learned">${sub.i + 1 >= sub.items.length ? 'Xong ›' : 'Từ tiếp ›'}</button></p></div>`;
  } else if (step === 'grammar') {
    const t = localizeTopic(p.topic);
    if (sub.i === 0 && sub.picked == null && !sub.read) {
      const ex = t.examples.slice(0, 4).map((x) => `<li><span lang="fi">${esc(x.fi)}</span><span class="muted">${esc(x.vi)}</span></li>`).join('');
      body = `<div class="card"><h2>${esc(t.title)}</h2><p>${esc(t.explain)}</p>${t.sections.slice(0, 2).map((s) => `<h3>${esc(s.h)}</h3><p>${esc(s.text)}</p>`).join('')}
        <ul class="gram-examples">${ex}</ul>${t.tip ? `<p class="gram-tip"><strong>💡 Mẹo:</strong> ${esc(t.tip)}</p>` : ''}
        <p><button type="button" class="btn" data-cl="gread">Làm câu kiểm tra ›</button></p></div>`;
    } else {
      body = questionStep(sub.items[sub.i], sub, `<p class="muted">${esc(t.title)} · Câu hỏi ${sub.i + 1}/${sub.items.length}</p>`);
    }
  } else if (step === 'listen' || step === 'read') {
    const u = step === 'listen' ? p.listen : p.read;
    const intro = step === 'listen'
      ? `<p><button type="button" class="btn" data-cl="say" data-t="${esc(u.script || '')}">🔊 Nghe đoạn văn</button> <span class="muted">${esc(u.title)}</span></p>`
      : `<p class="tr-text" lang="fi">${esc(u.text)}</p>`;
    body = questionStep(sub.items[sub.i], sub, intro);
  } else if (step === 'output') {
    body = `<div class="card tr-card"><p lang="fi"><strong>${esc(p.prompt.text)}</strong></p>
      <p class="muted">${p.prompt.kind === 'speak' ? 'Nói to khoảng 1–2 phút (ghi âm nếu muốn), rồi nghe lại.' : 'Viết ra vở hoặc điện thoại, rồi đọc lại và sửa lỗi.'}</p>
      <p><button type="button" class="btn" data-cl="next">Mình đã làm xong ›</button></p></div>`;
  } else if (step === 'test') {
    body = questionStep(sub.items[sub.i], sub, `<p class="muted">Câu hỏi ${sub.i + 1}/${sub.items.length}</p>`);
  }
  return head + body;
}

function resultHtml() {
  const r = run.result;
  const lines = [];
  if (r.mode === 'skip' && r.outcome === 'noskip') lines.push('Chưa đủ điểm để vượt bài. Hãy học bài này bình thường.');
  else if (r.outcome === 'advance') lines.push(r.skipped ? 'Bạn đã vượt bài! Những từ này được tính là đã biết.' : 'Bạn đã qua bài này.');
  else lines.push('Bài này cần học lại. Bạn sẽ gặp lại các từ này.');
  if (r.paceChange > 0) lines.push('Bạn học nhanh, nhịp học được tăng lên.');
  if (r.paceChange < 0) lines.push('Nhịp học được giảm để bạn học chắc hơn.');
  if (r.leveled) lines.push(`Chúc mừng! Bạn lên cấp ${r.leveled} (${LEVEL_INFO[r.leveled]}).`);
  const wrong = r.wrong.length ? `<p class="muted">Từ cần chú ý: ${r.wrong.map((w) => `<span lang="fi">${esc(w)}</span>`).join(', ')}</p>` : '';
  const again = r.mode === 'skip' && r.outcome === 'noskip' ? 'Học bài này' : 'Học bài tiếp theo';
  return `<div class="card tr-card center"><h2>${r.pct}%</h2>${lines.map((l) => `<p>${esc(l)}</p>`).join('')}${wrong}
    <p><button type="button" class="btn" data-cl="again">${again}</button> <button type="button" class="btn btn-ghost" data-cl="home">Về lớp học</button></p></div>`;
}

function overviewHtml(state) {
  const done = grammarDone();
  const st = levelStatus(CTX.data.words, store.progress, CTX.mestari, state.level, done);
  const pace = PACES[state.pace];
  const recent = state.log.slice(-5).reverse().map((x) => `<li>Bài học số ${x.lesson} (${esc(x.level)}): ${x.pct}%</li>`).join('');
  const paceOpts = PACES.map((x, i) => `<option value="${i}" ${i === state.pace ? 'selected' : ''}>${esc(x.name)} (${x.news} từ mới/bài)</option>`).join('');
  const levelOpts = LEVELS.map((lv) => `<option value="${lv}" ${lv === state.level ? 'selected' : ''}>${lv} · ${esc(LEVEL_INFO[lv])}</option>`).join('');
  return `<div class="card"><h2>Cấp ${esc(state.level)} · Bài học số ${state.lesson}</h2>
    <p><progress max="${st.total || 1}" value="${st.seen}"></progress> <strong>${st.seen}/${st.total}</strong> từ đã học${st.gTotal ? ` · ngữ pháp ${st.gDone}/${st.gTotal} chủ điểm` : ''}</p>
    <p class="muted">Nhịp học: ${esc(pace.name)}. Học tốt thì nhịp tăng, học chưa chắc thì bài được lặp lại.</p>
    <p><button type="button" class="btn" data-cl="start">▶ Vào học bài ${state.lesson}</button>
    <button type="button" class="btn btn-ghost" data-cl="skip">⚡ Kiểm tra vượt bài</button></p>
    <label class="field"><span>Nhịp học</span><select class="select" data-cl-set="pace">${paceOpts}</select></label>
    <label class="field"><span>Cấp</span><select class="select" data-cl-set="level">${levelOpts}</select></label>
    ${recent ? `<details><summary>Các bài gần đây</summary><ul>${recent}</ul></details>` : ''}</div>`;
}

function setupHtml() {
  const course = store.activeCourse();
  const hint = course ? `<p class="muted">Theo bài kiểm tra trước đây, bạn nên bắt đầu từ cấp ${esc(course.startLevel)}.</p>` : '';
  const opts = LEVELS.map((lv) => `<option value="${lv}" ${lv === (course?.startLevel || setupLevel) ? 'selected' : ''}>${lv} · ${esc(LEVEL_INFO[lv])}</option>`).join('');
  return `<div class="card"><h2>Chọn cấp bắt đầu</h2>${hint}
    <label class="field"><span>Cấp</span><select class="select" id="cl-level">${opts}</select></label>
    <p><button type="button" class="btn" data-cl="begin">Vào lớp học</button> <a class="btn btn-ghost" href="#/placement">🎯 Chưa biết cấp nào? Làm bài kiểm tra</a></p></div>`;
}

export function areaHtml() {
  if (run?.result) return resultHtml();
  if (run) return stepHtml();
  const state = loadState();
  return state ? overviewHtml(state) : setupHtml();
}

export function classView(ctx) {
  CTX = ctx;
  return {
    title: 'Lớp học',
    html: `<a class="back" href="#/">‹ Trang chủ</a><h1>🎓 Lớp học</h1>
      <p class="muted">Học theo bài như ở lớp: mỗi bài có từ mới, ngữ pháp, nghe, đọc, nói hoặc viết và bài kiểm tra cuối bài. Học nhanh thì lên bài nhanh, học chậm thì lặp lại.</p>
      <div id="cl-area">${areaHtml()}</div>`,
  };
}

export function classCardHtml() {
  const s = loadState();
  if (!s) return '';
  return `<section class="card"><h2>🎓 Lớp học</h2><p class="muted">Cấp ${esc(s.level)} · Bài học số ${s.lesson} · Nhịp học: ${esc(PACES[s.pace].name)}</p><p><a class="btn" href="#/class">Vào học bài ${s.lesson}</a></p></section>`;
}

function render(root) {
  const a = root.querySelector('#cl-area');
  if (a) a.innerHTML = areaHtml();
}

export function initClassroom(root, getCtx) {
  root.addEventListener('change', (e) => {
    const sel = e.target.closest('[data-cl-set]');
    if (!sel) return;
    const s = loadState();
    if (!s) return;
    if (sel.dataset.clSet === 'pace') saveState({ ...s, pace: Number(sel.value), high: 0, low: 0 });
    else if (LEVELS.includes(sel.value)) saveState({ ...s, level: sel.value, lesson: 1, units: [] });
    render(root);
  });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-cl]');
    if (!b) return;
    CTX = getCtx() || CTX;
    if (!CTX) return;
    const act = b.dataset.cl;
    if (act === 'say') return speak(b.dataset.t || '');
    if (act === 'begin') {
      const sel = root.querySelector('#cl-level');
      saveState(defaultState(sel && LEVELS.includes(sel.value) ? sel.value : 'A1'));
      return render(root);
    }
    if (act === 'start') { startLesson(false); return render(root); }
    if (act === 'skip') { startLesson(true); return render(root); }
    if (act === 'home' || act === 'again') {
      const skipFailed = run?.result?.outcome === 'noskip';
      run = null;
      if (act === 'again') startLesson(false);
      else if (skipFailed) run = null;
      return render(root);
    }
    if (!run || run.result) return;
    const step = run.steps[run.i];
    const sub = run.sub;
    if (act === 'show') sub.shown = true;
    else if (act === 'grade') {
      const w = sub.items[sub.i];
      store.recordReview(w.id, b.dataset.g);
      sub.i += 1;
      sub.shown = false;
      if (sub.i >= sub.items.length) nextStep();
    } else if (act === 'learned') {
      const w = sub.items[sub.i];
      store.recordReview(w.id, 'good');
      sub.i += 1;
      if (sub.i >= sub.items.length) nextStep();
    } else if (act === 'gread') sub.read = true;
    else if (act === 'pick') {
      if (sub.picked != null) return;
      sub.picked = Number(b.dataset.i);
      const ok = sub.order[sub.picked].ok;
      run.score.total += 1;
      if (ok) { run.score.ok += 1; sub.good += 1; } else if (step === 'test') {
        const w = sub.items[sub.i].word;
        run.wrong.push(w.fi);
        if (!run.skip) store.recordReview(w.id, 'again');
      }
    } else if (act === 'next') {
      if (step === 'output') return (nextStep(), render(root));
      sub.i += 1;
      sub.picked = null;
      sub.order = null;
      if (sub.i >= sub.items.length) {
        if (step === 'grammar' && sub.good >= 2 && !grammarDone()[run.plan.topic.id]) toggleGrammarDone(run.plan.topic.id);
        nextStep();
      }
    }
    render(root);
  });
}
