/** From repo root, build then:
 * PW_PATH=/absolute/path/to/playwright CHROME=/path/to/Chrome node disciples.mjs
 * Optional: V8_DIST=/path/to/dist, V8_TMP=/path/to/output-parent.
 * No internal game calls, shortcuts or clock manipulation. V8-04 seeds the
 * prerequisites, not a pupil or a single choice. Never open a real profile.
 */
import { strict as assert } from 'node:assert';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';

const require = createRequire(resolve('package.json'));
const { preview } = await import(pathToFileURL(resolve('node_modules/vite/dist/node/index.js')).href);
const { seed, SAVE, SWORD, SEAL, TEACH, NAME, RECIPE, SECT } = await import(
  pathToFileURL(resolve('docs/development/V8-04/support/seed.mjs')).href);
const dist = resolve(process.env.V8_DIST ?? 'dist');
const pw = require(process.env.PW_PATH || 'playwright');
const out = await mkdtemp(join(resolve(process.env.V8_TMP || tmpdir()), 'pupils-'));
const sha = value => createHash('sha256').update(value).digest('hex');
const run = { html: sha(await readFile(join(dist, 'index.html'))), node: process.version,
  results: [], errors: [], started: new Date().toISOString() };
const summary = () => writeFile(join(out, 'pupils.json'), JSON.stringify(run, null, 2) + '\n');
const server = await preview({ configFile: false, publicDir: false, build: { outDir: dist },
  preview: { host: '127.0.0.1', port: 0, strictPort: true, open: false } });
const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
console.log('Evidence:', out);
let browser;
const story = (s, name) => '[data-story="' + s + '"]' + (name ? '[data-key="' + name + '"]' : '');
const avg = key => '[data-avg="' + key + '"]';
const [A, B, C] = ['1:qingxuan', '1:asheng', '1:zhiyao'];
const SILK = 'relic_silk_sword';
const pupil = (s, id) => s.lives?.students.find(a => a.id === id) ??
  s.lives?.history.flatMap(l => l.students).find(a => a.id === id);

async function inspect(touch, base) {
  const device = touch ? 'phone' : 'desktop';
  const viewport = touch ? { width: 390, height: 844 } : { width: 1280, height: 800 };
  const result = { device, viewport, controls: 0, centerHits: 0, cases: [], screens: [] };
  run.results.push(result);
  const initial = seed(base);
  for (const k of ['lives', 'tiandao', 'chronicle', 'sectTeaching', 'sectSteles', 'sectLegacyPending', 'sectLegacySupplies',
    'sectLegacyElders', 'sectCauldronLife', 'hereditaryVeinId', 'sectTournament']) delete initial[k];
  if (touch) {
    initial.schemaVersion = 20;
    // Realm 6 + gear tier 3 acquires a V20-only privilege at migration.
    // Do NOT preinsert the expected result, or a fallback reset could pass.
    initial.daoTiers.gear_soul = initial.everDaoTiers.gear_soul = 3;
    for (const k of ['crossRealmRecords', 'swordGrimoire', 'equippedGrimoire', 'tamedSwordSpirits', 'boundSwordSpirits',
      'swordBreakerStance', 'swordTrials', 'legacyV20Privileges']) delete initial[k];
  }
  result.originVersion = initial.schemaVersion;
  const context = await browser.newContext({ viewport, isMobile: touch, hasTouch: touch,
    deviceScaleFactor: touch ? 2 : 1, locale: 'zh-CN', serviceWorkers: 'block',
    storageState: { cookies: [], origins: [{ origin, localStorage: [{ name: SAVE, value: JSON.stringify(initial) }] }] } });
  const p = await context.newPage();
  p.setDefaultTimeout(8000);
  const resources = [];
  p.on('request', req => resources.push(new URL(req.url()).pathname));
  p.on('response', r => { if (r.status() >= 400) run.errors.push([device, r.status(), new URL(r.url()).pathname]); });
  p.on('pageerror', e => run.errors.push([device, e.message]));
  p.on('console', e => { if (['warning','error'].includes(e.type())) run.errors.push([device, e.type(), e.text()]); });
  await context.route('**/*', r => {
    const url = new URL(r.request().url());
    if (url.origin === origin || url.protocol === 'data:') return r.continue();
    run.errors.push([device, 'external request']);
    return r.abort();
  });
  const check = (value, name) => { assert(value, name); result.cases.push(name); };
  const read = () => p.evaluate(k => JSON.parse(localStorage.getItem(k)), SAVE);
  const q = s => typeof s === 'string' ? p.locator(s) : s;
  const ready = s => q(s).waitFor({ state: 'visible' });
  const use = async s => {
    const el = q(s);
    await ready(el);
    await el.scrollIntoViewIfNeeded();
    const seen = await el.evaluate(async e => {
      const hit = () => {
        const b = e.getBoundingClientRect();
        return e.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2));
      };
      for (let i=0; i<45 && !hit(); i++) await new Promise(r => requestAnimationFrame(r));
      const b = e.getBoundingClientRect();
      return { hit: hit(), label: e.innerText.substring(0, 22), w: b.width, h: b.height,
        scoped: e.matches('[data-story],[data-avg]') };
    });
    result.controls++;
    if (seen.hit) result.centerHits++;
    assert(seen.hit, 'blocked: ' + JSON.stringify(seen));
    if (seen.scoped) assert(seen.w >= 43.99 && seen.h >= 43.99, 'too small: ' + JSON.stringify(seen));
    if (touch) await el.tap(); else await el.click();
  };
  const shot = async id => {
    await p.waitForTimeout(740);
    const name = device + '-' + id + '.jpg';
    const pixels = await p.screenshot({ path: join(out, name), type: 'jpeg', quality: 90, scale: 'css' });
    const overflow = await p.evaluate(() => [document.documentElement.scrollWidth - innerWidth,
      document.documentElement.scrollHeight - innerHeight,
      ...Array.from(document.querySelectorAll('[data-avg=stage] [data-local-scroll]'), node => node.scrollWidth - node.clientWidth)]);
    assert(Math.max(...overflow) < 2, 'overflow ' + name + ': ' + overflow.join(','));
    result.screens.push([name, sha(pixels)]);
    await summary();
  };
  const skip = () => use(avg('skip'));
  const close = () => use('dialog.ink-dialog[open] .ink-close');
  const advance = async () => {
    if (touch) await use(avg('advance')); else await p.keyboard.press('Space');
  };
  async function inspectPlay(capture, id, until = 'choices') {
    await ready(avg('stage'));
    const lines = [];
    let photo = false;
    for (let times=0; times<25; times++) {
      const stage = q(avg('stage'));
      if (!await stage.count()) break;
      const data = await stage.evaluate(d => ({ index:+d.dataset.index, phase:d.dataset.phase,
        speaker:d.querySelector('[data-avg=speaker]').textContent, text:d.querySelector('[data-avg=line]').textContent,
      }));
      if (data.phase === 'typing') {
        await advance();
        await p.waitForTimeout(50);
        continue;
      }
      if (!lines[data.index]) lines[data.index] = data.speaker + '：' + data.text;
      if (!photo && capture && capture.test(data.speaker + data.text)) {
        await ready('[data-portrait][data-visible=true]');
        await shot(id);
        photo = true;
      }
      if (await q(avg('choices')).count()) break;
      await advance();
      await p.waitForTimeout(55);
    }
    if (until === 'choices') await ready(avg('choices'));
    else await q(avg('stage')).waitFor({state:'hidden'});
    if (capture) assert(photo, id + ': missing beat ' + lines.join(' '));
    return lines.join('\n');
  }
  const rite = async name => {
    const el = '[data-rite="' + name + '"]';
    await ready(el);
    await use(el + ' ' + story('skip'));
    await q(el).waitFor({state:'hidden'});
  };
  async function admit(id, name) {
    await use(story('candidate', id));
    if (id === C) {
      const dialogue = await inspectPlay(/攥着|药铺门口/, 'zhiyao');
      check(dialogue.includes('买不起') || dialogue.includes('数了三遍'), '芷药想省下一味贵药');
    } else if (id === B) {
      const dialogue = await inspectPlay();
      check(dialogue.includes('爹背我') && dialogue.includes('换我背他'), '阿生上山时的父子伏笔');
    } else await skip();
    await use(story('admit'));
    await rite('admit');
    check(pupil(await read(), id)?.name === name, '收' + name + '为亲传');
  }
  async function give(kind, item) {
    await use(story(kind));
    await use(story('pick', item));
    await use(story('give'));
    await rite(kind);
  }

  try {
    await p.goto(origin);
    await ready(story('lamp'));
    await p.waitForFunction(k => JSON.parse(localStorage.getItem(k)).schemaVersion === 21, SAVE);
    const loaded = await read();
    result.migration = { schema: loaded.schemaVersion, realm: loaded.realmIndex,
      tier: loaded.daoTiers.gear_soul, privileges: loaded.legacyV20Privileges, best: loaded.bestTowerWave };
    check(loaded.realmIndex === 6 && loaded.bestTowerWave === 25 && loaded.sect.name === SECT &&
      loaded.alchemy.signatures[RECIPE].name === NAME && loaded.equippedRelics.includes(SWORD) &&
      loaded.relicInscriptions[SWORD].id === SEAL.id && !loaded.lives?.prologue,
      '入山保留宗门、境界、登塔、题名方与佩剑铭痕，未自填起心');
    check(touch ? loaded.daoTiers.gear_soul === 3 && loaded.legacyV20Privileges?.natalSlot === true &&
      loaded.legacyV20Privileges.sectInfusion === false && loaded.legacyV20Privileges.fullSeals.length === 0 :
      loaded.daoTiers.gear_soul === 2 && loaded.legacyV20Privileges === null,
      touch ? 'V20 缺录经游戏迁至 V21，三阶保留本命位' : 'V21 二阶不凭空多出本命位');
    check(!resources.some(path => /portraits|InkAvg|StoryParting|OpeningPrologue/.test(path)),
      '已玩档无剧场与立绘请求');
    check(!await q(avg('stage')).count(), '无开场打断');
    await use(story('lamp'));
    await ready(story('candidate', A));
    await shot('hall');
    await use(story('candidate', A)); await skip(); await use(story('later'));
    check(!pupil(await read(), A), '未应允不拜师');
    await admit(A, '清玄');
    await give('teach', TEACH);
    await use(story('letter')); await skip(); await use(avg('close'));
    check(!pupil(await read(), A).choice, '跳至抉择后收卷不代答');
    await use(story('letter')); await skip(); await use(story('answer', 'free')); await rite('seal');
    check(pupil(await read(), A).choice === 'free', '允清玄去试一月');
    await give('gift', SWORD);
    const first = await read();
    check(!first.ownedRelics.includes(SWORD) && pupil(first,A).gift.inscription.id === SEAL.id, '已赠旧剑与铭痕离身');
    await use(story('back'));
    await admit(B, '阿生');
    await use(story('back'));
    await admit(C, '芷药');
    await give('recipe', RECIPE);
    await use(story('letter'));
    const letter = await inspectPlay();
    check(letter.includes(NAME) && !letter.includes('师兄'), '芷药来信追到确实题名的丹方');
    await use(story('answer','stay')); await rite('seal');
    await use(story('reply'));
    const answer = await inspectPlay(null, null, 'close');
    check(answer.includes('第八回') && answer.includes('惜薪'), '回书衔接本人选择与变式');
    await close();
    await use('[data-hub-entry=gates]');
    await use(p.getByRole('button', {name:'轮回台',exact:true}));
    await use('[data-guide=prestige-rebirth]');
    await use(story('leave-gift', B));
    await use(story('pick', SILK)); await use(story('give')); await use(story('next'));
    const staged = await read();
    check(staged.ownedRelics.includes(SILK) && !pupil(staged, B).gift && !staged.reincarnationCount,
      '临赠未确认不离身、不换世');
    await use(story('rebirth'));
    const goodbye = await inspectPlay(/送您到哪儿/, 'parting', 'close');
    check(goodbye.includes('流莹丝剑') && goodbye.includes('阿生') && goodbye.includes('六十一年'), '告别选中真实受赠人和器物');
    const after = await read();
    check(after.reincarnationCount === 1 && after.pendingDestinyChoices.length === 3 &&
      pupil(after,B).gift.onDeparture && !after.ownedRelics.includes(SILK), '兵解只发生一次');
    await use('[data-guide=destiny-choice] button:first-child');
    await use(p.getByRole('button', {name:'择此命格',exact:true}));
    await use('.scene-back-btn');
    await use(story('lamp'));
    await use(story('visit',A));
    await ready(avg('stage'));
    const heading = await q(avg('stage') + ' header').innerText();
    const beforeVoice = await q('[data-portrait][data-visible=true]').count();
    const returned = await inspectPlay(/我师父准/, 'reunion');
    check(!beforeVoice && heading.includes('入门旧影') && heading.includes('八十岁') &&
      /白发.*淋湿的剑/.test(returned) && returned.indexOf('白发') < returned.indexOf('我师父准'),
      '白发在先，旧影只随旧事浮现');
    check(returned.includes('折云霜锋') && returned.includes('青云御剑诀') && !returned.includes('的遗札'), '旧山门见原剑与所授剑诀');
    const before = await read();
    check(before.lives.visits[A].metLife === 2 && !before.lives.visits[A].learned, '重逢不是学会');
    const prev = before.techniqueMasteryExp[TEACH] || 0;
    await use(story('learn')); await rite('learn');
    const learnt = await read();
    check(learnt.lives.visits[A].learnedLife === 2 && !learnt.ownedRelics.includes(SWORD) &&
      learnt.techniqueMasteryExp[TEACH] === prev + 120, '学会一式不取回原剑');
    check((await q('.st-reunion').innerText()).includes('八十岁') &&
      (await q('.st-reunion figcaption').textContent()) === '旧影', '回到旧山门仍分清旧影与重逢当日');
    await use(story('back'));
    await use(story('visit',B + ':letter'));
    const left = await inspectPlay(/桥修好了/, 'letter');
    check(left.includes('阿生的遗札') && left.includes('流莹丝剑') && !left.includes('老人捧出'), '遗札不冒作在场的故人');
    await use(story('look'));
    check(!(await read()).lives.visits[B + ':letter'].learned, '展看遗札不擅学');
    await use(story('back'));
    await use(story('visit',C));
    const alchemist = await inspectPlay();
    check(alchemist.includes('白发') && alchemist.includes('湿布') && alchemist.includes('不添药。你把火往外撤半寸，闻一闻。'),
      '芷药故人从腕上湿布认起，收束为一口气');
    await use(story('look'));
    check((await q('.st-page').innerText()).includes(NAME), '芷药身旁还是师父留下的方');
    await close();
    await p.reload();
    await ready(story('lamp'));
    const reloaded = await read();
    check(reloaded.reincarnationCount === 1 && reloaded.lives.visits[A].learnedLife === 2 &&
      reloaded.lives.visits[B + ':letter'].metLife === 2 && pupil(reloaded, B).gift.uid === pupil(after,B).gift.uid,
      '刷新后跨世与遗物仍在');
    check(pupil(reloaded, A).gift.uid === pupil(first, A).gift.uid &&
      pupil(reloaded, A).gift.inscription.id === SEAL.id && pupil(reloaded, C).recipe.name === NAME &&
      !reloaded.ownedRelics.includes(SWORD) && !reloaded.ownedRelics.includes(SILK),
      '刷新后同一柄铭剑仍随清玄，芷药仍持原方，两柄剑均不复制');
    await use(story('lamp'));
    await use('details > summary:has-text("重温旧事")');
    await use(story('visit',A)); await skip();
    await ready('.st-reunion');
    const last = await read();
    check(!await q(story('learn')).count() && last.techniqueMasteryExp[TEACH] === prev + 120,
      '重温不再叠加熟练');
    console.log(device, result.controls, result.centerHits, result.cases.length, result.screens.length);
  } catch(error) {
    run.errors.push([device, error.message]);
    await p.screenshot({ path: join(out, device + '-failed.jpg'), type:'jpeg', quality: 90, scale:'css' }).catch(()=>{});
    throw error;
  } finally {
    await summary();
    await context.close();
  }
}

try {
  browser = await pw.chromium.launch({ executablePath: process.env.CHROME, args:['--disable-background-networking'] });
  run.browser = browser.version();
  const fresh = await browser.newContext({serviceWorkers:'block'});
  const p = await fresh.newPage();
  await p.goto(origin);
  await p.waitForFunction(k => !!localStorage.getItem(k), SAVE);
  const base = await p.evaluate(k => JSON.parse(localStorage.getItem(k)), SAVE);
  await fresh.close();
  for (const touch of [false,true]) await inspect(touch, base);
  assert.deepEqual(run.errors, []);
  run.passed = true;
} finally {
  run.finished = new Date().toISOString();
  await summary();
  await browser?.close();
  await server.close();
}
