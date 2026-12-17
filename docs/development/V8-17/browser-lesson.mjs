import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { hash, mainKey } from '../V8-13A/browser-profile.mjs';
import { lessonKey } from '../V8-15B/browser-profile.mjs';
import { openLesson, skip } from '../V8-15B/browser-play.mjs';

function measuredLights() {
  const dialog = document.querySelector('dialog[open][data-sect-tutorial]');
  const board = dialog.querySelector('[data-tutorial-board]').getBoundingClientRect();
  const labels = {home:'青玉主峰',center:'中路灵脉',enemy:'朱砂主峰'};
  const nodes = {};
  // Read a real name's transformed origin before the y-offset of the label.
  // No camera, world coordinates or UI positions are hardcoded here.
  for (const [id,name] of Object.entries(labels)) {
    const glyph = window.__diorama.glyphs.find(([text]) => text===name);
    if (glyph) nodes[id] = {x:board.x+glyph[2]*board.width,y:board.y+glyph[3]*board.height};
  }
  const center = b => ({x:b.x+b.width/2,y:b.y+b.height/2});
  const round = n => Math.round(n*100)/100;
  const lights = [...dialog.querySelectorAll('[data-tutorial-light]')].map(el=>{
    const id = el.dataset.tutorialLight, r = el.getBoundingClientRect(), c = center(r);
    const control = dialog.querySelector('[data-petal="'+id+'"],[data-lesson-anchor="'+id+'"]');
    const anchor = control ? center(control.getBoundingClientRect()) : nodes[id];
    const error = anchor ? round(Math.hypot(c.x-anchor.x,c.y-anchor.y)) : null;
    return {id,x:round(c.x),y:round(c.y),w:round(r.width),h:round(r.height),error,
      inside:r.left>=-.5 && r.top>=-.5 && r.right<=innerWidth+.5 && r.bottom<=innerHeight+.5};
  });
  return {step:dialog.dataset.sectTutorial,lights};
}
function rights(state) {
  const sect = structuredClone(state.sect);
  for (const disciple of sect.disciples) delete disciple.progressSec;
  return {schema:state.schemaVersion,sect,records:state.sectRts,evidence:state.daoEvidence,teaching:state.sectTeaching,
    formations:state.daoTiers,steles:state.sectSteles,defense:state.sectDefenseWins,stones:state.spiritStones,
    achievements:state.sectTournament,chief:state.chiefDiscipleId,legacy:state.sectLegacySupplies};
}

export async function rehearsal(io,freeze=false) {
  const {profile,world,sect,at,snap,page,step,drag,tap,use,raw,writes} = io;
  await profile('novice');
  await world();
  assert.equal(await raw(lessonKey),null);
  await use('[data-world-rehearsal]');
  await skip(io);
  assert.equal(await raw(lessonKey),null);
  await sect();
  await at('[data-sect-main=rehearse]').waitFor();
  // Alternate run isolates the host autosave from the in-memory lesson.
  if (freeze) await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide')));
  await wait(110);
  const before = await raw(mainKey), count=writes.length;
  const start = performance.now();
  await use('[data-sect-main=rehearse]');
  const button = name=>page.getByRole('button',{name,exact:true});
  const enter = async (name,required=[],picture,ms=220) => {
    await at('dialog[open][data-sect-tutorial="'+name+'"]').waitFor({timeout:24000});
    await wait(ms);
    const g = await page.evaluate(measuredLights);
    step('lesson-'+name,g);
    if (picture && !freeze) await snap('learn-'+picture,0);
    assert.equal(g.step,name);
    for (const key of required) {
      const l = g.lights.find(v=>v.id===key);
      assert(l,'missing light '+name+'/'+key);
      if (io.strict) {
        assert(l.inside && l.error!==null && l.error<2 && Math.min(l.w,l.h)>=44, JSON.stringify(l));
      }
    }
    return Object.fromEntries(g.lights.map(e=>[e.id,{x:e.x,y:e.y}]));
  };
  for (const key of ['home','center','enemy']) {
    await enter(key,key==='enemy'?[key,'balance']:[key],key==='home'?'home':null);
    if(key==='home') {
      await tap({x:14,y:io.info.height*.55});
      assert.equal(await at('dialog[data-sect-tutorial=home]').count(),1);
    }
    await use(button(key==='enemy'?'试着发兵':'下一处'));
  }
  const points = await enter('dispatch',['home','center'],'dispatch');
  if (freeze) { await tap(points.home); await tap(points.center); }
  else await drag([points.home,points.center]);
  await enter('capture',[]);
  const rally = await enter('openRally',['home']);
  await tap(rally.home);
  await enter('rally',['rally'],'rally',330);
  await use('[data-petal=rally]');
  const target = await enter('rallyTarget',['center']);
  await tap(target.center);
  await enter('counter');
  const up = await enter('openUpgrade',['home']);
  await tap(up.home);
  await enter('upgrade',['upgrade'],'upgrade',330);
  await use('[data-petal=upgrade]');
  await enter('skill',['skill'],'skill');
  await use(button('法相降临'));
  await enter('repel');
  const strike = await enter('surround',['home','center','enemy']);
  if (freeze) {
    await tap(strike.center); await tap(strike.enemy);
    assert.equal(await at('dialog[data-sect-tutorial=surround]').count(),1);
    await tap(strike.home); await tap(strike.enemy);
  } else {
    await drag([strike.home,strike.center,strike.enemy],()=>snap('learn-sweep',140));
  }
  await enter('siege');
  await enter('victory',['reward'],'reward');
  await use(button('演练完成'));
  await at(openLesson).waitFor({state:'detached'});
  const elapsedMs = Math.round(performance.now()-start);
  assert(elapsedMs<120000);
  if (freeze) {
    assert.deepEqual(writes.slice(count),[lessonKey]);
    assert.equal(await raw(mainKey),before);
    await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow')));
  }
  await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide')));
  const after = await raw(mainKey);
  const a = JSON.parse(before), b = JSON.parse(after);
  const A = hash(JSON.stringify(rights(a))), B = hash(JSON.stringify(rights(b)));
  const changed = Object.keys(b).filter(k=>JSON.stringify(a[k])!==JSON.stringify(b[k]));
  const keys = writes.slice(count);
  step('save-proof',{freeze,elapsedMs,gesture:freeze?'tap':'sweep',keys,changed,before:hash(before),after:hash(after),
    rightsBefore:A,rightsAfter:B,exact:before===after});
  assert.equal(A,B);
  if (freeze) assert(before===after);
  assert.equal(await raw(lessonKey),'1');
  assert(keys.every(k=>[mainKey,mainKey+':previous',lessonKey].includes(k)));
  assert.equal(keys.filter(k=>k===lessonKey).length,1);
  await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow')));
  await at('[data-sect-main=march]').waitFor();
  await use('button[data-sect-tutorial]');
  await skip(io);
  step('reopen-skip');
}
export const held = io => rehearsal(io,true);
