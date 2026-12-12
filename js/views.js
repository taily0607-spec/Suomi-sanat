// Các màn hình của ứng dụng. Mỗi hàm nhận ctx = { data, topicsById } và trả về { title, html }.

import { LEVELS, LEVEL_INFO, wordsByLevel, wordsByTopic, countBy } from './data.js';
import { esc, emptyState, wordItem } from './ui.js';
import { getThemePref } from './theme.js';
import { isSpeechSupported, hasFinnishVoice } from './speech.js';
import { store } from './store.js';
import { buildReviewQueue, summarize, streakDays, localDate } from './srs.js';
import { pwa, isIos } from './pwa.js';
import { courseQueue, courseCardHtml } from './courses.js';
import { classCardHtml } from './classroom.js';

// ---------- Danh sách từ tải dần (để chạy mượt với hàng chục nghìn từ) ----------
export const PAGE = 100;

export function wordsForSrc({ data }, src) {
  const [type, ...rest] = String(src).split(':');
  const value = rest.join(':');
  if (type === 'level') return wordsByLevel(data.words, value);
  if (type === 'topic') return wordsByTopic(data.words, value);
  if (type === 'fav') return data.words.filter((w) => store.isFavorite(w.id));
  return [];
}

export function wordListHtml(words, topicsById, src) {
  const items = words.slice(0, PAGE).map((w) => wordItem(w, topicsById)).join('');
  const more =
    words.length > PAGE
      ? `<button type="button" class="btn btn-ghost more" data-action="more" data-src="${esc(src)}" data-offset="${PAGE}">Hiện thêm (còn ${words.length - PAGE} từ)</button>`
      : '';
  return `<ul class="words">${items}</ul>${more}`;
}

/** Trang kế tiếp của một danh sách. */
export function moreWords(ctx, src, offset) {
  const words = wordsForSrc(ctx, src);
  const slice = words.slice(offset, offset + PAGE);
  return {
    html: slice.map((w) => wordItem(w, ctx.topicsById)).join(''),
    next: offset + slice.length,
    remaining: words.length - (offset + slice.length),
  };
}

// ---------- Trang chủ ----------
export function homeView({ data }) {
  const levelCounts = countBy(data.words, 'level');
  const levelCards = LEVELS.map(
    (lv) => `
      <a class="card level-card" href="#/level/${lv}">
        <span class="level-code">${lv}</span>
        <span class="level-name">${esc(LEVEL_INFO[lv])}</span>
        <span class="muted">${levelCounts[lv] || 0} từ</span>
      </a>`
  ).join('');

  const q = courseQueue(data.words, store.progress) || buildReviewQueue(data.words, store.progress, Date.now(), { newLimit: store.getSetting('newPerSession', 10) });
  const favCount = data.words.filter((w) => store.isFavorite(w.id)).length;
  const reviewText = q.all.length
    ? `<strong>${q.due.length}</strong> từ đến hạn · <strong>${q.fresh.length}</strong> từ mới`
    : 'Hôm nay không còn từ cần ôn 🎉';

  return {
    title: 'Trang chủ',
    html: `
      <section class="hero">
        <h1>Học từ vựng tiếng Phần Lan</h1>
        <p class="muted">Tiếng Phần Lan – tiếng Việt, từ A1 đến C2. Học được cả khi không có mạng.</p>
        <p class="hero-stat"><strong>${data.words.length}</strong> từ trong bộ dữ liệu hiện tại</p>
      </section>

      <section class="today card">
        <h2>🔁 Ôn tập hôm nay</h2>
        <p id="review-summary">${reviewText}</p>
        ${q.all.length ? '<p><a class="btn" href="#/review">Bắt đầu ôn tập</a></p>' : ''}
      </section>

      <p class="center"><a class="btn btn-ghost" href="#/placement">🎯 Kiểm tra trình độ (3 phút)</a></p>
      ${classCardHtml()}
      ${courseCardHtml(data.words)}
      <div class="grid quick">
        <a class="card" href="#/study">🃏 Học &amp; luyện tập</a>
        <a class="card" href="#/favorites">⭐ Yêu thích (${favCount})</a>
        <a class="card" href="#/class">🎓 Lớp học</a>
        <a class="card" href="#/courses">📘 Khoá học</a>
        <a class="card" href="#/radio">📻 Radio từ vựng</a>
        <a class="card" href="#/practice">⏱ 4 khoá luyện &amp; test 3 phút</a>
        <a class="card" href="#/mestari">📘 Ngữ pháp theo trình độ</a>
        <a class="card" href="#/skills">🎧 Luyện kỹ năng &amp; bài luyện dạng YKI</a>
        <a class="card" href="#/stats">📊 Tiến độ</a>
      </div>

      <section>
        <h2>Học theo cấp độ</h2>
        <div class="grid">${levelCards}</div>
      </section>

      <section>
        <h2>Học theo chủ đề</h2>
        <a class="card card-link" href="#/topics">Xem ${data.topics.length} chủ đề →</a>
      </section>`,
  };
}

// ---------- Cấp độ / chủ đề ----------
export function levelsView({ data }) {
  const counts = countBy(data.words, 'level');
  const items = LEVELS.map(
    (lv) => `
      <li><a class="card row-card" href="#/level/${lv}">
        <span class="level-code">${lv}</span>
        <span class="row-text"><strong>${esc(LEVEL_INFO[lv])}</strong>
          <span class="muted">${counts[lv] || 0} từ</span></span>
        <span aria-hidden="true">›</span>
      </a></li>`
  ).join('');
  return { title: 'Cấp độ', html: `<h1>Cấp độ</h1><p><a class="btn btn-ghost" href="#/placement">🎯 Không biết bắt đầu từ đâu? Làm bài kiểm tra trình độ</a> <a class="btn btn-ghost" href="#/mestari">📘 Ngữ pháp theo trình độ</a></p><ul class="list">${items}</ul>` };
}

export function levelView(ctx, { id }) {
  const level = id.toUpperCase();
  if (!LEVELS.includes(level)) return notFoundView();
  const words = wordsByLevel(ctx.data.words, level);
  const list = words.length
    ? wordListHtml(words, ctx.topicsById, `level:${level}`)
    : emptyState('Chưa có từ nào', 'Cấp độ này chưa có từ trong bộ dữ liệu hiện tại.');
  return {
    title: `Cấp độ ${level}`,
    html: `<a class="back" href="#/levels">‹ Cấp độ</a>
           <h1>${level} · ${esc(LEVEL_INFO[level])}</h1>
           <p class="muted">${words.length} từ · <a href="#/study/level-${level}/fi-vi">Học flashcard</a></p>${list}`,
  };
}

export function topicsView({ data }) {
  const counts = countBy(data.words, 'topic');
  const items = data.topics
    .map(
      (t) => `
      <li><a class="card row-card" href="#/topic/${esc(t.id)}">
        <span class="topic-icon" aria-hidden="true">${esc(t.icon)}</span>
        <span class="row-text"><strong>${esc(t.vi)}</strong>
          <span class="muted">${counts[t.id] || 0} từ</span></span>
        <span aria-hidden="true">›</span>
      </a></li>`
    )
    .join('');
  return { title: 'Chủ đề', html: `<h1>Chủ đề</h1><ul class="list">${items}</ul>` };
}

export function topicView(ctx, { id }) {
  const topic = ctx.topicsById.get(id);
  if (!topic) return notFoundView();
  const words = wordsByTopic(ctx.data.words, id);
  const list = words.length
    ? wordListHtml(words, ctx.topicsById, `topic:${id}`)
    : emptyState('Chưa có từ nào', 'Chủ đề này chưa có từ trong bộ dữ liệu hiện tại.');
  return {
    title: topic.vi,
    html: `<a class="back" href="#/topics">‹ Chủ đề</a>
           <h1>${esc(topic.icon)} ${esc(topic.vi)}</h1>
           <p class="muted">${words.length} từ · <a href="#/study/topic-${esc(id)}/fi-vi">Học flashcard</a></p>${list}`,
  };
}

// ---------- Yêu thích ----------
export function favoritesView(ctx) {
  const words = wordsForSrc(ctx, 'fav');
  const body = words.length
    ? `<p class="muted">${words.length} từ · <a href="#/study/fav/fi-vi">Học flashcard</a> · <a href="#/quiz/fav/fi-vi">Trắc nghiệm</a></p>${wordListHtml(words, ctx.topicsById, 'fav')}`
    : emptyState('Chưa có từ yêu thích', 'Bấm ☆ cạnh một từ để thêm vào đây.');
  return { title: 'Yêu thích', html: `<h1>⭐ Yêu thích</h1>${body}` };
}

// ---------- Thống kê ----------
export function statsView({ data }) {
  const now = Date.now();
  const s = summarize(data.words, store.progress, now);
  const streak = streakDays(store.daily, now);
  const today = store.daily.get(localDate(now)) || { n: 0, ok: 0, bad: 0 };
  const acc = s.ok + s.bad ? Math.round((s.ok / (s.ok + s.bad)) * 100) : null;
  const tile = (value, label) => `<div class="tile"><strong>${value}</strong><span class="muted">${label}</span></div>`;

  const levelRows = LEVELS.filter((lv) => s.byLevel[lv])
    .map((lv) => {
      const l = s.byLevel[lv];
      const pm = (n) => (l.total ? (n / l.total) * 100 : 0);
      return `<li class="lvrow"><span class="level-code sm">${lv}</span>
        <span class="bar" role="img" aria-label="${lv}: ${l.mastered} đã thuộc, ${l.learning} đang học, ${l.fresh} chưa học">
          <span class="seg-m" style="width:${pm(l.mastered)}%"></span><span class="seg-l" style="width:${pm(l.learning)}%"></span></span>
        <span class="muted nowrap">${l.mastered + l.learning}/${l.total}</span></li>`;
    })
    .join('');

  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = store.daily.get(localDate(now - i * 86400000));
    days.push({ label: localDate(now - i * 86400000).slice(5), n: d ? d.n : 0 });
  }
  const max = Math.max(1, ...days.map((d) => d.n));
  const dayBars = days
    .map(
      (d) => `<div class="daycol"><span class="daybar" style="height:${Math.round((d.n / max) * 60)}px" title="${d.n} lượt"></span>
        <span class="muted tiny">${d.label}</span><span class="tiny">${d.n}</span></div>`
    )
    .join('');

  return {
    title: 'Tiến độ',
    html: `<h1>📊 Tiến độ học</h1>
      <div class="tiles">
        ${tile(s.total, 'tổng số từ')}${tile(s.learning, 'đang học')}${tile(s.mastered, 'đã thuộc')}
        ${tile(s.fresh, 'chưa học')}${tile(s.due, 'đến hạn ôn')}${tile(`${streak} ngày`, 'chuỗi liên tiếp')}
      </div>
      <p class="muted">Hôm nay: ${today.n} lượt ôn (${today.ok} đúng, ${today.bad} sai)${acc === null ? '' : ` · Độ chính xác tổng: ${acc}%`}.
      "Đã thuộc" nghĩa là lần ôn kế tiếp cách từ 21 ngày trở lên.</p>
      <h2>Theo cấp độ</h2><ul class="list">${levelRows}</ul>
      <h2>7 ngày gần nhất</h2><div class="days">${dayBars}</div>`,
  };
}

// ---------- Cài đặt ----------
function installBlock() {
  if (pwa.installed) return '<p class="muted">✅ Ứng dụng đang chạy ở chế độ đã cài đặt.</p>';
  if (pwa.deferredPrompt) {
    return '<p><button type="button" class="btn" data-action="install">📲 Cài ứng dụng lên thiết bị</button></p>';
  }
  if (isIos()) {
    return `<p class="muted">Trên iPhone/iPad: mở bằng <strong>Safari</strong>, bấm nút <strong>Chia sẻ</strong> (ô vuông có mũi tên lên),
      chọn <strong>Thêm vào Màn hình chính</strong>.</p>`;
  }
  return `<p class="muted">Trên Android (Chrome): mở menu ⋮ và chọn <strong>Cài đặt ứng dụng</strong> hoặc <strong>Thêm vào màn hình chính</strong>.</p>`;
}

export function settingsView({ data }) {
  const pref = getThemePref();
  const opt = (value, label) => `
    <button type="button" class="seg ${pref === value ? 'active' : ''}"
            data-action="theme" data-value="${value}" aria-pressed="${pref === value}">${label}</button>`;
  const select = (key, label, values, fallback) => {
    const cur = store.getSetting(key, fallback);
    return `<label class="field"><span>${label}</span><select class="select" data-setting="${key}">
      ${values.map(([v, t]) => `<option value="${v}" ${cur === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
  };
  const warn = data.warnings.length
    ? `<section><h2>Cảnh báo dữ liệu</h2><ul class="warnings">${data.warnings.map((w) => `<li>${esc(w)}</li>`).join('')}</ul></section>`
    : '';
  const userCount = store.userWords.length;
  const voiceText = !isSpeechSupported()
    ? 'Thiết bị này không hỗ trợ phát âm; nút 🔊 được ẩn.'
    : hasFinnishVoice()
      ? 'Đã tìm thấy giọng tiếng Phần Lan trên thiết bị.'
      : 'Chưa thấy giọng tiếng Phần Lan; thiết bị có thể đọc bằng giọng mặc định. Hãy cài giọng fi-FI trong cài đặt hệ thống để phát âm chuẩn.';
  const storageWarn = store.persistent
    ? ''
    : '<p class="warnings">⚠️ Thiết bị/trình duyệt này không cho lưu dữ liệu lâu dài: tiến độ sẽ mất khi đóng ứng dụng. Hãy dùng Sao lưu thường xuyên.</p>';

  return {
    title: 'Cài đặt',
    html: `
      <h1>Cài đặt</h1>
      <section>
        <h2>Giao diện</h2>
        <div class="segmented" role="group" aria-label="Giao diện">
          ${opt('auto', 'Theo hệ thống')}${opt('light', 'Sáng')}${opt('dark', 'Tối')}
        </div>
      </section>
      <section id="install-section">
        <h2>Cài ứng dụng &amp; offline</h2>
        <div id="install-area">${installBlock()}</div>
        <p class="muted" id="offline-status">${pwa.offlineReady ? '✅ Đã tải đủ dữ liệu, dùng được khi không có mạng.' : 'Chưa xác nhận offline: hãy mở ứng dụng một lần khi có mạng và chờ vài giây.'}</p>
      </section>
      <section>
        <h2>Học tập</h2>
        ${select('quizLength', 'Số câu mỗi lượt trắc nghiệm / nhập từ', [[5, '5'], [10, '10'], [20, '20'], [0, 'Tất cả']], 10)}
        ${select('autoSpeak', 'Tự đọc từ (giọng Phần Lan và Việt) khi hiện ra và khi lật thẻ', [[1, 'Bật'], [0, 'Tắt']], 1)}
        ${select('autoNext', 'Tự chuyển câu sau khi báo đúng/sai (trắc nghiệm, nhập từ)', [[1, 'Bật'], [0, 'Tắt']], 1)}
        ${select('newPerSession', 'Số từ mới tối đa mỗi lượt ôn tập', [[5, '5'], [10, '10'], [20, '20'], [30, '30']], 10)}
      </section>
      <section>
        <h2>Phát âm</h2>
        <p class="muted">${voiceText}</p>
      </section>
      <section>
        <h2>Từ vựng</h2>
        <p class="muted">${data.words.length} từ · ${data.topics.length} chủ đề · ${userCount} từ do bạn nhập.</p>
        <label class="btn btn-ghost filebtn">📥 Nhập từ vựng (CSV/JSON)
          <input type="file" id="vocab-file" accept=".csv,.json,.txt,text/csv,application/json" hidden></label>
        <p><button type="button" class="btn btn-ghost" data-action="export-vocab-json">📤 Xuất JSON</button>
           <button type="button" class="btn btn-ghost" data-action="export-vocab-csv">📤 Xuất CSV</button></p>
        ${userCount ? '<p><button type="button" class="btn btn-ghost" data-action="clear-user-words">🗑️ Xóa các từ đã nhập</button></p>' : ''}
        <p class="muted">Cột CSV: id (tùy chọn), fi, vi, pos, level (A1–C2), topic, example_fi, example_vi.</p>
      </section>
      <section>
        <h2>Nguồn gốc nội dung</h2>
        <p class="muted">Từ vựng, câu ví dụ, bài ngữ pháp và bài luyện đều do AI soạn riêng cho ứng dụng này, không sao chép từ giáo trình, từ điển hay đề thi nào, và chưa có giáo viên hay người bản ngữ rà soát. Đây là tài liệu tự học bổ trợ. Tên YKI chỉ dùng để mô tả mục tiêu luyện tập; ứng dụng không liên kết với cơ quan tổ chức kỳ thi hay nhà xuất bản nào, và bài luyện không phải đề thi chính thức. Dữ liệu học chỉ lưu trên thiết bị của bạn.</p>
      </section>
      <section>
        <h2>Sao lưu tiến độ</h2>
        ${storageWarn}
        <p><button type="button" class="btn btn-ghost" data-action="export-backup">💾 Tải bản sao lưu</button></p>
        <label class="btn btn-ghost filebtn">♻️ Khôi phục từ tệp sao lưu
          <input type="file" id="backup-file" accept=".json,application/json" hidden></label>
        <p class="muted">Khôi phục sẽ gộp với dữ liệu hiện có, không xóa gì.</p>
        <p class="muted">Từ đã loại bằng bài kiểm tra trình độ: ${store.knownCount()}.</p>
        ${store.knownCount() ? '<p><button type="button" class="btn btn-ghost" data-action="unmark-known">Hoàn tác việc loại từ đã biết</button></p>' : ''}
        <p><button type="button" class="btn btn-danger" data-action="reset-progress">Xóa toàn bộ tiến độ học</button></p>
      </section>
      <p id="io-status" role="status" aria-live="polite"></p>
      ${warn}`,
  };
}

export function notFoundView() {
  return {
    title: 'Không tìm thấy',
    html: `${emptyState('Không tìm thấy trang', 'Đường dẫn này không tồn tại.')}
           <p class="center"><a class="btn" href="#/">Về trang chủ</a></p>`,
  };
}
