// Chốt chặn đa ngôn ngữ: chuỗi tiếng Việt mới trong js/*.js phải có bản dịch trong data/i18n/*.json.
// Chuỗi cũ chưa dịch nằm trong tests/i18n_baseline.json (chỉ được giảm, không được thêm).
// Cập nhật danh sách cũ sau khi dịch thêm: node tests/test_i18n_coverage.mjs --update
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const VI = /[àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđ]/i;
const rd = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const keys = Object.keys(rd('../data/i18n/en.json').ui);

const found = new Set();
for (const f of readdirSync(new URL('../js/', import.meta.url))) {
  if (!f.endsWith('.js') || f === 'i18n.js') continue;
  const s = readFileSync(new URL('../js/' + f, import.meta.url), 'utf8');
  const all = [...s.matchAll(/>([^<>`$]{3,}?)</g), ...s.matchAll(/'([^'\n]{3,})'/g), ...s.matchAll(/"([^"\n]{3,})"/g)];
  for (const m of all) {
    const t = m[1].split(/\s+/).join(' ').trim();
    if (VI.test(t) && !/[{}=;]/.test(t) && !keys.some((k) => t.includes(k))) found.add(t);
  }
}
const list = [...found].sort();
const basePath = new URL('./i18n_baseline.json', import.meta.url);
if (process.argv.includes('--update')) {
  writeFileSync(basePath, JSON.stringify(list, null, 0).replace(/","/g, '",\n"') + '\n');
  console.log('Đã ghi danh sách cũ:', list.length);
  process.exit(0);
}
const baseline = new Set(rd('./i18n_baseline.json'));
const fresh = list.filter((t) => !baseline.has(t));
if (fresh.length) {
  console.error('LỖI: chuỗi tiếng Việt mới chưa có bản dịch (thêm vào data/i18n/*.json cho cả ru, et, ar, uk, en):');
  for (const t of fresh) console.error('  -', t);
  process.exit(1);
}
console.log(`test_i18n_coverage: OK (chưa dịch từ trước: ${list.length}, mới: 0)`);
