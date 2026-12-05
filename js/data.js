// Module dữ liệu: tải, kiểm tra và truy vấn từ vựng.
// Dữ liệu nằm ngoài mã nguồn (thư mục data/). Thêm từ mới = thêm tệp pack và khai báo trong data/index.json.

export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export const LEVEL_INFO = {
  A1: 'Mới bắt đầu',
  A2: 'Sơ cấp',
  B1: 'Trung cấp',
  B2: 'Trung cao cấp',
  C1: 'Cao cấp',
  C2: 'Thành thạo',
};

const REQUIRED = ['id', 'fi', 'vi', 'level'];

/** Kiểm tra một từ; trả về chuỗi lỗi hoặc null nếu hợp lệ. */
export function validateWord(w) {
  if (!w || typeof w !== 'object') return 'không phải đối tượng';
  for (const key of REQUIRED) {
    if (typeof w[key] !== 'string' || w[key].trim() === '') return `thiếu trường "${key}"`;
  }
  if (!LEVELS.includes(w.level)) return `cấp độ không hợp lệ "${w.level}"`;
  return null;
}

async function fetchJson(url) {
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`Không tải được ${url} (HTTP ${res.status})`);
  return res.json();
}

/**
 * Tải toàn bộ dữ liệu.
 * @param {string} base thư mục chứa index.json (kết thúc bằng "/")
 * @param {(url:string)=>Promise<any>} [fetcher] dùng cho kiểm thử
 */
export async function loadData(base = 'data/', fetcher = fetchJson) {
  const index = await fetcher(base + 'index.json');
  const topics = index.topics ? await fetcher(base + index.topics) : [];
  const words = [];
  const byId = new Map();
  const warnings = [];

  for (const packPath of index.packs || []) {
    let pack;
    try {
      pack = await fetcher(base + packPath);
    } catch (err) {
      warnings.push(`Bỏ qua pack ${packPath}: ${err.message}`);
      continue;
    }
    for (const w of pack.words || []) {
      const problem = validateWord(w);
      if (problem) {
        warnings.push(`${packPath}: từ "${w && w.id}" bị bỏ qua (${problem})`);
        continue;
      }
      if (byId.has(w.id)) {
        warnings.push(`${packPath}: ID trùng "${w.id}", bỏ qua`);
        continue;
      }
      byId.set(w.id, w);
      words.push(w);
    }
  }

  return { name: index.name || '', words, byId, topics, warnings };
}

/**
 * Gộp từ do người dùng nhập vào dữ liệu (làm tại chỗ). Từ lỗi hoặc trùng ID bị bỏ qua.
 * Chủ đề chưa có trong topics.json được tự thêm (nhãn lấy từ topicLabel nếu có).
 * @returns {{added:number, skipped:number}}
 */
export function applyUserWords(data, userWords) {
  let added = 0;
  let skipped = 0;
  const topicIds = new Set(data.topics.map((t) => t.id));
  for (const raw of userWords) {
    if (validateWord(raw) || data.byId.has(raw.id)) {
      skipped++;
      continue;
    }
    const { topicLabel, ...w } = raw;
    w.user = true;
    if (w.topic && !topicIds.has(w.topic)) {
      data.topics.push({ id: w.topic, vi: topicLabel || w.topic, icon: '🏷️' });
      topicIds.add(w.topic);
    }
    data.byId.set(w.id, w);
    data.words.push(w);
    added++;
  }
  return { added, skipped };
}

export function wordsByLevel(words, level) {
  return words.filter((w) => w.level === level);
}

export function wordsByTopic(words, topicId) {
  return words.filter((w) => w.topic === topicId);
}

export function countBy(words, key) {
  const counts = {};
  for (const w of words) counts[w[key]] = (counts[w[key]] || 0) + 1;
  return counts;
}
