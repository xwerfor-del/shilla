// الشلّة — عامل الخدمة: يجعل اللعب ضد البوتات يعمل بلا إنترنت
const V = 'alshilla-v6';
const CORE = ['./', 'index.html', 'app.css?v=6', 'app.js?v=6', 'engine.js?v=6', 'ai.js?v=6', 'game.js?v=6', 'store.js?v=6', 'cloud.js?v=6', 'data.js?v=6', 'fx.js?v=6', 'ui.js?v=6', 'think.js?v=6', 'bot-worker.js?v=6', 'net.js?v=6', 'online.js?v=6', 'pick.js?v=6', 'firebase-config.js?v=6', 'manifest.webmanifest', 'icon-192.png',
  ...['sand', 'emerald', 'sapphire', 'amber', 'garnet', 'amethyst', 'ivory', 'onyx'].map(t => `t-${t}.jpg`),
  ...['nizar', 'baeis', 'anas', 'majd', 'abuakar', 'habash', 'abuudai'].map(a => `a-${a}.jpg`)];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (u.origin !== location.origin) { if (u.host.includes('fonts.g')) e.respondWith(caches.open(V).then(c => c.match(e.request).then(r => r || fetch(e.request).then(n => { c.put(e.request, n.clone()); return n; })))); return; }
  // الصفحة والكود: الشبكة أولاً ثم النسخة المحفوظة. الصور: المحفوظة أولاً.
  if (u.pathname.endsWith('.jpg') || u.pathname.endsWith('.png')) e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
  else e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(n => { const cp = n.clone(); caches.open(V).then(c => c.put(e.request, cp)); return n; }).catch(() => caches.match(e.request)));
});
