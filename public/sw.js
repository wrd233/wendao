/* An edition has an immutable offline shell. A newly deployed document may go
 * straight to the screen, but it cannot replace the previous offline fallback
 * until its own worker has collected every boot dependency and activated. */
const edition = /* @ink-edition */ null;
const prefix = 'wendao:ink:v1:';
const mark = prefix + edition?.revision + ':';
const shell = mark + 'shell';
const assets = mark + 'assets';
const art = mark + 'art';
const immutable = new Set(edition?.assets.map(path => '/' + path));
const base = self.location.origin;
const home = base + '/';
const images = /^\/art\/[\w/-]+\.(webp|png|avif|jpg|jpeg)$/i;
const cacheable = (path, response) => {
  if (response.status !== 200 || response.redirected || response.type === 'opaque' ||
      /(?:^|,)\s*(?:\*|authorization|cookie)\s*(?:,|$)/i.test(response.headers.get('Vary') || '') ||
      /\b(private|no-store)\b/i.test(response.headers.get('Cache-Control') || '')) return false;
  const mime = response.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase();
  if (path === '/') return mime === 'text/html';
  if (path.endsWith('.js')) return mime === 'text/javascript' || mime === 'application/javascript';
  if (path.endsWith('.css')) return mime === 'text/css';
  return !!mime && (mime.startsWith('image/') || mime.startsWith('font/'));
};

async function install() {
  if (!edition) throw Error('Missing production edition');
  const document = await fetch(home, { cache: 'no-store', credentials: 'omit', redirect: 'error' });
  if (!cacheable('/', document) || !(await document.clone().text()).includes('/' + edition.entry)) {
    throw Error('Application and offline edition have different entries');
  }
  const bank = await caches.open(assets);
  // The CSS and lock-gated JS already requested by this page are normally
  // served from HTTP cache. No unfetched route is preloaded or executed.
  await Promise.all(edition.shell.map(async file => {
    const url = home + file;
    const response = await fetch(url, { cache: 'force-cache', credentials: 'omit', redirect: 'error' });
    if (!cacheable(file, response)) throw Error('Unavailable boot asset');
    await bank.put(url, response);
  }));
  await (await caches.open(shell)).put(home, document);
}
self.addEventListener('install', event => event.waitUntil(install()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  const obsolete = (await caches.keys()).filter(name => name.startsWith(prefix) && !name.startsWith(mark));
  await Promise.all(obsolete.map(name => caches.delete(name)));
  await self.clients.claim();
})()));

const peek = (name, url) => caches.match(url, { cacheName: name }).catch(() => undefined);
const offline = async () => {
  const document = await peek(shell, home);
  if (!document) return;
  // Eviction, manual cache clearing and interrupted downloads must never
  // leave an old HTML pointing to missing scripts when the network is down.
  const bank = await caches.open(assets);
  const present = new Set((await bank.keys()).map(key => key.url));
  if (edition.shell.every(file => present.has(home + file))) return document;
};

async function navigate(request) {
  let timer;
  const deadline = new AbortController();
  const cutoff = setTimeout(() => deadline.abort(), 8000);
  const network = fetch(request, { cache: 'no-store', signal: deadline.signal }).catch(() => undefined);
  const timeout = new Promise(resolve => { timer = setTimeout(resolve, 2200); });
  try {
    const response = await Promise.race([network, timeout]);
    if (response && response.status < 500) return response;
    const fallback = await offline().catch(() => undefined);
    if (fallback) {
      deadline.abort();
      return fallback;
    }
    return await network || new Response('山雾未散，连网后再开此卷。', {
        status: 503, headers: { 'Content-Type': 'text/plain;charset=utf-8', 'Cache-Control': 'no-store' },
      });
  } finally {
    clearTimeout(timer);
    clearTimeout(cutoff);
  }
}

// Serialize art writes, including pruning: concurrent responses must not
// each see 79 entries and leave a gallery of hundreds. Refreshing a hit
// moves it to the end of the ordered cache. A failed put leaves stale art
// intact. Clearing the gallery also fences off every earlier in-flight fetch.
let artWrites = Promise.resolve();
let artGeneration = 0;
function keep(name, url, response, generation) {
  if (!cacheable(new URL(url).pathname, response)) return;
  if (name === assets) return caches.open(assets).then(bank => bank.put(url, response));
  artWrites = artWrites.then(async () => {
    if (generation !== artGeneration) return;
    const bank = await caches.open(art);
    await bank.put(url, response);
    const keys = await bank.keys();
    await Promise.all(keys.slice(0, Math.max(0, keys.length - 80)).map(key => bank.delete(key)));
  }).catch(() => {});
  return artWrites;
}

async function resource(request, name) {
  const generation = artGeneration;
  const hit = await peek(name, request.url);
  if (hit && name === assets) return { response: hit };
  const network = fetch(request, { credentials: 'omit', redirect: 'error' });
  if (hit) {
    return { response: hit, done: network.then(fresh => keep(name, request.url, fresh, generation)) };
  }
  const response = await network;
  return { response, done: keep(name, request.url, response.clone(), generation) };
}

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  // No cloud calls, signed URLs, partial responses or cross-origin traffic
  // pass through CacheStorage. API client + function also send no-store.
  if (url.origin !== base || request.method !== 'GET' || request.headers.has('Authorization') ||
      request.headers.has('Range') || /^\/(?:api|\.netlify)(?:\/|$)/.test(url.pathname)) return;
  if (request.mode === 'navigate') {
    if (url.pathname === '/' || url.pathname === '/index.html') {
      event.respondWith(navigate(request));
      // Only the anonymous canonical document may restore a cleared shell.
      event.waitUntil(peek(shell, home).then(hit => hit ? undefined : install()).catch(() => {}));
    }
    return;
  }
  if (url.search || request.cache === 'no-store') return;
  const name = immutable.has(url.pathname) ? assets : images.test(url.pathname) ? art : null;
  if (!name) return;
  const work = resource(request, name);
  event.respondWith(work.then(job => job.response));
  event.waitUntil(work.then(job => job.done).catch(() => {}));
});

self.addEventListener('message', event => {
  if (event.origin !== base || !event.source || event.source.type !== 'window') return;
  if (event.data?.type === 'SKIP_WAITING') event.waitUntil(self.skipWaiting());
  if (event.data?.type === 'CLEAR_ART' && event.ports[0]) {
    artGeneration++;
    const clear = artWrites.then(() => caches.delete(art));
    artWrites = clear.catch(() => {});
    event.waitUntil(clear.then(
      () => event.ports[0].postMessage(true),
      () => event.ports[0].postMessage(false),
    ));
  }
  if (event.data?.type === 'WARM_VIEW' && Array.isArray(event.data.paths)) {
    // Only displayed public art and optional hashed modules already used
    // before first control (for example the equipped companion illustration).
    const generation = artGeneration;
    const paths = event.data.paths.slice(0, 32).filter(path =>
      typeof path === 'string' && path.length < 160 && (images.test(path) || immutable.has(path)));
    event.waitUntil(Promise.all(paths.map(async path => {
      const url = base + path;
      const name = immutable.has(path) ? assets : art;
      if (await peek(name, url)) return;
      const response = await fetch(url, { cache: 'force-cache', credentials: 'omit', redirect: 'error' });
      await keep(name, url, response, generation);
    })).catch(() => {}));
  }
});
