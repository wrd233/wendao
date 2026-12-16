import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { hash, markKey, runKey } from '../V8-13A/browser-profile.mjs';
import { battle, values, view, stamp, unchanged, align } from './browser-inspect.mjs';
import { listen, phaseCheck, trails } from './browser-fx.mjs';

const gate = '[data-sword-phase]';
const guide = '[data-sword-guide]';
const active = async io => (await io.side()).active;
const current = async io => (await active(io)).run.battle;
const plain = data => JSON.parse(JSON.stringify(data));
const hit = async (io, el, keyboard=false) => {
  await el.waitFor();
  if (!keyboard) return io.use(el);
  for (let n=0;n<16;n++) {
    if (await el.evaluate(e=>e===document.activeElement)) return io.press('Enter');
    await io.press('Tab');
  }
  assert.fail('Tab could not reach '+await el.innerText());
};

async function entrance(io, expected, main) {
  const { at } = io;
  await at('[data-sword-main='+main+']').waitFor();
  assert.equal(await at(gate).getAttribute('data-sword-phase'),String(expected));
  assert.equal(await at('[data-sword-main]').count(),1);
  assert.equal(await at('[data-sword-form]').count(),0);
  if (expected<3) assert.doesNotMatch(await at(gate).innerText(),/深冢远征|五种兵形/);
  const layout = await at('.sd-page').evaluate(p=>({ extras:p.scrollHeight-p.clientHeight,
    controls:[...p.querySelectorAll('button')].map(b=>b.dataset.sword) }));
  io.step('entry-'+main, { phase:expected,...layout });
  if (io.strict) assert.equal(layout.extras,0);
}

async function read(io, keyboard=false) {
  const { at, page, sword } = io;
  for (const id of ['enemy','player','energy','piles']) {
    await at('[data-coach='+id+'] .sd-spot-frame').waitFor();
    if (!keyboard) {
      await io.snap('look-'+id,140);
      if (id==='enemy') {
        const off = await io.action('end').boundingBox();
        const x = off.x+off.width/2, y = off.y+off.height/2;
        if (io.phone) await page.touchscreen.tap(x,y); else await page.mouse.click(x,y);
        io.info.gestures++;
        assert.equal(await sword('tutorial').getAttribute('data-step'),id);
        assert.equal(await at(battle).getAttribute('data-turn'),'1');
        io.step('outside-click-blocked',{x,y});
      }
    }
    await hit(io, sword(!keyboard && id==='player'?'tutorial-look':'tutorial-next'), keyboard);
  }
}

async function duel(io, engine, keyboard=false) {
  const {at,sword} = io;
  let state = engine.startTutorial();
  const trace = [];
  for (const id of ['guard','strike','end','sunder','finish']) {
    await at('[data-coach='+id+'] .sd-spot-frame').waitFor();
    const target = at(guide);
    const b = state.battle;
    assert.deepEqual(await view(at(battle)), values(b));
    assert.equal(await sword('tutorial').getAttribute('data-step'),id);
    assert.equal(await target.count(),1);
    const uid = engine.tutorialGuide(state).target;
    const action = id==='end'?{type:'end'}:{type:'play',uid};
    const next = engine.stepTutorial(state,action);
    if (id !== 'end') {
      assert.equal(await target.getAttribute('data-card-id'),id);
      await hit(io,target,keyboard);
      const cue = at('[data-preview="'+uid+'"]');
      await cue.waitFor({state:'attached'});
      assert.deepEqual(await view(cue), values(engine.stepBattle(b,action)));
      assert.deepEqual(await view(at(battle)), values(b));
      if (!keyboard) {
        if (id==='guard') assert.match(await at('[data-sword-intent]').innerText(),/全挡/);
        if (id==='sunder') assert.match(await at(battle).innerText(),/即将破定/);
        await io.snap('select-'+id,250);
      }
    } else {
      assert.equal(next.battle.stats.blocked,10);
      if (!keyboard) await io.snap('look-end',90);
    }
    trace.push({ id, from:values(b), to:values(next.battle) });
    if (keyboard) await hit(io,target,true);
    else {
      const capture = {guard:{hit:'shield'},strike:{hit:'slash'},end:{resolve:'guarded'},sunder:{hit:'broken'}}[id];
      const fx = await io.take('lesson-'+id,()=>io.use(target),capture,['guard','strike'].includes(id)?440:90);
      phaseCheck(fx, id==='end'?'intent lunge resolve deal':'cast hit');
      if (id==='guard') trails(fx,'guard');
      if (id==='strike') trails(fx,'enemy','posture');
      if (id==='sunder') assert(fx.marks.includes('break'));
      if (id==='end') assert(fx.words.some(line=>line.includes('10')));
      if (id==='finish' && io.strict) {
        const last = fx.meter.enemy?.last;
        assert(last && last[0] < 1 && last[1] < 1 && last[2] === '0', 'closing frame incomplete');
      }
    }
    state = next;
  }
  assert.deepEqual([state.battle.result,state.battle.turn,state.battle.stats.taken],['won',2,0]);
  io.step(keyboard?'duel-keyboard':'duel',{trace,taken:state.battle.stats.taken,interrupts:state.battle.stats.interrupts});
}

async function draft(io, skip=false, keyboard=false) {
  const {at,sword} = io;
  const el = id => at('[data-testid=draft-'+id+']');
  const choose = id => hit(io, el(id),keyboard);
  await el('skip').waitFor();
  const field = at('[data-testid=sword-tutorial-draft]');
  assert.equal(await field.locator('[data-testid^=draft-card-]').count(),3);
  assert.match(await field.innerText(),/11\s*张/);
  if (!skip) await io.snap('draft');
  await choose(skip?'skip':'card-cloud');
  await el('relic').waitFor();
  assert.match(await field.innerText(),skip?/11\s*张/:/12\s*张/);
  await choose('relic');
  await el('map').waitFor();
  const shield = (await at('.sd-lesson-numbers').innerText()).replace(/\s/g,'');
  assert.equal(shield,skip?'9→11':'7→9');
  if (!skip) await io.snap('relic');
  await choose('map');
  const routes = [];
  for (const route of keyboard?['battle']:['camp','battle','elite']) {
    await choose('route-'+route);
    assert.equal(await el('route-'+route).getAttribute('aria-pressed'),'true');
    routes.push([route,await at('.sd-lesson-foes').innerText()]);
  }
  if (!skip) await io.snap('route');
  await choose('finish');
  await sword('tutorial-return').waitFor();
  if (!skip) await io.snap('complete');
  io.step(skip?'skip-reward':'take-reward',{ shield,routes,keyboard });
}

export async function lesson(io, engine) {
  const {at,use,sword,step} = io;
  await listen(io);
  await entrance(io,1,'rehearse');
  await io.snap('entry');
  await align(io);
  const start = performance.now();
  const before = await stamp(io);
  await use(sword('rehearse'));
  await read(io);
  await duel(io,engine);
  await draft(io);
  await unchanged(io,before,'tutorial-complete',true);
  step('pointer-full',{ms:Math.round(performance.now()-start)});
  await use(sword('tutorial-return'));
  await entrance(io,1,'shallow');
  await io.snap('shallow');
  await use(sword('rehearse'));
  await use(sword('duel'));
  await at('[data-coach=guard]').waitFor();
  await use(sword('tutorial-skip'));
  await sword('tutorial').waitFor({state:'detached'});
  await entrance(io,1,'shallow');
  if (io.strict && !io.phone) {
    for (let n=0;n<2;n++) {
      await use(sword('rehearse'));
      await use(sword('read'));
      await at('[data-coach=enemy]').waitFor();
      await io.press('Escape');
      await sword('tutorial').waitFor({state:'detached'});
      await sword('rehearse').waitFor();
    }
    step('escape-reentry',{repeats:2});
  }
  await use(sword('exit'));
  await use(sword('open-tutorial'));
  await at('[data-coach=enemy]').waitFor();
  await use(sword('tutorial-exit'));
  await sword('open-tomb').waitFor();
  assert.equal(await io.side(),null);
  assert.equal((await io.main()).swordTrials.tombCleared,0);
  step('skip-and-shelf-reopen',{mark:await io.raw(markKey)});
}

async function replay(io,engine) {
  const {at,phone,use,sword,page} = io;
  const saved = await current(io);
  await align(io);
  const before = await stamp(io);
  assert(before.deck);
  await use(sword('rehearse'));
  await io.snap('chapters');
  await use(sword('duel'));
  await at('[data-coach=guard]').waitFor();
  await use(guide);
  await use(guide);
  await at('[data-coach=strike]').waitFor();
  if (phone) await use(sword('tutorial-exit')); else await io.press('Escape');
  await sword('tutorial').waitFor({state:'detached'});
  await unchanged(io,before,'partial-live-replay');
  const beforeFull = await stamp(io);
  await page.emulateMedia({reducedMotion:'reduce'});
  await at('.wj-stage[data-fx-power=still]').waitFor();
  await hit(io,sword('rehearse'),!phone);
  await hit(io,sword(phone?'draft':'read'),!phone);
  if (!phone) {
    await read(io,true);
    await duel(io,engine,true);
  }
  await draft(io,true,!phone);
  assert.equal(await sword('tutorial-shallow').count(),0);
  await hit(io,sword('tutorial-return'),!phone);
  await sword('tutorial').waitFor({state:'detached'});
  await unchanged(io,beforeFull,'live-replay-'+(phone?'draft':'keyboard'),true);
  const still = await io.snap('rejoined');
  assert.equal(still.loops,0);
  await page.emulateMedia({reducedMotion:'no-preference'});
  await at('.wj-stage[data-fx-power='+(phone?'eco':'rich')+']').waitFor();
  assert.deepEqual(await current(io),saved);
  assert.deepEqual(await view(at(battle)),values(saved));
  io.step('return-to-live',{actions:(await active(io)).actions, hp:saved.hp});
}

async function start(io, phase=1, mode='shallow') {
  await entrance(io,phase,mode);
  await io.use(io.sword(mode));
  await io.use('[data-sword-node="1"]');
  await io.at(battle).waitFor();
  if (phase===1) assert.equal(await io.at('[data-sword-action=soul],[data-sword-action=switch],[data-sword-action=domain]').count(),0);
  const session = await active(io);
  assert.equal(session.run.route.length,mode==='deep'?15:6);
  return session.run.battle;
}

async function settled(io) {
  await io.page.waitForFunction(()=>{
    const s = document.querySelector('.wj-stage');
    return !s || s.dataset.fxPhase==='idle';
  });
}

async function preview(io, engine, b, uid) {
  const card = io.at('[data-sword-card="'+uid+'"]');
  const before = await io.raw(runKey);
  await io.use(card);
  const projected = io.at('[data-preview="'+uid+'"]');
  await projected.waitFor({state:'attached'});
  assert.deepEqual(await view(projected),values(engine.stepBattle(b,{type:'play',uid})));
  assert.equal(await io.raw(runKey),before);
  return card;
}

async function persisted(io, engine, b, action) {
  const next = plain(engine.stepBattle(b,action));
  const live = await current(io);
  assert.deepEqual(live,next,'entire saved battle differs from stepBattle');
  assert.deepEqual(await view(io.at(battle)),values(next));
  return live;
}

async function question(io) {
  const {at, phone, use, press} = io;
  const word = at('[data-sword-keyword=破定]');
  if (phone) await use(word);
  else { await word.hover(); io.info.gestures++; }
  const tip = at('[data-sword-tip=破定]');
  await tip.waitFor();
  await io.snap('posture-tip');
  assert.match(await tip.innerText(),/增伤|伤害|打断/);
  if (phone) await use(word); else await press('Escape');
  await tip.waitFor({state:'detached'});
  await use('[data-sword-intent]');
  await at('.wj-folio').waitFor();
  await press('Escape');
  await at('.wj-folio').waitFor({state:'detached'});
  assert(await at(battle).isVisible());
}

async function speed(io, fast) {
  await io.use(io.action('speed'));
  assert.equal(await io.action('speed').getAttribute('aria-pressed'),String(fast));
  assert.equal(await io.raw('wendao:sword-speed'), fast?'2':'1');
}

// Three physical inputs in quick succession. The second release must not
// become the next turn's command. Verify the action stream, not just the UI.
async function burst(io, engine, b) {
  const { page, phone } = io;
  const point = await io.action('end').boundingBox();
  const initial = (await active(io)).actions.length;
  const x = point.x+point.width/2, y = point.y+point.height/2;
  const hit = () => phone?page.touchscreen.tap(x,y):page.mouse.click(x,y);
  await page.evaluate(() => {
    const times = [];
    const receive = event => {
      if (event.isTrusted) times.push([event.timeStamp,performance.now(),
        document.querySelector('.wj-stage')?.dataset.fxPhase]);
    };
    document.addEventListener('pointerup', receive, true);
    window.endTaps = () => {
      document.removeEventListener('pointerup', receive, true);
      return times.map(([stamp,now,phase])=>[Math.round(stamp-times[0][0]),Math.round(now-times[0][1]),phase]);
    };
  });
  const when = performance.now();
  await hit();
  // In the final run deliberately stretch the repeated releases beyond the
  // first fast-end film. Each consecutive gap should remain a quick tap.
  if (io.strict) await wait(185);
  await hit();
  if (io.strict) await wait(185);
  await hit();
  const elapsed = Math.round(performance.now()-when);
  const releases = await page.evaluate(()=>window.endTaps());
  io.info.gestures += 3;
  await settled(io);
  const ends = (await active(io)).actions.slice(initial);
  io.step('burst',{count:3,elapsed,releases,ends});
  assert.equal(releases.length,3);
  assert.deepEqual(ends,[{type:'end'}]);
  return persisted(io,engine,b,{type:'end'});
}

async function reload(io, fast) {
  const saved = await io.raw(runKey);
  const old = await current(io);
  await io.page.reload();
  await io.hub();
  await io.enter();
  await io.use(io.sword('open-tomb'));
  await io.use(io.sword('resume'));
  await io.at(battle).waitFor();
  assert.equal(await io.raw(runKey),saved);
  assert.deepEqual(await view(io.at(battle)),values(old));
  assert.equal(await io.action('speed').getAttribute('aria-pressed'),String(fast));
  io.step('reload',{fast,sha256:hash(saved),actions:(await active(io)).actions.length});
}

// An additional final regression: finish the turn while a fresh card still
// flies. A real touch stream (or a desktop second click) is followed by a
// second physical release on 收剑 with no deliberate sleep in between.
async function quickEnd(io, engine) {
  const {page,phone} = io;
  const old = await active(io);
  const b = old.run.battle;
  const play = engine.legalActions(b).find(a=>a.type==='play');
  const card = await preview(io,engine,b,play.uid);
  await wait(200);
  const box = await io.action('end').boundingBox();
  const x = box.x+box.width/2, y = box.y+box.height/2;
  if (phone) await io.swipe(card); else await io.use(card);
  const time = performance.now();
  const phase = await io.at(battle).getAttribute('data-fx-phase');
  if (phone) await page.touchscreen.tap(x,y); else await page.mouse.click(x,y);
  io.info.gestures++;
  const elapsed = Math.round(performance.now()-time);
  await settled(io);
  const now = await active(io);
  const pair = now.actions.slice(old.actions.length);
  io.step('quick-end',{phase,elapsed,pair});
  assert.deepEqual(pair, [play,{type:'end'}]);
  await persisted(io,engine,engine.stepBattle(b,play),{type:'end'});
}

// Minimal independent reproduction, not a substitute for either full run.
export async function seal(io,engine) {
  await io.use(io.sword('skip-tutorial'));
  const b = await start(io);
  await speed(io,true);
  await burst(io,engine,b);
}

export async function firstBattle(io, engine) {
  const { use, sword, at, phone } = io;
  await listen(io);
  await use(sword('skip-tutorial'));
  let b = await start(io);
  assert.equal(await io.raw(markKey),null);
  await io.snap('battle');
  await question(io);
  const uid = b.hand.find(c=>c.id==='cloudSplit').uid;
  const card = await preview(io,engine,b,uid);
  await wait(220);
  const slow = await io.take('real-flight',()=>phone?io.swipe(card):use(card),{cast:'flying',hit:'real-hit'});
  phaseCheck(slow,'cast hit');
  assert(slow.flight && slow.marks.includes('slash'));
  b = await persisted(io,engine,b,{type:'play',uid});
  const expectedHash = hash(JSON.stringify(b));
  io.step('first-card',{uid,expectedHash,seed:b.seed});
  await replay(io,engine);
  // Take the unbroken opening charge deliberately. The normal guard in this
  // fixture is too small; both the ward and the life bar must slide.
  const reply = await io.take('real-end',()=>use(io.action('end')),
    {intent:'intent',lunge:'lunge',resolve:'wounded',deal:'deal'});
  phaseCheck(reply,'intent lunge resolve deal');
  assert(reply.marks.includes('wound'));
  assert(reply.delays.length>=3 && reply.discarded>0);
  assert(Math.max(...reply.delays)>=80, 'missing stagger');
  trails(reply,'player');
  b = await persisted(io,engine,b,{type:'end'});
  assert(b.stats.taken>0);
  await speed(io,true);
  const strike = engine.legalActions(b).find(a=>a.type==='play');
  const next = await preview(io,engine,b,strike.uid);
  const fast = await io.take('real-fast',()=>use(next));
  phaseCheck(fast,'cast hit');
  const ms = fx => fx.phases.find(([step])=>step==='idle')?.[1];
  assert(fast.fast && !slow.fast && ms(fast)<ms(slow));
  io.step('fast-comparison',{normalMs:ms(slow),fastMs:ms(fast),ratio:Math.round(1000*ms(fast)/ms(slow))/1000});
  b = await persisted(io,engine,b,strike);
  await io.snap('fast');
  await burst(io,engine,b);
  await reload(io,true);
  if (io.strict) await quickEnd(io,engine);
}

export async function motion(io,engine) {
  await listen(io);
  await io.use(io.sword('skip-tutorial'));
  let b = await start(io);
  assert.equal(await io.at(battle).getAttribute('data-fx-power'),'still');
  const uid = b.hand.find(c=>c.id==='cloudSplit').uid;
  const card = await preview(io,engine,b,uid);
  const fx = await io.take('still-card',()=>io.use(card));
  phaseCheck(fx,'');
  b = await persisted(io,engine,b,{type:'play',uid});
  io.step('first-card',{uid,expectedHash:hash(JSON.stringify(b)),seed:b.seed});
  const end = await io.take('still-end',()=>io.use(io.action('end')));
  phaseCheck(end,'');
  await persisted(io,engine,b,{type:'end'});
  const calm = await io.snap('still');
  assert.equal(calm.loops,0);
}

async function glimpse(io) {
  const tip = io.at('[data-coach=arts]');
  const start = performance.now();
  await tip.waitFor();
  const cue = await tip.innerText();
  await io.snap('arts-'+io.info.kind);
  await tip.waitFor({state:'detached'});
  const elapsed = Math.round(performance.now()-start);
  io.step('arts-once',{elapsed,cue});
  assert(elapsed>=4400 && elapsed<6200);
}

export async function advanced(io,engine) {
  const {at,use,sword,press} = io;
  await entrance(io,3,'deep');
  await at('[data-sword-story=deep]').waitFor();
  assert.equal(await at('[data-sword-story=shallow] span').count(),3);
  await io.snap('deep');
  await use(sword('loadout'));
  const forms = at('[data-sword-form]');
  await forms.first().waitFor();
  assert.equal(await forms.count(),5);
  await io.snap('loadout');
  for (const i of [1,2,3,4,0]) {
    await use(forms.nth(i));
    assert.equal(await forms.nth(i).getAttribute('aria-pressed'),'true');
  }
  await press('Escape');
  await forms.first().waitFor({state:'detached'});
  await use(sword('more'));
  await sword('paths').waitFor();
  assert(await sword('puzzles').isVisible() && await sword('exam').isVisible());
  await press('Escape');
  await use(sword('to-shallow'));
  await entrance(io,3,'shallow');
  await use(sword('to-deep'));
  let b = await start(io,3,'deep');
  await glimpse(io);
  assert(await io.action('switch').isVisible());
  assert(await io.action('soul').isVisible());
  await use(io.action('switch'));
  await settled(io);
  b = await persisted(io,engine,b,{type:'switch'});
  await reload(io,false);
  await wait(250);
  assert.equal(await at('[data-coach=arts]').count(),0);
  io.step('arts-reopen',{repeated:false,form:b.form});
}

// Five cleared stages are imported, not claimed as browser victories. The
// transition 5 -> 6 is real: play the last guardian, re-read V21 and enter
// the newly unlocked second chapter. No victory flag or injected input.
export async function cross(io,engine) {
  const {at,use,sword,phone} = io;
  await entrance(io,1,'shallow');
  let b = await start(io);
  const stage = await active(io);
  assert.equal(stage.from,5);
  assert.equal(stage.formal,true);
  await speed(io,true);
  const moves = [];
  while (b.result==='playing' && moves.length<80) {
    const action = engine.decide({...b,soulReady:false,domainReady:false},'read');
    const next = plain(engine.stepBattle(b,action));
    assert.notDeepEqual(next,b);
    if (action.type==='play') {
      const card = at('[data-sword-card="'+action.uid+'"]');
      if (phone) await io.swipe(card);
      else { await use(card); await use(card); }
    } else {
      assert.equal(action.type,'end');
      await use(io.action('end'));
    }
    await settled(io);
    moves.push(action);
    if (next.result==='playing') assert.deepEqual(await current(io),next);
    b = next;
  }
  await sword('result').waitFor();
  assert.equal(b.result,'won');
  assert.equal((await io.main()).swordTrials.tombCleared,6);
  assert.equal((await io.side()).active,undefined);
  assert.equal(await at('[data-sword-story=shallow] span').count(),3);
  await io.snap('first-win');
  io.step('shallow-win',{from:5,to:6,seed:stage.seed,turns:b.turn,plays:b.stats.plays,moves});
  await use(sword('back'));
  await entrance(io,2,'shallow');
  assert.equal(await at('[data-sword-story=shallow]').count(),0);
  await io.snap('second-gate');
  await start(io,2);
  await glimpse(io);
  assert(await io.action('soul').isVisible());
}
