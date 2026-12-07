// Radio từ vựng: nghe thụ động như phát nhạc.
// Mỗi từ: giọng Phần Lan đọc → ngắt quãng để tự đoán nghĩa → giọng Việt đọc nghĩa → nghỉ 1 giây → từ kế tiếp (ngẫu nhiên, theo cấp độ).

import { esc, emptyState } from './ui.js';
import { store } from './store.js';
import { LEVELS, LEVEL_INFO } from './data.js';
import { speakAsync, stopSpeaking, isSpeechSupported } from './speech.js';

export const RADIO_KEY = 'radio';
export const GUESS_CHOICES = [2, 3, 5, 8]; // giây chờ để đoán
export const GAP_MS = 1000;
const DEFAULTS = { level: 'A1', cumulative: true, guess: 3 };

export function radioSettings() {
  const v = store.getSetting(RADIO_KEY, {});
  const s = { ...DEFAULTS, ...(v && typeof v === 'object' ? v : {}) };
  if (!LEVELS.includes(s.level)) s.level = DEFAULTS.level;
  if (!GUESS_CHOICES.includes(s.guess)) s.guess = DEFAULTS.guess;
  s.cumulative = Boolean(s.cumulative);
  return s;
}
const saveSettings = (patch) => store.setSetting(RADIO_KEY, { ...radioSettings(), ...patch });

/** Tập từ phát: đúng cấp, hoặc từ A1 đến cấp đó. Chỉ lấy từ có nghĩa tiếng Việt. */
export function radioPool(words, level, cumulative) {
  const max = LEVELS.indexOf(level);
  return words.filter((w) => {
    const i = LEVELS.indexOf(w.level);
    return w.fi && w.vi && (cumulative ? i >= 0 && i <= max : i === max);
  });
}

/** Chọn ngẫu nhiên một từ, tránh các từ vừa phát (recent là mảng id, tối đa ~half pool). */
export function nextWord(pool, recent, rnd = Math.random) {
  if (!pool.length) return null;
  const avoid = new Set(recent.slice(-Math.min(recent.length, Math.floor(pool.length / 2))));
  const cand = pool.filter((w) => !avoid.has(w.id));
  const list = cand.length ? cand : pool;
  return list[Math.floor(rnd() * list.length)];
}

export function radioView(ctx) {
  const s = radioSettings();
  const levelOpts = LEVELS.map((l) => `<option value="${l}"${l === s.level ? ' selected' : ''}>${l} · ${esc(LEVEL_INFO[l])}</option>`).join('');
  const guessOpts = GUESS_CHOICES.map((g) => `<option value="${g}"${g === s.guess ? ' selected' : ''}>${g} giây</option>`).join('');
  const count = radioPool(ctx.data.words, s.level, s.cumulative).length;
  const warn = isSpeechSupported() ? '' : '<p class="card">Thiết bị này không hỗ trợ giọng đọc, nên không phát được radio.</p>';
  return {
    title: 'Radio từ vựng',
    html: `<a class="back" href="#/study">‹ Học</a>
      <h1>📻 Radio từ vựng</h1>
      <p class="muted">Nghe như phát nhạc: giọng Phần Lan đọc từ, bạn tự đoán nghĩa trong vài giây, rồi giọng Việt đọc nghĩa. Từ được phát ngẫu nhiên theo cấp độ.</p>
      ${warn}
      <div class="card radio-card">
        <div class="radio-now" id="radio-word" aria-live="polite"><span class="radio-fi" lang="fi">Bấm ▶ để bắt đầu</span><span class="radio-vi muted">&nbsp;</span></div>
        <p class="radio-ctrl">
          <button type="button" class="btn" data-radio="toggle" id="radio-toggle">▶ Phát</button>
          <button type="button" class="btn btn-ghost" data-radio="skip">⏭ Bỏ qua</button>
        </p>
      </div>
      <div class="card">
        <div class="field"><label for="radio-level">Cấp độ</label><select class="select" id="radio-level" data-radio="level">${levelOpts}</select></div>
        <div class="field"><label for="radio-cum">Phạm vi</label><select class="select" id="radio-cum" data-radio="cum">
          <option value="1"${s.cumulative ? ' selected' : ''}>Từ A1 đến cấp này</option>
          <option value="0"${s.cumulative ? '' : ' selected'}>Chỉ riêng cấp này</option></select></div>
        <div class="field"><label for="radio-guess">Thời gian chờ để đoán</label><select class="select" id="radio-guess" data-radio="guess">${guessOpts}</select></div>
        <p class="muted" id="radio-count">${count} từ trong phạm vi này.</p>
      </div>
      <p class="muted">Lưu ý: nhiều điện thoại dừng giọng đọc khi khoá màn hình hoặc chuyển ứng dụng; hãy để màn hình sáng. Giọng Việt và giọng Phần Lan phụ thuộc thiết bị của bạn.</p>`,
  };
}

let token = 0; // mỗi lần phát/dừng tăng lên để vòng lặp cũ tự thoát
let wakeLock = null;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function lockScreen(on) {
  try {
    if (on && navigator.wakeLock) wakeLock = await navigator.wakeLock.request('screen');
    else if (wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch { /* không bắt buộc */ }
}

export function stopRadio(root) {
  token += 1;
  stopSpeaking();
  lockScreen(false);
  const btn = root && root.querySelector('#radio-toggle');
  if (btn) btn.textContent = '▶ Phát';
}

async function loop(root, ctx, my) {
  const recent = [];
  while (token === my) {
    const s = radioSettings();
    const pool = radioPool(ctx.data.words, s.level, s.cumulative);
    const el = root.querySelector('#radio-word');
    if (!el) return stopRadio(null); // đã rời trang
    const w = nextWord(pool, recent);
    if (!w) { el.innerHTML = '<span class="radio-fi">Không có từ ở cấp này</span>'; return stopRadio(root); }
    recent.push(w.id);
    el.innerHTML = `<span class="radio-fi" lang="fi">${w.emoji ? esc(w.emoji) + ' ' : ''}${esc(w.fi)}</span><span class="radio-vi muted">…</span>`;
    await speakAsync(w.fi, 'fi');
    if (token !== my) return;
    await sleep(s.guess * 1000); // thời gian tự đoán
    if (token !== my) return;
    const vi = root.querySelector('.radio-vi');
    if (vi) { vi.textContent = w.vi; vi.classList.remove('muted'); }
    await speakAsync(w.vi, 'vi');
    if (token !== my) return;
    await sleep(GAP_MS);
  }
}

export function initRadio(root, getCtx) {
  const start = () => {
    const ctx = getCtx();
    if (!ctx) return;
    token += 1;
    const my = token;
    stopSpeaking();
    const btn = root.querySelector('#radio-toggle');
    if (btn) btn.textContent = '⏸ Dừng';
    lockScreen(true);
    loop(root, ctx, my);
  };
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-radio]');
    if (!b || b.tagName === 'SELECT') return;
    const playing = root.querySelector('#radio-toggle')?.textContent.includes('Dừng');
    if (b.dataset.radio === 'toggle') { if (playing) stopRadio(root); else start(); }
    else if (b.dataset.radio === 'skip' && playing) start();
  });
  root.addEventListener('change', (e) => {
    const b = e.target.closest('select[data-radio]');
    if (!b) return;
    const k = b.dataset.radio;
    if (k === 'level') saveSettings({ level: b.value });
    else if (k === 'cum') saveSettings({ cumulative: b.value === '1' });
    else if (k === 'guess') saveSettings({ guess: Number(b.value) });
    const ctx = getCtx();
    const s = radioSettings();
    const c = root.querySelector('#radio-count');
    if (c && ctx) c.textContent = `${radioPool(ctx.data.words, s.level, s.cumulative).length} từ trong phạm vi này.`;
  });
  window.addEventListener('hashchange', () => { if (!location.hash.startsWith('#/radio')) stopRadio(null); });
  document.addEventListener('visibilitychange', () => { /* giữ phát; một số thiết bị tự dừng giọng */ });
}
