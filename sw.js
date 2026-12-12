/* Service worker: giúp ứng dụng chạy offline.
 * Khối GENERATED do `python3 tools/release.py` tạo; ĐỪNG sửa tay. Mỗi lần sửa mã nguồn, chạy lại lệnh đó. */

// BEGIN-GENERATED
const VERSION = 'fv-77d8c4c407';
const CORE = [
  'index.html',
  'manifest.webmanifest',
  'css/styles.css',
  'data/emoji.json',
  'data/exam.json',
  'data/examples.json',
  'data/index.json',
  'data/mestari.json',
  'data/topics.json',
  'data/tracks.json',
  'data/i18n/ar.json',
  'data/i18n/en.json',
  'data/i18n/et.json',
  'data/i18n/ru.json',
  'data/i18n/uk.json',
  'data/packs/b1-1.json',
  'data/packs/b1-2.json',
  'data/packs/b2-1.json',
  'data/packs/bo-sung-1.json',
  'data/packs/bo-sung-b.json',
  'data/packs/bo-sung-c.json',
  'data/packs/c1-1.json',
  'data/packs/c1-c2-4.json',
  'data/packs/c2-1.json',
  'data/packs/c2-2.json',
  'data/packs/c2-3.json',
  'data/packs/chuyen-de.json',
  'data/packs/co-ban-1.json',
  'data/packs/co-ban-2.json',
  'data/packs/cum-tu-1.json',
  'data/packs/dong-tinh-tu.json',
  'data/packs/lien-tu.json',
  'data/packs/mo-rong-b.json',
  'data/packs/mo-rong-yki-1.json',
  'data/packs/mo-rong-yki-2.json',
  'data/packs/nen-tang-1.json',
  'data/packs/sample-30.json',
  'data/packs/yki-trung-cap.json',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'js/app.js',
  'js/classroom.js',
  'js/courses.js',
  'js/data.js',
  'js/db.js',
  'js/flashcard.js',
  'js/grammar.js',
  'js/i18n.js',
  'js/io.js',
  'js/placement.js',
  'js/practice.js',
  'js/pwa.js',
  'js/radio.js',
  'js/router.js',
  'js/search.js',
  'js/skills.js',
  'js/speech.js',
  'js/srs.js',
  'js/store.js',
  'js/theme.js',
  'js/tracks.js',
  'js/ui.js',
  'js/views.js',
];
// END-GENERATED

const DATA_PATH = /\/data\/.+\.json$/;

self.addEventListener('install', (event) => {
  event.waitUntil(precache());
});

async function broadcast(msg) {
  const clients = await self.clients.matchAll({ includeUncontrolled: true });
  clients.forEach((c) => c.postMessage(msg));
}

async function precache() {
  const cache = await caches.open(VERSION);
  await cache.addAll(CORE.map((u) => new Request(u, { cache: 'reload' })));
  // Các pack từ vựng mới khai báo trong data/index.json cũng được tải sẵn, không cần sửa sw.js.
  let ok = true;
  try {
    const idx = await (await fetch('data/index.json', { cache: 'reload' })).json();
    const files = [idx.topics, ...(idx.packs || [])].filter(Boolean).map((p) => 'data/' + p);
    const results = await Promise.allSettled(files.map((f) => cache.add(new Request(f, { cache: 'reload' }))));
    ok = results.every((r) => r.status === 'fulfilled');
  } catch {
    ok = false;
  }
  await self.skipWaiting();
  await broadcast({ type: 'precached', ok });
}

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.filter((n) => n.startsWith('fv-') && n !== VERSION).map((n) => caches.delete(n)));
      await self.clients.claim();
    })()
  );
});

self.addEventListener('message', (event) => {
  if (event.data?.type !== 'check') return;
  event.waitUntil(
    (async () => {
      const cache = await caches.open(VERSION);
      const hits = await Promise.all(CORE.map((u) => cache.match(u)));
      await broadcast({ type: 'precached', ok: hits.every(Boolean) });
    })()
  );
});

async function cacheFirst(req) {
  const cache = await caches.open(VERSION);
  const hit = await cache.match(req, { ignoreSearch: true });
  if (hit) return hit;
  try {
    const res = await fetch(req);
    if (res.ok && res.type === 'basic') cache.put(req, res.clone());
    return res;
  } catch {
    return new Response('Không có mạng và chưa có trong bộ nhớ đệm.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }
}

// Dữ liệu từ vựng: ưu tiên bản mới nhất khi có mạng, rơi về bản đã lưu khi mất mạng/mạng chậm.
async function networkFirst(req) {
  const cache = await caches.open(VERSION);
  try {
    const res = await Promise.race([
      fetch(req),
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 5000)),
    ]);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch {
    const hit = await cache.match(req, { ignoreSearch: true });
    return hit || new Response('Không có mạng và chưa có dữ liệu đã lưu.', { status: 503 });
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    event.respondWith(
      caches.open(VERSION).then((c) => c.match('index.html')).then((hit) => hit || fetch(req))
    );
    return;
  }
  if (DATA_PATH.test(url.pathname)) {
    event.respondWith(networkFirst(req));
    return;
  }
  event.respondWith(cacheFirst(req));
});
