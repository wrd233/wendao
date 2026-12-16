// Real touch releases on a real stage, with a four-card hand that immediately
// deals the same uid back. No game store, live profile, web server or save writer.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { basename } from 'node:path';

const load = createRequire(process.cwd() + '/package.json');
const fixture = `
  import { useLayoutEffect, useRef, useState } from 'react';
  import { createRoot } from 'react-dom/client';
  import { BattleStage } from './src/components/swordDeck/BattleStage';
  import { startTutorial } from './src/engine/swordDeck/tutorial';
  import { stepBattle } from './src/engine/swordDeck/battle';
  import { mountPower, setPowerMode } from './src/utils/powerProfile';
  import './src/components/swordDeck/desk.css';
  import './src/components/swordDeck/entry.css';
  mountPower(); setPowerMode('rich');
  window.moves = [];
  function Desk() {
    const [battle, publish] = useState(() => startTutorial().battle);
    const [visible, show] = useState(true);
    const desk = useRef(), busy = useRef(false);
    useLayoutEffect(() => desk.current.showModal(), []);
    useLayoutEffect(() => { busy.current = false; }, [battle]);
    window.show = show;
    window.still = () => setPowerMode('still');
    function act(action) {
      if (busy.current) return false;
      const next = stepBattle(battle, action);
      if (next === battle) return false;
      busy.current = true;
      window.moves.push([action.type, action.uid ?? null, battle.turn, next.turn]);
      publish(next);
      return true;
    }
    return <dialog className="sd-desk" ref={desk} data-sword-surface="tomb">
      <div className="sd-page">{visible && <BattleStage battle={battle} onAction={act} />}</div>
    </dialog>;
  }
  createRoot(document.getElementById('root')).render(<Desk />);
`;
const build = await load('esbuild').build({
  stdin: { contents: fixture, loader: 'tsx', resolveDir: process.cwd() }, write: false,
  bundle: true, platform: 'browser', format: 'esm', jsx: 'automatic', external: ['/art/*'],
  outfile: 'fixture.js', define: { 'process.env.NODE_ENV': '"production"' },
});
const files = new Map(build.outputFiles.map(f => [basename(f.path), f.contents]));
const home = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
  '<style>*{box-sizing:border-box}body{margin:0}</style><link rel="stylesheet" href="/fixture.css">' +
  '<div id="root"></div><script type="module" src="/fixture.js"></script>';
const browser = await load(process.env.PW_PATH || 'playwright').chromium.launch({ executablePath: process.env.CHROME || undefined });
try {
  const page = await browser.newPage({ viewport: {width:390,height:844}, isMobile:true, hasTouch:true });
  page.setDefaultTimeout(4000);
  const errors = [], observed = {}, expected = {};
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    const file = new URL(route.request().url()).pathname.slice(1);
    if (!file) return route.fulfill({ contentType:'text/html', body:home });
    if (!files.has(file)) return route.fulfill({ status:204 });
    return route.fulfill({ contentType:file.endsWith('.js')?'text/javascript':'text/css', body:Buffer.from(files.get(file)) });
  });
  const cdp = await page.context().newCDPSession(page);
  const stage = page.locator('.wj-stage'), card = page.locator('[data-sword-card="1"]'), end = page.locator('.wj-end');
  const touch = (type, point) => cdp.send('Input.dispatchTouchEvent', {type,touchPoints:point?[point]:[]});
  const moves = () => page.evaluate(() => window.moves);
  const next = ['end', null, 1, 2];
  for (const variant of ['quick', 'old-card', 'old-end', 'old-card-power', 'mixed-same-turn']) {
    await page.goto('http://127.0.0.1/');
    await stage.waitFor();
    const mixed = variant === 'mixed-same-turn';
    const stale = !mixed && variant !== 'quick';
    const useCard = !mixed && variant !== 'old-end';
    if (mixed) {
      await card.focus();
      await page.keyboard.press('Enter'); // Raise the card but do not cast it.
      assert.equal(await card.getAttribute('aria-pressed'), 'true');
    }
    const {x,y,width,height} = await (useCard ? card : end).boundingBox();
    const p = {x:x+width/2, y:y+height/2, id:1};
    if (stale) await end.tap();
    await touch('touchStart', p);
    if (stale) {
      assert.equal(await stage.getAttribute('data-shown-turn'), '1', 'must hold while the first turn is visible');
      if (variant === 'old-card-power') await page.evaluate(() => window.still());
      await page.waitForTimeout(1000);
      assert.equal(await stage.getAttribute('data-shown-turn'), '2');
      await card.waitFor();
    }
    if (mixed) {
      await page.keyboard.press('Enter'); // Cast while the other input holds End.
      assert.equal(await stage.getAttribute('data-turn'), '1');
      assert.deepEqual(await moves(), [['play',1,1,1]]);
    }
    if (useCard) await touch('touchMove', {...p, y:p.y-90});
    await touch('touchEnd');
    if (variant === 'quick') {
      await end.tap();
      await end.tap();
      await page.evaluate(() => window.still());
      await page.evaluate(() => window.show(false));
      await stage.waitFor({state:'detached'});
      await page.waitForTimeout(1000);
      await page.evaluate(() => window.show(true));
      await stage.waitFor();
    }
    const actions = await moves();
    observed[variant] = actions;
    expected[variant] = !stale ? [['play',1,1,1],next] : [next];
    console.log(JSON.stringify({variant, x:p.x, y:p.y, actions}));
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(observed, expected);
} finally {
  await browser.close();
}
