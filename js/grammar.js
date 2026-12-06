// Ngữ pháp A0–C2: tải data/grammar.json, vẽ danh sách cấp độ và chủ điểm.
// Tiến độ "đã học" lưu trong cài đặt (meta 'grammarDone'), nên đi theo sao lưu/khôi phục.

import { esc, emptyState } from './ui.js';
import { store } from './store.js';

export const GRAMMAR_KEY = 'grammarDone';

/** Kiểm tra cấu trúc dữ liệu ngữ pháp. Trả về danh sách lỗi (rỗng nếu hợp lệ). */
export function validateGrammar(g) {
  const errors = [];
  if (!g || !Array.isArray(g.levels)) return ['Thiếu danh sách levels'];
  const ids = new Set();
  for (const lv of g.levels) {
    if (!lv.id || !Array.isArray(lv.topics)) {
      errors.push(`Cấp độ không hợp lệ: ${lv && lv.id}`);
      continue;
    }
    for (const t of lv.topics) {
      if (!t.id || ids.has(t.id)) errors.push(`ID thiếu hoặc trùng: ${t.id}`);
      ids.add(t.id);
      if (!t.title) errors.push(`${t.id}: thiếu tiêu đề`);
      if (!t.explain) errors.push(`${t.id}: thiếu giải thích`);
      if (!Array.isArray(t.examples) || !t.examples.length) errors.push(`${t.id}: thiếu ví dụ`);
      const q = t.quiz;
      if (!q || !q.q || !Array.isArray(q.options) || q.options.length < 2 || !Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.options.length) {
        errors.push(`${t.id}: câu kiểm tra không hợp lệ`);
      }
    }
  }
  return errors;
}

/** Tải ngữ pháp; lỗi không làm hỏng phần từ vựng (trả về null). */
export async function loadGrammar(base = 'data/') {
  try {
    const res = await fetch(base + 'grammar.json');
    if (!res.ok) return null;
    const g = await res.json();
    const errs = validateGrammar(g);
    if (errs.length) console.warn('Dữ liệu ngữ pháp có lỗi:', errs);
    return g;
  } catch (err) {
    console.warn('Không tải được ngữ pháp:', err);
    return null;
  }
}

export function grammarDone() {
  const v = store.getSetting(GRAMMAR_KEY, {});
  return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
}

/** Bật/tắt trạng thái "đã học" của một chủ điểm. Trả về trạng thái mới. */
export function toggleGrammarDone(id) {
  const map = { ...grammarDone() };
  if (map[id]) delete map[id];
  else map[id] = 1;
  store.setSetting(GRAMMAR_KEY, map);
  return Boolean(map[id]);
}

function topicHtml(t, done) {
  const forms = t.forms && t.forms.length
    ? `<div class="gram-table-wrap"><table class="gram-table"><tbody>${t.forms
        .map(([a, b]) => `<tr><th scope="row">${esc(a)}</th><td>${esc(b)}</td></tr>`)
        .join('')}</tbody></table></div>`
    : '';
  const examples = t.examples
    .map((x) => `<li><span lang="fi">${esc(x.fi)}</span><span class="muted">${esc(x.vi)}</span></li>`)
    .join('');
  const words = (t.words || [])
    .map((w) => `<span class="badge"><span lang="fi">${esc(w.fi)}</span> · ${esc(w.vi)}</span>`)
    .join(' ');
  const opts = t.quiz.options
    .map((o, i) => `<button type="button" class="gram-opt" data-action="gram-opt"${i === t.quiz.answer ? ' data-ok="1"' : ''}>${esc(o)}</button>`)
    .join('');
  const isDone = Boolean(done[t.id]);
  return `
    <details class="card gram-topic${isDone ? ' is-done' : ''}" id="g-${esc(t.id)}">
      <summary><span class="gram-tick" aria-hidden="true"></span>${esc(t.title)}</summary>
      <div class="gram-body">
        <p>${esc(t.explain)}</p>
        ${forms}
        <ul class="gram-examples">${examples}</ul>
        ${words ? `<p class="gram-words"><strong>Từ vựng liên quan:</strong> ${words}</p>` : ''}
        <div class="gram-quiz"><p><strong>Kiểm tra nhanh:</strong> ${esc(t.quiz.q)}</p>${opts}</div>
        <p><button type="button" class="btn btn-ghost" data-action="gram-done" data-id="${esc(t.id)}" aria-pressed="${isDone}">${isDone ? 'Đã học ✓' : 'Đánh dấu đã học'}</button></p>
      </div>
    </details>`;
}

export function grammarView(ctx, params = {}) {
  const g = ctx.grammar;
  const head = '<a class="back" href="#/levels">‹ Cấp độ</a>';
  if (!g) {
    return { title: 'Ngữ pháp', html: `${head}<h1>Ngữ pháp</h1>${emptyState('Chưa tải được ngữ pháp', 'Kiểm tra kết nối rồi tải lại trang.')}` };
  }
  const done = grammarDone();

  if (!params.id) {
    const total = g.levels.reduce((n, l) => n + l.topics.length, 0);
    const doneCount = g.levels.reduce((n, l) => n + l.topics.filter((t) => done[t.id]).length, 0);
    const items = g.levels
      .map((l) => {
        const n = l.topics.filter((t) => done[t.id]).length;
        return `<li><a class="card row-card" href="#/grammar/${esc(l.id)}">
          <span class="level-code">${esc(l.id)}</span>
          <span class="row-text"><strong>${esc(l.name)}</strong>
            <span class="muted">${esc(l.desc)} · ${n}/${l.topics.length} chủ điểm</span></span>
          <span aria-hidden="true">›</span></a></li>`;
      })
      .join('');
    return {
      title: 'Ngữ pháp',
      html: `${head}<h1>Ngữ pháp A0–C2</h1>
        <p class="muted">${doneCount}/${total} chủ điểm đã học. Nội dung do AI soạn, nên đối chiếu với giáo trình hoặc người bản ngữ.</p>
        <ul class="list">${items}</ul>`,
    };
  }

  const lv = g.levels.find((l) => l.id === String(params.id).toUpperCase());
  if (!lv) return { title: 'Ngữ pháp', html: `${head}${emptyState('Không có cấp độ này', 'Hãy chọn một cấp độ trong danh sách ngữ pháp.')}` };
  const n = lv.topics.filter((t) => done[t.id]).length;
  return {
    title: `Ngữ pháp ${lv.id}`,
    html: `<a class="back" href="#/grammar">‹ Ngữ pháp</a>
      <h1>${esc(lv.id)} · ${esc(lv.name)}</h1>
      <p class="muted">${esc(lv.desc)} · <span class="gram-count">${n} / ${lv.topics.length} chủ điểm đã học</span></p>
      ${lv.topics.map((t) => topicHtml(t, done)).join('')}`,
  };
}
