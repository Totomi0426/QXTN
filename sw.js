/* 传讯小站 · Service Worker（自动更新版）
   策略：缓存只当「断网兜底」，联网时永远先取最新文件。
   以后更新网站，不需要改这里的任何版本号。 */

const CACHE = 'chuanxun-runtime';   // 固定名，永不改
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './js/store.js',
  './js/engine.js',
  './js/ui-home.js',
  './js/ui-apps.js',
  './js/ui-more.js',
  './js/boot.js',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-192-maskable.png',
  './icons/icon-maskable-512.png'
];

/* 安装：先存一份外壳供离线使用，然后立刻接管，不等旧页面关闭 */
self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await Promise.all(SHELL.map(u => c.add(u).catch(() => {})));
    await self.skipWaiting();
  })());
});

/* 激活：清掉所有旧缓存（含以前 chuanxun-v1 那类），并立刻接管页面 */
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (e) => {
  if (e.data === 'SKIP_WAITING' || (e.data && e.data.type === 'SKIP_WAITING')) {
    self.skipWaiting();
  }
});

/* 联网优先：拿到新的就顺手存一份；断网才退回缓存 */
async function networkFirst(req, cacheKey) {
  const key = cacheKey || req;
  try {
    const fresh = await fetch(req, { cache: 'no-cache' });
    if (fresh && fresh.ok) {
      const c = await caches.open(CACHE);
      c.put(key, fresh.clone()).catch(() => {});
    }
    return fresh;
  } catch (err) {
    const c = await caches.open(CACHE);
    const hit = await c.match(key, { ignoreSearch: true });
    if (hit) return hit;
    throw err;
  }
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;   // 字体等外链交给浏览器

  /* 打开页面 / 前进后退：永远取最新 index.html */
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        return await networkFirst(req, './index.html');
      } catch (err) {
        const c = await caches.open(CACHE);
        return (await c.match('./index.html')) || (await c.match('./')) || Response.error();
      }
    })());
    return;
  }

  /* 图标：缓存优先 + 后台静默更新（省流量，也够新） */
  if (url.pathname.includes('/icons/')) {
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      const hit = await c.match(req);
      const net = fetch(req).then(r => {
        if (r && r.ok) c.put(req, r.clone()).catch(() => {});
        return r;
      }).catch(() => null);
      return hit || (await net) || Response.error();
    })());
    return;
  }

  /* 脚本 / manifest / 其它：联网优先 */
  e.respondWith(networkFirst(req).catch(async () => {
    const c = await caches.open(CACHE);
    return (await c.match(req, { ignoreSearch: true })) || Response.error();
  }));
});

/* 点通知回到应用 */
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) {
      if ('focus' in c) return c.focus();
    }
    if (self.clients.openWindow) return self.clients.openWindow('./');
  })());
});
//（注：内容由AI生成）
