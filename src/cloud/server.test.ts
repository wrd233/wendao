import { describe, expect, it } from 'vitest';
import { isCloudHead, isCloudRecord, MAX_CLOUD_BYTES } from './protocol';
import { cloudHandler, memoryCloudStore, type CloudStore } from './server';

const url = 'https://example.invalid/api/cloud-save';
const proof = 'a'.repeat(64);
const key = 'ffe054fe7ae0cb6dc65c3af9b61d5209f439851db43d0ba5997337df154668eb';
const headers = { 'x-seal-key': key, 'x-seal-proof': proof, 'content-type': 'application/json' };
const summary = { realmName: '炼气', lifeNumber: 1, bestWave: 3, deviceLabel: '山中', hasMeridianJournal: true };
const payload = { summary, iv: btoa('i'.repeat(12)), ciphertext: btoa('c'.repeat(40)) };
const upload = { ...payload, expectedRev: 0 };

function request(method = 'GET', content?: unknown, extra = {}, endpoint = url) {
  return new Request(endpoint, {
    method, headers: { ...headers, ...extra },
    body: typeof content === 'string' ? content : JSON.stringify(content),
  });
}

function setup(store: CloudStore = memoryCloudStore()) {
  let now = 1_790_000_000_000;
  const handler = cloudHandler(undefined, () => now);
  return {
    run: (r: Request, ip = 'test') => handler(r, ip, () => store),
    advance: () => { now += 60_000; },
  };
}

describe('云阁传输与有条件落卷', () => {
  it('只存最小公开摘要和密文；无卷、查询、存卷与只读查验均不缓存', async () => {
    const { run } = setup();
    const empty = await run(request());
    expect(empty.status).toBe(404);
    expect(await empty.json()).toEqual({ error: 'not-found' });
    const write = await run(request('PUT', upload));
    expect(write.status).toBe(200);
    const receipt = await write.json();
    expect(isCloudHead(receipt)).toBe(true);
    expect(receipt).toEqual({ rev: 1, updatedAt: 1_790_000_000_000, summary });
    const check = await run(request('HEAD'));
    expect(check.status).toBe(200);
    expect(check.headers.get('x-cloud-rev')).toBe('1');
    expect(await check.text()).toBe('');
    const read = await run(request());
    for (const response of [empty, write, check, read]) {
      expect(response.headers.get('cache-control')).toContain('no-store');
      expect(response.headers.has('access-control-allow-origin')).toBe(false);
    }
    const result = await read.json();
    expect(isCloudRecord(result)).toBe(true);
    expect(result).toEqual({ ...payload, ...receipt });
  });

  it('陈旧、未来与重复提交均不落卷；显式选用当前版本才允许替换', async () => {
    const { run } = setup();
    const put = (expectedRev: number) => run(request('PUT', { ...upload, expectedRev }));
    expect((await put(9)).status).toBe(409);
    expect((await put(0)).status).toBe(200);
    expect((await put(1)).status).toBe(200);
    for (const rev of [0, 1, 3]) {
      const stale = await put(rev);
      expect(stale.status).toBe(409);
      expect(await stale.json()).toEqual({ rev: 2, summary, updatedAt: 1_790_000_000_000 });
    }
    expect((await put(2)).status).toBe(200);
    expect((await run(request('HEAD'))).headers.get('x-cloud-rev')).toBe('3');
  });

  it('两次读取从同一版开始，真实比对写入只能有一人成功', async () => {
    const store = memoryCloudStore();
    for (const expectedRev of [0, 1]) {
      let release = () => {};
      const barrier = new Promise<void>(resolve => { release = resolve; });
      let reads = 0;
      const { run } = setup({
        ...store,
        async read(k) {
          const current = await store.read(k);
          if (++reads === 2) release();
          await barrier;
          return current;
        },
      });
      const requests = ['甲', '乙'].map(deviceLabel => run(request('PUT', {
        ...upload, expectedRev, summary: { ...summary, deviceLabel },
      })));
      const responses = await Promise.all(requests);
      expect(responses.map(r => r.status).sort()).toEqual([200, 409]);
      const receipts = await Promise.all(responses.map(r => r.json()));
      expect(receipts[0]).toEqual(receipts[1]);
      expect(await (await run(request())).json()).toMatchObject({ ...receipts[0], rev: expectedRev + 1 });
    }
  });

  it('公开定位值本身无读写权；拒绝异源、地址带印和错误凭据', async () => {
    const { run } = setup();
    for (const method of ['GET', 'HEAD', 'PUT']) {
      const body = method === 'PUT' ? upload : undefined;
      expect((await run(request(method, body, { 'x-seal-key': 'x' }))).status).toBe(400);
      expect((await run(request(method, body, { 'x-seal-proof': key }))).status).toBe(403);
      expect((await run(request(method, body, { 'x-seal-proof': '' }))).status).toBe(403);
      expect((await run(request(method, body, { origin: 'https://elsewhere.invalid' }))).status).toBe(403);
    }
    expect((await run(request('GET', undefined, {}, url + '?key=forbidden'))).status).toBe(400);
    expect((await run(request('POST'))).status).toBe(405);
    expect((await run(request())).status).toBe(404);
  });

  it('限字节而非字数；拒绝伪造长度、密文、摘要、额外字段与错误编码格式', async () => {
    const { run } = setup();
    expect((await run(request('PUT', upload, { 'content-length': String(MAX_CLOUD_BYTES + 1) }))).status).toBe(413);
    expect((await run(request('PUT', '云'.repeat(MAX_CLOUD_BYTES / 2), { 'content-length': '1' }))).status).toBe(413);
    expect((await run(request('PUT', upload, { 'content-type': 'text/plain' }))).status).toBe(415);
    for (const body of [
      JSON.stringify(upload).replace('"expectedRev":0', '"expectedRev":1e-500'),
      JSON.stringify(upload).replace('"expectedRev":0', '"expectedRev":1.0000000000000001'),
      JSON.stringify(upload).replace('{', '{"expectedRev":3,'),
      JSON.stringify(upload).replace('{', '{"\\u0065xpectedRev":2,'),
      '{', { ...upload, expectedRev: -1 }, { ...upload, expectedRev: 0.5 },
      { ...upload, iv: 'short' }, { ...upload, ciphertext: btoa('c'.repeat(16)) },
      { ...upload, ciphertext: ' '.repeat(64) }, { ...upload, forbidden: 1 },
      { ...upload, summary: { ...summary, lifeNumber: Number.MAX_SAFE_INTEGER + 1 } },
      { ...upload, summary: { ...summary, deviceLabel: '山\u202e卷' } },
      { ...upload, summary: { ...summary, bestWave: false } },
      { ...upload, summary: { ...summary, extra: '不入云' } },
    ]) expect((await run(request('PUT', body))).status).toBe(400);
    expect((await run(request())).status).toBe(404);
    const label = '卷:"expectedRev":1e-500';
    expect((await run(request('PUT', { ...upload, summary: { ...summary, deviceLabel: label } }))).status).toBe(200);
  });

  it('印与来源两种预算分开计数，失败请求也占来源预算，时间到可继续', async () => {
    const { run, advance } = setup();
    const invalid = () => run(request('GET', undefined, { 'x-seal-key': 'x' }));
    for (let n = 0; n < 60; n++) expect((await invalid()).status).toBe(400);
    expect((await invalid()).status).toBe(429);
    for (let n = 0; n < 24; n++) expect((await run(request(), String(n))).status).toBe(404);
    const limited = await run(request(), 'another');
    expect(limited.status).toBe(429);
    expect(limited.headers.get('retry-after')).toBe('60');
    advance();
    expect((await run(request('PUT', upload))).status).toBe(200);
  });

  it('云端损卷与底层故障都不能改写在库内容或泄漏细节', async () => {
    for (const read of [
      async () => ({ etag: 'bad', data: {} }),
      async () => { throw new Error('private data'); },
    ]) {
      let written = false;
      const { run } = setup({ read, async write() { written = true; return true; } });
      const result = await run(request('PUT', upload));
      expect(result.status).toBe(503);
      expect(await result.json()).toEqual({ error: 'unavailable' });
      expect(written).toBe(false);
    }
  });
});
