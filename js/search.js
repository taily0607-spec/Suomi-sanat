// Module tìm kiếm: không phân biệt hoa/thường, bỏ dấu (tiếng Việt, ä, ö, å...).

import { esc, wordItem, emptyState } from './ui.js';

/** Chuẩn hóa chuỗi để so khớp: chữ thường, bỏ dấu. */
export function normalize(s) {
  return String(s ?? '')
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Tìm trong từ gốc, nghĩa Việt và câu ví dụ. Xếp hạng: khớp hoàn toàn < bắt đầu bằng < chứa
 * (từ Phần Lan trước, nghĩa Việt sau, câu ví dụ cuối).
 */
export function searchWords(words, query, limit = 100) {
  const q = normalize(query);
  if (!q) return [];
  const scored = [];
  for (const w of words) {
    const fi = normalize(w.fi);
    const vi = normalize(w.vi);
    let score = null;
    if (fi === q) score = 0;
    else if (vi === q) score = 1;
    else if (fi.startsWith(q)) score = 2;
    else if (vi.startsWith(q)) score = 3;
    else if (fi.includes(q)) score = 4;
    else if (vi.includes(q)) score = 5;
    else if (w.example && (normalize(w.example.fi).includes(q) || normalize(w.example.vi).includes(q))) score = 6;
    if (score !== null) scored.push({ w, score });
  }
  scored.sort((a, b) => a.score - b.score || a.w.fi.localeCompare(b.w.fi, 'fi'));
  return scored.slice(0, limit).map((s) => s.w);
}

export function searchResultsHtml({ data, topicsById }, query) {
  if (!normalize(query)) {
    return `<p class="muted">Gõ từ tiếng Phần Lan hoặc nghĩa tiếng Việt (không cần gõ dấu).</p>`;
  }
  const found = searchWords(data.words, query);
  if (!found.length) return emptyState('Không tìm thấy', `Không có kết quả cho "${query}".`);
  return `<p class="muted">${found.length} kết quả</p>
          <ul class="words">${found.map((w) => wordItem(w, topicsById)).join('')}</ul>`;
}

export function searchView(ctx) {
  return {
    title: 'Tìm kiếm',
    html: `<h1>Tìm kiếm</h1>
      <input id="search-input" class="search" type="search" inputmode="search" autocomplete="off"
             autocapitalize="off" spellcheck="false" placeholder="vd: vesi, nước, nuoc" aria-label="Tìm từ vựng">
      <div id="search-results" aria-live="polite">${searchResultsHtml(ctx, '')}</div>`,
  };
}

export { esc };
