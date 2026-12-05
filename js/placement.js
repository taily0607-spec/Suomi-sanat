// Bài kiểm tra trình độ nhanh: ước lượng cấp độ, gợi ý lộ trình, loại bỏ từ đã biết khỏi hàng đợi học.
// Phần logic thuần (buildPlacement, scorePlacement, planFrom) tách khỏi phần vẽ để dễ kiểm thử.

import { LEVELS, LEVEL_INFO } from './data.js';
import { esc } from './ui.js';
import { shuffle } from './flashcard.js';
import { makeQuestion } from './practice.js';
import { store } from './store.js';
import { isMastered } from './srs.js';
import { buildCourse, estimateDays, formatDuration, sessionPlan, PER_SESSION_CHOICES, REVIEW_CAP } from './courses.js';

export const PER_LEVEL = 6;
export const PASS_RATE = 0.6;

/** Chọn PER_LEVEL từ chưa học cho mỗi cấp và tạo câu trắc nghiệm (Phần Lan → Việt). */
export function buildPlacement(words, progress, perLevel = PER_LEVEL, rnd = Math.random) {
  const items = [];
  for (const lv of LEVELS) {
    const pool = words.filter((w) => w.level === lv && !(progress.get(w.id)?.seen > 0));
    for (const w of shuffle(pool, rnd).slice(0, perLevel)) {
      items.push({ word: w, level: lv, q: makeQuestion(w, words, 'fi-vi', rnd) });
    }
  }
  return items;
}

/** answers: [{ level, correct }]. Trả về điểm từng cấp, cấp ước lượng và cấp nên bắt đầu. */
export function scorePlacement(answers) {
  const per = {};
  for (const lv of LEVELS) per[lv] = { asked: 0, correct: 0, pct: 0 };
  for (const a of answers) {
    if (!per[a.level]) continue;
    per[a.level].asked++;
    if (a.correct) per[a.level].correct++;
  }
  let reached = -1;
  for (let i = 0; i < LEVELS.length; i++) {
    const p = per[LEVELS[i]];
    p.pct = p.asked ? p.correct / p.asked : 0;
    if (p.asked && p.pct >= PASS_RATE && reached === i - 1) reached = i;
  }
  const passed = LEVELS.slice(0, reached + 1);
  const startLevel = LEVELS[Math.min(reached + 1, LEVELS.length - 1)];
  return { per, reached: reached >= 0 ? LEVELS[reached] : null, passed, startLevel };
}

/** Lộ trình gợi ý: số từ còn lại ở cấp bắt đầu và số ngày ước tính. */
export function planFrom(words, progress, result, perDay) {
  const left = words.filter((w) => w.level === result.startLevel && !progress.get(w.id)?.seen);
  const days = perDay > 0 ? Math.ceil(left.length / perDay) : 0;
  const skippable = words.filter((w) => result.passed.includes(w.level) && !progress.get(w.id)?.seen);
  return { left: left.length, days, skippable };
}

// ---------- Phiên làm bài ----------
let session = null;

export function startPlacement(words) {
  session = { items: buildPlacement(words, store.progress), i: 0, answers: [], state: 'asking', last: null, result: null, words, done: false, applied: '', plan: { perSession: 8, sessionsPerDay: 1 }, createdCourse: false };
  if (!session.items.length) session.done = true, session.result = scorePlacement([]);
}

export function _placementSession() {
  return session;
}

export function placementSetPlan(key, value) {
  if (!session || !['perSession', 'sessionsPerDay'].includes(key) || !(value >= 1)) return false;
  session.plan[key] = value;
  return true;
}

export function placementAction(action, payload) {
  const s = session;
  if (!s) return false;
  if (action === 'pl-choose' && s.state === 'asking') {
    const item = s.items[s.i];
    const idx = Number(payload);
    const correct = idx === item.q.correctIndex;
    s.answers.push({ id: item.word.id, level: item.level, correct });
    s.last = { chosen: idx, correct };
    s.state = 'answered';
    return true;
  }
  if (action === 'pl-unknown' && s.state === 'asking') {
    s.answers.push({ id: s.items[s.i].word.id, level: s.items[s.i].level, correct: false });
    s.last = { chosen: -1, correct: false };
    s.state = 'answered';
    return true;
  }
  if (action === 'pl-next' && s.state === 'answered') {
    s.i++;
    s.state = 'asking';
    if (s.i >= s.items.length) {
      s.done = true;
      s.result = scorePlacement(s.answers);
    }
    return true;
  }
  if (action === 'pl-create-course' && s.done && !s.createdCourse) {
    const course = buildCourse(s.words, store.progress, s.result, s.plan);
    store.addCourse(course, true);
    s.createdCourse = true;
    s.applied = `Đã tạo "${course.name}" và đặt làm khoá hiện tại.`;
    return true;
  }
  if (action === 'pl-mark-correct' && s.done) {
    const ids = s.answers.filter((a) => a.correct).map((a) => a.id);
    store.markKnown(ids);
    s.applied = `Đã loại ${ids.length} từ bạn trả lời đúng khỏi danh sách học mới.`;
    return true;
  }
  if (action === 'pl-mark-levels' && s.done) {
    const plan = planFrom(s.words, store.progress, s.result, 0);
    if (!plan.skippable.length) return true;
    if (!confirm(`Coi ${plan.skippable.length} từ ở cấp ${s.result.passed.join(', ')} là đã biết? Bạn có thể hoàn tác trong Cài đặt.`)) return false;
    store.markKnown(plan.skippable.map((w) => w.id));
    s.applied = `Đã loại ${plan.skippable.length} từ ở cấp ${s.result.passed.join(', ')} khỏi danh sách học mới.`;
    return true;
  }
  return false;
}

export function placementAreaHtml() {
  const s = session;
  if (!s) return '';
  if (s.done) return resultHtml(s);
  const item = s.items[s.i];
  const answered = s.state === 'answered';
  const opts = item.q.options
    .map((o, idx) => {
      let cls = 'option';
      if (answered && idx === item.q.correctIndex) cls += ' correct';
      else if (answered && idx === s.last.chosen) cls += ' wrong';
      return `<button type="button" class="${cls}" data-action="pl-choose" data-payload="${idx}" ${answered ? 'disabled' : ''}>
        <span class="opt-key">${idx + 1}</span><span>${esc(o)}</span></button>`;
    })
    .join('');
  const foot = answered
    ? `<p class="muted center">${s.last.correct ? '✅ Đúng' : `Đáp án: ${esc(item.q.answer)}`}</p>
       <button type="button" class="btn" id="pl-next" data-action="pl-next">${s.i + 1 >= s.items.length ? 'Xem kết quả' : 'Câu tiếp'}</button>`
    : '<button type="button" class="btn btn-ghost" data-action="pl-unknown">Mình chưa biết từ này</button>';
  return `<p class="muted center" aria-live="polite">Câu ${s.i + 1} / ${s.items.length}</p>
    <div class="prompt-card"><span class="fc-label">Chọn nghĩa tiếng Việt</span><span class="fc-text" lang="fi">${esc(item.word.fi)}</span></div>
    <div class="options">${opts}</div><p>${foot}</p>`;
}

function resultHtml(s) {
  const r = s.result;
  const perDay = store.getSetting('newPerSession', 10);
  const plan = planFrom(s.words, store.progress, r, perDay);
  const rows = LEVELS.map((lv) => {
    const p = r.per[lv];
    return `<tr><td><strong>${lv}</strong></td><td>${p.correct}/${p.asked}</td><td>${Math.round(p.pct * 100)}%</td></tr>`;
  }).join('');
  const verdict = r.reached
    ? `Bạn đã nắm vững khoảng <strong>${r.reached}</strong> (${esc(LEVEL_INFO[r.reached])}).`
    : 'Bạn nên bắt đầu từ đầu, cấp <strong>A1</strong>.';
  const skipBtn = plan.skippable.length
    ? `<button type="button" class="btn btn-ghost" data-action="pl-mark-levels">Loại ${plan.skippable.length} từ ở cấp ${r.passed.join(', ')} (coi như đã biết)</button>`
    : '';
  return `<div class="card"><h2>Kết quả</h2><p>${verdict}</p>
    <table class="table"><thead><tr><th>Cấp</th><th>Đúng</th><th>Tỉ lệ</th></tr></thead><tbody>${rows}</tbody></table>
    <p class="muted">Đây là ước lượng nhanh (mỗi cấp ${PER_LEVEL} câu, đoán mò có thể đúng 25%), không phải chứng chỉ.</p></div>
    <div class="card"><h2>Lộ trình gợi ý: phiên học 10 phút</h2>
    <p>Bắt đầu từ cấp <strong>${r.startLevel}</strong> (${esc(LEVEL_INFO[r.startLevel])}): còn <strong>${plan.left}</strong> từ chưa học.</p>
    <p class="muted">Không ai nhớ được ${plan.left} từ trong một phiên. Nên chia nhỏ: mỗi phiên 10 phút học một ít từ mới và ôn lại từ cũ đúng lúc (ôn ngắt quãng) để nhớ lâu.</p>
    <label class="field"><span>Từ mới mỗi phiên</span><select class="select" data-plan="perSession">
      ${PER_SESSION_CHOICES.map((n) => `<option value="${n}" ${n === s.plan.perSession ? 'selected' : ''}>${n} từ ${n === 5 ? '(nhẹ nhàng)' : n === 8 ? '(đề xuất)' : '(nhanh)'}</option>`).join('')}</select></label>
    <label class="field"><span>Số phiên mỗi ngày</span><select class="select" data-plan="sessionsPerDay">
      ${[1, 2, 3].map((n) => `<option value="${n}" ${n === s.plan.sessionsPerDay ? 'selected' : ''}>${n} phiên (${n * 10} phút/ngày)</option>`).join('')}</select></label>
    <p>Ước tính: <strong>${formatDuration(estimateDays(plan.left, s.plan.perSession, s.plan.sessionsPerDay))}</strong> để học hết cấp ${r.startLevel}.
    Một phiên gồm ${sessionPlan(0, s.plan.perSession).news} từ mới cùng các từ đến hạn ôn (tối đa ${REVIEW_CAP} từ). Nếu có nhiều từ cần ôn, ứng dụng tự giảm từ mới để mỗi phiên vẫn vừa khoảng 10 phút.</p>
    ${s.createdCourse ? '<p><a class="btn" href="#/review">Học phiên đầu tiên</a> <a class="btn btn-ghost" href="#/courses">Xem khoá học</a></p>'
      : '<p><button type="button" class="btn" data-action="pl-create-course">Tạo khoá học này</button></p>'}</div>
    <div class="card"><h2>Loại từ đã biết</h2>
    <p class="muted">Từ được loại sẽ không còn hiện ở "từ mới", nhưng vẫn được ôn lại sau vài tuần.</p>
    <p><button type="button" class="btn" data-action="pl-mark-correct">Loại các từ mình trả lời đúng</button></p>
    <p>${skipBtn}</p>
    ${s.applied ? `<p role="status">✅ ${esc(s.applied)}</p>` : ''}</div>`;
}

export function placementView({ data }) {
  startPlacement(data.words);
  return {
    title: 'Kiểm tra trình độ',
    html: `<a class="back" href="#/levels">‹ Cấp độ</a><h1>Kiểm tra trình độ nhanh</h1>
      <p class="muted">36 câu, khoảng 3 phút. Chọn nghĩa đúng, hoặc bấm "chưa biết" thay vì đoán.</p>
      <div id="placement-area">${placementAreaHtml()}</div>`,
  };
}

export { isMastered };
