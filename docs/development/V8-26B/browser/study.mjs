// Disposable external Chromium consumer of public Store imports, not the game HUD.
// The fixture's budget and realm are controlled; all 5 prior tower settlements, the silk UID and the natal bond are real.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:http';
const [root, fixture, out] = process.argv.slice(2);
for (const p of [root, fixture, out]) assert(path.isAbsolute(p));
assert(!fs.existsSync(out));
fs.mkdirSync(out, { recursive: true });
const req = createRequire(path.join(root, 'package.json')),
  { build } = req('esbuild'),
  pw = req(process.env.PW_PATH || 'playwright'),
  sha = (s) => createHash('sha256').update(s).digest('hex');
const entry = fileURLToPath(new URL('study.ts', import.meta.url)),
  c = await build({
    stdin: {
      contents: fs.readFileSync(entry, 'utf8').replaceAll('../../../../src/', './src/'),
      resolveDir: root,
      loader: 'ts',
    },
    platform: 'browser',
    bundle: true,
    format: 'esm',
    write: false,
    metafile: true,
    minify: true,
    absWorkingDir: root,
    define: {
      'process.env.NODE_ENV': '"production"',
      'import.meta.env.PROD': 'true',
      'import.meta.env.DEV': 'false',
      'import.meta.env.BASE_URL': '"/"',
    },
  });
const manifest = Object.keys(c.metafile.inputs).map((f) => [
    f,
    sha(fs.readFileSync(f === '<stdin>' ? entry : path.resolve(root, f.split('?')[0]))),
  ]),
  save = (p, x) => fs.writeFileSync(p, typeof x === 'string' ? x : JSON.stringify(x) + '\n');
save(out + '/sources.json', manifest);
const bytes = fs.readFileSync(fixture, 'utf8'),
  v = JSON.parse(bytes),
  key = 'wendao_changsheng_save_v1';
save(out + '/pre-study.v21.json', bytes);
assert.equal(v.relicLifetime.contract, 'old:relic_wooden_sword');
assert(v.relicLifetime.items.some((x) => x.id === 'r1' && x.source.startsWith('tower:4:')));
const labels = {
  facts: '原物、持有与装入事实',
  unknown: '试读未持有原物',
  decline: '先查看，再取消',
  quote: '查看学丝剑回锋的条件和代价',
  trial: '同敌试演，不结算',
  quota: '模拟本次存档拒写，再确认未扣款',
  pay: '确认研习并装入竹剑',
  repeat: '复核同一张票',
  rematch: '启动第五层真战并接收结算',
  unfit: '卸下所学手段',
  refit: '免费装回丝剑归路',
  iron: '另学破山铁势并换下归路',
};
const html =
  '<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><style>body{background:#f6f4e9;color:#253c36;font:16px/1.4 sans-serif;margin:14px}button{padding:10px;margin:3px}pre{white-space:pre-wrap;overflow-wrap:anywhere}output{display:none}</style><h2>观器悟法 · 隔离接入复验</h2><p>工具中的控件，不是正式游戏界面。使用实际器物与塔内战斗。</p>' +
  Object.entries(labels)
    .map(([id, l]) => '<button id="' + id + '">' + l + '</button>')
    .join('') +
  '<output></output><pre></pre><script type="module" src="/study.js"></script></html>';
const srv = createServer((q, s) => {
  if (q.method !== 'GET' || !['/', '/study.js'].includes(q.url)) {
    s.writeHead(404);
    return s.end();
  }
  const script = q.url === '/study.js';
  s.setHeader('Content-Type', script ? 'text/javascript' : 'text/html; charset=utf-8');
  s.end(script ? c.outputFiles[0].contents : html);
});
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const port = srv.address().port;
assert(port < 4100 || port > 4108);
const origin = 'http://127.0.0.1:' + port;
const br = await pw.chromium.launch({
  executablePath: process.env.CHROME,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const all = [];
try {
  for (const d of ['desktop', 'phone']) {
    const phone = d === 'phone',
      vp = phone ? { width: 390, height: 844 } : { width: 1280, height: 800 },
      dir = out + '/' + d;
    fs.mkdirSync(dir);
    const ctx = await br.newContext({
        viewport: vp,
        hasTouch: phone,
        isMobile: phone,
        locale: 'zh-CN',
        recordVideo: { dir, size: phone ? vp : { width: 800, height: 500 } },
        serviceWorkers: 'block',
        storageState: { cookies: [], origins: [{ origin, localStorage: [{ name: key, value: bytes }] }] },
      }),
      p = await ctx.newPage(),
      rec = {
        device: d,
        viewport: vp,
        chromium: br.version(),
        manifest: sha(JSON.stringify(manifest)),
        fixture: sha(bytes),
        actions: [],
        events: [],
        shots: [],
        versions: [],
        errors: [],
      };
    await p.clock.setFixedTime(v.lastSavedAt);
    await ctx.tracing.start({ screenshots: false, snapshots: false, sources: false });
    p.on('pageerror', (e) => rec.errors.push(String(e)));
    p.on('console', (e) => {
      if (e.type() === 'error') rec.errors.push(e.text());
    });
    await p.exposeBinding('__studyPointer', (_, x) => rec.events.push(x));
    await p.addInitScript(() =>
      document.addEventListener(
        'pointerdown',
        (e) => window.__studyPointer({ trusted: e.isTrusted, kind: e.pointerType, id: e.target.id }),
        true,
      ),
    );
    try {
      await p.goto(origin);
      const op = async (label, id = label) => {
        const l = p.locator('#' + id),
          n = rec.events.length;
        await l[phone ? 'tap' : 'click']();
        await p.waitForFunction((x) => document.querySelector('pre')?.dataset.done === x, id);
        const val = JSON.parse(await p.locator('output').evaluate((e) => e.value));
        assert(!val.error, val.error);
        save(dir + '/' + label + '.json', val);
        const snap = await p.evaluate((k) => localStorage.getItem(k), key);
        save(dir + '/' + label + '.v21.json', snap);
        const jpg = await p.screenshot({ path: dir + '/' + label + '.jpg', type: 'jpeg', quality: 75 });
        rec.actions.push([label, id]);
        rec.shots.push([label, sha(jpg)]);
        rec.versions.push([label, sha(snap)]);
        assert(
          rec.events.slice(n).some((e) => e.trusted && e.id === id && e.kind === (phone ? 'touch' : 'mouse')),
        );
        return val;
      };
      const a = await op('00-initial', 'facts'),
        bad = await op('01-not-owned', 'unknown'),
        no = await op('02-declined', 'decline'),
        q = await op('03-quote', 'quote');
      assert(
        q.ok &&
          q.unchanged &&
          bad.unchanged &&
          !bad.response.ok &&
          no.cancelled &&
          !no.refused.ok &&
          no.unchanged,
      );
      const t = await op('04-unpaid-trial', 'trial');
      assert(
        t.ok &&
          t.readOnly &&
          !t.unpaid.ok &&
          t.unpaid.reason === 'not-confirmed' &&
          t.before.record &&
          t.after.record,
      );
      const refusal = await op('04a-disk-refused', 'quota');
      assert(
        refusal.attempts.length &&
          refusal.unchanged &&
          !refusal.rejected.ok &&
          refusal.receipt === null &&
          refusal.after.ready === 'unavailable',
      );
      assert.equal(refusal.after.stones, refusal.before.stones);
      assert.equal(refusal.after.ess, refusal.before.ess);
      assert.deepEqual(refusal.after.study.learned, []);
      await p.reload();
      const recovered = await op('04b-disk-recovered', 'facts');
      assert.equal(recovered.ready, 'ready');
      assert.deepEqual(recovered.study.learned, []);
      const renewed = await op('04c-requote', 'quote'),
        retried = await op('04d-retrial', 'trial');
      assert(renewed.ok && renewed.unchanged && retried.readOnly);
      assert.deepEqual(retried.after.record, t.after.record);
      const paid = await op('05-learn', 'pay'),
        re = await op('06-repeat', 'repeat');
      assert(paid.response.ok && !paid.response.duplicate && re.res.ok && re.res.duplicate && re.unchanged);
      assert.deepEqual([paid.before.stones - paid.after.stones, paid.before.ess - paid.after.ess], [48, 4]);
      assert(paid.debit && paid.after.reforged.key === 'silk-recall');
      assert.deepEqual(a.objects, paid.after.objects);
      const hit = await op('07-real-fifth', 'rematch');
      assert.equal(hit.detail?.source, 'accepted-turn-replay');
      assert.deepEqual(hit.detail.view, t.after.record);
      assert.deepEqual(hit.kernel, t.after.result);
      assert(!t.before.record.traces.some((x) => x.why === 'recall-to-moving-grip'));
      assert(t.after.record.traces.some((x) => x.why === 'recall-to-moving-grip' && x.objectId === a.slot));
      assert(hit.ok && hit.comparison === 'matched' && hit.after.bouts === hit.before.bouts + 1);
      assert.equal(
        hit.after.objects.find((x) => x[0] === a.slot)[3] -
          hit.before.objects.find((x) => x[0] === a.slot)[3],
        1,
      );
      await p.reload();
      const rr = await op('08-reloaded', 'facts');
      assert.deepEqual(rr.reforged, hit.after.reforged);
      assert.equal(rr.stones, hit.after.stones);
      assert.deepEqual(rr.objects, hit.after.objects);
      const un = await op('09-unfit', 'unfit');
      assert(un.response.ok);
      assert.notDeepEqual(un.before.reforged, un.after.reforged);
      assert.deepEqual(un.after.objects, un.before.objects);
      await p.reload();
      const end = await op('10-reloaded-unfit', 'facts');
      assert.deepEqual(end.reforged, un.after.reforged);
      assert.equal(end.study.learned.length, 1);
      const back = await op('11-free-refit', 'refit');
      assert(back.response.ok && back.after.reforged.key === 'silk-recall');
      assert.deepEqual(back.debit.changes, []);
      const swap = await op('12-second-hand', 'iron');
      assert(swap.response.ok && swap.after.reforged.key === 'iron-set');
      assert.equal(swap.after.study.learned.length, 2);
      assert.deepEqual(swap.before.objects, swap.after.objects);
      const final = await op('13-return-to-recall', 'refit');
      assert.equal(final.after.study.learned.length, 2);
      assert.equal(final.after.reforged.key, 'silk-recall');
      assert.deepEqual(final.debit.changes, []);
      await p.reload();
      const last = await op('14-both-lessons-reloaded', 'facts');
      assert.deepEqual(last.study, final.after.study);
      assert(!rec.errors.length, JSON.stringify(rec.errors));
      rec.ok = true;
    } catch (e) {
      rec.ok = false;
      rec.problem = String(e.stack);
      console.error(d, rec.problem);
    } finally {
      await ctx.tracing.stop({ path: dir + '/trace.zip' });
      const video = p.video();
      await ctx.close();
      await video.saveAs(dir + '/continuous.webm');
      await video.delete();
      save(dir + '/session.json', rec);
      all.push(rec);
      console.log(d, rec.ok, rec.actions.length);
    }
  }
} finally {
  await br.close();
  await new Promise((r) => srv.close(r));
  save(out + '/summary.json', all);
}
assert(all.length === 2 && all.every((a) => a.ok), 'study browser controls failed');
