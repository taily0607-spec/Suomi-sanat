// Module flashcard hai chiều Phần Lan – Việt.
// Logic thuần (buildDeck, shuffle) tách riêng khỏi phần vẽ để dễ kiểm thử.

import { courseQueue } from './courses.js';
import { LEVELS, LEVEL_INFO, wordsByLevel, wordsByTopic, countBy } from './data.js';
import { esc, emptyState, favButton } from './ui.js';
import { isSpeechSupported } from './speech.js';
import { notFoundView } from './views.js';
import { store } from './store.js';
import { GRADES, GRADE_LABEL, nextIntervalLabel, buildReviewQueue } from './srs.js';

export const DIRS = {
  'fi-vi': 'Phần Lan → Việt',
  'vi-fi': 'Việt → Phần Lan',
  mix: 'Ngẫu nhiên hai chiều',
};

export function shuffle(arr, rnd = Math.random) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** scope: "all" | "fav" | "level-A1" | "topic-food". Trả về null nếu scope không hợp lệ. */
export function buildDeck(words, scope, rnd = Math.random, isFav = () => false) {
  const [type, ...rest] = String(scope).split('-');
  const value = rest.join('-');
  let list = null;
  if (type === 'all' && !value) list = words;
  else if (type === 'fav' && !value) list = words.filter((w) => isFav(w.id));
  else if (type === 'level' && LEVELS.includes(value)) list = wordsByLevel(words, value);
  else if (type === 'topic' && value) list = wordsByTopic(words, value);
  return list ? shuffle(list, rnd) : null;
}

function scopeLabel(scope, topicsById) {
  if (scope === 'all') return 'Tất cả từ';
  if (scope === 'fav') return '⭐ Yêu thích';
  const [type, ...rest] = scope.split('-');
  const value = rest.join('-');
  if (type === 'level') return `Cấp độ ${value}`;
  const t = topicsById.get(value);
  return t ? `${t.icon} ${t.vi}` : scope;
}

// ----- Màn hình chọn phạm vi -----
export const MODES = { flashcard: '🃏 Flashcard', quiz: '✅ Trắc nghiệm', typing: '⌨️ Nhập từ', mixed: '🎲 Tổng hợp (ngẫu nhiên)' };

export function studyChooserView({ data }) {
  const favCount = data.words.filter((w) => store.isFavorite(w.id)).length;
  const q = buildReviewQueue(data.words, store.progress, Date.now(), { newLimit: store.getSetting('newPerSession', 10) });
  const modes = Object.entries(MODES)
    .map(
      ([v, label], i) =>
        `<label class="radio"><input type="radio" name="study-mode" value="${v}" ${i === 0 ? 'checked' : ''}> ${label}</label>`
    )
    .join('');
  const lc = countBy(data.words, 'level');
  const tc = countBy(data.words, 'topic');
  const opt = (value, label, n) =>
    `<option value="${esc(value)}" ${n ? '' : 'disabled'}>${esc(label)} (${n} từ)</option>`;
  const levels = LEVELS.map((lv) => opt(`level-${lv}`, `${lv} · ${LEVEL_INFO[lv]}`, lc[lv] || 0)).join('');
  const topics = data.topics.map((t) => opt(`topic-${t.id}`, `${t.icon} ${t.vi}`, tc[t.id] || 0)).join('');
  const dirs = Object.entries(DIRS)
    .map(
      ([v, label], i) =>
        `<label class="radio"><input type="radio" name="study-dir" value="${v}" ${i === 0 ? 'checked' : ''}> ${esc(label)}</label>`
    )
    .join('');
  return {
    title: 'Học',
    html: `<h1>Học &amp; luyện tập</h1>
      <p><a class="btn btn-ghost" href="#/radio">📻 Radio từ vựng</a> <a class="btn btn-ghost" href="#/practice">⏱ 4 khoá luyện &amp; test 3 phút</a> <a class="btn btn-ghost" href="#/mestari">📘 Ngữ pháp theo trình độ</a> <a class="btn btn-ghost" href="#/skills">🎧 Nghe · nói · đọc · viết &amp; đề YKI</a></p>
      <section class="today card">
        <strong>🔁 Ôn tập ngắt quãng</strong>
        <p class="muted">${q.all.length ? `${q.due.length} từ đến hạn · ${q.fresh.length} từ mới` : 'Hôm nay không còn từ cần ôn 🎉'}</p>
        ${q.all.length ? '<a class="btn" href="#/review">Bắt đầu ôn tập</a>' : ''}
      </section>
      <section class="today card">
        <strong>🎲 Học tổng hợp</strong>
        <p class="muted">Trộn ngẫu nhiên thẻ ghi nhớ, trắc nghiệm, nhập từ và nghe chép trong cùng một lượt.</p>
        <a class="btn" href="#/mixed/all/mix">Bắt đầu học tổng hợp</a>
      </section>
      <section>
        <strong>Hoặc tự chọn bài</strong>
        <div class="radios">${modes}</div>
      </section>
      <section>
        <label for="study-scope"><strong>Phạm vi</strong></label>
        <select id="study-scope" class="select">
          ${opt('all', 'Tất cả', data.words.length)}
          ${opt('fav', '⭐ Yêu thích', favCount)}
          <optgroup label="Cấp độ">${levels}</optgroup>
          <optgroup label="Chủ đề">${topics}</optgroup>
        </select>
      </section>
      <section>
        <strong>Chiều học</strong>
        <div class="radios">${dirs}</div>
      </section>
      <p><button type="button" class="btn" data-action="start-study">Bắt đầu</button></p>`,
  };
}

// ----- Phiên học -----
let session = null;

function startSession(deck, dir, rnd = Math.random, kind = 'study') {
  session = {
    kind,
    deck,
    dir,
    dirs: deck.map(() => (dir === 'mix' ? (rnd() < 0.5 ? 'fi-vi' : 'vi-fi') : dir)),
    i: 0,
    flipped: false,
    done: false,
  };
}

export function studyAreaHtml() {
  if (!session) return '';
  const s = session;
  if (s.done) {
    return `<div class="empty">
      <h2>🎉 Hoàn thành!</h2>
      <p>Bạn đã xem hết ${s.deck.length} thẻ.</p>
      <p><button type="button" class="btn" data-action="restart">Học lại (xáo trộn)</button></p>
      <p><a href="#/study">Chọn phạm vi khác</a></p></div>`;
  }
  const w = s.deck[s.i];
  const d = s.dirs[s.i];
  const frontFi = d === 'fi-vi';
  const front = frontFi ? w.fi : w.vi;
  const back = frontFi ? w.vi : w.fi;
  const speakBtn = isSpeechSupported()
    ? `<button type="button" class="btn btn-ghost" data-action="speak" data-text="${esc(w.fi)}" aria-label="Nghe phát âm ${esc(w.fi)}">🔊 Nghe</button>`
    : '';
  const gradeRow = s.flipped
    ? `<div class="grades" role="group" aria-label="Bạn nhớ từ này thế nào?">${GRADES.map((g) => {
        const card = store.getProgress(w.id);
        return `<button type="button" class="grade grade-${g}" data-action="grade-${g}">${GRADE_LABEL[g]}
          <span class="tiny">${nextIntervalLabel(card, g)}</span></button>`;
      }).join('')}</div>`
    : '';
  const answer = s.flipped
    ? `<hr><span class="fc-label">${frontFi ? 'Tiếng Việt' : 'Tiếng Phần Lan'}</span>
       <span class="fc-text fc-answer" lang="${frontFi ? 'vi' : 'fi'}">${esc(back)}</span>
       ${w.pos ? `<span class="fc-pos">${esc(w.pos)}</span>` : ''}
       ${w.example ? `<span class="fc-example" lang="fi">${esc(w.example.fi)}<br><span class="muted">${esc(w.example.vi)}</span></span>` : ''}`
    : '<span class="fc-hint">Chạm để lật thẻ</span>';
  return `
    <p class="muted center" aria-live="polite">Thẻ ${s.i + 1} / ${s.deck.length}</p>
    <button type="button" class="flashcard" data-action="flip" aria-label="Lật thẻ">
      <span class="fc-label">${frontFi ? 'Tiếng Phần Lan' : 'Tiếng Việt'}</span>
      ${w.emoji ? `<span class="fc-emoji" aria-hidden="true">${esc(w.emoji)}</span>` : ''}
      <span class="fc-text" lang="${frontFi ? 'fi' : 'vi'}">${esc(front)}</span>
      ${answer}
    </button>
    ${gradeRow}
    <div class="fc-controls">
      <button type="button" class="btn btn-ghost" data-action="prev" ${s.i === 0 ? 'disabled' : ''}>‹ Trước</button>
      ${speakBtn}
      ${favButton(w.id)}
      <button type="button" class="btn" data-action="next">${s.i === s.deck.length - 1 ? 'Xong' : 'Sau ›'}</button>
    </div>`;
}

export function studyView({ data, topicsById }, { scope, dir }) {
  const deck = DIRS[dir] ? buildDeck(data.words, scope, Math.random, store.isFavorite.bind(store)) : null;
  if (!deck) return notFoundView();
  if (!deck.length) {
    return {
      title: 'Học',
      html: `<a class="back" href="#/study">‹ Học</a>${emptyState('Chưa có từ nào', 'Phạm vi này chưa có từ.')}`,
    };
  }
  startSession(deck, dir);
  return {
    title: `Học · ${scopeLabel(scope, topicsById)}`,
    html: `<a class="back" href="#/study">‹ Học</a>
      <h1>${esc(scopeLabel(scope, topicsById))}</h1>
      <p class="muted">${esc(DIRS[dir])} · phím ← → để chuyển thẻ, ↑ ↓ để lật</p>
      <div id="study-area">${studyAreaHtml()}</div>`,
  };
}

/** Ôn tập ngắt quãng: từ đến hạn trước, sau đó từ mới. */
export function getRange() {
  const r = store.getSetting('levelRange', null);
  if (!r || !LEVELS.includes(r.from) || !LEVELS.includes(r.to)) return null;
  return LEVELS.indexOf(r.from) <= LEVELS.indexOf(r.to) ? r : { from: r.to, to: r.from };
}

/** Lọc từ theo khoảng cấp [from, to] và xếp từ cấp thấp trước. */
export function wordsInRange(words, r) {
  const i = LEVELS.indexOf(r.from);
  const j = LEVELS.indexOf(r.to);
  return words.filter((w) => { const k = LEVELS.indexOf(w.level); return k >= i && k <= j; })
    .sort((x, y) => LEVELS.indexOf(x.level) - LEVELS.indexOf(y.level));
}

export function levelPickerHtml() {
  const r = getRange();
  const from = r?.from || store.activeCourse?.()?.startLevel || 'A1';
  const to = r?.to || 'C2';
  const opts = (sel) => LEVELS.map((lv) => `<option value="${lv}"${lv === sel ? ' selected' : ''}>${lv}</option>`).join('');
  return `<div class="card"><p><strong>Luyện từ vựng từ cấp:</strong>
    <select data-range="from" aria-label="Từ cấp">${opts(from)}</select>
    đến <select data-range="to" aria-label="Đến cấp">${opts(to)}</select>
    ${r ? '<button type="button" class="btn btn-ghost" data-action="range-clear">Theo khoá học</button>' : ''}</p>
    <p class="muted">${r ? 'Đang luyện theo khoảng cấp bạn chọn.' : 'Đang theo khoá học. Chọn cấp để đặt khoảng riêng.'}</p></div>`;
}

export function reviewView({ data }, { dir = 'fi-vi' } = {}) {
  if (!DIRS[dir]) return notFoundView();
  const rg = getRange();
  const q = (rg && buildReviewQueue(wordsInRange(data.words, rg), store.progress, Date.now(), { newLimit: store.getSetting('newPerSession', 10) })) || courseQueue(data.words, store.progress) || buildReviewQueue(data.words, store.progress, Date.now(), { newLimit: store.getSetting('newPerSession', 10) });
  if (!q.all.length) {
    return {
      title: 'Ôn tập',
      html: `<a class="back" href="#/">‹ Trang chủ</a>${levelPickerHtml()}${emptyState('Không còn từ cần ôn 🎉', 'Hãy quay lại sau, hoặc học thêm từ mới ở mục Học.')}`,
    };
  }
  startSession(q.all, dir, Math.random, 'review');
  return {
    title: 'Ôn tập',
    html: `<a class="back" href="#/">‹ Trang chủ</a>
      <h1>🔁 Ôn tập</h1>
      ${levelPickerHtml()}
      <p class="muted">${q.due.length} từ đến hạn · ${q.fresh.length} từ mới · lật thẻ rồi chọn mức nhớ</p>
      <div id="study-area">${studyAreaHtml()}</div>`,
  };
}

/** Xử lý thao tác trên phiên học. Trả về true nếu cần vẽ lại vùng thẻ. */
export function studyAction(action) {
  if (!session) return false;
  const s = session;
  switch (action) {
    case 'flip':
      if (s.done) return false;
      s.flipped = !s.flipped;
      return true;
    case 'next':
      if (s.done) return false;
      if (s.i >= s.deck.length - 1) s.done = true;
      else {
        s.i++;
        s.flipped = false;
      }
      return true;
    case 'prev':
      if (s.done || s.i === 0) return false;
      s.i--;
      s.flipped = false;
      return true;
    case 'restart':
      startSession(shuffle(s.deck), s.dir, Math.random, s.kind);
      return true;
    default:
      if (action.startsWith('grade-') && !s.done && s.flipped && GRADES.includes(action.slice(6))) {
        store.recordReview(s.deck[s.i].id, action.slice(6));
        return studyAction('next');
      }
      return false;
  }
}

export function studyKeyToAction(key) {
  return { ArrowRight: 'next', ArrowLeft: 'prev', ArrowUp: 'flip', ArrowDown: 'flip' }[key] || null;
}

/** Dành cho kiểm thử. */
export function _session() {
  return session;
}
