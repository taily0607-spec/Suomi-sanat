// Đa ngôn ngữ cho người học quốc tế: giao diện và nghĩa từ.
// Giao diện gốc viết bằng tiếng Việt; bản dịch là từ điển "cụm tiếng Việt → ngôn ngữ đích" (data/i18n/<mã>.json, khoá ui),
// áp lên văn bản đã vẽ (cụm dài thay trước). Nghĩa từ nằm ở khoá words (khoá = từ Phần Lan viết thường).
// Từ chưa có bản dịch sẽ không hiện khi học bằng ngôn ngữ đó (tránh hiện tiếng Việt cho người không đọc được).

export const LANGS = {
  vi: { name: 'Tiếng Việt', dir: 'ltr', tts: 'vi-VN' },
  ru: { name: 'Русский', dir: 'ltr', tts: 'ru-RU' },
  et: { name: 'Eesti', dir: 'ltr', tts: 'et-EE' },
  ar: { name: 'العربية', dir: 'rtl', tts: 'ar-SA' },
  uk: { name: 'Українська', dir: 'ltr', tts: 'uk-UA' },
  en: { name: 'English', dir: 'ltr', tts: 'en-GB' },
};
const KEY = 'lang';

export function getLang() {
  try {
    const v = localStorage.getItem(KEY);
    if (v && LANGS[v]) return v;
  } catch { /* bị chặn */ }
  return 'vi';
}
export function setLang(code) {
  if (!LANGS[code]) return;
  try { localStorage.setItem(KEY, code); } catch { /* bỏ qua */ }
}

let pack = { ui: {}, words: {} };
let re = null;
let map = null;
let observer = null;

const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Biên dịch từ điển giao diện thành một biểu thức chính quy (cụm dài ưu tiên). */
export function compileDictionary(ui) {
  const keys = Object.keys(ui).sort((a, b) => b.length - a.length);
  if (!keys.length) return null;
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${keys.map(escRe).join('|')})(?![\\p{L}\\p{N}])`, 'gu');
}

export function translateText(text, regex, dict) {
  if (!regex) return text;
  return text.replace(regex, (m) => dict[m] ?? m);
}

export async function loadLang(code, base = 'data/i18n/') {
  pack = { ui: {}, words: {} };
  re = null;
  map = null;
  if (code === 'vi') return pack;
  try {
    const res = await fetch(`${base}${code}.json`);
    if (res.ok) pack = await res.json();
  } catch (err) {
    console.warn('Không tải được ngôn ngữ', code, err);
  }
  pack.ui = pack.ui || {};
  pack.words = pack.words || {};
  map = pack.ui;
  re = compileDictionary(map);
  return pack;
}

/** Đổi nghĩa tiếng Việt sang ngôn ngữ đang chọn; bỏ từ chưa có bản dịch (trừ từ người dùng tự nhập). */
export function localizeData(data, code) {
  if (code === 'vi') return { kept: data.words.length, dropped: 0 };
  const kept = [];
  for (const w of data.words) {
    const m = pack.words[w.fi.toLowerCase()];
    if (m) { w.viOrig = w.vi; w.vi = m; if (w.example) w.example = { fi: w.example.fi, vi: '' }; kept.push(w); }
    else if (w.user) kept.push(w);
  }
  const dropped = data.words.length - kept.length;
  data.words = kept;
  data.byId = new Map(kept.map((w) => [w.id, w]));
  return { kept: kept.length, dropped };
}

const SKIP = 'script,style,textarea,input,[lang="fi"],[data-no-i18n]';
const ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];

export function applyI18n(rootNode = document.body) {
  if (!re || !rootNode) return;
  if (observer) observer.disconnect();
  const walker = document.createTreeWalker(rootNode, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walker.nextNode())) {
    if (n.parentElement && n.parentElement.closest(SKIP)) continue;
    const t = n.nodeValue;
    if (!t || !t.trim()) continue;
    const out = translateText(t, re, map);
    if (out !== t) n.nodeValue = out;
  }
  const els = rootNode.querySelectorAll ? rootNode.querySelectorAll('[placeholder],[aria-label],[title],[alt]') : [];
  for (const el of els) {
    for (const a of ATTRS) {
      const v = el.getAttribute(a);
      if (v) { const o = translateText(v, re, map); if (o !== v) el.setAttribute(a, o); }
    }
  }
  if (rootNode === document.body || rootNode.contains?.(document.querySelector('title'))) {
    const tt = translateText(document.title, re, map);
    if (tt !== document.title) document.title = tt;
  }
  startObserver();
}

function startObserver() {
  if (!observer || !re) return;
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
}

let pending = false;
export function initI18n() {
  const code = getLang();
  document.documentElement.lang = code === 'vi' ? 'vi' : code;
  document.documentElement.dir = LANGS[code].dir;
  observer = new MutationObserver(() => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => { pending = false; applyI18n(document.body); });
  });
  return code;
}

export const currentTts = () => LANGS[getLang()].tts;
export const wordCountInfo = () => Object.keys(pack.words).length;

/** Ô chọn ngôn ngữ ở thanh trên cùng; đổi ngôn ngữ thì tải lại trang để áp dụng cho mọi phần. */
export function mountLangSelect(host) {
  if (!host || host.querySelector('#lang-select')) return;
  const sel = document.createElement('select');
  sel.id = 'lang-select';
  sel.className = 'select lang-select';
  sel.setAttribute('aria-label', 'Language');
  sel.setAttribute('data-no-i18n', '');
  sel.innerHTML = Object.entries(LANGS).map(([k, v]) => `<option value="${k}"${k === getLang() ? ' selected' : ''}>${v.name}</option>`).join('');
  sel.addEventListener('change', () => { setLang(sel.value); location.reload(); });
  host.appendChild(sel);
}
