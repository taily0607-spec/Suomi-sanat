// Điểm khởi động ứng dụng: mở kho dữ liệu, tải từ vựng, đăng ký tuyến, xử lý thao tác người dùng.

import { loadData, applyUserWords } from './data.js';
import { createRouter } from './router.js';
import { applyTheme, setThemePref, watchSystemTheme } from './theme.js';
import { esc } from './ui.js';
import { speak, speakSeq } from './speech.js';
import { store } from './store.js';
import { searchView, searchResultsHtml } from './search.js';
import { parseVocabFile, wordsToCsv, wordsToPackJson } from './io.js';
import { initPwa, promptInstall } from './pwa.js';
import { localDate } from './srs.js';
import {
  studyChooserView, studyView, reviewView, studyAreaHtml, studyAction, studyKeyToAction, _session as _studySession,
} from './flashcard.js';
import { placementView, placementAction, placementAreaHtml, placementSetPlan, _placementSession } from './placement.js';
import { coursesView, buildManualCourse } from './courses.js';
import { radioView, initRadio } from './radio.js';
import { initI18n, loadLang, localizeData, applyI18n, mountLangSelect, getLang } from './i18n.js';
import { loadTracks, practiceHubView, trackView, initTracks } from './tracks.js';
import { toggleGrammarDone, loadMestari, mestariView } from './grammar.js';
import { classView, initClassroom } from './classroom.js';
import {
  skillsView, ykiGuideView, readView, listenView, speakView, writeView, examListView, examView, loadExam, initSkills,
} from './skills.js';
import { practiceView, practiceAreaHtml, practiceAction, practiceKeyToAction, _practiceSession } from './practice.js';
import {
  homeView, levelsView, levelView, topicsView, topicView, favoritesView, statsView, settingsView, notFoundView, moreWords,
} from './views.js';

const root = document.getElementById('view');
const nav = document.getElementById('nav');
const APP_TITLE = 'Học từ vựng Phần Lan';

applyTheme();
watchSystemTheme();

let ctx = null;
let router = null;

function render(view, navKey) {
  document.title = view.title === 'Trang chủ' ? APP_TITLE : `${view.title} · ${APP_TITLE}`;
  root.innerHTML = view.html;
  window.scrollTo(0, 0);
  nav.querySelectorAll('a').forEach((a) => {
    const active = a.dataset.nav === navKey;
    a.classList.toggle('active', active);
    if (active) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  root.focus({ preventScroll: true });
}

async function buildCtx() {
  const data = await loadData('data/');
  const applied = applyUserWords(data, store.userWords);
  await loadLang(getLang());
  const loc = localizeData(data, getLang());
  if (loc.dropped) data.warnings.push(`Ngôn ngữ này mới có ${loc.kept} từ (${loc.dropped} từ chưa có bản dịch nên tạm ẩn).`);
  if (applied.skipped) data.warnings.push(`${applied.skipped} từ đã nhập bị bỏ qua (trùng ID hoặc không hợp lệ).`);
  try {
    // Hình minh họa (emoji) gắn theo từ Phần Lan; lỗi tải không ảnh hưởng phần còn lại.
    const res = await fetch('data/emoji.json');
    if (res.ok) {
      const map = await res.json();
      for (const w of data.words) {
        const e = map[w.fi.toLowerCase()];
        if (e) w.emoji = e;
      }
    }
  } catch (err) {
    console.warn('Không tải được hình minh họa:', err);
  }
  try {
    // Câu ví dụ bổ sung; từ nào đã có ví dụ riêng trong gói thì giữ nguyên.
    const res = await fetch('data/examples.json');
    if (res.ok) {
      const map = await res.json();
      for (const w of data.words) {
        const x = map[w.fi.toLowerCase()];
        if (x && !w.example) w.example = x;
      }
    }
  } catch (err) {
    console.warn('Không tải được câu ví dụ:', err);
  }
  const mestari = await loadMestari('data/');
  const exam = await loadExam('data/');
  const tracks = await loadTracks('data/');
  return { data, mestari, exam, tracks, topicsById: new Map(data.topics.map((t) => [t.id, t])) };
}

// ---------- Tiện ích tệp ----------
function download(filename, text, mime) {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

const readFile = (file) =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsText(file);
  });

function status(message, isError = false) {
  const el = document.getElementById('io-status');
  if (!el) return;
  el.textContent = message;
  el.className = isError ? 'warnings' : 'muted';
}

async function importVocab(file) {
  try {
    const { words, errors } = parseVocabFile(await readFile(file), file.name);
    const unique = new Map();
    for (const w of words) if (!ctx.data.byId.has(w.id) && !unique.has(w.id)) unique.set(w.id, w);
    const dupes = words.length - unique.size;
    if (unique.size) {
      store.addUserWords([...unique.values()]);
      await store.flush();
      ctx = await buildCtx();
    }
    router.resolve();
    const parts = [`Đã nhập ${unique.size} từ mới`];
    if (dupes) parts.push(`bỏ qua ${dupes} từ trùng`);
    if (errors.length) parts.push(`${errors.length} dòng lỗi (vd: ${errors.slice(0, 3).join('; ')})`);
    status(parts.join(', ') + '.', unique.size === 0 && errors.length > 0);
  } catch (err) {
    status(`Không nhập được: ${err.message}`, true);
  }
}

async function importBackupFile(file) {
  try {
    const obj = JSON.parse(await readFile(file));
    const r = await store.importBackup(obj);
    await store.flush();
    ctx = await buildCtx();
    router.resolve();
    status(`Đã khôi phục: ${r.progress} từ có tiến độ, ${r.favorites} từ yêu thích, ${r.days} ngày thống kê, ${r.words} từ đã nhập.`);
  } catch (err) {
    status(err instanceof SyntaxError ? 'Tệp không phải JSON hợp lệ.' : err.message, true);
  }
}

// ---------- Khởi động ----------
async function start() {
  root.innerHTML = '<p class="muted center">Đang tải dữ liệu…</p>';

  try {
    await store.init();
  } catch (err) {
    console.warn('Không khởi tạo được kho dữ liệu:', err);
  }

  try {
    ctx = await buildCtx();
  } catch (err) {
    root.innerHTML = `<div class="empty"><h2>Không tải được dữ liệu</h2>
      <p>${esc(err.message)}</p>
      <p class="muted">Nếu bạn mở trực tiếp tệp index.html, hãy chạy qua máy chủ web
      (xem README.md) hoặc triển khai lên GitHub Pages.</p></div>`;
    return;
  }
  if (ctx.data.warnings.length) console.warn('Cảnh báo dữ liệu:', ctx.data.warnings);

  const view = (fn) => (_, params) => fn(ctx, params);
  const routes = [
    { path: '/', view: homeView, nav: 'home' },
    { path: '/study', view: studyChooserView, nav: 'study' },
    { path: '/study/:scope/:dir', view: studyView, nav: 'study' },
    { path: '/quiz/:scope/:dir', view: practiceView('quiz'), nav: 'study' },
    { path: '/typing/:scope/:dir', view: practiceView('typing'), nav: 'study' },
    { path: '/mixed/:scope/:dir', view: practiceView('mixed'), nav: 'study' },
    { path: '/placement', view: placementView, nav: 'study' },
    { path: '/courses', view: coursesView, nav: 'home' },
    { path: '/class', view: view(classView), nav: 'study' },
    { path: '/radio', view: radioView, nav: 'study' },
    { path: '/practice', view: practiceHubView, nav: 'study' },
    { path: '/practice/:track', view: trackView, nav: 'study' },
    { path: '/practice/:track/:mode', view: trackView, nav: 'study' },
    { path: '/review', view: reviewView, nav: 'study' },
    { path: '/review/:dir', view: reviewView, nav: 'study' },
    { path: '/search', view: searchView, nav: 'search' },
    { path: '/levels', view: levelsView, nav: 'levels' },
    { path: '/level/:id', view: levelView, nav: 'levels' },
    { path: '/skills', view: skillsView, nav: 'study' },
    { path: '/read', view: readView, nav: 'study' },
    { path: '/listen', view: listenView, nav: 'study' },
    { path: '/speak', view: speakView, nav: 'study' },
    { path: '/write', view: writeView, nav: 'study' },
    { path: '/yki', view: ykiGuideView, nav: 'study' },
    { path: '/exam', view: examListView, nav: 'study' },
    { path: '/exam/:id', view: examView, nav: 'study' },
    { path: '/grammar', view: mestariView, nav: 'levels' },
    { path: '/mestari', view: mestariView, nav: 'levels' },
    { path: '/mestari/:id', view: mestariView, nav: 'levels' },
    { path: '/topics', view: topicsView, nav: 'topics' },
    { path: '/topic/:id', view: topicView, nav: 'topics' },
    { path: '/favorites', view: favoritesView, nav: 'home' },
    { path: '/stats', view: statsView, nav: 'home' },
    { path: '/settings', view: settingsView, nav: 'settings' },
  ];

  initSkills(root, () => ctx);
  initI18n();
  mountLangSelect(document.querySelector('.topbar'));
  initTracks(root, () => ctx);
  initClassroom(root, () => ctx);
  initRadio(root, () => ctx);
  router = createRouter(
    routes,
    (route, params) => {
      render(route.view(ctx, params), route.nav);
      autoHook();
    },
    () => {
      render(notFoundView(), '');
      autoHook();
    }
  );

  applyI18n(document.body);

  const refreshStudy = () => {
    const area = document.getElementById('study-area');
    if (!area) return;
    area.innerHTML = studyAreaHtml();
    (area.querySelector('.flashcard') || area.querySelector('.btn'))?.focus({ preventScroll: true });
    autoHook();
  };
  const refreshPractice = () => {
    const area = document.getElementById('practice-area');
    if (!area) return;
    area.innerHTML = practiceAreaHtml();
    const s = _practiceSession();
    const target = s.state === 'answered' ? area.querySelector('#next-btn') : area.querySelector('#typing-input');
    target?.focus({ preventScroll: true });
    autoHook();
  };
  const refreshPlacement = () => {
    const a = document.getElementById('placement-area');
    if (!a) return;
    a.innerHTML = placementAreaHtml();
    (a.querySelector('#pl-next') || a.querySelector('.btn'))?.focus({ preventScroll: true });
    autoHook();
  };

  // Tự đọc từ Phần Lan khi xuất hiện và tự chuyển câu sau khi báo đúng/sai (có thể tắt trong Cài đặt).
  const speakFront = (w, dir) => (dir === 'vi-fi' ? speak(w.vi, 'vi') : speak(w.fi, 'fi'));
  // Đọc cả hai giọng: mặt hỏi trước, đáp án sau (mặc định: Phần Lan rồi Việt).
  const speakBoth = (w, dir = 'fi-vi') =>
    speakSeq(dir === 'vi-fi' ? [{ text: w.vi, lang: 'vi' }, { text: w.fi, lang: 'fi' }] : [{ text: w.fi, lang: 'fi' }, { text: w.vi, lang: 'vi' }]);
  let autoTimer = null;
  const autoSpeakOn = () => store.getSetting('autoSpeak', 1) === 1;
  const autoNextOn = () => store.getSetting('autoNext', 1) === 1;
  function autoHook() {
    clearTimeout(autoTimer);
    if (root.querySelector('#practice-area')) {
      const s = _practiceSession();
      if (!s || s.state === 'done') return;
      const item = s.items[s.i];
      if (s.state === 'asking') {
        if (autoSpeakOn()) (item.kind === 'listen' ? speak(item.word.fi, 'fi') : speakFront(item.word, item.dir));
      } else {
        if (autoSpeakOn()) speakBoth(item.word);
        if (autoNextOn()) {
          autoTimer = setTimeout(() => {
            if (practiceAction('next')) refreshPractice();
          }, s.last.correct ? 2800 : 4000);
        }
      }
    } else if (root.querySelector('#placement-area')) {
      const s = _placementSession();
      if (!s || s.done) return;
      if (s.state === 'asking') {
        if (autoSpeakOn()) speak(s.items[s.i].word.fi, 'fi');
      } else {
        if (autoSpeakOn()) speakBoth(s.items[s.i].word);
        if (autoNextOn()) {
          autoTimer = setTimeout(() => {
            if (placementAction('pl-next')) refreshPlacement();
          }, s.last.correct ? 2800 : 3800);
        }
      }
    } else if (root.querySelector('#study-area')) {
      const s = _studySession();
      if (!s || s.done || !autoSpeakOn()) return;
      const w = s.deck[s.i];
      if (!s.flipped) speakFront(w, s.dirs[s.i]);
      else speakBoth(w, s.dirs[s.i]);
    }
  }

  root.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    switch (action) {
      case 'theme':
        setThemePref(btn.dataset.value);
        router.resolve(); // vẽ lại để cập nhật trạng thái nút
        return;
      case 'speak':
        speak(btn.dataset.text);
        return;
      case 'gram-done': {
        const on = toggleGrammarDone(btn.dataset.id);
        btn.textContent = on ? 'Đã học ✓' : 'Đánh dấu đã học';
        btn.setAttribute('aria-pressed', String(on));
        btn.closest('.gram-topic')?.classList.toggle('is-done', on);
        const count = root.querySelector('.gram-count');
        if (count) {
          const all = root.querySelectorAll('.gram-topic').length;
          count.textContent = `${root.querySelectorAll('.gram-topic.is-done').length} / ${all} chủ điểm đã học`;
        }
        return;
      }
      case 'gram-opt': {
        btn.parentElement.querySelectorAll('.gram-opt').forEach((b) => {
          b.classList.remove('ok', 'no');
          if (b.dataset.ok) b.classList.add('ok');
          else if (b === btn) b.classList.add('no');
        });
        return;
      }
      case 'fav': {
        const on = store.toggleFavorite(btn.dataset.id);
        document.querySelectorAll('[data-action="fav"]').forEach((b) => {
          if (b.dataset.id !== btn.dataset.id) return;
          b.textContent = on ? '★' : '☆';
          b.setAttribute('aria-pressed', String(on));
          b.setAttribute('aria-label', on ? 'Bỏ yêu thích' : 'Thêm vào yêu thích');
        });
        return;
      }
      case 'more': {
        const r = moreWords(ctx, btn.dataset.src, Number(btn.dataset.offset));
        btn.previousElementSibling.insertAdjacentHTML('beforeend', r.html);
        if (r.remaining > 0) {
          btn.dataset.offset = String(r.next);
          btn.textContent = `Hiện thêm (còn ${r.remaining} từ)`;
        } else btn.remove();
        return;
      }
      case 'start-study': {
        const scope = document.getElementById('study-scope').value;
        const dir = document.querySelector('input[name="study-dir"]:checked').value;
        const mode = document.querySelector('input[name="study-mode"]:checked')?.value || 'flashcard';
        const base = { flashcard: 'study', quiz: 'quiz', typing: 'typing', mixed: 'mixed' }[mode];
        location.hash = `#/${base}/${scope}/${dir}`;
        return;
      }
      case 'install':
        await promptInstall();
        return;
      case 'export-vocab-json':
        download(`tu-vung-${localDate()}.json`, wordsToPackJson(ctx.data.words), 'application/json');
        return;
      case 'export-vocab-csv':
        download(`tu-vung-${localDate()}.csv`, wordsToCsv(ctx.data.words), 'text/csv;charset=utf-8');
        return;
      case 'export-backup':
        download(`sao-luu-suomi-sanat-${localDate()}.json`, JSON.stringify(store.exportBackup(), null, 1), 'application/json');
        status('Đã tạo tệp sao lưu. Hãy cất tệp ở nơi an toàn (Drive, email…).');
        return;
      case 'reset-progress':
        if (confirm('Xóa toàn bộ tiến độ học và thống kê? Từ yêu thích và từ đã nhập được giữ lại. Không thể hoàn tác.')) {
          await store.resetProgress();
          router.resolve();
          status('Đã xóa tiến độ học.');
        }
        return;
      case 'clear-user-words':
        if (confirm('Xóa tất cả từ vựng do bạn nhập? Từ có sẵn của ứng dụng được giữ lại.')) {
          await store.clearUserWords();
          ctx = await buildCtx();
          router.resolve();
          status('Đã xóa các từ đã nhập.');
        }
        return;
      case 'course-activate':
        store.setActiveCourse(btn.dataset.id);
        router.resolve();
        return;
      case 'range-clear':
        store.setSetting('levelRange', null);
        router.resolve();
        return;
      case 'course-create':
        {
          const same = store.getCourses().find((c) => c.manual && c.startLevel === btn.dataset.level);
          if (same) store.setActiveCourse(same.id);
          else store.addCourse(buildManualCourse(ctx.data.words, store.progress, btn.dataset.level), true);
        }
        router.resolve();
        return;
      case 'course-delete':
        if (confirm('Xóa khoá học này? Từ bạn đã học vẫn được giữ.')) {
          store.deleteCourse(btn.dataset.id);
          router.resolve();
        }
        return;
      case 'unmark-known': {
        const n = store.knownCount();
        if (n && confirm(`Hoàn tác: đưa ${n} từ đã loại trở lại danh sách học?`)) {
          store.unmarkKnown();
          router.resolve();
          status('Đã hoàn tác.');
        }
        return;
      }
      default:
        if (root.querySelector('#placement-area')) {
          if (placementAction(action, btn.dataset.payload)) refreshPlacement();
        } else if (root.querySelector('#practice-area')) {
          if (practiceAction(action, btn.dataset.payload)) refreshPractice();
        } else if (studyAction(action)) refreshStudy();
    }
  });

  root.addEventListener('input', (e) => {
    if (e.target.id === 'search-input') {
      document.getElementById('search-results').innerHTML = searchResultsHtml(ctx, e.target.value);
    }
  });

  root.addEventListener('change', (e) => {
    const t = e.target;
    if (t.matches('[data-setting]')) store.setSetting(t.dataset.setting, Number(t.value));
    else if (t.matches('[data-plan]')) {
      if (placementSetPlan(t.dataset.plan, Number(t.value))) refreshPlacement();
    }
    else if (t.matches('[data-range]')) {
      const sel = (k) => root.querySelector(`[data-range="${k}"]`).value;
      store.setSetting('levelRange', { from: sel('from'), to: sel('to') });
      router.resolve();
    }
    else if (t.id === 'vocab-file' && t.files[0]) importVocab(t.files[0]).finally(() => (t.value = ''));
    else if (t.id === 'backup-file' && t.files[0]) importBackupFile(t.files[0]).finally(() => (t.value = ''));
  });

  root.addEventListener('submit', (e) => {
    if (e.target.id === 'typing-form') {
      e.preventDefault();
      if (practiceAction('submit', document.getElementById('typing-input').value)) refreshPractice();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.target.closest('input, select, textarea') || e.altKey || e.ctrlKey || e.metaKey) return;
    const h = location.hash;
    if (/^#\/(study|review)/.test(h)) {
      const action = studyKeyToAction(e.key);
      if (action && studyAction(action)) {
        e.preventDefault();
        refreshStudy();
      }
    } else if (/^#\/(quiz|typing|mixed)\//.test(h)) {
      const k = practiceKeyToAction(e.key);
      if (k && practiceAction(k.action, k.payload)) {
        e.preventDefault();
        refreshPractice();
      }
    }
  });

  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-action="reload"]')) location.reload();
  });

  initPwa({
    onChange: () => {
      if (location.hash === '#/settings') router.resolve();
    },
    onUpdate: () => {
      const b = document.getElementById('update-banner');
      if (b) b.hidden = false;
    },
  });

  router.resolve();
}

start();
