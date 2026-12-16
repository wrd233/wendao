// Supplemental component stress test, not an earned game save or the full-route check.
// Run after npm run build. Use the same external PW_PATH and CHROME as browser.mjs.
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const pw = process.env.PW_PATH || 'playwright';
const dir = await mkdtemp(join(tmpdir(), 'v8-09a-hand-'));
const assets = join(process.env.V8_DIST || 'dist', 'assets');
const common = (await readdir(assets)).filter(name => /^mount-[\w-]+\.css$/.test(name));
assert.equal(common.length, 1, 'Build the game before measuring the hand.');

// Render the shipped component with the actual battle reducer. Deliberately deal
// an upgraded five-character card into a full hand, with every control visible.
const source = `
  import { useState } from 'react';
  import { createRoot } from 'react-dom/client';
  import { BattleStage } from './src/components/swordDeck/BattleStage';
  import { SceneUiContext } from './src/components/layout/SceneUi';
  import { createBattle, stepBattle } from './src/engine/swordDeck';
  const b = createBattle({ mode: 'exam', seed: 42, playerRank: 7, enemyRank: 6, proofGap: 2,
    form: 'flying_sword', secondary: 'heavy_melee', potions: ['heal','guard'], soul: true, relics: ['reed'] });
  b.hand.push(...b.draw.splice(0, 2));
  b.hand[3] = { ...b.hand[3], id: 'tempered', upgraded: true };
  b.lamps = 4;
  Object.assign(b.enemy, { block: 14, shock: 2, poison: 12 });
  function Preview() {
    const [battle, setBattle] = useState(b);
    return <SceneUiContext.Provider value={{}}>
      <BattleStage title="寒山 · 第六剑" battle={battle} onExit={() => {}}
        onAction={action => setBattle(stepBattle(battle, action))} />
    </SceneUiContext.Provider>;
  }
  createRoot(document.getElementById('root')).render(<Preview/>);
`;
const { outputFiles } = await require('esbuild').build({
  stdin: { contents: source, loader: 'tsx', resolveDir: process.cwd() },
  bundle: true, external: ['/art/*'], jsx: 'automatic', write: false, outdir: dir, minify: true,
  define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env.DEV': 'false' },
});
const css = await readFile(join(assets, common[0]), 'utf8') + outputFiles.find(f => f.path.endsWith('.css')).text;
const js = outputFiles.find(f => f.path.endsWith('.js')).text;

function measure() {
  const box = el => el.getBoundingClientRect();
  const controls = [...document.querySelectorAll('button')];
  const faces = [...document.querySelectorAll('.wj-slip-face')];
  const fan = document.querySelector('.wj-fan');
  const misses = controls.filter(el => {
    const r = box(el);
    return !el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  });
  return {
    centers: faces.map(face => box(face).top + box(face).height / 2),
    minTarget: Math.min(...controls.flatMap(el => [box(el).width, box(el).height])),
    missed: misses.length,
    fanExtra: fan.scrollWidth - fan.clientWidth,
    outerExtra: Math.max(document.body.scrollWidth - innerWidth, document.body.scrollHeight - innerHeight),
    gap: Math.min(...faces.map(face => box(face.querySelector('.wj-slip-stats')).top
      - box(face.querySelector('.wj-slip-name')).bottom)),
  };
}

const browser = await require(pw).chromium.launch({ executablePath: process.env.CHROME || undefined });
const report = { fixture: 'synthetic-eight-slips', chromium: browser.version(),
  playwright: require(pw + '/package.json').version, profiles: [] };
try {
  for (const [width, height] of [[390, 844], [1280, 800]]) {
    const touch = width === 390;
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch, locale: 'zh-CN' });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    // No server and no network: only the two portrait and landscape folders are served.
    await page.route('**/*', route => {
      const path = new URL(route.request().url()).pathname;
      if (/^\/art\/(portraits|exploration)\/[a-z-]+\.webp$/.test(path))
        return route.fulfill({ path: join('public', path), contentType: 'image/webp' });
      return route.abort();
    });
    await page.setContent('<html lang="zh-CN"><head><base href="https://stage.invalid/">' +
      '<meta name="viewport" content="width=device-width, initial-scale=1"></head>' +
      '<body><div id="root" style="height:100dvh"></div></body></html>');
    await page.addStyleTag({ content: css });
    await page.addScriptTag({ content: js });
    const cards = page.locator('[data-sword-card]');
    await cards.nth(7).waitFor();
    await page.evaluate(() => Promise.all([document.fonts.ready, ...Array.from(document.images, img => img.decode())]));
    const first = await page.evaluate(measure);
    assert.equal(first.centers.length, 8);
    const lifts = [], readings = [first];
    await page.screenshot({ path: join(dir, width + '-fan.png') });
    for (let i = 0; i < 8; i++) {
      const card = cards.nth(i);
      if (touch) await card.tap(); else await card.click();
      assert.equal(await card.getAttribute('aria-pressed'), 'true');
      await page.evaluate(() => Promise.all(document.getAnimations().filter(a => a.transitionProperty === 'transform').map(a => a.finished)));
      const current = await page.evaluate(measure);
      const distance = first.centers[i] - current.centers[i];
      assert(Math.abs(distance - 56) < 0.05, 'Unexpected lift: ' + distance);
      lifts.push(Number(distance.toFixed(2)));
      readings.push(current);
      if (i === 3) await page.screenshot({ path: join(dir, width + '-tempered.png') });
    }
    for (const r of readings) {
      assert(r.minTarget >= 44 && r.gap > 0, JSON.stringify(r));
      assert.deepEqual([r.missed, r.fanExtra, r.outerExtra], [0, 0, 0]);
    }
    assert.deepEqual(errors, []);
    report.profiles.push({ width, height, input: touch ? 'touch' : 'mouse', liftPx: lifts,
      minTargetPx: Math.min(...readings.map(r => r.minTarget)), minLabelGapPx: Number(Math.min(...readings.map(r => r.gap)).toFixed(2)),
      centerMisses: readings.reduce((sum, r) => sum + r.missed, 0),
      extraWidthPx: Math.max(...readings.map(r => r.fanExtra)),
      outerOverflowPx: Math.max(...readings.map(r => r.outerExtra)), errors });
    await page.close();
  }
} finally { await browser.close(); }
const json = JSON.stringify(report, null, 2) + '\n';
await writeFile(join(dir, 'hand-pressure.json'), json);
console.log(json, 'Evidence:', dir);
