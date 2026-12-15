// Run from the repo root after npm run build; see POLISH_LOG.md for external dependencies.
// The only saved game read here is created by a fresh Chromium context on a random loopback port.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { preview } from 'vite';

const phase = process.argv[2] ?? 'final';
assert(['baseline', 'round1', 'final'].includes(phase));
const out = await mkdtemp(join(tmpdir(), 'v8-04b-' + phase + '-'));
console.log('Evidence:', out);
const dist = resolve(process.env.V8_DIST ?? 'dist');
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const require = createRequire(import.meta.url);
const pw = process.env.PW_PATH || 'playwright';
const key = 'wendao_changsheng_save_v1';
const night = 1_798_471_800_000; // test clock: 2026-12-28 23:30 UTC+8
const interval = 7_200_000;
const report = {
  phase, node: process.version, started: new Date().toISOString(), night,
  playwright: require(pw + '/package.json').version, indexSHA256: digest(await readFile(join(dist, 'index.html'))),
  profiles: [], errors: [], warnings: [],
};
const server = await preview({ configFile: false, publicDir: false, build: { outDir: dist },
  preview: { host: '127.0.0.1', port: 0, open: false, strictPort: true } });
const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
let browser;
try {
  browser = await require(pw).chromium.launch({ executablePath: process.env.CHROME || undefined });
  report.chromium = browser.version();
  for (const [width, height] of [[1280, 800], [390, 844]]) {
    try { await journey(width, height); }
    catch (e) { report.errors.push({ width, error:e.message }); console.error(e); }
  }
  assert.deepEqual(report.errors, []);
  report.passed = true;
} finally {
  report.finished = new Date().toISOString();
  await writeFile(join(out, phase + '.json'), JSON.stringify(report, null, 2) + '\n');
  await browser?.close();
  await server.close();
}

// Start with a genuine clean V21 write. The fixture has no ghost or gathering fields,
// no private offers, no favor, no dust, no transaction history and no auction results.
function synthetic(s) {
  assert.equal(s.schemaVersion, 21);
  assert.equal(s.realmIndex, 0);
  const unlockedSystems = 'meridian combat gear cave market codex alchemy arena talents school clones prestige sect refining'.split(' ');
  const daoTiers = { gear_soul: 4, alchemy_sage: 3, cave_world: 2, market_tycoon: 2 };
  Object.assign(s, {
    realmIndex: 8, qi: 400_000_000, spirit: 12_000, spiritStones: 5_000_000, immortalSeekTokens: 10,
    bestTowerWave: 85, towerPeakWave: 85, towerManualFirstClears: [85], unlockedSystems, caveLeylines: [],
    sceneIntrosSeen: ['meridian','combat','cave','alchemy','gear','market'], soundEnabled: false, screenShakeEnabled: false,
    lastSavedAt: night - interval, daoTiers, everDaoTiers: { ...daoTiers }, alchemyBrewCount: 40,
    relicEssence: 800, reforgeStones: 40, swordVaultLevel: 4,
  });
  s.towerAuto.enabled = false;
  Object.assign(s.herbs, { green_spirit_grass: 200, crimson_ginseng: 2, jade_dew_orchid: 8, scorpion_grass: 4 });
  Object.assign(s.caveGrid[0][0], { buildingId: 'herb_plot', level: 1, farm: {
    herbId: 'green_spirit_grass', plantedAt: s.lastSavedAt - 600_000_000, keptSec: 600_000, progressSec: 300,
  } });
  Object.assign(s.pills, { qi_gathering_pill: 50, qi_gathering_pill_warm: 10 });
  Object.assign(s.alchemy, { autoCraft: false, reserve: 0, mastered: { qi_gathering_pill: 'fierce' },
    signatures: { qi_gathering_pill: { name: '松窗照雪', note: 'warm' } } });
  const slot = (productId, rarity, price) => ({ productId, rarity, category: productId.split(':')[0],
    price: price * 17, discount: 0, bonusCopy: false, locked: false, sold: false });
  s.bazaar.slots = [slot('seed:crimson_ginseng', 'rare', 45), slot('token:small', 'common', 260),
    slot('scroll:tech_wind_edge', 'rare', 55), slot('pill:frost_thunder_pill', 'epic', 140),
    slot('blueprint:wind_bell_pavilion', 'rare', 135)];
  s.bazaar.oddity = { slot: slot('reforge-stone:superb', 'epic', 5200), expiresAt: s.lastSavedAt + 2_700_000 };
  return s;
}

async function journey(width, height) {
  const touch = width === 390, label = touch ? 'phone' : 'desktop';
  const info = { width, height, input: touch ? 'touch' : 'mouse', screens: [], steps: [], taps: 0, reads: 0 };
  report.profiles.push(info);
  const resources = new Set();
  const marketAssets = () => [...resources].sort();
  let ctx, p;
  const step = (name, detail = {}) => {
    console.log(label, name);
    info.steps.push({ name, ...detail });
  };
  const by = selector => p.locator(selector);
  const use = async selector => {
    const el = typeof selector === 'string' ? by(selector) : selector;
    if (touch) await el.tap(); else await el.click();
    info.taps++;
  };
  const read = async () => {
    info.reads++;
    return p.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
  };
  const wait = ms => p.waitForTimeout(ms);
  const tab = name => use('[data-market-tab="' + name + '"]');
  const close = async () => {
    await use('dialog[open] .ink-close');
    await by('dialog[open]').waitFor({ state: 'hidden' });
  };
  async function open(when) {
    p = await ctx.newPage();
    p.setDefaultTimeout(6500);
    p.on('request', request => {
      const path = new URL(request.url()).pathname.split('/').at(-1);
      if (/^(MarketPanel|NightMarket|NightRiver|SeekingMarket|Gathering|marketStage|marketActions|ghostMarketEngine)-/.test(path)) {
        resources.add(path);
      }
    });
    p.on('response', response => { if (response.status() >= 400) report.errors.push(response.status() + ' ' + new URL(response.url()).pathname); });
    p.on('pageerror', e => report.errors.push(e.message));
    p.on('console', m => {
      if (m.type() === 'error') report.errors.push(m.text());
      if (m.type() === 'warning' && !report.warnings.includes(m.text())) report.warnings.push(m.text());
    });
    await p.clock.setFixedTime(when); // freezes Date, not timers, requestAnimationFrame or performance.now()
    await p.goto(origin);
    await by('.hub-mountain').waitFor();
    await p.waitForFunction(k => !!localStorage.getItem(k), key);
  }
  async function profile(s, when, reduce = false) {
    await ctx?.close();
    ctx = await browser.newContext({ viewport: {width,height}, hasTouch: touch, isMobile: touch,
      locale: 'zh-CN', serviceWorkers: 'block', deviceScaleFactor: 1, reducedMotion: reduce ? 'reduce' : 'no-preference',
      storageState: s && {cookies: [], origins: [{ origin, localStorage: [{ name: key, value: JSON.stringify(s) }] }]},
    });
    if (!s) assert.deepEqual((await ctx.storageState()).origins, []);
    await ctx.route('**/*', r => {
      if (new URL(r.request().url()).origin === origin) return r.continue();
      report.errors.push('unexpected origin');
      return r.abort();
    });
    await open(when);
  }
  async function enter() {
    await use('[data-hub-entry=gates]');
    await use('button[title^="万宝仙坊"]');
    await by('[data-guide=market-bazaar]').waitFor();
    await by('dialog[open]').waitFor({state:'hidden'});
  }
  async function shot(id, settle = 360) {
    if (settle) await wait(settle);
    const dims = await p.evaluate(() => {
      const root = document.documentElement;
      const dialogs = [...document.querySelectorAll('dialog[open]')];
      const nodes = [...document.querySelectorAll('[data-local-scroll]'), ...dialogs];
      const stage = dialogs[0] || document.querySelector('.game-scene[data-scene="market"]') || document.body;
      const text = stage.innerText;
      const targets = [...stage.querySelectorAll('button:enabled')].filter(b => Object.keys(b.dataset)
        .some(k => /^(market|night|gathering|bid|merchant|offer)/.test(k)));
      const hitBoxes = targets.map(b => {
        const {x,y,width:w,height:h} = b.getBoundingClientRect();
        return { w, h, hit:b.contains(document.elementFromPoint(x+w/2,y+h/2)),
          name:b.getAttribute('aria-label') || b.innerText.slice(0, 18) };
      }).filter(b => b.w > 0 && b.h > 0);
      return {
        controls: hitBoxes.length,
        minEdge: hitBoxes.length ? Math.floor(Math.min(...hitBoxes.map(b => Math.min(b.w,b.h)))) : null,
        obscured: hitBoxes.filter(b => !b.hit).map(b => b.name),
        pageX: root.scrollWidth - innerWidth, pageY: root.scrollHeight - innerHeight,
        localX: Math.max(0, ...nodes.map(el => el.scrollWidth - el.clientWidth)),
        localY: Math.max(0, ...nodes.map(el => el.scrollHeight - el.clientHeight)),
        jargon: text.match(/undefined|NaN|Infinity|状态机|幂等|事务|种子值|随机数|哈希|SKU|UUID|流水号|净值|对账|本金|资产负债|ROI|风控|毛利|杠杆|交易成本|回报率|折现率|现值|市盈率/gi) ?? [],
      };
    });
    const file = label + '-' + id + '.jpg';
    const bytes = await p.screenshot({path: join(out,file), type:'jpeg', quality:90, scale:'css'});
    info.screens.push({file, sha256:digest(bytes), ...dims});
    if (dims.obscured.length || dims.localX > 1) console.log(file, dims);
    if (phase === 'final') {
      assert(dims.pageX <= 0 && dims.pageY <= 0 && dims.localX === 0, file + ' overflows ' + JSON.stringify(dims));
      if (id === 'school') assert.equal(dims.localY, 0, file + ': special-stock shelf hides controls');
      assert(dims.minEdge === null || dims.minEdge >= 44, file + ': small touch target');
      assert.deepEqual(dims.obscured, [], file + ': occluded controls');
      assert.deepEqual(dims.jargon, [], file);
    }
  }
  try {
    await profile(null, night - interval);
    const initial = synthetic(await read());
    await profile(initial, night - interval);
    assert.equal((await read()).realmIndex, 8);
    info.homeMarketAssets = marketAssets();
    assert.deepEqual(info.homeMarketAssets, []);
    await enter();
    await shot('common');
    info.commonMarketAssets = marketAssets();
    assert(info.commonMarketAssets.some(path => /^MarketPanel-.*\.js$/.test(path)));
    if (phase === 'baseline') {
      await use(p.getByRole('tab', { name: /问剑寻宝/ }));
      await shot('seeking');
      return;
    }
    assert(!info.commonMarketAssets.some(path => /NightMarket|NightRiver|Gathering|SeekingMarket/.test(path)));
    await common();
    const preNight = await read();
    await crossing();
    await gathering();
    await seeking();
    info.loadedMarketAssets = marketAssets();
    for (const chunk of ['NightMarket', 'NightRiver', 'Gathering', 'SeekingMarket']) {
      assert(info.loadedMarketAssets.some(path => path.startsWith(chunk + '-')), chunk + ' not requested');
    }
    await verifyReload();
    await nextTide();
    await alternate(preNight);
    await schoolShelf(initial);
  } catch (e) {
    if (p && !p.isClosed()) {
      await p.screenshot({path: join(out, label + '-failed.jpg'), type: 'jpeg', quality: 88}).catch(() => {});
      console.error((await p.locator('body').innerText().catch(() => '')).slice(-1300));
    }
    throw e;
  } finally { await ctx?.close(); }

  async function schoolShelf(initial) {
    const seven = structuredClone(initial);
    Object.assign(seven, {activeSchoolId:'qingyun', schoolRank:1});
    const stock = seven.bazaar.slots;
    stock.push({...stock[0], productId:'curated:sword', category:'curated', rarity:'epic', price:8670});
    Object.assign(stock[3], {bonusCopy:true, discount:.2, price:1904});
    await profile(seven, seven.lastSavedAt);
    await enter();
    assert.equal(await by('[data-market-slot]').count(), 7);
    await shot('school');
    await use('[data-market-slot="3"]');
    await use('[data-market-buy="3"]');
    const paid = await read();
    assert.equal(seven.spiritStones - paid.spiritStones, 1904);
    assert.equal(paid.pills.frost_thunder_pill - (seven.pills.frost_thunder_pill ?? 0), 2);
    step('另档 · 青云特供七席同屏，八折双份灵丹实收两枚');
  }

  async function common() {
    await use(p.getByRole('button', { name: '缺物预约' }));
    await by('[data-guide=market-reserve]').waitFor();
    await close();
    await use('[data-market-fast-lock="0"]');
    await use('[data-market-fast-lock="6"]');
    const locked = (await read()).bazaar;
    assert(locked.slots[0].locked && locked.oddity.slot.locked);
    await use('[data-market-reroll="stones"]');
    const shuffled = (await read()).bazaar;
    assert.equal(shuffled.freeRerolls, 0);
    assert.deepEqual(shuffled.slots[0], locked.slots[0]);
    assert.deepEqual(shuffled.oddity, locked.oddity);
    await p.close();
    await open(night);
    await by('dialog[data-sheet="shell:offline"]').waitFor();
    await close();
    const awake = await read();
    assert.equal(awake.lastSavedAt, night);
    assert.equal(awake.bazaar.freeRerolls, 1);
    assert(awake.lastSavedAt > locked.oddity.expiresAt);
    assert.deepEqual(awake.bazaar.oddity, locked.oddity);
    assert.deepEqual(awake.bazaar.slots[0], locked.slots[0]);
    await enter();
    for (const index of [0, 6]) {
      await use('[data-market-slot="' + index + '"]');
      if (index === 6) await by('[data-guide=market-oddity]').waitFor();
      await use('[data-market-buy="' + index + '"]');
      if (await by('dialog[open] .ink-close').isVisible()) await close();
    }
    const bought = await read();
    assert(bought.bazaar.slots[0].sold && bought.bazaar.oddity.slot.sold);
    assert.equal(bought.bazaar.seeds.crimson_ginseng, 1);
    assert.equal(bought.reforgeStones - awake.reforgeStones, 2);
    const paid = locked.slots[0].price + locked.oddity.slot.price;
    assert.equal(awake.spiritStones - bought.spiritStones, paid);
    step('常市 · 双锁，免费换货，关页闭关两小时后购入灵种、过期奇货', {paid,elapsed: interval / 1000,
      seed: bought.bazaar.seeds.crimson_ginseng, reforgeStones: bought.reforgeStones});
  }
  function holdings(s) {
    return {
      herbs:s.herbs, pills:s.pills, seeds:s.bazaar.seeds, blueprints:s.bazaar.blueprints,
      scrolls:s.bazaar.scrolls, reforgeStones:s.reforgeStones, relicEssence:s.relicEssence,
      cores:s.ownedStarCores, curios:s.ownedCurios, spiritFires:s.spiritFires,
      starCoreShards:s.starCoreShards, tokens:s.immortalSeekTokens, daoEssence:s.daoEssence,
      relics:s.ownedRelics, techniques:s.unlockedTechniques,
    };
  }

  async function reload() {
    await p.reload();
    await by('.hub-mountain').waitFor();
    await enter();
  }

  async function inspect(index) {
    await use('[data-night-lot="' + index + '"]');
    await use('[data-night=inspect]');
    const seen = await read();
    assert(seen.bazaar.ghost.deals[index].inspected);
    return seen;
  }

  async function reveal(index, method, before, frame) {
    await by('[data-night=reveal]').waitFor();
    const bought = await read();
    const receipt = bought.bazaar.ghost.deals[index].receipt;
    assert.equal(receipt.method, method);
    assert(receipt.paid > 0);
    assert.equal(before.spiritStones - bought.spiritStones, receipt.paid);
    assert.notDeepEqual(holdings(bought), holdings(before), 'a receipt must change the real inventory');
    const changed = Object.keys(holdings(before)).filter(k => JSON.stringify(holdings(bought)[k]) !== JSON.stringify(holdings(before)[k]));
    const text = await by('[data-night=reveal]').innerText();
    assert(text.includes(receipt.name) && text.includes(receipt.reward));
    await shot(frame, 680);
    if (frame === 'reveal') await use('[data-night=skip]');
    await use('[data-night=close]');
    step('拭尘显真 · ' + receipt.name, {index, method, quality:receipt.quality, paid:receipt.paid,
      reward:receipt.reward, changed});
    return bought;
  }

  async function crossing() {
    await tab('night');
    await by('[data-night=opening]').waitFor();
    await shot('opening', 680);
    await use('[data-night=skip]');
    await by('[data-night=opening]').waitFor({state:'hidden'});
    await by('[data-night=inspect]').waitFor();
    const sealed = (await read()).bazaar.ghost;
    assert.equal(sealed.session, Math.floor((night + 3_600_000) / interval));
    assert.equal(sealed.seed, 393082541);
    assert.equal(await by('[data-night-lot]').count(), 4);
    await shot('lantern');
    const inspected = await inspect(0);
    const clues = await by('[data-night=clues] li').allInnerTexts();
    assert.equal(clues.length, 3);
    assert(clues.some(s => s.includes('剑道')), clues.join(' · '));
    await shot('clues', 700);
    await use('[data-night=haggle]');
    const agreed = await read();
    assert.equal(agreed.bazaar.ghost.deals[0].round, 1);
    assert.match(await by('[data-night=buy]').innerText(), /1,?767/);
    assert.equal(agreed.spiritStones, inspected.spiritStones);
    await shot('haggle');
    const names = await by('[data-night-lot]').allTextContents();
    await reload();
    await tab('night');
    await by('[data-night-lot="0"]').waitFor();
    assert.equal(await by('[data-night=opening]').count(), 0);
    assert.deepEqual(await by('[data-night-lot]').allTextContents(), names);
    assert.deepEqual((await read()).bazaar.ghost, agreed.bazaar.ghost);
    step('首场启市可跳过；鉴照、首轮议价后刷新，未换货或重开', {seed:sealed.seed, session:sealed.session, clues});
    await use('[data-night=buy]');
    const treasure = await reveal(0, 'buy', agreed, 'reveal');
    assert.equal(treasure.bazaar.ghost.deals[0].receipt.quality, 'legend');
    assert.equal(treasure.bazaar.blueprints.jade_temper_pool, 1);
    assert.equal(treasure.bazaar.ghost.deals[0].receipt.paid, 1767);
    const regular = await inspect(1);
    await use('[data-night=buy]');
    const fake = await reveal(1, 'buy', regular, 'direct');
    assert.equal(fake.bazaar.ghost.deals[1].receipt.quality, 'fake');
    assert.equal(fake.bazaar.seeds.crimson_ginseng - regular.bazaar.seeds.crimson_ginseng, 1);
    const inspectedAuction = await inspect(3);
    await shot('rivals', 660);
    await use('[data-night=pressure]');
    await shot('pressure');
    const held = await read();
    assert.equal(held.spiritStones, inspectedAuction.spiritStones);
    assert.deepEqual(held.bazaar.ghost, inspectedAuction.bazaar.ghost);
    await use('[data-night=confirm]');
    const after = await reveal(3, 'pressure', held, 'grudge');
    const grudges = after.bazaar.ghost.grudges;
    assert(after.ownedStarCores.includes('fortune_core'));
    assert.equal(after.bazaar.ghost.deals[3].receipt.paid, 101150);
    assert.equal(grudges.length, 1);
    assert.equal(grudges[0].session, sealed.session);
    assert.equal(after.heartDemon - held.heartDemon, 12);
    step('截拍 · 落锤前不扣费，落锤后添心魔、存结怨', {heartDemon:after.heartDemon, grudge:grudges[0].text});
  }

  async function exchange(index, id) {
    await use('[data-merchant="' + index + '"]');
    await use('[data-offer="' + id + '"]');
    const before = await read();
    await shot('offer-' + id);
    await use('[data-gathering=trade]');
    await by('[data-gathering=receipt]').waitFor();
    const after = await read();
    assert.equal(after.spiritStones, before.spiritStones);
    await shot('trade-' + id);
    return {before, after};
  }

  async function gathering() {
    await tab('gathering');
    const green = await exchange(0,'green');
    assert.equal(green.before.herbs.green_spirit_grass - green.after.herbs.green_spirit_grass, 24);
    assert.equal(green.after.bazaar.blueprints.wind_bell_pavilion - (green.before.bazaar.blueprints.wind_bell_pavilion ?? 0), 1);
    assert.equal(green.after.bazaar.gathering.favor.herbalist, 1);
    const qi = await exchange(1,'qi');
    assert.equal(qi.before.pills.qi_gathering_pill - qi.after.pills.qi_gathering_pill, 12);
    assert.equal(qi.after.bazaar.seeds.crimson_ginseng - qi.before.bazaar.seeds.crimson_ginseng, 3);
    assert.equal(qi.after.pills.qi_gathering_pill_warm, 10);
    const g = qi.after.bazaar.gathering;
    assert.equal(g.favor.taoist, 1);
    assert(g.exchanged.herbalist && g.exchanged.taoist);
    step('雅集 · 青灵草换听风剑阁图纸，聚气丹换赤血参种子，独门丹未动', {
      grass:[green.before.herbs.green_spirit_grass,green.after.herbs.green_spirit_grass],
      pill:[qi.before.pills.qi_gathering_pill,qi.after.pills.qi_gathering_pill],
      blueprint:green.after.bazaar.blueprints.wind_bell_pavilion,
      seeds:qi.after.bazaar.seeds.crimson_ginseng, favor:g.favor, exchanged:g.exchanged,
    });
  }

  async function seeking() {
    await tab('seeking');
    await by('[data-guide=market-gacha]').waitFor();
    await use('[data-market-up=relic]');
    const target = by('[data-market-target]').first();
    const id = await target.getAttribute('data-market-target');
    await use(target);
    const before = await read();
    assert(id && before.gacha.upRelicId === id);
    await shot('seeking');
    await use('[data-market-draw="1"]');
    await by('.gacha-reveal-body').waitFor();
    await shot('gacha');
    const after = await read();
    assert.equal(after.gacha.totalDraws, before.gacha.totalDraws + 1);
    assert.equal(after.immortalSeekTokens, before.immortalSeekTokens - 1);
    assert.equal(after.gacha.upRelicId, id);
    await use(p.getByRole('button', {name:'收卷入囊'}));
    step('问剑 · 指定前世法宝，消耗一令开卷入囊', {id,draws:after.gacha.totalDraws});
  }

  async function verifyReload() {
    const proof = s => ({
      ghost:s.bazaar.ghost, gathering:s.bazaar.gathering, bought:s.bazaar.slots[0], oddity:s.bazaar.oddity,
      gacha:s.gacha, stones:s.spiritStones, inventory:holdings(s),
    });
    const before = proof(await read());
    await reload();
    assert.deepEqual(proof(await read()), before);
    await tab('night');
    await by('[data-night-lot="0"]').waitFor();
    if (!await by('[data-night=reveal]').isVisible()) await use('[data-night-lot="0"]');
    await by('[data-night=reveal]').waitFor();
    assert.equal(await by('[data-night=buy]:enabled').count(), 0);
    await use('[data-night=close]');
    await tab('gathering');
    await use('[data-merchant="0"]');
    assert.equal(await by('[data-offer=green]').count(), 0);
    await use('[data-merchant="1"]');
    assert.equal(await by('[data-offer=qi]').count(), 0);
    assert.deepEqual(proof(await read()), before);
    step('整页刷新 · 逐项比对原件及回顾后权益，已成交席不再出售', {sha256:digest(JSON.stringify(before))});
  }

  async function nextTide() {
    await use('[data-merchant="0"]');
    await use('[data-offer=warmth]');
    const before = await read();
    await use('[data-gathering=trade]');
    assert.deepEqual((await read()).bazaar, before.bazaar);
    await use('[data-gathering=confirm]');
    const gift = await read();
    assert.equal(before.herbs.crimson_ginseng - gift.herbs.crimson_ginseng, 2);
    assert.equal(gift.bazaar.gathering.favor.herbalist, 3);
    assert.equal(gift.bazaar.gathering.invitations.herbalist, gift.bazaar.ghost.session + 1);
    assert.equal(await by('[data-offer=orchid]').count(), 0);
    await p.close();
    await open(night + interval);
    await by('dialog[data-sheet="shell:offline"]').waitFor();
    await close();
    await enter();
    // Record DOM insertion/removal in the renderer: locator polling can overshoot by ~500 ms.
    const [actual] = await Promise.all([p.evaluate(() => new Promise((resolve, reject) => {
      let start;
      const observer = new MutationObserver(() => {
        const shown = !!document.querySelector('[data-night=opening]');
        if (shown && start === undefined) start = performance.now();
        if (!shown && start !== undefined) {
          observer.disconnect();
          clearTimeout(timer);
          resolve(Math.round(performance.now() - start));
        }
      });
      const timer = setTimeout(() => { observer.disconnect(); reject(new Error('Opening not observed')); }, 6500);
      observer.observe(document.body, {childList:true, subtree:true});
    })), tab('night')]);
    assert(actual >= 1500 && actual <= 2200, 'opening did not finish naturally: ' + actual);
    const opened = await read();
    assert.equal(opened.bazaar.ghost.session, gift.bazaar.ghost.session + 1);
    assert.notEqual(opened.bazaar.ghost.seed, gift.bazaar.ghost.seed);
    assert.deepEqual(opened.bazaar.ghost.grudges, gift.bazaar.ghost.grudges);
    await use('[data-night=memory]');
    assert((await by('.nm-memories').innerText()).includes(gift.bazaar.ghost.grudges[0].text));
    await shot('memory');
    await tab('gathering');
    await use('[data-offer=orchid]');
    await shot('private');
    const ready = await read();
    await use('[data-gathering=trade]');
    const special = await read();
    assert.equal(ready.herbs.jade_dew_orchid - special.herbs.jade_dew_orchid, 8);
    assert(special.ownedStarCores.includes('alchemy_core'));
    assert.equal(special.bazaar.gathering.favor.herbalist, 4);
    await use('[data-merchant="1"]');
    await use('[data-offer^="signed:qi_gathering_pill_warm:"]');
    const offered = await read();
    assert((await by('.nm-terms').innerText()).includes('松窗照雪'));
    await shot('signed');
    await use('[data-gathering=trade]');
    const signed = await read();
    assert.equal(offered.pills.qi_gathering_pill_warm - signed.pills.qi_gathering_pill_warm, 8);
    assert.equal(offered.pills.qi_gathering_pill, signed.pills.qi_gathering_pill);
    assert.equal(signed.bazaar.gathering.embers, 1);
    await use('[data-merchant="2"]');
    await use('[data-offer=patrol]');
    const patrol = await read();
    await use('[data-gathering=trade]');
    const paid = await read();
    assert.equal(patrol.herbs.scorpion_grass - paid.herbs.scorpion_grass, 4);
    assert.equal(paid.bazaar.scrolls.tech_thunder_gate, 1);
    await reload();
    const recovered = await read();
    assert.deepEqual(recovered.bazaar, paid.bazaar);
    assert.deepEqual(holdings(recovered), holdings(paid));
    step('赠急、换场 · 留怨不留旧货；青眼赴约换星核，题名药换火片、镇守特产换残卷，刷新重读', {
      naturalOpeningMs:actual, nextSession:opened.bazaar.ghost.session, previousSeed:gift.bazaar.ghost.seed,
      nextSeed:opened.bazaar.ghost.seed, favor:paid.bazaar.gathering.favor, exchanges:paid.bazaar.gathering.exchanged,
    });
  }

  async function alternate(start) {
    // This separate isolated save sees the same unpurchased auction with reduced motion.
    await profile(start, night, true);
    await enter();
    await tab('night');
    // The designer may retain the still opening tableau, but not motion or a mandatory delay.
    await by('[data-night=opening], [data-night=inspect]').first().waitFor();
    if (await by('[data-night=opening]').isVisible()) await use('[data-night=skip]');
    await by('[data-night=inspect]').waitFor();
    assert.equal(await by('[data-night=opening]').count(), 0);
    const inspected = await inspect(3);
    const running = await p.evaluate(() => document.querySelector('.nm-scene').getAnimations({subtree:true})
      .filter(a => a.playState === 'running' && a.effect.getTiming().duration > 1).map(a => a.animationName));
    if (phase === 'final') assert.deepEqual(running, []);
    await use('[data-night=bid]');
    await use('[data-bid-index="2"]');
    await shot('auction');
    await use('[data-night=confirm]');
    const bought = await reveal(3, 'bid', inspected, 'auction-win');
    assert.equal(bought.bazaar.ghost.seed, 393082541);
    assert.equal(bought.bazaar.ghost.deals[3].receipt.paid, 254898);
    assert.equal(bought.heartDemon, inspected.heartDemon);
    assert.deepEqual(bought.bazaar.ghost.grudges, []);
    assert(await p.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches));
    step('独立同场 · 减少动态效果，按最高一档正常竞价，未结怨', {seed:bought.bazaar.ghost.seed,running});
    await tab('gathering');
    await use('[data-merchant="0"]');
    await use('[data-offer^="aged:"]');
    const leaf = await read();
    await shot('kept');
    await use('[data-gathering=trade]');
    await by('[data-gathering=confirm]').waitFor();
    assert.deepEqual((await read()).bazaar, leaf.bazaar);
    await use('[data-gathering=confirm]');
    const plucked = await read();
    assert.equal(plucked.caveGrid[0][0].farm.keptSec, 0);
    assert.equal(plucked.caveGrid[0][0].farm.herbId, 'green_spirit_grass');
    assert.equal(plucked.herbs.green_spirit_grass, leaf.herbs.green_spirit_grass);
    assert.equal(plucked.herbs.jade_dew_orchid - leaf.herbs.jade_dew_orchid, 2);
    assert.equal(plucked.bazaar.blueprints.taiji_pool, 1);
    step('独立同场 · 千年青灵草签前不采，签后留根、只扣本株，凝露兰另留两株');
  }
}
