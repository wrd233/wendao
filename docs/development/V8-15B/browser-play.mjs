import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { hash, mainKey } from '../V8-13A/browser-profile.mjs';
import { lessonKey } from './browser-profile.mjs';

const tutor = step => 'dialog[open][data-sect-tutorial="'+step+'"]';
export const openLesson = 'dialog[open][data-sect-tutorial]';
export async function skip(io) {
  await io.at(tutor('home')).waitFor();
  await io.use(io.page.getByRole('button',{name:/跳过演练/}));
  await io.at(openLesson).waitFor({state:'detached'});
}
const returnMap = async io => {
  await io.use('button.sheet-origin:visible, button.origin-link:visible');
  await io.at('[data-world-map]').waitFor();
};
const readLetter = async io => {
  const {at,snap,use,step,page} = io;
  const lines=[];
  for(let i=1;i<=3;i++) {
    const speech=at('[data-sect-report="'+i+'"]');
    await speech.waitFor();
    lines.push(await speech.locator('p').innerText());
    if(i===1||i===3) await snap('report-'+i);
    await use('[data-report-next]');
  }
  await at('[data-sect-report=spotlight]').waitFor();
  await snap('report-spotlight');
  const hole = await page.evaluate(()=>{
    const box = selector => {
      const b=document.querySelector(selector).getBoundingClientRect();
      return [b.x,b.y,b.width,b.height];
    };
    const a = box('.sect-spot-hole'), b = box('[data-sect-dock=disciples]');
    return {opening:a,target:b,centerDelta:Math.max(...[0,1].map(i=>Math.abs(a[i]-b[i]+(a[i+2]-b[i+2])/2)))};
  });
  assert.equal(new Set(lines).size,3);
  step('three-lines',{lines,hole});
  if(io.strict) assert(hole.centerDelta<=2);
  await use('[data-report-next]');
  await at('[data-sect-report]').waitFor({state:'detached'});
};
export async function disclosure(io,phase){
  const {profile,world,sect,snap,at,use,step}=io;
  const before = phase==='baseline';
  for(const kind of before?['start','novice','first','veteran']:['start','novice','first','veteran','siege']){
    await profile(kind);
    await world();
    if(kind==='novice'||kind==='veteran'||(!before&&kind==='first')) await snap(kind+'-world');
    const expected=({start:1,novice:1,first:2,veteran:3,siege:2})[kind];
    if(!before) assert.equal(await at('[data-world-map]').getAttribute('data-world-tier'),String(expected));
    await sect();
    if(!before){
      await at('[data-sect-tier="'+expected+'"]').waitFor();
      if(kind==='first') await readLetter(io);
      const main=at('[data-sect-main]');
      assert.equal(await main.count(),1);
      const action=await main.getAttribute('data-sect-main');
      const dock=await at('[data-sect-dock]').evaluateAll(ns=>ns.map(n=>n.dataset.sectDock));
      step('sect-focus',{kind,expected,action,dock});
      assert.equal(action,({start:'found',novice:'rehearse',first:'watch',veteran:'watch',siege:'watch'})[kind]);
      assert.equal(dock.includes('contest'),kind==='veteran');
      assert.equal(dock.includes('income'),expected>1);
      assert.equal(await at('[data-sect-report]').count(),0);
      if(kind==='siege') assert.equal(await main.getAttribute('data-urgent'),'true');
    }
    await snap(kind+'-sect');
    if(!before && kind==='veteran'){
      for(const door of ['contest','halls','disciples']){
        await use('[data-sect-dock='+door+']');
        await at('dialog[open]').waitFor();
        await snap('veteran-'+door);
        await use('dialog[open] .ink-close');
        await at('dialog[open]').waitFor({state:'detached'});
      }
    }
    await returnMap(io);
    if(!before && kind==='first'){
      await sect();
      await at('[data-sect-tier="2"]').waitFor();
      assert.equal(await at('[data-sect-report]').count(),0);
      step('letter-not-repeated');
      await returnMap(io);
    }
    await use('[data-world-back]');
    await io.hub();
  }
}
function geometry(){
  const d = document.querySelector('dialog[open][data-sect-tutorial]');
  const board=d.querySelector('[data-tutorial-board]');
  const b=board.getBoundingClientRect();
  const tip=d.querySelector('[data-tutorial-tip]')?.getBoundingClientRect();
  const glyphs=window.__mountainChecks.glyphs.map(([number,u,v,tx,ty])=>({
    number,x:b.x+b.width*u,y:b.y+b.height*v,tx:b.x+b.width*tx,ty:b.y+b.height*ty,
  })).sort((a,c)=>a.x-c.x);
  const shot={step:d.dataset.sectTutorial,light:[],glyphs:[],obscured:[],outside:[]};
  const ids=['home','center','enemy'];
  const round=n=>Math.round(n*100)/100;
  for(const [i,g] of glyphs.entries()){
    const id=ids[i];
    shot.glyphs.push([id,g.number,round(g.x),round(g.y)]);
    if(tip && g.tx+12>tip.left && g.tx-12<tip.right && g.ty+9>tip.top && g.ty-9<tip.bottom)
      shot.obscured.push(id);
  }
  for(const el of d.querySelectorAll('[data-tutorial-light]')){
    const id=el.dataset.tutorialLight,r=el.getBoundingClientRect(),g=glyphs[ids.indexOf(id)];
    const x=r.x+r.width/2,y=r.y+r.height/2;
    if(r.left<0||r.top<0||r.right>innerWidth||r.bottom>innerHeight) shot.outside.push(id);
    shot.light.push({id,x:round(x),y:round(y),w:round(r.width),h:round(r.height),
      ...(g && {error:round(Math.hypot(x-g.x,y-g.y))})});
  }
  if(tip && (tip.left<0 || tip.right>innerWidth || tip.top<0 || tip.bottom>innerHeight)) shot.outside.push('tip');
  return shot;
}
const trace = async(io,label,required)=>{
  const {page,step,strict}=io;
  const g=await page.evaluate(geometry);
  step('light-'+label,g);
  assert.equal(g.glyphs.length,3,'Missing canvas troop labels');
  for(const id of required) assert(g.light.some(v=>v.id===id),'Missing light '+id);
  if(strict){
    assert.deepEqual(g.obscured,[]);
    assert.deepEqual(g.outside,[]);
    for(const v of g.light){
      if(v.error!=null) assert(v.error<=2,label+' '+JSON.stringify(v));
      assert(Math.min(v.w,v.h)>=44);
    }
  }
  return Object.fromEntries(g.glyphs.map(([id,,x,y])=>[id,{x,y}]));
};
export async function waitForInk(io,pattern,since=0){
  await io.page.waitForFunction(([regex,t])=>window.__mountainChecks.events.some(e=>e.at>=t&&new RegExp(regex).test(e.label)),
    [pattern,since],{timeout:12000});
}
function rights(s){
  const sect=structuredClone(s.sect);
  for(const d of sect.disciples) delete d.progressSec;
  return {schema:s.schemaVersion,sect,records:s.sectRts,evidence:s.daoEvidence,teaching:s.sectTeaching,
    formations:s.daoTiers,steles:s.sectSteles,defense:s.sectDefenseWins,stones:s.spiritStones,
    achievements:s.sectTournament,chief:s.chiefDiscipleId,legacy:s.sectLegacySupplies};
}
export async function lesson(io,phase,held=false){
  const {profile,world,sect,snap,at,use,step,page,drag,tap,raw,phone,writes}=io;
  await profile('novice');
  await world();
  assert.equal(await raw(lessonKey),null);
  const beforeOpen=io.stageLoaded();
  await use('[data-world-rehearsal]');
  await skip(io);
  const onDemand=io.stageLoaded();
  step('on-demand',{beforeOpen,onDemand});
  assert.deepEqual(beforeOpen,[]);
  assert(onDemand.length>0);
  assert.equal(await raw(lessonKey),null);
  await sect();
  await at('[data-sect-main=rehearse]').waitFor();
  if(held) await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide')));
  await wait(100); // Flush the import/pagehide CDP notifications first.
  const before=await raw(mainKey), count=writes.length;
  const start=performance.now();
  const initialPage=JSON.parse(before);
  assert.equal(initialPage.schemaVersion,21);
  await use('[data-sect-main=rehearse]');
  const entered = name=>at(tutor(name)).waitFor({timeout:20000});
  for(const [name,next] of [['home','下一处'],['center','下一处'],['enemy','试着发兵']]){
    await entered(name);
    if(!held) await snap('learn-'+name);
    else await wait(220);
    await trace(io,name,name==='enemy'?['enemy','balance']:[name]);
    if(name==='home'){
      await tap({x:15,y:io.info.height*.56});
      assert.equal(await at(tutor('home')).count(),1,'Dimmed tap leaked');
    }
    await use(page.getByRole('button',{name:new RegExp(next)}));
  }
  await entered('dispatch');
  await wait(220);
  const nodes=await trace(io,'dispatch',['home','center']);
  if(!held) await drag([nodes.home,nodes.center],async()=>{
    await snap('learn-preview',150);
    await trace(io,'preview',['home','center']);
  });
  else { await tap(nodes.home); await tap(nodes.center); }
  await entered('capture');
  if(!held){
    await snap('learn-march',590);
    await waitForInk(io,'易主');
    await snap('learn-capture',145);
  }
  await entered('counter');
  if(!held) await snap('learn-counter',880);
  await entered('skill');
  if(!held) await snap('learn-skill');
  await trace(io,'skill',['skill']);
  const since=await page.evaluate(()=>performance.now());
  await use(page.getByRole('button',{name:/法相降临/}));
  await entered('repel');
  if(!held){
    await waitForInk(io,'^相$',since);
    await snap('learn-avatar',200);
  }
  await entered('surround');
  if(!held) await snap('learn-surround');
  const march=await trace(io,'surround',['home','center','enemy']);
  const [one,two]=phone?['home','center']:['center','home'];
  await drag([march[one],march.enemy]);
  assert.equal(await at(tutor('surround')).count(),1);
  if(!held) await snap('learn-one-wing');
  await tap(march[two]); await tap(march.enemy);
  await entered('siege');
  if(!held) await snap('learn-siege',2150);
  await entered('victory');
  if(!held) await snap('learn-reward');
  await trace(io,'reward',['reward']);
  await use(page.getByRole('button',{name:/演练完成/}));
  await at(openLesson).waitFor({state:'detached'});
  const elapsedMs=Math.round(performance.now()-start);
  assert(elapsedMs<120000);
  if(held){
    const observed=writes.slice(count);
    step('isolated-write-keys',{observed});
    assert.deepEqual(observed,[lessonKey]);
    // Force a fresh serialization, not just a comparison with a dormant slot.
    assert.equal(before,await raw(mainKey));
    await page.evaluate(()=>{
      window.dispatchEvent(new PageTransitionEvent('pageshow'));
      window.dispatchEvent(new PageTransitionEvent('pagehide'));
    });
  } else await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide')));
  const after=await raw(mainKey);
  const a=initialPage,z=JSON.parse(after);
  const changed=Object.keys(z).filter(k=>JSON.stringify(a[k])!==JSON.stringify(z[k]));
  const protectedBytes=JSON.stringify(rights(a)),afterBytes=JSON.stringify(rights(z));
  const keys=writes.slice(count);
  step(held?'save-held':'save-live',{elapsedMs,before:hash(before),after:hash(after),changed,keys,
    rightsBefore:hash(protectedBytes),rightsAfter:hash(afterBytes),exact:before===after});
  assert.equal(afterBytes,protectedBytes);
  if(held) assert(before===after);
  assert.equal(await raw(lessonKey),'1');
  assert(keys.every(k=>[mainKey,mainKey+':previous',lessonKey].includes(k)));
  assert.equal(keys.filter(k=>k===lessonKey).length,1);
  await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow')));
  await at('[data-sect-main=march]').waitFor();
  await use('button[data-sect-tutorial]');
  await skip(io);
  await returnMap(io);
  await use('[data-world-rehearsal]');
  await skip(io);
  step('skip-reopen',{world:2,sect:2,wingOrder:[one,two],gesture:held?'tap':'drag'});
}
export const held=async(io,phase)=>lesson(io,phase,true);

// 16/16 holdings, 10/10 direct entrants, 34/34 people, latest sect authority.
export async function peak(io){
  const {at,use,world,sect,snap,profile,step}=io;
  await profile('peak');
  await world();
  await snap('peak-world');
  await sect();
  await at('[data-sect-tier="3"]').waitFor();
  await snap('peak-sect');
  assert.equal(await at('[data-sect-main]').count(),1);
  assert.equal(await at('[data-sect-report]').count(),0);
  const actions=await at('[data-sect-dock]').evaluateAll(ns=>ns.map(n=>n.dataset.sectDock));
  step('full-mountain',{focus:await at('[data-sect-main]').innerText(),actions});
  assert.deepEqual(actions.sort(),['contest','disciples','halls','income']);
  await use('[data-sect-dock=disciples]');
  await at('dialog[open]').waitFor();
  await snap('peak-disciples');
}
