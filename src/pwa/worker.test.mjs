import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';

const read = file => readFileSync(new URL('../../public/' + file, import.meta.url));
const base = 'https://mountain.test';
const entry = 'assets/main-a3.js';
const edition = { entry, revision: 'a'.repeat(24), shell: [entry], assets: [entry, 'assets/extra-d1.js'] };
const bank = 'wendao:ink:v1:' + edition.revision + ':';
const response = (body, type, headers = {}) => new Response(body, { headers: { 'Content-Type': type, ...headers } });
const page = () => response('<script src="/' + entry + '"></script>', 'text/html');
const script = () => response('committed', 'text/javascript');
const image = name => response(name, 'image/webp');

// Dispatch the production worker itself. Only the host APIs are synthetic.
function fixture() {
  const listeners = new Map();
  const stores = new Map();
  const caches = {
    keys: async () => [...stores.keys()],
    delete: async name => stores.delete(name),
    match: async (url, { cacheName }) => stores.get(cacheName)?.get(url)?.clone(),
    open: async name => {
      if (!stores.has(name)) stores.set(name, new Map());
      const data = stores.get(name);
      return {
        keys: async () => [...data.keys()].map(url => ({ url })),
        delete: async key => data.delete(key.url || key),
        put: async (url, value) => {
          data.delete(url);
          data.set(url, value.clone());
        },
      };
    },
  };
  const fetch = vi.fn(async target => (target.url || target) === base + '/' ? page() : script());
  const self = {
    location: { origin: base },
    addEventListener: (type, cb) => listeners.set(type, cb),
    skipWaiting: vi.fn(), clients: { claim: vi.fn() },
  };
  const worker = read('sw.js').toString().replace('/* @ink-edition */ null', JSON.stringify(edition));
  runInNewContext(worker, { self, caches, fetch, URL, Response, AbortController, setTimeout, clearTimeout });
  function dispatch(type, payload = {}) {
    const jobs = [];
    let reply;
    listeners.get(type)({
      waitUntil: job => jobs.push(job), respondWith: value => { reply = value; },
      origin: base, source: { type: 'window' }, ports: [], ...payload,
    });
    return { reply, done: Promise.all(jobs) };
  }
  const request = (path, options = {}) => dispatch('fetch', {
    request: { url: base + path, method: 'GET', headers: new Headers(), ...options },
  });
  return { caches, stores, fetch, self, dispatch, request };
}

describe('仙山离线画卷', () => {
  it('普通、裁圆和主屏图标均有真尺寸的 PNG', () => {
    const manifest = JSON.parse(read('manifest.webmanifest').toString());
    expect(manifest).toMatchObject({ name: '问鼎长生录', display: 'standalone', scope: '/', start_url: '/' });
    for (const purpose of ['any', 'maskable']) {
      for (const size of [192, 512]) {
        const icon = manifest.icons.find(item => item.purpose === purpose && item.sizes === size + 'x' + size);
        const png = read(icon.src.slice(1));
        expect(png.readUInt32BE(0)).toBe(0x89504e47);
        expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([size, size]);
      }
    }
    expect(read('icons/apple-touch-icon.png').readUInt32BE(16)).toBe(180);
  });

  it('拒绝错版文档或缺失脚本，不盖掉旧壳', async () => {
    const f = fixture();
    f.fetch.mockResolvedValueOnce(response('wrong build', 'text/html'));
    await expect(f.dispatch('install').done).rejects.toThrow(/different entries/);
    f.fetch.mockResolvedValueOnce(page()).mockResolvedValueOnce(page());
    await expect(f.dispatch('install').done).rejects.toThrow(/boot asset/);
    expect(f.stores.has(bank + 'shell')).toBe(false);
  });

  it('仅显式同源窗口可同意换版，只清本游戏旧版缓存', async () => {
    const f = fixture();
    const data = { type: 'SKIP_WAITING' };
    await f.dispatch('install').done;
    f.dispatch('message', { data, origin: 'https://unrelated.test' });
    f.dispatch('message', { data, source: { type: 'worker' } });
    expect(f.self.skipWaiting).not.toHaveBeenCalled();
    f.dispatch('message', { data });
    expect(f.self.skipWaiting).toHaveBeenCalledOnce();
    const obsolete = 'wendao:ink:v1:' + 'c'.repeat(24) + ':assets';
    await f.caches.open(obsolete);
    await f.caches.open('unrelated');
    await f.dispatch('activate').done;
    expect(await f.caches.keys()).toEqual([bank + 'assets', bank + 'shell', 'unrelated']);
  });

  it('文档联网优先，断网和服务故障可退至完整旧壳，缺块绝不回放', async () => {
    const f = fixture();
    await f.dispatch('install').done;
    const visit = () => f.request('/?ignored=1', { mode: 'navigate' }).reply;
    f.fetch.mockResolvedValueOnce(response('latest', 'text/html'));
    expect(await (await visit()).text()).toBe('latest');
    f.fetch.mockResolvedValueOnce(new Response('denied', { status: 403 }));
    expect((await visit()).status).toBe(403);
    f.fetch.mockResolvedValueOnce(new Response('unavailable', { status: 503 }));
    expect(await (await visit()).text()).toContain(entry);
    f.fetch.mockRejectedValue(new Error('offline'));
    expect(await (await visit()).text()).toContain(entry);
    f.stores.get(bank + 'assets').clear();
    expect((await visit()).status).toBe(503);
  });

  it('已知哈希命中零回源；云阁、私有、跨域、范围及非静态流量不接管', async () => {
    const f = fixture();
    await f.dispatch('install').done;
    f.fetch.mockClear();
    expect(await (await f.request('/' + entry).reply).text()).toBe('committed');
    for (const path of ['/api/cloud-save', '/.netlify/functions/echo', '/assets/never.js',
      '/art/moon.webp?key=hidden', '/art/records.json']) expect(f.request(path).reply).toBeUndefined();
    for (const options of [{ headers: new Headers({ Authorization: 'secret' }) },
      { headers: new Headers({ Range: 'bytes=0-4' }) }, { method: 'PUT' }, { cache: 'no-store' },
      { url: 'https://unrelated.test/art/moon.webp' }]) {
      expect(f.request('/art/moon.webp', options).reply).toBeUndefined();
    }
    expect(f.fetch).not.toHaveBeenCalled();
  });

  it('拒存私有响应、错型页和按身份变化的内容', async () => {
    const f = fixture();
    for (const value of [response('secret', 'image/png', { 'Cache-Control': 'private' }),
      response('secret', 'image/png', { Vary: 'Accept-Encoding, Cookie' }),
      response('secret', 'image/png', { 'Cache-Control': 'no-store' }), page()]) {
      f.fetch.mockResolvedValueOnce(value);
      await f.request('/art/test.png').done;
    }
    expect(f.stores.size).toBe(0);
  });

  it('水墨图先返旧图再换新图；并发刷新后只留最近八十张', async () => {
    const f = fixture();
    f.fetch.mockResolvedValueOnce(image('old')).mockResolvedValueOnce(image('new'));
    const url = '/art/peak.webp';
    await f.request(url).done;
    const hit = f.request(url);
    expect(await (await hit.reply).text()).toBe('old');
    await hit.done;
    expect(await f.stores.get(bank + 'art').get(base + url).text()).toBe('new');
    f.fetch.mockImplementation(async () => image('ink'));
    await Promise.all(Array.from({ length: 96 }, (_, i) => f.request('/art/' + i + '.webp').done));
    expect(f.stores.get(bank + 'art').size).toBe(80);
    expect(f.stores.get(bank + 'art').has(base + url)).toBe(false);
  });

  it('清理画卷后，迟到的旧图不会回填；开卷依赖仍可用', async () => {
    const f = fixture();
    await f.dispatch('install').done;
    const slow = Promise.withResolvers();
    f.fetch.mockReturnValueOnce(slow.promise);
    const pending = f.request('/art/pine.webp');
    const port = { postMessage: vi.fn() };
    await f.dispatch('message', { data: { type: 'CLEAR_ART' }, ports: [port] }).done;
    slow.resolve(image('late'));
    await pending.done;
    expect(port.postMessage).toHaveBeenCalledWith(true);
    expect(await f.caches.keys()).toEqual([bank + 'assets', bank + 'shell']);
  });
});
