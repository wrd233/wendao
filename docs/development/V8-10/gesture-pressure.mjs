// Extra component-level touch test; the production route is covered separately.
// No profile, localStorage, game save or server. Each end-turn probe opens
// the real fifth puzzle anew. Also check auxiliary rank-seven actions.
// Only trusted Chromium inputs can play a card or resolve the follow-up.
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
const root = resolve(process.env.V8_SOURCE || '.');
const require = createRequire(join(root, 'package.json'));
const pw = process.env.PW_PATH || 'playwright';
const dir = await mkdtemp(join(tmpdir(), 'sword-gesture-'));
const assets = join(process.env.V8_DIST || join(root, 'dist'), 'assets');
const cssFile = (await readdir(assets)).find(name => /^mount-[\w-]+\.css$/.test(name));
assert(cssFile, 'Build the game before probing the gesture.');
const source = `
  import { useState } from 'react';
  import { createRoot } from 'react-dom/client';
  import { BattleStage } from './src/components/swordDeck/BattleStage';
  import { SceneUiContext } from './src/components/layout/SceneUi';
  import { createBattle, createTrial, stepBattle } from './src/engine/swordDeck';
  const root = createRoot(document.getElementById('root'));
  let serial = 0;
  function Trial({ kind }) {
    const [b, update] = useState(() => kind === 'end' ? createTrial(5) : createBattle({
      mode: 'exam', seed: 42, playerRank: 7, enemyRank: 6, lockId: 'guard', soul: true,
      form: 'flying_sword', secondary: 'heavy_melee', potions: ['heal','guard'],
    }));
    return <SceneUiContext.Provider value={{}}>
      <BattleStage battle={b} onExit={() => {}} onAction={a => {
        window.sample.actions.push(a.type);
        update(stepBattle(b, a));
      }} />
    </SceneUiContext.Provider>;
  }
  for (const kind of ['pointerdown', 'pointerup', 'pointercancel', 'click']) {
    document.addEventListener(kind, e => {
      if (!e.isTrusted) return;
      const target = e.target.closest('button');
      const follow = target?.dataset.swordAction === window.sample.kind;
      if (follow) window.sample.events.push(kind);
      if (kind === 'pointerup' && !follow) window.sample.swipeEnd = performance.now();
      if (kind === 'pointerdown' && follow)
        window.sample.gap = performance.now() - window.sample.swipeEnd;
    }, true);
  }
  window.fresh = (kind = 'end') => {
    window.sample = { kind, actions: [], events: [] };
    root.render(<Trial key={serial++} kind={kind}/>);
  };
  window.fresh();
`;
const { outputFiles } = await require('esbuild').build({
  stdin: { contents: source, loader: 'tsx', resolveDir: root },
  bundle: true, external: ['/art/*'], jsx: 'automatic', write: false, outdir: dir, minify: true,
  define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env.DEV': 'false' },
});
const browser = await require(pw).chromium.launch({ executablePath: process.env.CHROME || undefined });
const report = { chromium: browser.version(), playwright: require(pw + '/package.json').version,
  fixture: 'trial-5', viewport: [390, 844], samples: 0, acceptedOnce: 0, endWithoutClick: 0,
  endPointerUps: 0, failures: [], errors: [] };
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'zh-CN' });
  page.on('pageerror', e => report.errors.push(e.message));
  await page.route('**/*', route => {
    const path = new URL(route.request().url()).pathname;
    return /^\/art\/(portraits|exploration)\/[a-z-]+\.webp$/.test(path)
      ? route.fulfill({ path: join(root, 'public', path), contentType: 'image/webp' }) : route.abort();
  });
  await page.setContent('<html lang="zh-CN"><head><base href="https://stage.invalid/">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1"></head>' +
    '<body><div id="root" style="height:100dvh"></div></body></html>');
  await page.addStyleTag({ content: await readFile(join(assets, cssFile), 'utf8') +
    outputFiles.find(f => f.path.endsWith('.css')).text });
  await page.addScriptTag({ content: outputFiles.find(f => f.path.endsWith('.js')).text });
  const guard = page.locator('[data-card-id=guard]').first();
  const end = page.locator('[data-sword-action=end]');
  await guard.waitFor({ timeout: 3000 });
  const center = async el => {
    const box = await el.boundingBox();
    assert(box && box.width >= 44 && box.height >= 44);
    return { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) };
  };
  const button = await center(end);
  const session = await page.context().newCDPSession(page);
  const touch = (type, position) => session.send('Input.dispatchTouchEvent', { type, touchPoints: position ? [position] : [] });
  const fresh = (kind = 'end') => page.evaluate(follow => {
    window.fresh(follow);
    return new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done())));
  }, kind);
  const read = () => page.evaluate(() => new Promise(done => requestAnimationFrame(() => done({
    ...window.sample, turn: Number(document.querySelector('[data-turn]').dataset.turn),
  }))));
  const gaps = [];
  report.auxiliary = {};
  for (const kind of ['end', 'soul', 'switch', 'domain']) {
    await fresh(kind);
    const card = await center(guard), target = await center(page.locator('[data-sword-action=' + kind + ']'));
    const results = { samples: 0, acceptedOnce: 0, pointerUps: 0, noClick: 0 };
    for (let n = 0; n < (kind === 'end' ? 60 : 12); n++) {
      await fresh(kind);
      await touch('touchStart', card);
      for (const lift of [21, 48, 96]) await touch('touchMove', { ...card, y: card.y - lift });
      await touch('touchEnd');
      // Intentionally no wait, re-locate, retry or call into game code.
      await touch('touchStart', target);
      await touch('touchEnd');
      const sample = await read();
      results.samples++;
      if (sample.events.includes('pointerup')) results.pointerUps++;
      if (!sample.events.includes('click')) results.noClick++;
      if (Number.isFinite(sample.gap)) gaps.push(sample.gap);
      if (sample.actions.join(',') === 'play,' + kind && sample.turn === (kind === 'end' ? 2 : 1)) results.acceptedOnce++;
      else report.failures.push({ index: n, ...sample });
    }
    if (kind === 'end') {
      report.samples = results.samples;
      report.acceptedOnce = results.acceptedOnce;
      report.endPointerUps = results.pointerUps;
      report.endWithoutClick = results.noClick;
    } else report.auxiliary[kind] = results;
  }
  report.gapMs = { min: +Math.min(...gaps).toFixed(2), max: +Math.max(...gaps).toFixed(2) };
  await fresh();
  await touch('touchStart', button);
  await touch('touchCancel');
  report.cancel = (await read()).actions;
  await fresh();
  await touch('touchStart', button);
  await touch('touchMove', { ...button, x: button.x - 100 });
  await touch('touchEnd');
  report.dragAway = (await read()).actions;
  await fresh();
  await end.press('Enter');
  report.keyboard = (await read()).actions;
  await fresh();
  await end.click();
  report.mouse = (await read()).actions;
} finally { await browser.close(); }
const json = JSON.stringify(report, null, 2) + '\n';
await writeFile(join(dir, 'gesture-pressure.json'), json);
console.log(json, 'Evidence:', dir);
assert.deepEqual(report.errors, []);
assert.equal(report.endPointerUps, report.samples);
assert.equal(report.acceptedOnce, report.samples);
for (const result of Object.values(report.auxiliary)) {
  assert.equal(result.pointerUps, result.samples);
  assert.equal(result.acceptedOnce, result.samples);
}
assert.deepEqual(report.cancel, []);
assert.deepEqual(report.dragAway, []);
assert.deepEqual(report.keyboard, ['end']);
assert.deepEqual(report.mouse, ['end']);
