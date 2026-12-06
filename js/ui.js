// Tiện ích giao diện dùng chung.

import { isSpeechSupported } from './speech.js';
import { store } from './store.js';

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Escape văn bản trước khi chèn vào HTML. */
export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
}

export function pluralWords(n) {
  return `${n} từ`;
}

export function emptyState(title, text = '') {
  return `<div class="empty"><h2>${esc(title)}</h2>${text ? `<p>${esc(text)}</p>` : ''}</div>`;
}

/** Nút ★/☆ yêu thích. Trạng thái được cập nhật tại chỗ bởi app.js (không vẽ lại cả trang). */
export function favButton(id) {
  const on = store.isFavorite(id);
  return `<button type="button" class="icon-btn fav" data-action="fav" data-id="${esc(id)}" aria-pressed="${on}"
            aria-label="${on ? 'Bỏ yêu thích' : 'Thêm vào yêu thích'}">${on ? '★' : '☆'}</button>`;
}

/** Thẻ hiển thị một từ trong danh sách. */
export function wordItem(w, topicsById) {
  const topic = topicsById.get(w.topic);
  const example = w.example
    ? `<details class="word-example"><summary>Câu ví dụ</summary>
         <p lang="fi">${esc(w.example.fi)}</p>
         <p class="muted">${esc(w.example.vi)}</p>
       </details>`
    : '';
  return `
    <li class="word" data-id="${esc(w.id)}">
      <div class="word-main">
        <span class="word-fi" lang="fi">${w.emoji ? `<span class="word-emoji" aria-hidden="true">${esc(w.emoji)}</span> ` : ''}${esc(w.fi)}
          ${isSpeechSupported() ? `<button type="button" class="icon-btn" data-action="speak" data-text="${esc(w.fi)}" aria-label="Nghe phát âm ${esc(w.fi)}">🔊</button>` : ''}
        </span>
        <span class="word-vi">${esc(w.vi)}</span>
      </div>
      <div class="word-meta">
        ${favButton(w.id)}
        <span class="badge badge-level">${esc(w.level)}</span>
        ${w.pos ? `<span class="badge">${esc(w.pos)}</span>` : ''}
        ${topic ? `<span class="badge">${esc(topic.icon)} ${esc(topic.vi)}</span>` : ''}
      </div>
      ${example}
    </li>`;
}
