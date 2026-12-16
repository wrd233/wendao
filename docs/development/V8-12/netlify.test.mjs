import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { afterEach, expect, it, vi } from 'vitest';
import cloudSave, { config } from '../../../netlify/functions/cloud-save.mts';
import { localCloud } from '../../../src/cloud/local.mjs';
import { MAX_CLOUD_BYTES } from '../../../src/cloud/protocol.ts';

const proof = 'b'.repeat(64);
const key = createHash('sha256').update(proof).digest('hex');
const headers = { 'x-seal-key': key, 'x-seal-proof': proof, 'content-type': 'application/json' };
const summary = { realmName: '炼气', lifeNumber: 1, bestWave: 3, deviceLabel: '山中', hasMeridianJournal: true };
const upload = { summary, iv: btoa('i'.repeat(12)), ciphertext: btoa('c'.repeat(40)), expectedRev: 0 };

afterEach(() => vi.unstubAllGlobals());

it('生产适配器通过真实 SDK 发送强一致读取与条件写；只替换末端网络，不连接云服务', async () => {
  expect(config.path).toBe('/api/cloud-save');
  expect(config.rateLimit.aggregateBy).toContain('ip');
  const published = { context: 'production', published: true, id: 'prod' };
  const preview = { context: 'deploy-preview', published: false, id: 'test' };
  const call = (deploy, body) => cloudSave(new Request('https://site.invalid' + config.path, {
    method: body ? 'PUT' : 'GET', headers, body: JSON.stringify(body),
  }), { ip: 'test', deploy });

  const paths = new Set();
  const writes = [];
  const entries = new Map();
  let race = false;
  vi.stubGlobal('netlifyBlobsContext', btoa(JSON.stringify({
    siteID: 'fixture', token: 'test', edgeURL: 'https://eventual.invalid',
    uncachedEdgeURL: 'https://strong.invalid',
  })));
  vi.stubGlobal('fetch', async (input, init) => {
    const url = String(input);
    paths.add(url);
    const stored = entries.get(url);
    if (init.method.toUpperCase() === 'GET') {
      return stored ? new Response(stored.raw, { headers: { etag: stored.etag } }) : new Response(null, { status: 404 });
    }
    const h = new Headers(init.headers);
    writes.push([h.get('if-none-match'), h.get('if-match')]);
    const parsed = JSON.parse(init.body);
    if (race) {
      // A different instance completed the same revision before this call.
      parsed.summary.deviceLabel = '雪夜';
      entries.set(url, { etag: '"winner"', raw: JSON.stringify(parsed) });
      return new Response(null, { status: 412 });
    }
    const etag = '"revision-' + parsed.rev + '"';
    entries.set(url, { raw: init.body, etag });
    return new Response(null, { headers: { etag } });
  });

  expect((await call(published, upload)).status).toBe(200);
  expect((await call(preview)).status).toBe(404);
  expect((await call(published, { ...upload, expectedRev: 1 })).status).toBe(200);
  race = true;
  const miss = await call(published, { ...upload, expectedRev: 2 });
  expect(miss.status).toBe(409);
  expect(await miss.json()).toMatchObject({ rev: 3, summary: { deviceLabel: '雪夜' } });
  expect(writes).toEqual([['*', null], [null, '"revision-1"'], [null, '"revision-2"']]);
  expect([...paths].every(path => path.startsWith('https://strong.invalid/') && !path.includes(proof))).toBe(true);
  expect([...paths].some(path => path.includes('wendao-preview-test'))).toBe(true);
  expect(entries.size).toBe(1);
  const raw = [...entries.values()][0].raw;
  expect(Object.keys(JSON.parse(raw)).sort()).toEqual(['ciphertext', 'iv', 'rev', 'summary', 'updatedAt']);
  expect(raw).not.toContain(proof);
});

it('同一套本地预览适配器在回环 HTTP 上拒绝超长分段正文，随后仍可正常查卷与冲突重试', async () => {
  const plugin = localCloud();
  expect(plugin.configurePreviewServer).toBe(plugin.configureServer);
  const server = createServer();
  plugin.configurePreviewServer({ middlewares: { use: middleware => server.on('request', middleware) } });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const endpoint = 'http://127.0.0.1:' + server.address().port + '/api/cloud-save';
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(MAX_CLOUD_BYTES));
        controller.enqueue(new Uint8Array(1));
        controller.close();
      },
    });
    const huge = await fetch(endpoint, { method: 'PUT', headers, body: stream, duplex: 'half' });
    expect(huge.status).toBe(413);
    const put = () => fetch(endpoint, { method: 'PUT', headers, body: JSON.stringify(upload) });
    const [a, b] = await Promise.all([put(), put()]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
    expect(await a.json()).toEqual(await b.json());
    const current = await fetch(endpoint, { headers });
    expect(await current.json()).toMatchObject({ rev: 1, summary });
    const check = await fetch(endpoint, { method: 'HEAD', headers });
    expect(check.headers.get('x-cloud-rev')).toBe('1');
  } finally {
    server.closeAllConnections();
    server.close();
    await once(server, 'close');
  }
});
it('本机云阁核对连接来源与主机，不采信转发地址', async () => {
  let handle;
  localCloud().configureServer({ middlewares: { use: fn => { handle = fn; } } });
  for (const [host, remoteAddress, expected] of [
    ['127.0.0.1:5173', '127.0.0.1', 404],
    ['localhost:4173', '::ffff:127.0.0.1', 404],
    ['[::1]:4173', '::1', 404],
    ['[::ffff:7f00:1]', '::ffff:7f00:1', 404],
    ['127.0.0.1:5173', '192.0.2.1', 403],
    ['localhost.example.invalid', '127.0.0.1', 403],
    ['127.0.0.1:65536', '::1', 403],
    ['site.invalid', '127.0.0.1', 403],
  ]) {
    const response = { writeHead: vi.fn(), end: vi.fn() };
    await handle({
      url: '/api/cloud-save', method: 'GET', headers: { ...headers, host, 'x-forwarded-for': '127.0.0.1' },
      socket: { remoteAddress }, resume() {},
    }, response);
    expect(response.writeHead).toHaveBeenCalledWith(expected, expect.objectContaining({ 'cache-control': expect.stringContaining('no-store') }));
  }
});
