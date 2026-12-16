// Run against an isolated loopback preview only. Never targets a live account.
import assert from 'node:assert/strict';
import { deriveSeal, encryptSave, decryptSave, SEAL_WORDS, generateSeal } from '../../../src/cloud/seal.ts';
import { MAX_CLOUD_BYTES, isCloudHead, isCloudRecord } from '../../../src/cloud/protocol.ts';

if (process.argv.length !== 3) throw new Error('Usage: node docs/development/V8-12/verify-cloud-http.mjs http://127.0.0.1:PORT');
const local = new URL(process.argv[2]);
assert.equal(local.protocol, 'http:');
assert.equal(local.hostname, '127.0.0.1');
assert.equal(local.pathname, '/');
assert.ok(local.port && !local.username && !local.password);
const endpoint = new URL('/api/cloud-save', local);
const keys = await deriveSeal(generateSeal());
const headers = { 'x-seal-key': keys.sealKey, 'x-seal-proof': keys.proof, 'Content-Type': 'application/json' };
const summary = { realmName: '炼气', lifeNumber: 1, bestWave: 2, deviceLabel: '合成试卷', hasMeridianJournal: false };
const payload = await encryptSave(keys, 1, summary, '独立同步校验，不含玩家存档。');
const body = JSON.stringify({ expectedRev: 0, ...payload });
async function speak(method, params = {}) {
  const response = await fetch(endpoint, { method, headers, redirect: 'error', signal: AbortSignal.timeout(15000), ...params });
  assert.match(response.headers.get('Cache-Control') ?? '', /no-store/i);
  return response;
}
const missing = await speak('HEAD');
assert.equal(missing.status, 404);
assert.equal(await missing.text(), '');
const forged = await speak('PUT', { headers: { ...headers, 'x-seal-proof': '' }, body });
assert.equal(forged.status, 403);
const oversized = await speak('PUT', { body: ' '.repeat(MAX_CLOUD_BYTES + 1) });
assert.equal(oversized.status, 413);
const parallel = await Promise.all([speak('PUT', { body }), speak('PUT', { body })]);
const statuses = parallel.map(r => r.status).sort();
assert.deepEqual(statuses, [200, 409]);
for (const reply of parallel) {
  const result = await reply.json();
  assert.ok(isCloudHead(result));
  assert.equal(result.rev, 1);
  assert.deepEqual(result.summary, summary);
}
const available = await speak('HEAD');
assert.equal(available.status, 200);
assert.equal(available.headers.get('X-Cloud-Rev'), '1');
assert.equal(await available.text(), '');
const found = await speak('GET');
assert.equal(found.status, 200);
const saved = await found.json();
assert.ok(isCloudRecord(saved));
assert.equal(saved.rev, 1);
assert.equal(await decryptSave(keys, saved), '独立同步校验，不含玩家存档。');
await assert.rejects(decryptSave(keys, { ...saved, summary: { ...summary, bestWave: 99 } }));
console.log(JSON.stringify({
  contract: 'cloud-http-v1', target: 'isolated-loopback', firstRead: missing.status,
  proofRequired: forged.status, byteLimit: oversized.status, parallelWriters: statuses,
  afterWriteHead: available.status, recordedRev: saved.rev, tamperRejected: true,
  words: SEAL_WORDS.length, entropyBits: 4 * Math.log2(SEAL_WORDS.length),
}, null, 2));
