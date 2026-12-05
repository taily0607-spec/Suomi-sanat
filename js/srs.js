// Thuật toán ôn tập ngắt quãng (biến thể SM-2 đơn giản). Hàm thuần, không phụ thuộc trình duyệt.
//
// Mỗi từ có một "thẻ tiến độ": { id, ease, interval (ngày), reps, lapses, due (ms), seen, ok, bad, last }
// Đánh giá: 'again' (chưa nhớ), 'hard' (khó), 'good' (nhớ), 'easy' (dễ).
// Trả lời sai ('again') => ôn lại sau 10 phút, đưa reps về 0.

export const GRADES = ['again', 'hard', 'good', 'easy'];
export const GRADE_LABEL = { again: 'Chưa nhớ', hard: 'Khó', good: 'Nhớ', easy: 'Dễ' };
export const MASTERED_DAYS = 21;

const MIN = 60 * 1000;
const DAY = 24 * 60 * MIN;
const MIN_EASE = 1.3;

export function newCard(id) {
  return { id, ease: 2.5, interval: 0, reps: 0, lapses: 0, due: 0, seen: 0, ok: 0, bad: 0, last: 0 };
}

export function review(card, grade, now = Date.now()) {
  if (!GRADES.includes(grade)) throw new Error(`Đánh giá không hợp lệ: ${grade}`);
  const c = { ...card, seen: card.seen + 1, last: now };
  if (grade === 'again') {
    c.bad = card.bad + 1;
    c.lapses = card.lapses + 1;
    c.reps = 0;
    c.interval = 0;
    c.ease = Math.max(MIN_EASE, card.ease - 0.2);
    c.due = now + 10 * MIN;
    return c;
  }
  c.ok = card.ok + 1;
  if (grade === 'hard') {
    c.ease = Math.max(MIN_EASE, card.ease - 0.15);
    c.interval = card.reps === 0 ? 1 : Math.max(card.interval + 1, Math.round(card.interval * 1.2));
  } else if (grade === 'good') {
    c.interval = card.reps === 0 ? 1 : card.reps === 1 ? 3 : Math.max(card.interval + 1, Math.round(card.interval * card.ease));
  } else {
    c.ease = card.ease + 0.15;
    c.interval = card.reps === 0 ? 4 : Math.max(card.interval + 2, Math.round(card.interval * c.ease * 1.3));
  }
  c.reps = card.reps + 1;
  c.due = now + c.interval * DAY;
  return c;
}

/** Nhãn khoảng thời gian sẽ ôn lại nếu chọn đánh giá này, vd "10 phút", "3 ngày". */
export function nextIntervalLabel(card, grade, now = Date.now()) {
  const next = review(card || newCard('_'), grade, now);
  const minutes = Math.round((next.due - now) / MIN);
  if (minutes < 60) return `${minutes} phút`;
  const days = Math.round((next.due - now) / DAY);
  if (days < 30) return `${days} ngày`;
  if (days < 365) return `${Math.round(days / 30)} tháng`;
  return `${(days / 365).toFixed(1)} năm`;
}

export function isDue(card, now = Date.now()) {
  return Boolean(card) && card.seen > 0 && card.due <= now;
}

export function isMastered(card) {
  return Boolean(card) && card.interval >= MASTERED_DAYS;
}

/**
 * Hàng đợi ôn tập: từ đến hạn (quá hạn lâu nhất trước), rồi từ mới theo thứ tự dữ liệu.
 * @param {Map<string, object>} progress id -> thẻ tiến độ
 */
export function buildReviewQueue(words, progress, now = Date.now(), { newLimit = 10, limit = 50 } = {}) {
  const due = [];
  const fresh = [];
  for (const w of words) {
    const card = progress.get(w.id);
    if (!card || card.seen === 0) {
      if (fresh.length < newLimit) fresh.push(w);
    } else if (isDue(card, now)) {
      due.push({ w, due: card.due });
    }
  }
  due.sort((a, b) => a.due - b.due);
  const dueWords = due.map((d) => d.w).slice(0, limit);
  const freshWords = fresh.slice(0, Math.max(0, limit - dueWords.length));
  return { due: dueWords, fresh: freshWords, all: [...dueWords, ...freshWords] };
}

/** Thống kê tổng hợp cho màn hình tiến độ. */
export function summarize(words, progress, now = Date.now()) {
  const s = { total: words.length, fresh: 0, learning: 0, mastered: 0, due: 0, ok: 0, bad: 0 };
  const byLevel = {};
  for (const w of words) {
    const lv = (byLevel[w.level] ||= { total: 0, fresh: 0, learning: 0, mastered: 0 });
    lv.total++;
    const c = progress.get(w.id);
    if (!c || c.seen === 0) {
      s.fresh++;
      lv.fresh++;
      continue;
    }
    s.ok += c.ok;
    s.bad += c.bad;
    if (isMastered(c)) {
      s.mastered++;
      lv.mastered++;
    } else {
      s.learning++;
      lv.learning++;
    }
    if (isDue(c, now)) s.due++;
  }
  return { ...s, byLevel };
}

/** Ngày theo giờ địa phương dạng YYYY-MM-DD. */
export function localDate(ms = Date.now()) {
  const d = new Date(ms);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Chuỗi ngày học liên tiếp tính đến hôm nay (hoặc hôm qua nếu hôm nay chưa học). */
export function streakDays(dailyMap, now = Date.now()) {
  const has = (ms) => (dailyMap.get(localDate(ms))?.n || 0) > 0;
  let t = now;
  if (!has(t)) t -= DAY;
  let streak = 0;
  while (has(t)) {
    streak++;
    t -= DAY;
  }
  return streak;
}
