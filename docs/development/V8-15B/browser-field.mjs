import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { openLesson, skip, waitForInk } from './browser-play.mjs';

const node=id=>'.rts-point[data-node-id="'+id+'"]';
const state=io=>io.page.evaluate(()=>{
  const s=document.querySelector('.rts-sandbox');
  const nodes=[...s.querySelectorAll('.rts-point')];
  return {seconds:+s.dataset.battleTime,pace:+s.dataset.speed,paused:s.dataset.paused==='true',
    balance:s.querySelector('.rts-balance').getAttribute('aria-label'),
    ratio:s.querySelector('.rts-ratios [aria-pressed=true]')?.innerText,
    map:Object.fromEntries(nodes.map(n=>[n.dataset.nodeId,[n.dataset.owner,+n.dataset.troops]])),
    faith:s.querySelector('.rts-faith')?.innerText};
});
const waitTime=(io,t)=>io.page.waitForFunction(n=>+document.querySelector('.rts-sandbox').dataset.battleTime>=n,t);
async function enter(io,power,capture=true){
  await io.profile('war',power);
  await io.world();
  await io.sect('vein:jade_spring');
  if(capture) await io.snap('briefing');
  await io.use('[data-guide=sect-vein-jade_spring]');
  await io.at('.rts-formal .rts-start-btn').waitFor();
  if(capture) await io.snap('ready');
  await io.use('.rts-formal .rts-start-btn');
}
const changePause=async(io,on)=>{
  await io.tap(await io.center('.rts-pause'));
  await io.at('.rts-sandbox[data-paused="'+on+'"]').waitFor();
};
async function sample(io,label){
  const data=await io.page.evaluate(()=>{
    const b=document.querySelector('.rts-stage > canvas:last-of-type');
    const r=b.getBoundingClientRect(), a=document.querySelector('.rts-sandbox');
    return {power:a.dataset.power,dpr:devicePixelRatio,logical:[r.width,r.height],pixels:[b.width,b.height],
      paint:window.__mountainChecks.field,hidden:window.__mountainChecks.hidden,
      seconds:+a.dataset.battleTime,wall:Math.round(performance.now())};
  });
  const limit={eco:1.25,rich:2,still:1}[data.power];
  assert.deepEqual(data.logical.map(n=>Math.round(n*Math.min(data.dpr,limit))),data.pixels);
  io.step(label,data);
  return data;
}
async function replay(io){
  const {step,use,snap,page,at}=io;
  const before=await state(io);
  await use('.rts-rehearse');
  await at(openLesson).waitFor();
  await at('.rts-sandbox[data-rehearsing="true"]').waitFor();
  const sample=()=>page.evaluate(()=>window.__mountainChecks.field);
  const hidden=await sample();
  await snap('reopen',650);
  const after=await sample();
  await skip(io);
  await at('.rts-sandbox[data-rehearsing="false"]').waitFor();
  const back=await state(io);
  step('replay',{before,back,fieldDraws:after-hidden});
  assert.equal(after,hidden);
  assert.deepEqual(back,before);
}
export async function battle(io,phase){
  const {snap,at,use,step,center,drag,page}=io;
  await enter(io);
  if(phase==='baseline'){await snap('fight',800);return;}
  const points=async(...ids)=>Promise.all(ids.map(id=>center(node(id))));
  await changePause(io,true);
  const first=await state(io);
  step('field-paused',first);
  await drag(await points('home','west'),()=>snap('preview',135));
  await snap('command',110);
  const order=await state(io);
  step('field-order',order);
  assert(order.map.home[1]<first.map.home[1]);
  assert.equal(order.seconds,first.seconds);
  await replay(io);
  await changePause(io,false);
  await at(node('west')+'[data-owner=player]').waitFor();
  await snap('occupied',90);
  await waitTime(io,2.52);
  await changePause(io,true);
  const captured=await state(io);
  step('field-west',captured);
  await use('.rts-ratios button[aria-label*="100%"]');
  await snap('stance',105);
  await drag(await points('home','west','enemy'),()=>snap('order-flank',115));
  await snap('released-flank',100);
  await use('.rts-pace');
  await at('.rts-sandbox[data-speed="1.5"]').waitFor();
  await snap('fast');
  const flank=await state(io);
  step('field-flank',flank);
  assert.equal(flank.seconds,captured.seconds);
  assert.equal(flank.pace,1.5);
  assert(flank.map.home[1]<captured.map.home[1]);
  assert(flank.map.west[1]<captured.map.west[1]);
  const begin=await sample(io,'fast-start');
  await changePause(io,false);
  await at('.rts-skill button[data-slot=major][data-ready=true]').waitFor();
  const end=await sample(io,'fast-end');
  const ratio=(end.seconds-begin.seconds)*1000/(end.wall-begin.wall);
  step('fast-rate',{ratio,paintRate:(end.paint-begin.paint)*1000/(end.wall-begin.wall)});
  assert(ratio>1.2&&ratio<1.75);
  await use('.rts-skill button[data-slot=major]');
  await waitForInk(io,'^相$',end.wall);
  await snap('avatar',185);
  await waitTime(io,9.6);
  await changePause(io,true);
  await drag(await points('home','west','ford'));
  await changePause(io,false);
  await snap('fight',620);
  await at('.rts-result').waitFor({timeout:32000});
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

export async function quiet(io){
  const {page,at,snap,step}=io;
  await enter(io,'still',false);
  const begin=await sample(io,'still-start');
  await wait(1450);
  const end=await sample(io,'still-end');
  const rate=(end.paint-begin.paint)*1000/(end.wall-begin.wall);
  step('still-rate',{rate});
  assert(rate>0&&rate<32);
  assert.equal(end.power,'still');
  await snap('still');
  // Keep actual animation callbacks available: the game must stop drawing,
  // not rely on Chromium's own throttling to make this probe green.
  await page.evaluate(()=>{
    Object.defineProperty(document,'hidden',{value:true,configurable:true});
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const prev=await sample(io,'hidden-start');
  await wait(1100);
  const next=await sample(io,'hidden-end');
  assert.equal(next.hidden,0);
  assert.equal(prev.paint,next.paint);
  assert.equal(prev.seconds,next.seconds);
  await page.evaluate(()=>{
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await wait(600);
  const awake=await sample(io,'awake');
  assert(awake.seconds>prev.seconds&&awake.seconds-prev.seconds<1);
  assert(awake.paint>prev.paint);
  await at('.rts-sandbox[data-paused="false"]').waitFor();
  // Also open the lesson mid-flight, as opposed to the explicit tactical
  // pause in the conquest probe. Its stage must not keep the old board alive.
  await io.use('.rts-rehearse');
  await at(openLesson).waitFor();
  const suspended=await state(io);
  const paints=()=>page.evaluate(()=>window.__mountainChecks.field);
  const field=await paints();
  await wait(950);
  assert.deepEqual(await state(io),suspended);
  assert.equal(await paints(),field);
  await skip(io);
  await at('.rts-sandbox[data-paused="false"]').waitFor();
  await wait(360);
  const resumed=await state(io);
  step('live-replay',{held:suspended.seconds,resumed:resumed.seconds,paused:resumed.paused,hiddenDraws:0});
  assert(resumed.seconds>suspended.seconds&&resumed.seconds-suspended.seconds<.9);
  // No screenshot, settling sleep or intermediary locator between up and tap.
  await changePause(io,true);
  const [source,target,speed]=await Promise.all([node('home'),node('west'),'.rts-pace'].map(io.center));
  const issued=await state(io);
  await io.drag([source,target]);
  const released=performance.now();
  await io.tap(speed);
  const tapMs=Math.round(performance.now()-released);
  await at('.rts-sandbox[data-speed="1.5"]').waitFor();
  const tapped=await state(io);
  assert.equal(tapped.seconds,issued.seconds);
  assert(tapped.map.home[1]<issued.map.home[1]);
  step('fast-after-drag',{tapMs,speed:tapped.pace,paused:tapped.paused,
    home:[issued.map.home[1],tapped.map.home[1]]});
  const control=at('.rts-pause');
  await control.focus();
  const toggles=[];
  for(const expected of [false,true]){
    await io.press('Space');
    await at('.rts-sandbox[data-paused="'+expected+'"]').waitFor();
    const value=await control.evaluate(button=>({
      focused:document.activeElement===button,
      pressed:button.getAttribute('aria-pressed'),
      label:button.innerText.trim(),
    }));
    assert.deepEqual(value,{focused:true,pressed:String(expected),label:expected?'继续':'暂歇'});
    toggles.push(value);
  }
  step('keyboard-pause',{toggles});
}
