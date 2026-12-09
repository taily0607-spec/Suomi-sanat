// Module luyện tập: trắc nghiệm chọn nghĩa đúng và kiểm tra bằng cách nhập từ.
// Phần "logic thuần" (makeQuestion, checkTyping) tách khỏi phần phiên/vẽ để dễ kiểm thử.

import { esc, emptyState } from './ui.js';
import { shuffle, buildDeck, DIRS, MODES } from './flashcard.js';
import { normalize } from './search.js';
import { isSpeechSupported } from './speech.js';
import { store } from './store.js';
import { notFoundView } from './views.js';

// ---------- Logic thuần ----------

/** Tạo câu hỏi trắc nghiệm: 1 đáp án đúng + tối đa 3 đáp án sai, ưu tiên cùng loại từ/cấp độ. */
export function makeQuestion(word, allWords, dir, rnd = Math.random) {
  const key = dir === 'fi-vi' ? 'vi' : 'fi';
  const answer = word[key];
  const seen = new Set([normalize(answer)]);
  const picks = [];
  const tiers = [
    (c) => c.pos === word.pos && c.level === word.level,
    (c) => c.pos === word.pos,
    (c) => c.level === word.level,
    () => true,
  ];
  for (const tier of tiers) {
    for (const c of shuffle(allWords.filter((x) => x.id !== word.id && tier(x)), rnd)) {
      const n = normalize(c[key]);
      if (!seen.has(n)) {
        seen.add(n);
        picks.push(c[key]);
        if (picks.length === 3) break;
      }
    }
    if (picks.length === 3) break;
  }
  const options = shuffle([answer, ...picks], rnd);
  return {
    id: word.id,
    dir,
    prompt: dir === 'fi-vi' ? word.fi : word.vi,
    promptLang: dir === 'fi-vi' ? 'fi' : 'vi',
    optionLang: key,
    options,
    answer,
    correctIndex: options.indexOf(answer),
  };
}

export function splitMeanings(text) {
  return String(text)
    .split(/[,;/]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

const clean = (s) => String(s).trim().replace(/\s+/g, ' ').toLowerCase();

/**
 * Chấm câu nhập. 'correct' = khớp đúng (không phân biệt hoa/thường);
 * 'almost' = chỉ sai dấu (vd paattaa thay vì päättää), vẫn tính là đúng nhưng nhắc lại dạng chuẩn;
 * 'wrong' = sai. Với nghĩa tiếng Việt có nhiều nghĩa ("a, b"), chấp nhận từng nghĩa riêng.
 */
export function checkTyping(input, word, dir) {
  const expected = dir === 'fi-vi' ? word.vi : word.fi;
  const typed = clean(input);
  if (!typed) return { result: 'wrong', expected };
  const candidates = dir === 'fi-vi' ? [expected, ...splitMeanings(expected)] : [expected];
  if (candidates.some((c) => clean(c) === typed)) return { result: 'correct', expected };
  const t = normalize(typed);
  if (candidates.some((c) => normalize(c) === t)) return { result: 'almost', expected };
  return { result: 'wrong', expected };
}

// ---------- Học tổng hợp: trộn ngẫu nhiên các dạng bài ----------

/** Các dạng bài trong chế độ tổng hợp: thẻ tự đánh giá, trắc nghiệm, nhập nghĩa/từ, nghe rồi gõ lại. */
export const MIX_KINDS = ['flash', 'quiz', 'typing', 'listen'];

/** Dạng bài dùng được: trắc nghiệm cần >= 2 từ; nghe chép cần giọng đọc của thiết bị. */
export function mixKinds(allWords, speech = isSpeechSupported()) {
  return MIX_KINDS.filter((k) => (k !== 'quiz' || allWords.length >= 2) && (k !== 'listen' || speech));
}

/** n dạng bài theo từng khối xáo trộn (đủ đều các dạng, thứ tự ngẫu nhiên, không lặp liền nhau ở ranh giới khối). */
export function assignKinds(n, kinds, rnd = Math.random) {
  const out = [];
  while (out.length < n) {
    const block = shuffle(kinds, rnd);
    if (out.length && block.length > 1 && block[0] === out[out.length - 1]) block.push(block.shift());
    out.push(...block);
  }
  return out.slice(0, n);
}

// Nghe chép: máy đọc từ Phần Lan, người học gõ lại từ Phần Lan → chấm như chiều Việt → Phần Lan.
const dirOf = (item) => (item.kind === 'listen' ? 'vi-fi' : item.dir);
const expectedOf = (item) => (dirOf(item) === 'fi-vi' ? item.word.vi : item.word.fi);
const isTyped = (item) => item.kind === 'typing' || item.kind === 'listen';

// ---------- Phiên luyện tập ----------

let session = null;

export function startPractice({ mode, deck, allWords, dir, length, rnd = Math.random, speech }) {
  const picked = deck.slice(0, length > 0 ? length : deck.length);
  const kinds = mode === 'mixed' ? mixKinds(allWords, speech) : null;
  const kindList = kinds ? assignKinds(picked.length, kinds, rnd) : null;
  session = {
    mode,
    allWords,
    dir,
    rnd,
    speech,
    kinds,
    items: picked.map((word, n) => ({ word, dir: dir === 'mix' ? (rnd() < 0.5 ? 'fi-vi' : 'vi-fi') : dir, kind: kindList ? kindList[n] : mode, retry: false })),
    i: 0,
    state: 'asking', // asking | answered | done
    last: null,
    results: [],
    requeued: new Set(),
  };
}

function current() {
  const item = session.items[session.i];
  if (item.kind === 'quiz' && !item.q) item.q = makeQuestion(item.word, session.allWords, item.dir, session.rnd);
  return item;
}

function finishAnswer(correct, extra) {
  const item = session.items[session.i];
  session.results.push({ id: item.word.id, correct, retry: item.retry });
  store.recordReview(item.word.id, correct ? 'good' : 'again');
  // Từ sai được đưa lại cuối phiên đúng một lần để ôn ngay; SRS cũng hẹn ôn lại sau 10 phút.
  if (!correct && !session.requeued.has(item.word.id)) {
    session.requeued.add(item.word.id);
    // Chế độ tổng hợp: lần ôn lại đổi sang dạng bài khác để nhớ bằng cách khác.
    const others = session.kinds ? session.kinds.filter((k) => k !== item.kind) : [];
    const kind = others.length ? others[Math.floor(session.rnd() * others.length)] : item.kind;
    session.items.push({ word: item.word, dir: item.dir, kind, retry: true });
  }
  session.state = 'answered';
  session.last = { correct, ...extra };
}

export function practiceAction(action, payload) {
  if (!session) return false;
  const s = session;
  if (action === 'choose' && s.state === 'asking' && current().kind === 'quiz') {
    const idx = Number(payload);
    const q = current().q;
    if (!Number.isInteger(idx) || idx < 0 || idx >= q.options.length) return false;
    finishAnswer(idx === q.correctIndex, { chosen: idx });
    return true;
  }
  if (action === 'submit' && s.state === 'asking' && isTyped(current())) {
    const item = current();
    const text = String(payload || '').trim();
    if (!text) return false;
    const r = checkTyping(text, item.word, dirOf(item));
    finishAnswer(r.result !== 'wrong', { typed: text, result: r.result, expected: r.expected });
    return true;
  }
  if (action === 'skip' && s.state === 'asking' && isTyped(current())) {
    const item = current();
    finishAnswer(false, { typed: '', result: 'wrong', expected: expectedOf(item) });
    return true;
  }
  if (action === 'flip' && s.state === 'asking' && current().kind === 'flash' && !current().flipped) {
    current().flipped = true;
    return true;
  }
  if (action === 'rate' && s.state === 'asking' && current().kind === 'flash' && current().flipped && (payload === 'good' || payload === 'again')) {
    finishAnswer(payload === 'good', {});
    return true;
  }
  if (action === 'next' && s.state === 'answered') {
    if (s.i >= s.items.length - 1) s.state = 'done';
    else {
      s.i++;
      s.state = 'asking';
      s.last = null;
    }
    return true;
  }
  if (action === 'restart') {
    const words = shuffle([...new Map(s.items.map((it) => [it.word.id, it.word])).values()], s.rnd);
    startPractice({ mode: s.mode, deck: words, allWords: s.allWords, dir: s.dir, length: 0, rnd: s.rnd, speech: s.speech });
    return true;
  }
  return false;
}

export function practiceKeyToAction(key) {
  if (/^[1-4]$/.test(key)) return { action: 'choose', payload: Number(key) - 1 };
  if (key === 'ArrowRight') return { action: 'next' };
  return null;
}

/** Điểm tính theo lần trả lời đầu tiên của từng từ (lần ôn lại không tính). */
export function scoreOf(results) {
  const first = results.filter((r) => !r.retry);
  return { correct: first.filter((r) => r.correct).length, total: first.length };
}

const KIND_LABEL = { flash: MODES.flashcard, quiz: MODES.quiz, typing: MODES.typing, listen: 'Nghe – chép từ' };

const speakBtn = (text) =>
  isSpeechSupported()
    ? `<button type="button" class="btn btn-ghost" data-action="speak" data-text="${esc(text)}" aria-label="Nghe phát âm ${esc(text)}">🔊 Nghe</button>`
    : '';

export function practiceAreaHtml() {
  if (!session) return '';
  const s = session;
  if (s.state === 'done') return summaryHtml();
  const item = current();
  const w = item.word;
  const kindLabel = s.mode === 'mixed' ? ` · ${KIND_LABEL[item.kind]}` : '';
  const head = `<p class="muted center" aria-live="polite">Câu ${s.i + 1} / ${s.items.length}${kindLabel}${item.retry ? ' · ôn lại từ sai' : ''}</p>`;

  if (item.kind === 'quiz') {
    const q = item.q;
    const answered = s.state === 'answered';
    const opts = q.options
      .map((o, idx) => {
        let cls = 'option';
        if (answered && idx === q.correctIndex) cls += ' correct';
        else if (answered && idx === s.last.chosen) cls += ' wrong';
        return `<button type="button" class="${cls}" data-action="choose" data-payload="${idx}" lang="${q.optionLang}" ${answered ? 'disabled' : ''}>
                  <span class="opt-key">${idx + 1}</span><span>${esc(o)}</span></button>`;
      })
      .join('');
    return `${head}
      <div class="prompt-card"><span class="fc-label">${q.dir === 'fi-vi' ? 'Chọn nghĩa tiếng Việt' : 'Chọn từ tiếng Phần Lan'}</span>
        <span class="fc-text" lang="${q.promptLang}">${esc(q.prompt)}</span></div>
      <div class="options">${opts}</div>${feedbackHtml(w, answered)}`;
  }

  if (item.kind === 'flash') {
    const answered = s.state === 'answered';
    const fiToVi = item.dir === 'fi-vi';
    const shown = item.flipped || answered;
    const back = shown
      ? `<div class="prompt-card"><span class="fc-label">${fiToVi ? 'Nghĩa tiếng Việt' : 'Từ tiếng Phần Lan'}</span>
          <span class="fc-text" lang="${fiToVi ? 'vi' : 'fi'}">${esc(fiToVi ? w.vi : w.fi)}</span></div>`
      : '';
    const controls = answered
      ? ''
      : shown
        ? `<div class="fc-controls"><button type="button" class="btn btn-ghost" data-action="rate" data-payload="again">Chưa nhớ</button>
             <button type="button" class="btn" data-action="rate" data-payload="good">Nhớ</button></div>`
        : `<div class="fc-controls"><button type="button" class="btn" data-action="flip">Lật thẻ</button></div>`;
    return `${head}
      <div class="prompt-card"><span class="fc-label">${esc(MODES.flashcard)}</span>
        <span class="fc-text" lang="${fiToVi ? 'fi' : 'vi'}">${esc(fiToVi ? w.fi : w.vi)}</span></div>${back}${controls}${feedbackHtml(w, answered)}`;
  }

  // typing / listen
  const answered = s.state === 'answered';
  const listen = item.kind === 'listen';
  const fiToVi = !listen && item.dir === 'fi-vi';
  const prompt = fiToVi ? w.fi : w.vi;
  const card = listen
    ? `<div class="prompt-card"><span class="fc-label">Gõ từ bạn nghe được</span>
        <button type="button" class="btn" data-action="speak" data-text="${esc(w.fi)}">🔊 Nghe từ</button></div>`
    : `<div class="prompt-card"><span class="fc-label">${fiToVi ? 'Nhập nghĩa tiếng Việt' : 'Nhập từ tiếng Phần Lan'}</span>
      <span class="fc-text" lang="${fiToVi ? 'fi' : 'vi'}">${esc(prompt)}</span></div>`;
  return `${head}
    ${card}
    <form id="typing-form" autocomplete="off">
      <input id="typing-input" class="search" type="text" lang="${fiToVi ? 'vi' : 'fi'}" autocomplete="off"
             autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Câu trả lời của bạn"
             value="${answered ? esc(s.last.typed) : ''}" ${answered ? 'disabled' : ''}>
      ${answered ? '' : `<div class="fc-controls"><button type="button" class="btn btn-ghost" data-action="skip">Bỏ qua</button>
                         <button type="submit" class="btn">Kiểm tra</button></div>`}
    </form>${feedbackHtml(w, answered)}`;
}

function feedbackHtml(w, answered) {
  if (!answered) return '';
  const s = session;
  const l = s.last;
  let msg;
  const item = s.items[s.i];
  if (item.kind === 'flash') {
    msg = l.correct ? '<p class="fb ok">✅ Nhớ</p>' : '<p class="fb bad">❌ Chưa nhớ</p>';
  } else if (isTyped(item) && l.result === 'almost') {
    msg = `<p class="fb ok">✅ Đúng, nhưng chú ý chính tả: <strong lang="fi">${esc(l.expected)}</strong></p>`;
  } else if (l.correct) {
    msg = `<p class="fb ok">✅ Chính xác!</p>`;
  } else {
    const exp = isTyped(item) ? l.expected : item.q.answer;
    msg = `<p class="fb bad">❌ Chưa đúng. Đáp án: <strong>${esc(exp)}</strong></p>`;
  }
  const ex = w.example
    ? `<p class="fc-example" lang="fi">${esc(w.example.fi)}<br><span class="muted">${esc(w.example.vi)}</span></p>`
    : '';
  const last = s.i >= s.items.length - 1;
  return `<div class="feedback" aria-live="polite">${msg}
      <p><strong lang="fi">${esc(w.fi)}</strong> = ${esc(w.vi)}</p>${ex}
      <div class="fc-controls">${speakBtn(w.fi)}
        <button type="button" class="btn" data-action="next" id="next-btn">${last ? 'Xem kết quả' : 'Tiếp ›'}</button></div></div>`;
}

function summaryHtml() {
  const s = session;
  const { correct, total } = scoreOf(s.results);
  const wrong = [...new Map(s.items.filter((it) => s.results.some((r) => r.id === it.word.id && !r.retry && !r.correct)).map((it) => [it.word.id, it.word])).values()];
  const pct = total ? Math.round((correct / total) * 100) : 0;
  const wrongList = wrong.length
    ? `<h2>Từ cần ôn lại (${wrong.length})</h2><ul class="words">${wrong
        .map(
          (w) => `<li class="word"><div class="word-main"><span class="word-fi" lang="fi">${esc(w.fi)}</span>
            <span class="word-vi">${esc(w.vi)}</span></div></li>`
        )
        .join('')}</ul><p class="muted">Những từ này sẽ tự xuất hiện lại trong mục Ôn tập sau 10 phút.</p>`
    : '<p class="center">Không có từ nào sai. Tuyệt vời! 🎉</p>';
  return `<div class="empty"><h2>Kết quả: ${correct} / ${total} (${pct}%)</h2></div>${wrongList}
    <p class="center"><button type="button" class="btn" data-action="restart">Làm lại (xáo trộn)</button></p>
    <p class="center"><a href="#/study">Chọn phạm vi khác</a></p>`;
}

// ---------- Màn hình ----------

export function practiceView(mode) {
  return ({ data, topicsById }, { scope, dir }) => {
    const deck = DIRS[dir] ? buildDeck(data.words, scope, Math.random, store.isFavorite.bind(store)) : null;
    if (!deck) return notFoundView();
    const back = '<a class="back" href="#/study">‹ Học</a>';
    if (!deck.length) return { title: 'Học', html: `${back}${emptyState('Chưa có từ nào', 'Phạm vi này chưa có từ.')}` };
    if (mode === 'quiz' && data.words.length < 2) {
      return { title: 'Học', html: `${back}${emptyState('Chưa đủ từ', 'Cần ít nhất 2 từ để làm trắc nghiệm.')}` };
    }
    startPractice({ mode, deck: shuffle(deck), allWords: data.words, dir, length: store.getSetting('quizLength', 10) });
    const name = { quiz: 'Trắc nghiệm', typing: 'Nhập từ', mixed: 'Tổng hợp' }[mode];
    return {
      title: name,
      html: `${back}<h1>${name}</h1><p class="muted">${esc(DIRS[dir])}${mode === 'quiz' ? ' · phím 1-4 để chọn' : ''}</p>
             <div id="practice-area">${practiceAreaHtml()}</div>`,
    };
  };
}

/** Dành cho kiểm thử. */
export function _practiceSession() {
  return session;
}
