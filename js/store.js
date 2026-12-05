// Kho dữ liệu người dùng: tiến độ SRS, yêu thích, thống kê theo ngày, từ vựng nhập thêm, cài đặt.
// Toàn bộ được nạp vào bộ nhớ khi khởi động (đọc đồng bộ, nhanh) và ghi ngầm xuống IndexedDB.

import { openBackend } from './db.js';
import { newCard, review, localDate } from './srs.js';

const BACKUP_APP = 'finnish-vocab';
const BACKUP_VERSION = 1;
const num = (v, fallback, min = -Infinity, max = Infinity) =>
  Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;

/** Làm sạch một thẻ tiến độ lấy từ tệp sao lưu; trả về null nếu không hợp lệ. */
export function sanitizeCard(c) {
  if (!c || typeof c.id !== 'string' || !c.id) return null;
  const base = newCard(c.id);
  return {
    id: c.id,
    ease: num(c.ease, base.ease, 1.3, 5),
    interval: num(c.interval, 0, 0, 36500),
    reps: Math.round(num(c.reps, 0, 0, 10000)),
    lapses: Math.round(num(c.lapses, 0, 0, 100000)),
    due: num(c.due, 0, 0),
    seen: Math.round(num(c.seen, 0, 0, 1e6)),
    ok: Math.round(num(c.ok, 0, 0, 1e6)),
    bad: Math.round(num(c.bad, 0, 0, 1e6)),
    last: num(c.last, 0, 0),
    ...(c.known ? { known: 1 } : {}),
  };
}

function sanitizeDaily(d) {
  if (!d || typeof d.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d.date)) return null;
  return { date: d.date, n: Math.round(num(d.n, 0, 0, 1e6)), ok: Math.round(num(d.ok, 0, 0, 1e6)), bad: Math.round(num(d.bad, 0, 0, 1e6)) };
}

export const store = {
  ready: false,
  persistent: false,
  storagePersisted: false,
  progress: new Map(),
  favorites: new Set(),
  daily: new Map(),
  userWords: [],
  meta: new Map(),
  backend: null,
  _queue: Promise.resolve(),
  lastError: null,

  async init(backend) {
    this.backend = backend || (await openBackend());
    this.persistent = this.backend.persistent;
    const [progress, favorites, daily, userWords, meta] = await Promise.all(
      ['progress', 'favorites', 'daily', 'userWords', 'meta'].map((s) => this.backend.getAll(s))
    );
    this.progress = new Map(progress.map((c) => [c.id, c]));
    this.favorites = new Set(favorites.map((f) => f.id));
    this.daily = new Map(daily.map((d) => [d.date, d]));
    this.userWords = userWords;
    this.meta = new Map(meta.map((m) => [m.key, m.value]));
    this.ready = true;
    // Xin trình duyệt giữ dữ liệu lâu dài (giảm nguy cơ bị dọn khi thiếu bộ nhớ).
    try {
      if (globalThis.navigator?.storage?.persist) this.storagePersisted = await navigator.storage.persist();
    } catch {
      /* bỏ qua */
    }
    return this;
  },

  /** Xếp hàng ghi xuống đĩa theo thứ tự; lỗi không làm hỏng ứng dụng. */
  _write(fn) {
    this._queue = this._queue.then(fn).catch((err) => {
      this.lastError = err;
      console.warn('Ghi dữ liệu thất bại:', err);
    });
    return this._queue;
  },
  flush() {
    return this._queue;
  },

  // ----- Tiến độ -----
  getProgress(id) {
    return this.progress.get(id) || null;
  },
  recordReview(id, grade, now = Date.now()) {
    const next = review(this.progress.get(id) || newCard(id), grade, now);
    this.progress.set(id, next);
    const date = localDate(now);
    const d = { ...(this.daily.get(date) || { date, n: 0, ok: 0, bad: 0 }) };
    d.n++;
    if (grade === 'again') d.bad++;
    else d.ok++;
    this.daily.set(date, d);
    this._write(async () => {
      await this.backend.putMany('progress', [next]);
      await this.backend.putMany('daily', [d]);
    });
    return next;
  },
  /** Đánh dấu các từ là "đã biết" (chỉ từ chưa học). Có thể hoàn tác bằng unmarkKnown. */
  markKnown(ids, now = Date.now()) {
    const cards = [];
    for (const id of ids) {
      const cur = this.progress.get(id);
      if (cur && cur.seen > 0) continue;
      const card = { ...newCard(id), interval: 30, reps: 3, seen: 1, ok: 1, last: now, due: now + 30 * 86400000, known: 1 };
      this.progress.set(id, card);
      cards.push(card);
    }
    if (cards.length) this._write(() => this.backend.putMany('progress', cards));
    return cards.length;
  },
  knownCount() {
    let n = 0;
    for (const c of this.progress.values()) if (c.known && c.seen === 1) n++;
    return n;
  },
  /** Hoàn tác: xóa các từ được đánh dấu đã biết mà chưa được ôn lại. */
  unmarkKnown() {
    const ids = [...this.progress.values()].filter((c) => c.known && c.seen === 1).map((c) => c.id);
    for (const id of ids) this.progress.delete(id);
    if (ids.length) this._write(async () => { for (const id of ids) await this.backend.delete('progress', id); });
    return ids.length;
  },
  resetProgress() {
    this.progress.clear();
    this.daily.clear();
    return this._write(async () => {
      await this.backend.clear('progress');
      await this.backend.clear('daily');
    });
  },

  // ----- Yêu thích -----
  isFavorite(id) {
    return this.favorites.has(id);
  },
  toggleFavorite(id) {
    const on = !this.favorites.has(id);
    if (on) this.favorites.add(id);
    else this.favorites.delete(id);
    this._write(() => (on ? this.backend.putMany('favorites', [{ id }]) : this.backend.delete('favorites', id)));
    return on;
  },

  // ----- Cài đặt -----
  getSetting(key, fallback) {
    return this.meta.has(key) ? this.meta.get(key) : fallback;
  },
  setSetting(key, value) {
    this.meta.set(key, value);
    return this._write(() => this.backend.putMany('meta', [{ key, value }]));
  },

  // ----- Khoá học (lưu trong meta, đi theo sao lưu) -----
  getCourses() {
    const v = this.meta.get('courses');
    return Array.isArray(v) ? v : [];
  },
  activeCourse() {
    const id = this.meta.get('activeCourse');
    return this.getCourses().find((c) => c.id === id) || null;
  },
  addCourse(course, makeActive = true) {
    this.setSetting('courses', [...this.getCourses(), course]);
    if (makeActive) this.setSetting('activeCourse', course.id);
  },
  setActiveCourse(id) {
    if (this.getCourses().some((c) => c.id === id)) this.setSetting('activeCourse', id);
  },
  deleteCourse(id) {
    this.setSetting('courses', this.getCourses().filter((c) => c.id !== id));
    if (this.meta.get('activeCourse') === id) {
      const rest = this.getCourses();
      this.setSetting('activeCourse', rest.length ? rest[rest.length - 1].id : null);
    }
  },

  // ----- Từ vựng người dùng nhập -----
  addUserWords(words) {
    const known = new Set(this.userWords.map((w) => w.id));
    const fresh = words.filter((w) => !known.has(w.id));
    this.userWords.push(...fresh);
    this._write(() => this.backend.putMany('userWords', fresh));
    return fresh.length;
  },
  clearUserWords() {
    this.userWords = [];
    return this._write(() => this.backend.clear('userWords'));
  },

  // ----- Sao lưu / khôi phục -----
  exportBackup(now = new Date()) {
    return {
      app: BACKUP_APP,
      version: BACKUP_VERSION,
      exportedAt: now.toISOString(),
      progress: [...this.progress.values()],
      favorites: [...this.favorites],
      daily: [...this.daily.values()],
      userWords: this.userWords,
      settings: Object.fromEntries(this.meta),
    };
  },

  /**
   * Khôi phục bằng cách GỘP với dữ liệu hiện tại (không xóa gì):
   * tiến độ lấy bản có lần ôn gần nhất, yêu thích lấy hợp, thống kê lấy giá trị lớn hơn.
   * Ném lỗi nếu tệp không phải bản sao lưu hợp lệ.
   */
  async importBackup(obj) {
    if (!obj || obj.app !== BACKUP_APP || !Array.isArray(obj.progress)) {
      throw new Error('Đây không phải tệp sao lưu của ứng dụng này.');
    }
    if (obj.version > BACKUP_VERSION) throw new Error('Tệp sao lưu được tạo bởi phiên bản mới hơn của ứng dụng.');
    let progressCount = 0;
    const changedProgress = [];
    for (const raw of obj.progress) {
      const c = sanitizeCard(raw);
      if (!c) continue;
      const cur = this.progress.get(c.id);
      if (!cur || c.last > cur.last) {
        this.progress.set(c.id, c);
        changedProgress.push(c);
        progressCount++;
      }
    }
    const favs = (Array.isArray(obj.favorites) ? obj.favorites : []).filter((id) => typeof id === 'string' && id);
    const newFavs = favs.filter((id) => !this.favorites.has(id));
    newFavs.forEach((id) => this.favorites.add(id));
    const changedDaily = [];
    for (const raw of Array.isArray(obj.daily) ? obj.daily : []) {
      const d = sanitizeDaily(raw);
      if (!d) continue;
      const cur = this.daily.get(d.date);
      if (!cur || d.n > cur.n) {
        this.daily.set(d.date, d);
        changedDaily.push(d);
      }
    }
    const incoming = (Array.isArray(obj.userWords) ? obj.userWords : []).filter(
      (w) => w && typeof w.id === 'string' && typeof w.fi === 'string' && typeof w.vi === 'string' && typeof w.level === 'string'
    );
    const have = new Set(this.getCourses().map((c) => c.id));
    const inCourses = (Array.isArray(obj.settings?.courses) ? obj.settings.courses : []).filter(
      (c) => c && typeof c.id === 'string' && Array.isArray(c.targetIds) && !have.has(c.id)
    );
    if (inCourses.length) {
      this.setSetting('courses', [...this.getCourses(), ...inCourses]);
      if (!this.meta.get('activeCourse')) this.setSetting('activeCourse', inCourses[0].id);
    }
    const addedWords = this.addUserWords(incoming);
    await this._write(async () => {
      await this.backend.putMany('progress', changedProgress);
      await this.backend.putMany('favorites', newFavs.map((id) => ({ id })));
      await this.backend.putMany('daily', changedDaily);
    });
    return { progress: progressCount, favorites: newFavs.length, days: changedDaily.length, words: addedWords };
  },
};
