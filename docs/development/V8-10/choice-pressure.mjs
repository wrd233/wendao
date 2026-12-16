// Narrow regression for a choice that replaces itself at the same coordinates.
// Instrument native events without generating fake taps. Only the first case
// intentionally withholds click, in the capture phase before React receives it.
import assert from 'node:assert/strict';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const pw = process.env.PW_PATH || 'playwright';
const dir = await mkdtemp(join(tmpdir(), 'sword-choice-'));
const code = `
  import { createRoot } from 'react-dom/client';
  import { useState } from 'react';
  import { SwordChoice } from './src/components/swordDeck/useSwordPress';
  window.inputs = [];
  window.turns = [];
  window.omitClick = true;
  for (const name of ['pointerdown', 'pointerup', 'pointercancel', 'click']) {
    document.addEventListener(name, event => {
      if (!event.isTrusted) return;
      window.inputs.push(name);
      if (name === 'click' && window.omitClick) event.stopImmediatePropagation();
    }, true);
  }
  function Choice() {
    const [n, advance] = useState(0);
    const label = ['取简', '借式', '入关', '回阁', '止'][n];
    return <SwordChoice data-turn={n} disabled={n === 4} onClick={() => {
      window.turns.push(label);
      advance(n + 1);
    }}><span>{label}</span></SwordChoice>;
  }
  function Handoff() {
    const [shown, setShown] = useState(false);
    return shown ? <button onClick={() => window.hits++}>看清来剑</button>
      : <SwordChoice onClick={() => setShown(true)}>入关</SwordChoice>;
  }
  const root = createRoot(document.getElementById('root'));
  root.render(<Choice/>);
  window.handoff = () => {
    window.hits = 0;
    window.trace = [];
    for (const name of ['pointerdown', 'pointerup', 'touchend', 'click']) {
      document.addEventListener(name, e => window.trace.push([name, e.target.textContent, e.pointerId,
        e.pointerType, e.clientX, e.clientY, e.cancelable, e.sourceCapabilities?.firesTouchEvents]), true);
    }
    root.render(<Handoff/>);
  };
`;
const { outputFiles } = await require('esbuild').build({
  stdin: { contents: code, loader: 'tsx', resolveDir: process.cwd() },
  bundle: true, jsx: 'automatic', write: false, minify: true,
  define: { 'process.env.NODE_ENV': '"production"' },
});
const browser = await require(pw).chromium.launch({ executablePath: process.env.CHROME || undefined });
const report = { chromium: browser.version(), playwright: require(pw + '/package.json').version, steps: [], errors: [] };
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  page.on('pageerror', error => report.errors.push(error.message));
  await page.setContent('<meta name="viewport" content="width=device-width,initial-scale=1"><style>dialog{margin:8px;padding:0;border:0}button{width:256px;height:68px;touch-action:manipulation}</style><dialog class="sd-desk" open><main id="root"></main></dialog>');
  await page.addScriptTag({ content: outputFiles[0].text });
  const button = page.locator('button');
  await button.waitFor();
  const session = await page.context().newCDPSession(page);
  const touch = (type, y) => session.send('Input.dispatchTouchEvent', { type, touchPoints: y ? [{ x: 108, y }] : [] });
  const check = async (name, count) => {
    const state = await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve({
      events: window.inputs.splice(0), actions: [...window.turns], step: Number(document.querySelector('button').dataset.turn),
    }))));
    report.steps.push({ name, ...state });
    assert.equal(state.step, count, name);
    assert.deepEqual(state.actions, ['取简', '借式', '入关', '回阁'].slice(0, count), name);
  };
  await touch('touchStart', 42); await touch('touchEnd');
  await check('click-withheld', 1);
  assert(report.steps[0].events.includes('pointerup'));
  await page.evaluate(() => { window.omitClick = false; });
  await touch('touchStart', 42); await touch('touchCancel');
  await check('cancel', 1);
  await touch('touchStart', 42); await touch('touchMove', 142); await touch('touchEnd');
  await check('drag-away', 1);
  await touch('touchStart', 42); await touch('touchEnd');
  await check('native-tap', 2);
  await button.press('Enter');
  await check('keyboard', 3);
  await button.click();
  await check('mouse', 4);
  await touch('touchStart', 42); await touch('touchEnd');
  await check('disabled', 4);
  await page.evaluate(() => window.handoff());
  await page.getByRole('button', { name: '入关' }).waitFor();
  await touch('touchStart', 42); await touch('touchEnd');
  await page.getByRole('button', { name: '看清来剑' }).waitFor();
  report.handoff = await page.evaluate(() => ({ hits: window.hits, trace: window.trace }));
  assert.equal(report.handoff.hits, 0, 'tap landed on a newly mounted control');
  await touch('touchStart', 42); await touch('touchEnd');
  report.nextTap = await page.evaluate(() => window.hits);
  assert.equal(report.nextTap, 1, 'fresh tap must still work');
} finally {
  await browser.close();
  const json = JSON.stringify(report, null, 2) + '\n';
  await writeFile(join(dir, 'choice-pressure.json'), json);
  console.log(json, 'Evidence:', dir);
}
assert.deepEqual(report.errors, []);
