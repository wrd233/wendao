// Loopback Chromium only. Evidence always goes outside the repo.
import assert from 'node:assert/strict';
import { readFile, readdir, mkdtemp, writeFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { basename, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { build } from 'esbuild';
import { preview } from 'vite';
import { setup, sha } from '../V8-21B/browser-shared.mjs';

const phase = process.argv[2];
assert(['round1', 'final'].includes(phase));
const evidenceDir = resolve(process.env.V8_EVIDENCE || tmpdir());
await mkdir(evidenceDir, {recursive:true});
const dir = await mkdtemp(join(evidenceDir, 'guidance-' + phase + '-'));
const root = resolve(process.env.V8_DIST || 'dist');
const files = (await readdir(root, {recursive:true,withFileTypes:true})).filter(e=>e.isFile())
  .map(e=>resolve(e.parentPath,e.name).slice(root.length+1)).sort();
const bundle = [];
for (const f of files) bundle.push(f + '\0' + sha(await readFile(join(root,f))));
const built = await build({entryPoints:['docs/development/V8-22A/fixtures/browser-guidance.ts'],
  bundle:true, platform:'node', format:'cjs', target:'node24', write:false});
const req = createRequire(import.meta.url);
const pw = process.env.PW_PATH || 'playwright';
const virtual = new (req('node:module').Module)(import.meta.url);
virtual.paths = req.resolve.paths('esbuild') || [];
virtual._compile(built.outputFiles[0].text, resolve('docs/development/V8-22A/fixtures/browser-guidance.cjs'));
const {browserInputs, fixtureTime, engineAt} = virtual.exports;
const fixtures = browserInputs();
const report = {phase, hash:sha(bundle.join('\n')+'\n'), files:files.length, profiles:[], errors:[], warnings:[], node:process.version};
for (const [k,v] of Object.entries(fixtures)) await writeFile(join(dir,'fixture-'+k+'.json'),v);
const server = await preview({configFile:false,publicDir:false, build:{outDir:root},
  preview:{host:'127.0.0.1',port:0,strictPort:true,open:false}});
const port = server.httpServer.address().port;
assert(port<4100||port>4108);
const origin = 'http://127.0.0.1:' + port;
let browser;
const lanes = process.argv.slice(3);
if (!lanes.length) lanes.push('chapter','imprint','sword','sect','half','return','natural');
const compact = s => ({realm:s.realmIndex, sub:s.realmSubStage, manual:s.mainQuest.meditate??null,
  stones:s.spiritStones, dew:s.timeDew, qi:s.qi, best:s.bestTowerWave, imprinted:s.imprintedSweepWave,
  choice:s.storyChoices.awakening??null, boss:s.storyBossVictories.includes('awakening')});
const quest = io=>io.use(io.page.getByRole('button',{name:/^仙途录/}));
const sheet = (io,name)=>io.at('dialog[data-sheet="'+name+'"]');
async function state(io,id) {const s=await io.stateAt(id);io.step(id,compact(s));return s;}
async function close(io,name) {
 const dialog=sheet(io,name);
 await io.use(dialog.getByRole('button',{name:'关闭弹窗'}));
 await dialog.waitFor({state:'detached'});
}
async function mark(io,id) {
  const areas=await io.page.evaluate(()=>Array.from(document.querySelectorAll('button[data-guide]')).filter(e=>e.getClientRects().length).map(e=>({
    id:e.dataset.guide, disabled:e.disabled, label:e.getAttribute('aria-label') || e.textContent.trim().slice(0,70)})));
  const s=await state(io,id);
  io.step(id+'-controls',{areas});
  await io.shot(id);
  return s;
}
async function play(io,lane) {
  const {page, at, use, shot, step}=io;
  const jump=(q)=>page.getByRole('button',{name:q});
  if (lane==='natural') {
    await page.goto(origin);
    const slip=at('[data-hub-entry=quest]');
    await slip.waitFor();
    const before=await state(io,'natural-opening');
    assert.equal(before.realmIndex,0);
    assert.equal(before.mainQuest.meditate,undefined);
    assert((await slip.innerText()).includes('吐纳'));
    await shot('natural-first-cue');
    await use(slip);
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('wendao_changsheng_save_v1')).mainQuest.meditate==='claimed');
    const breathed=await state(io,'natural-breath-paid');
    assert.equal(breathed.spiritStones-before.spiritStones,8);
    assert((await slip.innerText()).includes('灵海穴'));
    await shot('natural-first-node-cue');
    // Same natural state and real controls; no import, skip or injected inventory.
    for(let i=0;i<20&&!(await slip.innerText()).includes('去冲穴');i++) await use(slip);
    assert((await slip.innerText()).includes('去冲穴'));
    await use(slip);
    const target=at('[data-guide=meridian-qi_1]').filter({visible:true}).first();
    await target.waitFor();
    await shot('natural-first-node-focus');
    await use(target);
    const confirmation=jump(/冲开此穴|确认冲穴/).filter({visible:true}).first();
    if(await confirmation.count()) await use(confirmation);
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('wendao_changsheng_save_v1')).mainQuest.first_meridian==='claimed');
    const opened=await state(io,'natural-node-paid');
    assert(opened.unlockedMeridians.includes('qi_1'));
    await page.reload();
    await at('.hub-mountain').waitFor();
    assert.equal((await io.main()).mainQuest.first_meridian,'claimed');
    await shot('natural-to-tower-cue');
    return;
  }
  if (lane==='return') {
    await io.importSave(fixtures.ordinary);
    const before=await state(io,'before-leave');
    // No browser save rewrite. Advance only calendar time, then close the document.
    await page.goto('about:blank');
    await page.clock.setFixedTime(fixtureTime + 8*3600000);
    await page.goto(origin);
    const receipt=sheet(io,'shell:offline');
    const quiet = at('.quiet-return');
    await receipt.or(quiet).first().waitFor();
    if (await quiet.isVisible()) await use(quiet);
    await receipt.waitFor();
    await shot('eight-hour-return');
    const actual=await state(io,'real-return');
    assert(actual.qi>before.qi);
    assert.equal(actual.mainQuest.meditate,before.mainQuest.meditate);
    await close(io,'shell:offline');
    await page.reload();
    await at('.hub-mountain').waitFor();
    assert.equal(await receipt.isVisible(),false);
    await mark(io,'return-refresh-not-repeated');
    return;
  }
  await io.importSave(fixtures[lane]);
  if (lane==='half') {
    const before=await mark(io,'unmeditated-qi-candidate');
    const evidence=engineAt(before,fixtureTime,'foundation');
    step('unmeditated-foundation-before',{evidence});
    assert.equal(before.mainQuest.meditate,undefined);
    if (!evidence.actualGate.ready || evidence.actualGate.minor) return;
    await use(at('[data-guide=breakthrough]'));
    const rite=at('.tribulation-scene').first();
    await rite.waitFor({timeout:15000});
    await shot('unmeditated-real-rite');
    // The condition is already fully met. A deliberately hands-off control
    // shows whether manual breath is required, not whether guard timing helps.
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('wendao_changsheng_save_v1')).realmIndex>=2,
      null,{timeout:75000});
    const actual=await state(io,'unmeditated-reached-foundation');
    assert.equal(actual.realmIndex,2);
    assert.equal(actual.mainQuest.meditate,undefined);
    await shot('unmeditated-foundation-reached');
    return;
  }
  await quest(io);
  if (lane==='chapter') {
    // Accomplished chapter is synthesized; refusal, spending and credit are actual product actions.
    const mercy=jump(/^守仁/);
    const before=await state(io,'capacity-119');
    assert.equal(before.timeDew,119);
    await use(mercy);
    const refused=await mark(io,'capacity-refused');
    assert.equal(refused.storyChoices.awakening,undefined);
    assert.equal(refused.spiritStones,before.spiritStones);
    assert.equal(refused.timeDew,119);
    await close(io,'shell:story');
    const warp=at('.hub-dew-chip').filter({visible:true});
    if(await warp.count()) {await use(warp.first()); await use(warp.first());}
    else {const b=jump(/加速修炼|消耗凝露|岁月凝露/).filter({visible:true}).first();await use(b);await use(b);}
    if (await sheet(io,'shell:offline').isVisible()) await close(io,'shell:offline');
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('wendao_changsheng_save_v1')).timeDew===117,
      null,{timeout:22000});
    const room=await state(io,'capacity-reopened');
    assert.equal(room.timeDew,117);
    await quest(io);
    await use(mercy);
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('wendao_changsheng_save_v1')).storyChoices.awakening==='mercy');
    const took=await mark(io,'capacity-full-credit');
    assert.deepEqual([took.timeDew-room.timeDew,took.spiritStones-room.spiritStones],[3,120]);
    assert(await jump('迎战宿敌').isEnabled());
    assert(!took.storyBossVictories.includes('awakening'));
    await page.reload();
    await state(io,'capacity-refresh');
    assert.equal((await io.main()).storyChoices.awakening,'mercy');
    return;
  }
  const inputs = {
    imprint:['二',/前往：拓印第 10 层战绩/,'imprint_ten'],
    sword:['二',/前往：渡雷劫，凝结金丹/,'golden_core'],
    sect:['五',/前往：为山门立一个名号/,'found_sect'],
  };
  const [chapter,target,goal] = inputs[lane];
  await use(sheet(io,'shell:story').locator('.story-ch-pill').filter({hasText:new RegExp('^'+chapter+'$')}).first());
  const before=await mark(io,'before-jump');
  const decision=engineAt(before,fixtureTime,goal);
  const button=jump(target);
  assert(await button.isVisible());
  await use(button);
  await sheet(io,'shell:story').waitFor({state:'detached'});
  const destination = {imprint: at('[data-guide=tower-enter]'),sect: at('[data-guide=sect-found]'),
    sword: at('[data-guide=breakthrough],[data-scene=cave]').filter({visible:true}).first()}[lane];
  await destination.waitFor({timeout:14000});
  const observed=await mark(io,'after-jump');
  step('compare-actual-and-engine',{decision,sameRealm:observed.realmIndex===before.realmIndex,
    destination:await destination.evaluate(e=>({ text:e.textContent.trim().slice(0,140), anchor:e.dataset.guide, scene:e.closest('[data-scene]')?.dataset.scene }))});
}
try {
 browser = await req(pw).chromium.launch({executablePath:process.env.CHROME || undefined,args:['--disable-dev-shm-usage','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
 report.chromium=browser.version();
 const jobs=lanes.flatMap(lane=>[false,true].map(phone=>({lane,phone})));
 async function run({lane,phone}) {
   const name=(phone?'phone':'desktop')+'-'+lane;
   const io=await setup(browser,origin,dir,name,phone,fixtureTime,report.errors,report.warnings);
   report.profiles.push(io.profile);
   try {await play(io,lane);io.profile.pass=true;}
   catch(e){report.errors.push([name,'flow',e.message]);console.error(name,e.stack);await io.shot('failure').catch(()=>{});}
   finally{await io.context.close();}
 }
 const width = Math.min(4, Number(process.env.V8_JOBS || 2));
 for(let i=0;i<jobs.length;i+=width) await Promise.all(jobs.slice(i,i+width).map(run));
 assert.deepEqual(report.errors,[]);
 report.complete=true;
}finally{
 await browser?.close();await server.close();
 await writeFile(join(dir,'run.json'),JSON.stringify(report,null,2)+'\n');
 console.log(basename(dir),report.profiles.length,'contexts',report.errors.length,'errors');
}
