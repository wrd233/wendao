import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { openLesson, skip, waitForInk } from '../V8-15B/browser-play.mjs';
import { paintSample, coverage } from './browser-observe.mjs';

const point = id => '.rts-point[data-node-id="'+id+'"]';
const petal = id => '.sect-lotus [data-petal="'+id+'"]';
const commander = id => '[data-muster-commander="'+id+'"]';
const call = '[data-guide=sect-vein-jade_spring]';
const run = '.rts-sandbox';
const major = 'button[data-slot=major]';
const state = io => io.page.evaluate(() => {
  const s = document.querySelector('.rts-sandbox');
  const d = s.dataset;
  const points = [...s.querySelectorAll('.rts-point')];
  const map = Object.fromEntries(points.map(({dataset:n})=>[n.nodeId,{
    side:n.owner, army:+n.troops, level:+n.level, kind:n.kind,
    ...(n.shots && +n.shots && {shots:+n.shots}), ...(n.rally && {rally:n.rally}),
    ...(n.holy && {holy:n.holy}), ...(n.building && {building:n.building}),
  }]));
  return {seconds:+d.battleTime, speed:+d.speed, paused:d.paused==='true', tier:+d.moraleTier,
    fingers:+d.sweep, ratio:+s.querySelector('[data-ratio][aria-pressed=true]').dataset.ratio, map};
});
const pause = async (io,on) => {
  await io.tap(await io.center('.rts-pause'));
  await io.at(run+'[data-paused="'+on+'"]').waitFor();
};
const until = (io,t) => io.page.waitForFunction(n=>+document.querySelector('.rts-sandbox')?.dataset.battleTime>=n,t,{timeout:24000});
const resumeTo = async (io,t) => {
  await pause(io,false);
  await until(io,t);
  await pause(io,true);
};
const touch = async (io,id) => io.tap(await io.center(point(id)));
const selectAll = async io => {
  await io.use('[data-ratio="1"]');
  await io.at('[data-ratio="1"][aria-pressed=true]').waitFor();
};
const speed = async io => {
  await io.use('.rts-pace');
  await io.at(run+'[data-speed="1.5"]').waitFor();
};
async function enter(io,id=1,mode='rich',sample=false) {
  await io.profile('war',mode);
  assert.deepEqual(io.stageLoaded(),[]);
  await io.world();
  await io.sect('vein:jade_spring');
  await io.at(call).waitFor();
  if(sample) {
    await io.snap('briefing',750);
    await io.use(commander(3));
    await io.snap('change',470);
    await io.use('[data-muster-roster]');
    await io.snap('roster',400);
    await io.use('.muster-details header button');
  }
  await io.use(commander(id));
  await wait(310);
  if(sample) await io.page.evaluate(selector=>{
    // Independent check for an interstitial, second confirmation or blank route.
    document.querySelector(selector).addEventListener('click',()=>{
      const start=performance.now(), samples=[];
      const bounds=document.querySelector('[data-muster-board] canvas').getBoundingClientRect();
      window.__handoff=samples;
      const record=()=>{
        const visible=selector=>[...document.querySelectorAll(selector)].some(el=>{
          const r=el.getBoundingClientRect();
          return r.width>=bounds.width-1 && r.height>=bounds.height-1 && el.checkVisibility({visibilityProperty:true,opacityProperty:true});
        });
        const ms=Math.round(performance.now()-start);
        const from=visible('dialog[data-sheet="sect:vein:jade_spring"] canvas');
        const to=visible('.rts-stage canvas');
        samples.push([ms,from,to,window.__diorama.field,!!document.querySelector('.rts-start-btn')]);
        if (ms<1400 && window.__diorama.field<8) requestAnimationFrame(record);
      };
      requestAnimationFrame(record);
    },{once:true,capture:true});
  },call);
  await io.use(call);
  await io.at('.rts-formal[open] '+point('home')).waitFor();
  assert.equal(await io.at('.rts-start-btn').count(),0);
  if(!sample) await pause(io,true);
  else await until(io,2.6);
  const initial=await state(io);
  assert.equal(initial.paused,!sample);
  io.step('war',{id,seconds:initial.seconds,initial:initial.map.home,points:Object.keys(initial.map).length});
}
async function swipe(io,sources,dest,picture) {
  const previous=await state(io);
  assert(previous.paused);
  const path=await Promise.all([...sources,dest].map(id=>io.center(point(id))));
  let fingers;
  await io.drag(path,async()=>{
    await io.at(run+'[data-sweep="'+sources.length+'"]').waitFor({timeout:1400});
    fingers=(await state(io)).fingers;
    if(picture) await io.snap(picture,120);
  });
  await io.at(run+'[data-sweep="0"]').waitFor({timeout:1200});
  const next=await state(io);
  const units = sources.map(id=>[id,previous.map[id].army,next.map[id].army]);
  io.step('sweep',{dest,sources:fingers,units,seconds:next.seconds,ratio:next.ratio,tier:next.tier});
  assert.equal(next.seconds,previous.seconds);
  assert(units.every(([,a,b])=>b<a));
  assert.equal(await io.at('.sect-lotus').count(),0);
}

export async function muster(io) {
  await enter(io,1,'rich',true);
  const h=await io.page.evaluate(()=>window.__handoff);
  const blank=h.filter(([,from,to])=>!from&&!to).map(r=>r[0]);
  const first=h.find(([, ,to,frame])=>to && frame>0)?.[0];
  io.step('handoff',{samples:h.length,first,blank,reconfirm:h.filter(s=>s[4]).length});
  assert.equal(h.filter(s=>s[4]).length,0);
  if(io.strict) assert(h.length && !blank.length && first!==undefined);
  await io.snap('fight');
  const p=await paintSample(io,'rich');
  await coverage(io);
  assert(p.field>0 && p.sprites>0);
  await pause(io,true);
  const before=await state(io);
  await io.use('[aria-label=战场设置]');
  await io.use('.rts-rehearse');
  await io.at(openLesson).waitFor();
  await io.at(run+'[data-rehearsing=true]').waitFor();
  const frames=()=>io.page.evaluate(()=>window.__diorama.field);
  const a=await frames();
  await wait(850);
  assert.equal(await frames(),a);
  await skip(io);
  await io.at(run+'[data-rehearsing=false]').waitFor();
  assert.deepEqual(await state(io),before);
  io.step('battle-rehearsal',{paused:before.paused,seconds:before.seconds,extraFrames:0,unchanged:true});
  await io.page.emulateMedia({reducedMotion:'reduce'});
  await pause(io,false);
  await io.at(run+'[data-power=still]').waitFor();
  await paintSample(io,'reduced');
  await io.page.emulateMedia({reducedMotion:'no-preference'});
  await io.at(run+'[data-power=rich]').waitFor();
}

export async function power(io,mode='still') {
  await enter(io,1,mode);
  await pause(io,false);
  await wait(240);
  const a=await paintSample(io,mode+'-start');
  await wait(1550);
  const b=await paintSample(io,mode+'-end');
  const rate=(b.field-a.field)*1000/(b.wall-a.wall);
  io.step('paint',{mode,rate,seconds:b.seconds-a.seconds});
  assert.equal(a.power,mode);
  assert(rate>0 && rate<32);
  assert(b.seconds>a.seconds);
  await io.snap(mode);
  await io.page.evaluate(()=>{
    Object.defineProperty(document,'hidden',{value:true,configurable:true});
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const off=await paintSample(io,'hidden');
  await wait(1200);
  const out=await paintSample(io,'suspended');
  for(const k of ['seconds','field','terrain','sprites']) assert.equal(off[k],out[k],k);
  assert.equal(out.hidden,0);
  await io.page.evaluate(()=>{
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await wait(620);
  const up=await paintSample(io,'returned');
  assert(up.field>out.field && up.seconds>out.seconds && up.seconds-out.seconds<1.1);
  await pause(io,true);
  const [from,to,pace]=await Promise.all([point('home'),point('west'),'.rts-pace'].map(io.center));
  const before=await state(io);
  await io.drag([from,to]);
  const t=performance.now();
  await io.tap(pace);
  const ms=Math.round(performance.now()-t);
  await io.at(run+'[data-speed="1.5"]').waitFor();
  const after=await state(io);
  assert(after.map.home.army<before.map.home.army && after.seconds===before.seconds);
  io.step('immediate-tap',{ms,speed:after.speed,units:[before.map.home.army,after.map.home.army]});
  await io.at('.rts-pause').focus();
  for(const on of [false,true]){
    await io.press('Space');
    await io.at(run+'[data-paused="'+on+'"]').waitFor();
    assert.equal(await io.at('.rts-pause').getAttribute('aria-pressed'),String(on));
  }
}
export const economy = io => power(io,'eco');

export async function rush(io) {
  const {at,use,snap,page,step}=io;
  await enter(io);
  await swipe(io,['home'],'west');
  await pause(io,false);
  await io.at(point('west')+'[data-owner=player]').waitFor();
  await until(io,2.52);
  await pause(io,true);
  await touch(io,'home');
  await use(petal('rally'));
  await touch(io,'west');
  await at(point('home')+'[data-rally=west]').waitFor();
  await snap('rally',680);
  await touch(io,'home');
  assert.match(await at(petal('rally')).innerText(),/停援/);
  await use(petal('rally'));
  await at(point('home')+'[data-rally=""]').waitFor();
  step('rally',{origin:'home',to:'west',cleared:true});
  await selectAll(io);
  await swipe(io,['home','west'],'enemy','flank');
  await speed(io);
  const a=await paintSample(io,'fast-start');
  await pause(io,false);
  await at(major+'[data-ready=true]').waitFor();
  const b=await paintSample(io,'fast-end');
  const ratio=(b.seconds-a.seconds)*1000/(b.wall-a.wall);
  step('fast-rate',{ratio});
  assert(ratio>1 && ratio<1.75);
  await use(major);
  await waitForInk(io,'^相$',b.wall);
  await snap('avatar',115);
  await until(io,9.65);
  await pause(io,true);
  await swipe(io,['home','west'],'ford');
  await pause(io,false);
  await snap('battle',550);
  await until(io,16.2);
  // A late attack gives 赤霄 a second expansion at 05. Clear it if it
  // survives, rather than assuming taking the head temple ends the campaign.
  const flank=await state(io);
  if (flank.map['05'].side==='enemy' && flank.map.enemy.side==='player') {
    await pause(io,true);
    await swipe(io,['enemy'],'05');
    await pause(io,false);
  }
  await at('.rts-result').waitFor({timeout:21000});
  await snap('won');
  const result=await at('.rts-result').innerText();
  const telemetry=JSON.parse(await at('[data-rts-telemetry]').getAttribute('data-rts-telemetry'));
  const ink=await page.evaluate(()=>[...new Set(window.__mountainChecks.events.map(e=>e.label))]);
  step('result',{result,telemetry,ink});
  assert.match(result,/凯旋归山/);
  assert(ink.includes('易主！')&&ink.includes('相'));
  await use('.rts-result-primary');
  await at('.rts-formal').waitFor({state:'detached'});
  await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide')));
  const s=await io.main();
  step('conquest',{held:s.sect.controlledVeins,first:s.sectRts.firstClearedVeins,wins:s.daoEvidence.sectRtsWins,
    faith:s.sect.faith,stones:s.spiritStones});
  assert.deepEqual(s.sect.controlledVeins,['jade_spring']);
  assert.deepEqual(s.sectRts.firstClearedVeins,['jade_spring']);
  assert.equal(s.daoEvidence.sectRtsWins,1);
}

async function money(io,key) {
  const label=await io.at(petal(key)).getAttribute('aria-label');
  const value=label.match(/，(\d+) 兵$/);
  assert(value,'missing price '+label);
  return +value[1];
}

export async function tower(io) {
  // Earth carries enough defenders after construction to survive the first
  // enemy wave. Water's 22-unit price can leave just one living defender.
  await enter(io,3);
  await selectAll(io);
  await swipe(io,['home'],'25');
  await resumeTo(io,11.6);
  const before=(await state(io)).map['25'];
  assert.equal(before.side,'player');
  await touch(io,'25');
  await io.snap('lotus',330);
  await io.use(petal('reforge'));
  const options=await io.at('.sect-lotus button').evaluateAll(list=>list.map(b=>b.dataset.petal));
  assert.deepEqual(options,['tower','forge','back']);
  await io.snap('reforge',330);
  const price=await money(io,'tower');
  await io.use(petal('tower'));
  const after=(await state(io)).map['25'];
  io.step('reforge-tower',{options,before,after,price});
  assert.equal(after.building,'tower');
  assert.equal(before.army-after.army,price);
  await pause(io,false);
  await io.at(point('25')+'[data-kind=tower]').waitFor();
  await io.at(point('25')+'[data-shots="1"]').waitFor({timeout:6600});
  const hit=(await state(io)).map['25'];
  await io.snap('flight',0);
  // Use the player's tactical pause (never a frozen rAF clock) on the next
  // shot so the saved frame includes the flying sword even on a loaded host.
  const stop=await io.center('.rts-pause');
  await io.page.waitForFunction(()=>window.__diorama.shots.length>=2,null,{timeout:4200});
  await io.tap(stop);
  await io.at(run+'[data-paused="true"]').waitFor();
  await io.snap('intercept',120);
  const shot=await io.page.evaluate(()=>window.__diorama.shots);
  io.step('tower-shot',{hit,shot,at:(await state(io)).seconds});
  assert(hit.shots>0 && shot.length>=2);
}

async function promote(io,id,shot) {
  const before=(await state(io)).map[id];
  assert.equal(before.side,'player');
  await touch(io,id);
  if(shot) await io.snap(shot+'-lotus',360);
  const cost=await money(io,'upgrade');
  await io.use(petal('upgrade'));
  const after=(await state(io)).map[id];
  io.step('promotion',{node:id,cost,before,after});
  assert.equal(after.level,before.level+1);
  assert.equal(before.army-after.army,cost);
  if(await io.at('.sect-lotus').count()) await touch(io,id);
  await io.at('.sect-lotus').waitFor({state:'detached'});
  if(shot) await io.snap(shot+'-raised',110);
}

// Earth commander: spend actual stationed troops and pause before each command.
// The timestamps are operator cues, not a replacement for stage simulation.
export async function campaign(io) {
  const {at,step,snap,use}=io;
  await enter(io,3);
  await speed(io);
  await swipe(io,['home'],'west');
  await resumeTo(io,4.2);
  await promote(io,'home','border');
  await promote(io,'west');
  await resumeTo(io,10);
  await selectAll(io);
  await swipe(io,['home'],'10');
  await swipe(io,['west'],'31');
  await resumeTo(io,14);
  await use(major);
  await touch(io,'31');
  const boosted=await state(io);
  step('earth-major',{post:boosted.map['31'],tier:boosted.tier});
  assert.equal(boosted.map['31'].level,2);
  await resumeTo(io,19);
  await promote(io,'10');
  await swipe(io,['31'],'40');
  await resumeTo(io,24);
  await promote(io,'west');
  await promote(io,'home');
  await promote(io,'40');
  await resumeTo(io,32.5);
  await promote(io,'31');
  await promote(io,'10');
  await resumeTo(io,36.5);
  await promote(io,'40');
  await resumeTo(io,41.5);
  const full=await state(io);
  assert.equal(full.tier,5);
  await touch(io,'home');
  await snap('holy',360);
  const price=await money(io,'holy');
  await use(petal('holy'));
  const paid=(await state(io)).map.home;
  assert.equal(full.map.home.army-paid.army,price);
  await resumeTo(io,47);
  const shrine=(await state(io)).map.home;
  step('holy',{price,paid,shrine});
  assert.equal(shrine.holy,'imperial_camp');
  await swipe(io,['west','31','40'],'shrine','sweep');
  await pause(io,false);
  await snap('morale',650);
  await until(io,51);
  await pause(io,true);
  const won=(await state(io)).map.shrine;
  step('capture-shrine',{won});
  assert.deepEqual([won.side,won.kind],['player','shrine']);
  await touch(io,'shrine');
  assert.equal(await at(petal('reforge')).count(),0);
  await snap('shrine',330);
  await touch(io,'shrine');
  await touch(io,'10');
  await use(petal('reforge'));
  await use(petal('forge'));
  await resumeTo(io,55);
  const forge=(await state(io)).map['10'];
  step('conversion',{forge});
  assert.equal(forge.kind,'forge');
  await snap('forge');
  await pause(io,false);
  const seal=at('[data-slot=seal]');
  await at('[data-slot=seal][data-ready=true]').waitFor({timeout:32000});
  await pause(io,true);
  const name=await seal.getAttribute('aria-label');
  await use(seal);
  if(await at('.rts-sect-seal[data-armed=true]').count()) await touch(io,'home');
  await at('[data-slot=seal][data-ready=false]').waitFor();
  await snap('seal',150);
  step('sect-seal',{name,after:await seal.getAttribute('aria-label')});
}

// Do not confuse a set target with a shipment. The rear garrison must
// actually shrink and the untouched forward camp must receive extra units.
export async function supply(io) {
  const {step,page,at,info}=io;
  await enter(io,1,'eco');
  await touch(io,'tower');
  await io.snap('reach',280);
  const neutral=(await state(io)).map.tower;
  assert.equal(neutral.side,'neutral');
  const blank={x:12,y:Math.round(info.height*.4)};
  const home=await io.center(point('home'));
  const begin=performance.now();
  if(io.strict) await io.tap(blank);
  await io.tap(home);
  await at('.sect-lotus').waitFor();
  await io.tap(blank);
  const ms=Math.round(performance.now()-begin);
  await at('.sect-lotus').waitFor({state:'detached'});
  if(io.strict){
    await wait(310);
    const after=await io.center(point('home'));
    step('blank-peak-blank',{ms,home,after});
    assert(Math.hypot(home.x-after.x,home.y-after.y)<1,'unwanted zoom');
  }
  await touch(io,'home');
  await at('.sect-lotus').waitFor();
  await swipe(io,['home'],'west');
  await resumeTo(io,4.2);
  const before=await state(io);
  const arm=async()=>{
    await touch(io,'home');
    await io.use(petal('rally'));
  };
  if (io.phone) {
    const cdp=await page.context().newCDPSession(page);
    const send=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
    const a={...await io.center(point('west')),id:1}, b={x:318,y:290,id:2};
    await arm();
    await send('touchStart',[a]);
    await send('touchCancel',[]);
    info.gestures++;
    await io.tap(blank);
    let command=(await state(io)).map.home.rally;
    step('cancelled-rally',{to:command??null});
    if(io.strict) assert(!command);
    if(command) await arm();
    await arm();
    await send('touchStart',[a]);
    await send('touchStart',[a,b]);
    await send('touchMove',[{...a,x:a.x-8},{...b,x:b.x+8}]);
    await send('touchEnd',[]);
    info.gestures++;
    await io.tap(blank);
    command=(await state(io)).map.home.rally;
    step('pinched-rally',{to:command??null});
    if(io.strict) assert(!command);
    if(command) await arm();
    await cdp.detach();
  }
  await arm();
  await touch(io,'west');
  await at(point('home')+'[data-rally=west]').waitFor();
  const pointSamples=await page.evaluate(()=>{
    const home=document.querySelector('[data-node-id=home]');
    const west=document.querySelector('[data-node-id=west]');
    const field=document.querySelector('.rts-sandbox');
    const sample=()=>[+field.dataset.battleTime,+home.dataset.troops,+west.dataset.troops];
    window.__supply=[sample()];
    window.__supplyObserver=new MutationObserver(()=>{
      const next=sample();
      if(next[0]!==window.__supply.at(-1)[0]) window.__supply.push(next);
    });
    window.__supplyObserver.observe(field,{attributes:true,attributeFilter:['data-battle-time']});
    return sample();
  });
  await pause(io,false);
  await until(io,before.seconds+3.3);
  await io.snap('supply',0);
  await until(io,before.seconds+8);
  await pause(io,true);
  const drops=await page.evaluate(()=>{
    window.__supplyObserver.disconnect();
    return window.__supply.filter((p,i,a)=>i && a[i-1][1]>p[1]);
  });
  const after=await state(io);
  step('reinforcements',{from:pointSamples,drops,to:[after.seconds,after.map.home.army,after.map.west.army]});
  assert(drops.length>=2 && after.map.west.army>before.map.west.army+8);
  await arm();
  await at(point('home')+'[data-rally=""]').waitFor();
}
