// Khoá học: lộ trình theo kết quả bài kiểm tra trình độ, chia thành các phiên học ~10 phút.
// Mỗi khoá lưu kết quả kiểm tra và mốc tiến độ lúc bắt đầu; làm bài kiểm tra lại sẽ thêm khoá mới.
// Tiến độ từng từ (SRS) dùng chung cho mọi khoá, nên xóa một khoá không làm mất việc đã học.

import { LEVELS, LEVEL_INFO } from './data.js';
import { esc, emptyState } from './ui.js';
import { store } from './store.js';
import { isDue, isMastered } from './srs.js';

export const SESSION_SECONDS = 600; // một phiên 10 phút
export const NEW_COST = 45; // giây cho một từ mới (học + kiểm tra lần đầu)
export const REVIEW_COST = 12; // giây cho một lượt ôn
export const REVIEW_CAP = 30;
export const PER_SESSION_CHOICES = [5, 8, 12];

const seen = (progress, id) => (progress.get(id)?.seen || 0) > 0;

/** Phân bổ một phiên 10 phút: ưu tiên ôn từ đến hạn (tối đa REVIEW_CAP), phần thời gian còn lại dành cho từ mới. */
export function sessionPlan(dueCount, perSession) {
  const reviews = Math.min(dueCount, REVIEW_CAP);
  const news = Math.max(0, Math.min(perSession, Math.floor((SESSION_SECONDS - REVIEW_COST * reviews) / NEW_COST)));
  return { reviews, news, seconds: reviews * REVIEW_COST + news * NEW_COST };
}

/** Ước tính số ngày để học hết `left` từ mới. */
export function estimateDays(left, perSession, sessionsPerDay) {
  const perDay = Math.max(1, perSession * sessionsPerDay);
  return Math.ceil(left / perDay);
}

export function formatDuration(days) {
  if (days <= 31) return `${days} ngày`;
  const months = days / 30;
  return `khoảng ${months < 10 ? months.toFixed(1).replace('.0', '') : Math.round(months)} tháng`;
}

/** Tạo khoá từ kết quả kiểm tra (result của scorePlacement). Không ghi vào kho. */
export function buildCourse(words, progress, result, { perSession = 8, sessionsPerDay = 1 } = {}, now = Date.now()) {
  const start = result.startLevel;
  const targetIds = words.filter((w) => w.level === start && !seen(progress, w.id)).map((w) => w.id);
  const learned = [...progress.values()].filter((c) => c.seen > 0).length;
  const mastered = [...progress.values()].filter((c) => isMastered(c)).length;
  const d = new Date(now);
  const stamp = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
  return {
    id: 'c' + now.toString(36),
    name: `Khoá ${start} · ${stamp}`,
    createdAt: now,
    startLevel: start,
    reached: result.reached,
    perLevel: result.per ? Object.fromEntries(LEVELS.map((lv) => [lv, `${result.per[lv].correct}/${result.per[lv].asked}`])) : {},
    perSession,
    sessionsPerDay,
    targetIds,
    baseline: { learned, mastered },
  };
}

/** Khoá do người dùng tự chọn cấp bắt đầu (không qua bài kiểm tra). */
export function buildManualCourse(words, progress, level, opts, now = Date.now()) {
  const c = buildCourse(words, progress, { startLevel: level, reached: null, per: null }, opts, now);
  c.name = `Khoá ${level} (tự chọn) · ${c.name.split(' · ')[1]}`;
  c.manual = true;
  return c;
}

export function courseStats(course, progress) {
  let learned = 0;
  let mastered = 0;
  for (const id of course.targetIds) {
    const c = progress.get(id);
    if (c?.seen > 0) learned++;
    if (isMastered(c)) mastered++;
  }
  const total = course.targetIds.length;
  return { total, learned, mastered, left: total - learned, pct: total ? Math.round((learned / total) * 100) : 100 };
}

/** Hàng đợi một phiên theo khoá đang chọn; trả về null nếu chưa có khoá. */
export function courseQueue(words, progress, now = Date.now()) {
  const course = store.activeCourse();
  if (!course) return null;
  const due = words
    .filter((w) => isDue(progress.get(w.id), now))
    .sort((a, b) => progress.get(a.id).due - progress.get(b.id).due);
  const plan = sessionPlan(due.length, course.perSession);
  const byId = new Map(words.map((w) => [w.id, w]));
  const fresh = [];
  for (const id of course.targetIds) {
    if (fresh.length >= plan.news) break;
    const w = byId.get(id);
    if (w && !seen(progress, id)) fresh.push(w);
  }
  const dueWords = due.slice(0, plan.reviews);
  return { due: dueWords, fresh, all: [...dueWords, ...fresh], course, plan, backlog: due.length - dueWords.length };
}

// ---------- Màn hình ----------
export function coursesView({ data }) {
  const courses = [...store.getCourses()].sort((a, b) => b.createdAt - a.createdAt);
  const activeId = store.getSetting('activeCourse', null);
  const head = `<a class="back" href="#/">‹ Trang chủ</a><h1>Khoá học</h1>
    <p class="muted">Mỗi bài kiểm tra trình độ tạo một khoá mới. Từ đã học được giữ khi bạn đổi hoặc xóa khoá.</p>
    <p><a class="btn" href="#/placement">🎯 Làm bài kiểm tra mới (thêm khoá)</a></p>
    <section class="card"><p><strong>Hoặc tự chọn cấp bắt đầu học:</strong></p>
      <div class="segmented">${LEVELS.map((lv) => `<button type="button" class="seg" data-action="course-create" data-level="${lv}" title="${esc(LEVEL_INFO[lv])}">${lv}</button>`).join(' ')}</div>
      <p class="muted">Bấm một cấp để tạo khoá học từ cấp đó, không cần làm bài kiểm tra.</p></section>`;
  if (!courses.length) return { title: 'Khoá học', html: head + emptyState('Chưa có khoá học', 'Làm bài kiểm tra trình độ để nhận lộ trình học 10 phút mỗi phiên.') };
  const cards = courses
    .map((c) => {
      const st = courseStats(c, store.progress);
      const active = c.id === activeId;
      const days = estimateDays(st.left, c.perSession, c.sessionsPerDay);
      const res = LEVELS.map((lv) => `${lv}: ${esc(c.perLevel?.[lv] ?? '-')}`).join(' · ');
      return `<section class="card ${active ? 'course-active' : ''}">
        <h2>${active ? '▶ ' : ''}${esc(c.name)}</h2>
        <p class="muted">Trình độ ước lượng: ${c.reached ? esc(c.reached) : 'mới bắt đầu'} · học từ cấp ${esc(c.startLevel)} (${esc(LEVEL_INFO[c.startLevel])})</p>
        <p><progress max="${st.total || 1}" value="${st.learned}" aria-label="Tiến độ khoá"></progress>
           <strong>${st.learned}/${st.total}</strong> từ đã học (${st.pct}%) · ${st.mastered} từ đã thuộc vững</p>
        <p class="muted">Mỗi phiên 10 phút: ${c.perSession} từ mới + ôn lại · ${c.sessionsPerDay} phiên/ngày${st.left ? ` · còn ${formatDuration(days)}` : ' · đã hoàn thành 🎉'}</p>
        <details><summary>Kết quả bài kiểm tra (đúng/số câu)</summary><p class="muted">${res}</p>
          <p class="muted">Lúc bắt đầu: đã học ${c.baseline?.learned ?? 0} từ, đã thuộc vững ${c.baseline?.mastered ?? 0} từ.</p></details>
        <p>${active ? '<a class="btn" href="#/review">Học phiên 10 phút</a>' : `<button type="button" class="btn btn-ghost" data-action="course-activate" data-id="${esc(c.id)}">Đặt làm khoá hiện tại</button>`}
        <button type="button" class="btn btn-ghost" data-action="course-delete" data-id="${esc(c.id)}">Xóa khoá</button></p></section>`;
    })
    .join('');
  return { title: 'Khoá học', html: head + cards };
}

/** Thẻ tóm tắt khoá hiện tại cho trang chủ. */
export function courseCardHtml(words) {
  const q = courseQueue(words, store.progress);
  if (!q) return '';
  const st = courseStats(q.course, store.progress);
  const note = q.backlog > 0 ? ` · còn ${q.backlog} từ ôn dồn lại, sẽ giảm từ mới để theo kịp` : '';
  return `<section class="card"><h2>📘 ${esc(q.course.name)}</h2>
    <p><progress max="${st.total || 1}" value="${st.learned}"></progress> <strong>${st.learned}/${st.total}</strong> (${st.pct}%)</p>
    <p class="muted">Phiên hôm nay (~${Math.max(1, Math.round(q.plan.seconds / 60))} phút): ${q.due.length} từ ôn + ${q.fresh.length} từ mới${esc(note)}</p>
    <p><a class="btn btn-ghost" href="#/courses">Xem các khoá học</a></p></section>`;
}
