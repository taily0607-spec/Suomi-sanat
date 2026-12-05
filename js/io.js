// Nhập/xuất từ vựng: CSV và JSON. Hàm thuần, không đụng tới giao diện.
// Cột CSV (tên cột không phân biệt hoa/thường, bỏ dấu): id, fi, vi, pos, level, topic, example_fi, example_vi.

import { LEVELS, validateWord } from './data.js';
import { normalize } from './search.js';

const ALIASES = {
  id: ['id', 'ma'],
  fi: ['fi', 'finnish', 'suomi', 'phanlan', 'tiengphanlan', 'tuphanlan'],
  vi: ['vi', 'vietnamese', 'viet', 'nghia', 'tiengviet', 'nghiatiengviet'],
  pos: ['pos', 'loaitu', 'loai'],
  level: ['level', 'capdo', 'cap'],
  topic: ['topic', 'chude'],
  example_fi: ['examplefi', 'vidufi', 'cauvidufi'],
  example_vi: ['examplevi', 'viduvi', 'cauviduvi'],
};

export const slug = (s) =>
  normalize(s)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** Đọc CSV (hỗ trợ dấu phân cách , ; hoặc tab, ngoặc kép, xuống dòng trong ô, BOM). */
export function parseCsv(text) {
  text = String(text).replace(/^﻿/, '');
  const first = text.split(/\r?\n/, 1)[0] || '';
  const count = (d) => first.split(d).length - 1;
  const delim = [',', ';', '\t'].reduce((best, d) => (count(d) > count(best) ? d : best), ',');
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"' && cell === '') quoted = true;
    else if (ch === delim) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      cell = '';
      rows.push(row);
      row = [];
    } else cell += ch;
  }
  if (cell !== '' || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

function sanitizeWord(raw, rowLabel, errors) {
  const t = (v) => (typeof v === 'string' ? v.trim() : '');
  const level = t(raw.level).toUpperCase();
  const w = { id: t(raw.id), fi: t(raw.fi), vi: t(raw.vi), level };
  if (t(raw.pos)) w.pos = t(raw.pos);
  const topicLabel = t(raw.topic);
  if (topicLabel) {
    const id = slug(topicLabel);
    if (id) {
      w.topic = id;
      if (id !== topicLabel) w.topicLabel = topicLabel;
    }
  }
  const exFi = t(raw.example?.fi ?? raw.example_fi);
  const exVi = t(raw.example?.vi ?? raw.example_vi);
  if (exFi) w.example = { fi: exFi, vi: exVi };
  if (!w.id && w.fi && LEVELS.includes(level)) {
    w.id = `imp-${level.toLowerCase()}-${slug(w.fi) || 'x'}${w.pos ? '-' + slug(w.pos) : ''}`;
  }
  const problem = w.fi && w.vi && !LEVELS.includes(level)
    ? `cấp độ không hợp lệ "${level}" (cần A1–C2)`
    : validateWord(w);
  if (problem) {
    errors.push(`${rowLabel}: ${problem}`);
    return null;
  }
  return w;
}

export function wordsFromRows(rows) {
  const errors = [];
  if (rows.length < 2) return { words: [], errors: ['Tệp trống hoặc chỉ có dòng tiêu đề.'] };
  const header = rows[0].map((h) => normalize(h).replace(/[^a-z0-9]/g, ''));
  const col = {};
  for (const [key, names] of Object.entries(ALIASES)) col[key] = header.findIndex((h) => names.includes(h));
  const missing = ['fi', 'vi', 'level'].filter((k) => col[k] < 0);
  if (missing.length) return { words: [], errors: [`Thiếu cột bắt buộc: ${missing.join(', ')}. Cần các cột fi, vi, level.`] };
  const words = [];
  rows.slice(1).forEach((r, idx) => {
    const raw = {};
    for (const k of Object.keys(ALIASES)) raw[k] = col[k] >= 0 ? r[col[k]] ?? '' : '';
    const w = sanitizeWord(raw, `Dòng ${idx + 2}`, errors);
    if (w) words.push(w);
  });
  return { words, errors };
}

/** Đọc tệp từ vựng CSV hoặc JSON (mảng từ, hoặc { words: [...] } như pack). */
export function parseVocabFile(text, filename = '') {
  const trimmed = String(text).replace(/^﻿/, '').trim();
  if (!trimmed) return { words: [], errors: ['Tệp trống.'] };
  const looksJson = /\.json$/i.test(filename) || /^[\[{]/.test(trimmed);
  if (!looksJson) return wordsFromRows(parseCsv(trimmed));
  let obj;
  try {
    obj = JSON.parse(trimmed);
  } catch (err) {
    return { words: [], errors: [`JSON không hợp lệ: ${err.message}`] };
  }
  const list = Array.isArray(obj) ? obj : Array.isArray(obj?.words) ? obj.words : null;
  if (!list) return { words: [], errors: ['JSON phải là một mảng từ hoặc có dạng { "words": [...] }.'] };
  const errors = [];
  const words = [];
  list.forEach((raw, idx) => {
    const w = sanitizeWord(raw || {}, `Mục ${idx + 1}`, errors);
    if (w) words.push(w);
  });
  return { words, errors };
}

const COLUMNS = ['id', 'fi', 'vi', 'pos', 'level', 'topic', 'example_fi', 'example_vi'];

function csvCell(v) {
  const s = String(v ?? '');
  return /[",;\n\r\t]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Xuất CSV (có BOM để Excel đọc đúng tiếng Việt). */
export function wordsToCsv(words) {
  const lines = [COLUMNS.join(',')];
  for (const w of words) {
    lines.push(
      [w.id, w.fi, w.vi, w.pos, w.level, w.topic, w.example?.fi, w.example?.vi].map(csvCell).join(',')
    );
  }
  return '﻿' + lines.join('\r\n') + '\r\n';
}

export function wordsToPackJson(words) {
  const clean = words.map(({ id, fi, vi, pos, level, topic, example }) => {
    const w = { id, fi, vi };
    if (pos) w.pos = pos;
    w.level = level;
    if (topic) w.topic = topic;
    if (example) w.example = example;
    return w;
  });
  return JSON.stringify({ pack: 'export', words: clean }, null, 2) + '\n';
}
