// Module giao diện sáng/tối. Lưu lựa chọn trong localStorage (chuyển sang IndexedDB ở giai đoạn 5).
// Tùy chọn: "auto" (theo hệ thống), "light", "dark".

const KEY = 'fv-theme';
const VALID = ['auto', 'light', 'dark'];

export function getThemePref() {
  try {
    const v = localStorage.getItem(KEY);
    return VALID.includes(v) ? v : 'auto';
  } catch {
    return 'auto';
  }
}

export function applyTheme(pref = getThemePref()) {
  const dark = pref === 'dark' || (pref === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', dark ? '#0b1220' : '#003580');
}

export function setThemePref(pref) {
  if (!VALID.includes(pref)) return;
  try {
    localStorage.setItem(KEY, pref);
  } catch {
    /* bỏ qua nếu bị chặn lưu trữ */
  }
  applyTheme(pref);
}

export function watchSystemTheme() {
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (getThemePref() === 'auto') applyTheme('auto');
  });
}
