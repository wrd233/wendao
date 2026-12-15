// Run from the repo root after npm run build. Only reads the production bundle.
// PW_PATH=/absolute/path/to/node_modules/playwright CHROME=/path/to/chromium \
// node docs/development/V8-03B/browser.mjs [baseline|round1|final]
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { preview } from 'vite';
import { verifyCaveCare } from './cave-browser.mjs';

const phase = process.argv[2] ?? 'final';
assert(['baseline', 'round1', 'final'].includes(phase));
const out = await mkdtemp(join(tmpdir(), 'v8-03b-' + phase + '-'));
console.log('Evidence:', out);
const dist = resolve(process.env.V8_DIST ?? 'dist');
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const require = createRequire(import.meta.url);
const pw = process.env.PW_PATH || 'playwright';
const key = 'wendao_changsheng_save_v1';
const recipe = 'qi_gathering_pill', signature = '听松凝露';
const report = {
  phase, started: new Date().toISOString(), node: process.version,
  playwright: require(pw + '/package.json').version, indexSHA256: digest(await readFile(join(dist, 'index.html'))),
  profiles: [], errors: [], warnings: [],
};
const server = await preview({configFile: false, publicDir: false, build: { outDir: dist },
  preview: { host: '127.0.0.1', port: 0, open: false, strictPort: true }});
const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
let browser;
try {
  browser = await require(pw).chromium.launch({ executablePath: process.env.CHROME || undefined });
  report.chromium = browser.version();
  for (const [width, height] of [[1280, 800], [390, 844]]) {
    try { await journey(width, height); }
    catch (e) { report.errors.push({width, error:e.message}); console.error(e); }
  }
  assert.deepEqual(report.errors, []);
  report.passed = true;
} finally {
  report.finished = new Date().toISOString();
  await writeFile(join(out, phase + '.json'), JSON.stringify(report, null, 2) + '\n');
  await browser?.close();
  await server.close();
}

// A fresh save written by this build, with only the initial test conditions set.
// No application globals, state patches, injected handlers, or pre-granted mastery.
function synthetic(s) {
  assert.equal(s.schemaVersion, 21);
  assert.equal(s.realmIndex, 0);
  const unlockedSystems = 'meridian combat gear cave market codex alchemy arena talents school clones prestige sect refining'.split(' ');
  Object.assign(s, {
    realmIndex: 6, realmSubStage: 2, qi: 400_000_000, spirit: 7000, spiritStones: 500_000,
    bestTowerWave: 70, towerManualFirstClears: [70], unlockedSystems, caveLeylines: [],
    sceneIntrosSeen: ['meridian','combat','cave','alchemy','gear'], soundEnabled: false, screenShakeEnabled: false,
    lastSavedAt: Date.now(),
  });
  s.towerAuto.enabled = false;
  s.herbs.green_spirit_grass = 22;
  Object.assign(s.alchemy, { fireMode: 'fierce', selectedRecipeId: recipe, autoCraft: false, batch: null });
  for (const [r,c,id] of [[3,3,'spirit_spring'],[2,0,'sword_pool'],[2,2,'herb_plot'],[3,2,'herb_plot'],
    [1,2,'pill_furnace_node'],[1,1,'meditation_mat']]) {
    const cell = s.caveGrid[r][c];
    cell.buildingId = id;
    cell.level = 1;
    if (id === 'herb_plot') cell.farm = { herbId: 'green_spirit_grass', plantedAt: s.lastSavedAt, progressSec: 0 };
  }
  return s;
}

async function journey(width, height) {
  const touch = width === 390, label = touch ? 'phone' : 'desktop';
  const info = { width, height, input: touch ? 'touch' : 'mouse', screens: [], steps: [] };
  report.profiles.push(info);
  let ctx, p;
  const step = (name, detail = {}) => {
    console.log(label, name);
    info.steps.push({ name, ...detail });
  };
  const by = selector => p.locator(selector);
  const use = async selector => {
    const el = by(selector);
    if (touch) await el.tap(); else await el.click();
  };
  const read = () => p.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
  const wait = (ms = 360) => p.waitForTimeout(ms);
  const cell = (r,c) => '[data-guide=cave-cell-' + r + '-' + c + ']';
  const close = async () => {
    await use('dialog[open] .ink-close');
    await by('dialog[open]').waitFor({ state: 'hidden' });
  };
  async function open(when) {
    p = await ctx.newPage();
    p.setDefaultTimeout(7500);
    p.on('pageerror', e => report.errors.push(e.message));
    p.on('console', m => {
      if (m.type() === 'error') report.errors.push(m.text());
      if (m.type() === 'warning' && !report.warnings.includes(m.text())) report.warnings.push(m.text());
    });
    if (when) await p.clock.setFixedTime(when);
    await p.goto(origin);
    await by('.hub-mountain').waitFor();
    await p.waitForFunction(k => !!localStorage.getItem(k), key);
  }
  async function profile(s, when) {
    await ctx?.close();
    ctx = await browser.newContext({ viewport: {width,height}, hasTouch: touch, isMobile: touch,
      locale: 'zh-CN', serviceWorkers: 'block', deviceScaleFactor: 1,
      storageState: s && {cookies: [], origins: [{ origin, localStorage: [{ name: key, value: typeof s === 'string' ? s : JSON.stringify(s) }] }]},
    });
    if (!s) assert.deepEqual((await ctx.storageState()).origins, []);
    await ctx.route('**/*', r => {
      if (new URL(r.request().url()).origin === origin) return r.continue();
      report.errors.push('unexpected origin');
      return r.abort();
    });
    await open(when);
  }
  async function shot(id, settle = 380) {
    if (settle) await wait(settle);
    const bounds = await p.evaluate(() => {
      const sheet = document.querySelector('dialog[open] .sheet-body');
      const dims = document.documentElement;
      return {
        pageX: dims.scrollWidth - innerWidth, pageY: dims.scrollHeight - innerHeight,
        ...(sheet && { sheetX: sheet.scrollWidth - sheet.clientWidth, sheetY: sheet.scrollHeight - sheet.clientHeight }),
      };
    });
    const file = label + '-' + id + '.jpg';
    const bytes = await p.screenshot({path: join(out,file), type:'jpeg', quality:90, scale:'css'});
    info.screens.push({file, sha256:digest(bytes), ...bounds});
    if (phase === 'final') {
      assert(bounds.pageX <= 0 && bounds.pageY <= 0 && !(bounds.sheetX > 0) &&
        !(bounds.sheetY > 0), file + ' overflows');
    }
  }
  try {
    await profile();
    await profile(synthetic(await read()));
    const s = await read();
    assert.equal(s.realmIndex, 6);
    assert.equal(s.sect.faith, 0);
    assert.deepEqual(s.sect.controlledVeins, []);
    assert.equal(s.bestTowerWave, 70);
    assert(!s.alchemy.mastered?.[recipe]);
    step('V21 · 只备剑证', {wave:s.bestTowerWave, faith:s.sect.faith, veins:s.sect.controlledVeins.length});
    await use('[data-guide=breakthrough]');
    if (phase === 'baseline') {
      await by('dialog[data-sheet="shell:gates"]').waitFor();
      const text = await by('dialog[open]').innerText();
      assert.match(text, /宗门香火 0 \/ 480/);
      assert.match(text, /占领灵脉 0 \/ 1/);
      step('旧版仍被香火与灵脉阻挡');
      await shot('dao');
      await close();
    } else {
      await breakthrough();
    }
    await use('[data-hub-entry=dock-cave]');
    await by('[data-guide=cave-grid]').waitFor();
    if (phase === 'baseline') await shot('cave');
    else await cave();
    await use('.scene-back-btn');
    await use('[data-hub-entry=gates]');
    await use('button[title="控火丹房"]');
    await by('[data-guide=furnace]').waitFor();
    await use('[data-guide=furnace-start]');
    await pressGold(true);
    if (phase === 'baseline') await shot('kiln');
    else await alchemy();
    await offline();
    if (phase !== 'baseline') {
      await legacySix();
      await verifyCaveCare({profile, read, use, by, step, close, shot, page: () => p});
    }
    step('complete');
  } catch (e) {
    await p.screenshot({path:join(out, label + '-failure.png')}).catch(() => {});
    console.error(await by('body').innerText().catch(() => ''));
    throw e;
  } finally {
    await ctx?.close();
  }

  async function breakthrough() {
    await by('dialog[data-sheet="shell:dao-paths"]').waitFor();
    assert.equal(await by('[data-dao-seal][data-lit=true]').count(), 1);
    assert.equal(await by('[data-dao-seal=sword]').getAttribute('data-lit'), 'true');
    const clues = {};
    for (const id of ['alchemy','formation','sword']) {
      const selector = '[data-dao-seal=' + id + ']';
      await use(selector);
      assert.equal(await by(selector).getAttribute('aria-pressed'), 'true');
      clues[id] = await by('.dao-three-line b').innerText();
    }
    assert.equal(new Set(Object.values(clues)).size, 3);
    if (phase === 'final') {
      assert.match(await by('.dao-three p').innerText(), /无需|无须|不用|不必/);
      assert.match(await by('dialog[open]').innerText(), /共同根基/);
    }
    await shot('dao');
    await use('[data-dao-rite]');
    await by('.hub-mountain[data-realm="7"]').waitFor();
    await shot('ascend');
    if (await by('.realm-celebration').isVisible()) await use('.realm-celebration .ink-primary');
    const after = await read();
    assert.equal(after.realmIndex, 7);
    assert.equal(after.spiritStones, 355_000);
    step('择印查看，单剑证破境', {clues, after:after.realmIndex, stones:after.spiritStones});
  }

  async function cave() {
    const tool = id => '[data-v8-cave=' + id + ']';
    const center = async selector => {
      const b = await by(selector).boundingBox();
      return { x:b.x + b.width / 2, y:b.y + b.height / 2 };
    };
    await wait();
    const source = cell(3,3), target = cell(2,1);
    const from = await center(source), to = await center(target);
    const before = await read();
    const cdp = touch && await ctx.newCDPSession(p);
    const send = (type,pt) => cdp.send('Input.dispatchTouchEvent', {type, touchPoints:pt ? [{...pt,id:1}] : []});
    try {
      if (touch) await send('touchStart', from);
      else { await p.mouse.move(from.x, from.y); await p.mouse.down(); }
      for (let i = 1; i <= 8; i++) {
        const pt = {x:from.x + (to.x-from.x)*i/8, y:from.y + (to.y-from.y)*i/8};
        if (touch) await send('touchMove', pt); else await p.mouse.move(pt.x,pt.y);
      }
      await by(tool('net')).waitFor();
      await shot('preview');
      const links = await by('.cave-vein.is-preview .cave-vein-flow').count();
      const net = await by(tool('net')).innerText();
      assert(links > 0 && /[+−-]\d/.test(net), 'drag must expose a real link and net production preview');
      if (phase === 'final') assert.match(await by('body').innerText(), /松手免费换位/);
      assert.equal((await read()).caveGrid[2][1].buildingId,null);
      step('落子前推演', {links,net});
    } finally {
      if (touch) { await send('touchEnd'); await cdp.detach(); }
      else await p.mouse.up();
    }
    await by(tool('undo')).waitFor();
    assert.equal((await read()).caveGrid[2][1].buildingId, 'spirit_spring');
    await use(tool('undo'));
    assert.equal((await read()).caveGrid[3][3].buildingId, 'spirit_spring');
    await use(source);
    await use(tool('move'));
    await use(target);
    await use(tool('confirm'));
    assert.equal((await read()).caveGrid[2][1].buildingId, 'spirit_spring');
    assert.equal((await read()).spiritStones, before.spiritStones);
    await use(tool('auto'));
    assert.equal((await read()).caveCare.autoGather,false);
    await use(tool('auto'));
    await use(cell(2,2));
    await use(tool('keep'));
    await close();
    await use(tool('decor'));
    await use(tool('decor-pine'));
    await close();
    await by('[data-ornament=pine]').waitFor();
    await by('.cave-kept').waitFor();
    await shot('home');
    const s = await read();
    assert(s.caveCare.autoGather && s.caveCare.decor.includes('pine'));
    assert(s.caveGrid[2][2].farm.keptSec >= 0);
    step('免费换位、撤销、点选换位、归仓、留养、陈设', {care:s.caveCare, stones:s.spiritStones});
  }

  async function alchemy() {
    assert.equal((await read()).alchemy.mastered?.[recipe], 'fierce');
    await use('[data-kiln=reserve]');
    await use('[data-reserve="20"]');
    await use('[data-kiln=entrust]');
    await wait(450);
    const waiting = await read();
    assert(waiting.alchemy.entrusted && waiting.alchemy.reserve === 20);
    assert(!waiting.alchemy.batch && waiting.herbs.green_spirit_grass === 20);
    step('交炉守底未扣草', {grass:waiting.herbs.green_spirit_grass, reserve:20});
    await use('[data-kiln=inscribe]');
    await use('[data-note=clear]');
    await use('[data-note=warm]');
    await by('[aria-label="独门方名"]').fill(signature);
    await shot('signature');
    if (phase === 'final') assert.match(await by('dialog[open]').innerText(), /留草.*20.*18/);
    await use('[data-kiln=sign]');
    await pressGold(false);
    const signed = await read();
    assert.deepEqual(signed.alchemy.signatures?.[recipe], {name:signature,note:'warm'});
    assert.equal(signed.herbs.green_spirit_grass,18, 'only explicit hand brewing may spend the reserve');
    if (!signed.alchemy.entrusted) await use('[data-kiln=entrust]');
    await shot('kiln', 4000);
    if (phase === 'final') {
      assert((await by('.kiln-formula').innerText()).includes(signature));
      assert.match(await by('.kiln-hint').innerText(), /18.*20.*22/);
    }
    await use('.kiln-formula');
    const ledger = await by('[data-kiln=ledger]').innerText();
    assert(ledger.includes(signature));
    await shot('ledger');
    await close();
    step('暖玉题方，成丹收谱', {ledger});
  }

  async function pressGold(photo) {
    await by('.kiln[data-window=true]').waitFor({timeout:10_000});
    if (photo) await shot('gold', 0);
    const heat = await by('.kiln').innerText();
    if (phase === 'final') assert.match(heat, /金窗已开[\s\S]*74(?:\.0)?[–-]/);
    await use('[data-guide=furnace-suppress]');
    await by('[data-guide=furnace-start]').waitFor({timeout:9_000});
    const s = await read();
    if (photo) assert(s.pills[recipe + '_fine'] > 0, 'gold press did not produce a fine pill');
    step('金窗亲压', {pills:s.pills, window:heat.match(/炉温[^\n]+/)?.[0]});
  }

  async function offline() {
    await p.close();
    const raw = (await ctx.storageState()).origins.find(o => o.origin === origin).localStorage.find(row => row.name === key);
    const before = JSON.parse(raw.value);
    await open(before.lastSavedAt + 8 * 3600_000);
    const modal = by('dialog[data-sheet="shell:offline"]');
    await modal.waitFor();
    const text = await modal.innerText();
    await shot('offline');
    const after = await read();
    assert.equal(after.lastSavedAt - before.lastSavedAt, 28_800_000);
    step('关闭页面后再开 · 8 小时', {text});
    if (phase === 'baseline') return;
    assert.doesNotMatch(text, /undefined|NaN|Infinity|分段|吞吐|事务|幂等|结算器|边界|游标|吞帧|倍率|状态机|账本|稽核|对账|净值|明细表|流水|库存|底层|SKU/i);
    if (phase === 'final') {
      assert.match(text, /闭关 8 小时/);
      assert.match(text, /灵田收草[\s\S]*投药入炉[\s\S]*成丹入囊/);
      const totals = (await modal.locator('.letter-garden dd').allTextContents()).map(n => parseInt(n,10));
      const [picked, used, produced] = totals;
      assert(totals.length === 3 && totals.every(n => n > 0));
      const grass = after.herbs.green_spirit_grass;
      assert.equal(before.herbs.green_spirit_grass + picked - used, grass);
      assert.equal(produced, after.pills[recipe + '_warm']);
      // Depending on the harvest instant and mutation discoveries the final batch
      // has either finished and hit the floor, or is still cooking. Trust the
      // real saved batch, not which text happened to occur in the first run.
      const batch = after.alchemy.batch;
      if (batch) {
        assert(batch.entrusted && batch.signature?.name === signature);
        const seconds = Math.ceil(batch.durationSec - batch.elapsedSec);
        const label = (seconds >= 60 ? Math.floor(seconds / 60) + '分' : '') + seconds % 60 + '秒';
        assert(seconds > 0 && text.includes('再候 ' + label));
      } else {
        assert(grass >= 20 && grass < 22);
        assert(text.includes('青灵草余 ' + grass) && text.includes('留 20'));
      }
      assert(text.includes('诸草共 ' + Object.values(after.herbs).reduce((a,b) => a + b, 0)));
      const shortcuts = await modal.locator('.letter-actions button').allTextContents();
      assert(shortcuts.length > 0 && shortcuts.length <= 2);
      step('田炉简报对照存档', {picked, used, produced, grass, shortcuts,
        remainingSec: batch ? batch.durationSec - batch.elapsedSec : 0});
      await use('button.return-main');
      await modal.waitFor({state:'hidden'});
    } else await close();
    await p.reload();
    await by('.hub-mountain').waitFor();
    await wait();
    assert.equal(await modal.count(), 0, 'offline summary reappeared on refresh');
    const reloaded = await read();
    step('留养复查', {before:before.caveGrid[2][2].farm.keptSec, after:after.caveGrid[2][2].farm.keptSec, reload:reloaded.caveGrid[2][2].farm.keptSec, grass:reloaded.herbs.green_spirit_grass, pills:reloaded.pills});
    assert.equal(reloaded.realmIndex, 7);
    assert.deepEqual(reloaded.caveCare, after.caveCare);
    assert.deepEqual(reloaded.alchemy.signatures, after.alchemy.signatures);
    assert.deepEqual(reloaded.pills, after.pills);
    assert.equal(reloaded.caveGrid[2][1].buildingId, 'spirit_spring');
    const elapsed = after.caveGrid[2][2].farm.keptSec - before.caveGrid[2][2].farm.keptSec;
    assert(Math.abs(elapsed - 28_800) < 1e-5, 'offline aging must equal elapsed seconds');
    assert(reloaded.caveGrid[2][2].farm.keptSec >= 28_800);
    assert(reloaded.alchemy.entrusted && reloaded.alchemy.reserve === 20);
    assert(reloaded.herbs.green_spirit_grass >= 20);
    assert(reloaded.alchemy.mastered[recipe]);
    assert(reloaded.pills[recipe + '_warm'] > 0, 'automation failed to use the signed recipe');
    step('刷新不重发', {
      keptSec:reloaded.caveGrid[2][2].farm.keptSec, care:reloaded.caveCare, grass: reloaded.herbs.green_spirit_grass,
      pills:reloaded.pills, signatures:reloaded.alchemy.signatures, reserve:reloaded.alchemy.reserve,
    });
  }

  // Independent old-shape V21, captured from a paid manual batch on the frozen base.
  async function legacySix() {
    const raw = await readFile(new URL('./v21-paid-kiln.json', import.meta.url), 'utf8');
    const seed = JSON.parse(raw);
    await profile(raw, seed.lastSavedAt);
    assert.equal(await by('.save-warning').count(), 0);
    await use('[data-hub-entry=dock-cave]');
    await use('[data-sheet="cave:intro"] .scene-intro-enter');
    await by(cell(5,5)).waitFor();
    assert.equal(await by('[data-guide^=cave-cell-]').count(), 36);
    if (phase === 'final') assert.match(await by('body').innerText(), /六方洞府/);
    await use(cell(3,4));
    await use('[data-v8-cave=move]');
    await use(cell(2,3));
    await use('[data-v8-cave=confirm]');
    await use('[data-v8-cave=undo]');
    await shot('old-six');
    const old = await read();
    assert.equal(old.realmIndex, 7);
    assert.equal(old.caveGrid[3][4].buildingId, 'spirit_spring');
    assert.equal(old.caveGrid[3][3].farm.herbId, 'green_spirit_grass');
    assert.equal(old.herbs.green_spirit_grass, 2, 'must not redebit V21 ingredients');
    assert(old.pills[recipe] >= 9);
    step('基点 V21 旧炉开档 · 六方换位并撤回', {
      sha256:digest(raw), side:old.caveGrid.length, grass:old.herbs.green_spirit_grass,
      paidAtSec:seed.alchemy.batch.elapsedSec, pills:old.pills,
    });
  }
}
