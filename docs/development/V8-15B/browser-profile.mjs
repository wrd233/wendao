// This companion to browser.mjs is deliberately outside the game graph.
// Wizard import only: no renderer app hooks, player profile or development store.
import assert from 'node:assert/strict';
import { connect, now, hash, mainKey } from '../V8-13A/browser-profile.mjs';
import { setTimeout as wait } from 'node:timers/promises';
import { inspectLayout, watchDrawing } from './browser-layout.mjs';

export const lessonKey = 'wendao:sect-lesson:v1';
export const fixture = (blank, kind) => {
  const s = structuredClone(blank);
  assert.deepEqual([s.schemaVersion,s.realmIndex,s.sect.name],[21,0,null]);
  const open = 'meridian combat gear cave market codex alchemy arena talents school clones prestige sect refining'.split(' ');
  const tier = { start:1, novice:1, first:2, veteran:6, war:6, siege:2, peak:7 }[kind];
  assert(tier);
  const names = ['陆清溪','谷迟','林澜','宋长烛','叶观','季听风'];
  const count = kind === 'start' ? 0 : tier >= 3 ? 6 : 1;
  s.towerAuto.enabled = false;
  Object.assign(s, {
    lastSavedAt: now, unlockedSystems: open, sceneIntrosSeen: open, soundEnabled:false,
    realmIndex:tier >= 3 ? 7 : 6, qi:9_000_000, spirit:6_400, spiritStones:600_000, caveLeylines:[],
    bestTowerWave:75, towerPeakWave:75, towerManualFirstClears:[75],
    daoTiers:{ sect_court:tier }, everDaoTiers:{ sect_court:tier },
    ...(tier >= 4 && { awakenedSingularities:['sect_court'], activeSingularities:['sect_court'], everAwakenedSingularities:['sect_court'] }),
  });
  if (count) Object.assign(s.sect, {
    name:'青崖剑宗', serial:count, faith:tier >= 3 ? 8_000 : 0,
    controlledVeins:(kind === 'first'||kind === 'siege') ? ['jade_spring'] : kind === 'veteran' ? ['jade_spring','bamboo_glen','ember_valley'] : [],
    disciples:names.slice(0,count).map((name,i)=>({
      name,id:i+1,tier:'inner',root:['water','wood','earth','fire','metal','wood'][i],
      trait:['lucky','spirit_eye','cursed','river_heart','wanderer','tireless'][i],
      rank:tier >= 3 ? 7 : 2,job:'guard',progressSec:0,
    })),
  });
  if(kind==='peak'){
    const family='陆谷林宋叶季谢裴沈柳宁顾江楚白洛秦萧唐许周魏程韩虞薛方温傅孟何穆苏闻';
    Object.assign(s.sect,{
      faith:36000,serial:34,
      controlledVeins:('jade_spring ember_valley bamboo_glen dragon_crown eastern_tide western_gold cloud_seat '+
        'thunder_ridge nine_horizons broken_tide misty_ford vermilion_steppe emerald_abyss sword_grave_rift '+
        'nether_crossroads taixuan_apex').split(' '),
      disciples:[...family].map((name,i)=>({
        ...s.sect.disciples[i%count],id:i+1,name:name+'听澜',tier:i<10?'inner':'outer',
      })),
    });
    assert.equal(s.sect.disciples.length,34);
  }
  // Do not confuse a pending siege with a clean post-defense homecoming.
  s.sectDefenseWins = kind === 'siege' ? 0 : s.sect.controlledVeins.length;
  s.sectRts.firstClearedVeins = [...s.sect.controlledVeins];
  s.sectRts.everVictories = s.sect.controlledVeins.length;
  return s;
};
export async function connectGame(options, lane) {
  const io = await connect(options);
  const { page, info, at, use, phone, step, hub, main, photo } = io;
  info.lane = lane;
  const cdp = await page.context().newCDPSession(page);
  const loaded=new Set();
  page.on('request',request=>{
    const path=new URL(request.url()).pathname;
    if(path.startsWith('/assets/')) loaded.add(path.slice(8));
  });
  const stageLoaded=()=>[...loaded].filter(n=>/^SectRts(?:Stage|Tutorial)-.*[.]js$/.test(n));
  await page.addInitScript(watchDrawing);
  await page.goto(options.origin);
  await hub();
  await page.waitForFunction(k=>!!localStorage.getItem(k),mainKey);
  const blank = await main();
  const profile = async (kind, power=phone?'eco':'rich') => {
    const raw = JSON.stringify(fixture(blank,kind));
    await use('[aria-label="存档与设置"]');
    await use('[data-save-tab=power]');
    await use('[data-power='+power+']');
    await at('html[data-ink-power='+power+']').waitFor({state:'attached'});
    await use('[data-save-tab=local]');
    await at('#save-import').fill(raw);
    await use(page.getByRole('button',{name:'导入并替换当前进度',exact:true}));
    await at('dialog[data-sheet="shell:save"]').waitFor({state:'detached'});
    await hub();
    const s = await main();
    assert.equal(s.schemaVersion,21);
    // An import can straddle the real 15s autosave boundary in a long session.
    // Guard work and passive income tick; all non-timed data must still match.
    const expected=JSON.parse(raw).sect;
    const imported=structuredClone(s.sect);
    const maxIncome=expected.controlledVeins.length?2:0;
    assert(imported.faith>=expected.faith && imported.faith-expected.faith<=maxIncome);
    for(const member of imported.disciples){
      assert(member.progressSec>=0 && member.progressSec<3);
      member.progressSec=0;
    }
    assert.deepEqual({...imported,faith:expected.faith},expected);
    step('import',{kind,realm:s.realmIndex,tier:s.daoTiers.sect_court,held:s.sect.controlledVeins.length,roster:s.sect.disciples.length,power,sha256:hash(raw)});
  };
  const world = async () => {
    await use('[data-hub-entry=world]');
    await at('[data-world-map]').waitFor();
    // Let the short scroll finish opening on its own. A skip click can race
    // its unmount while Chromium is also rendering a loaded host's first frame.
    await at('[data-world-skip]').waitFor({state:'detached'});
    await wait(420);
  };
  const choose = async id => {
    const target = at('[data-world-landmark="'+id+'"]');
    await target.scrollIntoViewIfNeeded();
    await use(target);
    await at('[data-world-chosen="'+id+'"]').waitFor();
    await wait(phone?580:210);
  };
  const sect = async (id='home') => {
    await choose(id);
    await use('[data-world-go]');
    await at('main[data-system=sect]').waitFor();
  };
  const snap = async (id,delay=310) => {
    if(delay) await wait(delay);
    const g = await page.evaluate(inspectLayout);
    const screen = {...await photo(id),...g};
    info.screens.push(screen);
    assert.deepEqual(g.size,[info.width,info.height]);
    console.log(info.label,id,g.bad?JSON.stringify(g.bad).slice(0,350):'');
    if(io.strict) assert(!g.bad, id+' '+JSON.stringify(g.bad));
    return screen;
  };
  const drag = async (points, preview) => {
    const emit=(type,p)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:p?[{x:p.x,y:p.y,id:1,radiusX:3,radiusY:3}]:[]});
    if(phone) await emit('touchStart',points[0]);
    else { await page.mouse.move(points[0].x,points[0].y); await page.mouse.down(); }
    for(let j=1;j<points.length;j++){
      const a=points[j-1],b=points[j];
      if(phone) for(let i=1;i<=7;i++) await emit('touchMove',{x:a.x+(b.x-a.x)*i/7,y:a.y+(b.y-a.y)*i/7});
      else await page.mouse.move(b.x,b.y,{steps:7});
    }
    if(preview) await preview();
    if(phone) await emit('touchEnd'); else await page.mouse.up();
    info.gestures++;
  };
  const tap = async ({x,y})=>{
    if(phone) await page.touchscreen.tap(x,y); else await page.mouse.click(x,y);
    info.gestures++;
  };
  const center = async selector=>{
    const el=typeof selector==='string'?at(selector):selector;
    await el.waitFor();
    const {x,y,width,height}=await el.boundingBox();
    return {x:x+width/2,y:y+height/2};
  };
  return Object.assign(io,{profile,world,choose,sect,snap,drag,tap,center,stageLoaded});
}
