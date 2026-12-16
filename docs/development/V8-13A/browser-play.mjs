import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { hash, mainKey, markKey, runKey } from './browser-profile.mjs';

const battle='[data-sword-battle]';
const overlay='dialog[open][data-sheet="gear:sword-deck-lore"]';
const values=b=>[b.hp,b.block,b.energy,b.enemy.hp,b.enemy.poise];
const view=el=>el.evaluate(e=>['playerHp','guard','energy','foeHp','posture'].map(key=>Number(e.dataset[key])));
const faceCentre=el=>el.locator('.wj-slip-face').evaluate(e=>{const r=e.getBoundingClientRect();return r.y+r.height/2;});
const trim=s=>s.replace(/\s+/g,' ').trim();

async function stamp(io) {
  const data=await io.page.evaluate(()=>Object.fromEntries(Object.keys(localStorage).map(k=>[k,localStorage.getItem(k)])));
  const fingerprint=k=>k in data?hash(data[k]):null;
  return {main:fingerprint(mainKey),deck:fingerprint(runKey),intro:data[markKey]??null,
    others:hash(JSON.stringify(Object.keys(data).sort().filter(k=>![mainKey,runKey,markKey].includes(k)).map(k=>[k,data[k]]))),
    writeIndex:io.writes.length};
}

// App.tsx saves the running main world every 15 s even at the card table.
// Observe a genuine, unrelated autosave BEFORE opening the practice overlay;
// never suppress that timer or exempt main/previous keys from the byte test.
async function alignSave(io,force=false) {
  const age=await io.page.evaluate(()=>performance.now());
  if(!force && age<6200) return;
  const previous=await io.raw(mainKey), real=await io.raw(runKey);
  const start=performance.now(), index=io.writes.length;
  await io.page.waitForFunction(({key,previous})=>localStorage.getItem(key)!==previous,
    {key:mainKey,previous},{timeout:23000,polling:60});
  await io.page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>resolve())));
  const updates=io.writes.slice(index);
  assert(updates.includes(mainKey),'world save event not observed');
  assert(!updates.includes(markKey) && !updates.includes(runKey));
  assert.equal(await io.raw(runKey),real);
  io.step('autosave-control',{ms:Math.round(performance.now()-start),updates});
}

async function isolated(io,id,before,completed=false) {
  const after=await stamp(io);
  const changes=io.writes.slice(before.writeIndex,after.writeIndex);
  io.step(id,{before,after,changes});
  assert.equal(after.main,before.main,'V21 changed');
  assert.equal(after.deck,before.deck,'real journey changed');
  assert.equal(after.others,before.others,'other local data changed');
  assert.equal(after.intro,completed?'done':before.intro);
  assert.deepEqual(changes,completed&&before.intro!=='done'?[markKey]:[],'unexpected storage write');
}

// Compare both the projected state and visible ink numbers with the true move.
// Keep the before-save untouched until the second press/upward swipe.
async function projection(io,uid,b,next,method) {
  const {at}=io;
  const live=at(battle), cue=at('[data-preview="'+uid+'"]');
  await cue.waitFor();
  assert.deepEqual(await view(live),values(b),method+' mutated current state');
  assert.deepEqual(await view(cue),values(next),method+' differed from stepBattle');
  const deltas=await live.locator('[data-meter]').evaluateAll(nodes=>Object.fromEntries(nodes.map(n=>{
    const delta=n.querySelector('[data-delta]');
    return [n.dataset.meter,delta?Number(delta.innerText.replace(/[^\d+-]/g,'')):0];
  })));
  assert.deepEqual(deltas,{player:next.hp-b.hp,guard:next.block-b.block,
    enemy:next.enemy.hp-b.enemy.hp,posture:next.enemy.poise-b.enemy.poise});
  const badges=await live.locator('[data-projected]').evaluateAll(ns=>ns.map(n=>n.dataset.projected));
  if(next.stats.interrupts>b.stats.interrupts) {
    assert(badges.includes('interrupt'));
    assert.match(await at('[data-projected=interrupt]').innerText(),/即将破定.*打断蓄力/);
  }
  return {method,uid,from:values(b),to:values(next),deltas,badges};
}

const stages=['guard','strike','end','sunder','finish'];
async function lesson(io,engine,keyboard=false) {
  const {at,phone,step,snap,sword,page,use,press}=io;
  const start=performance.now();
  const trace=[];
  let state=engine.startTutorial();
  const identified=at('[data-sword-guide]');
  const tutor=sword('tutorial');
  const status=at('[data-sword-intent]');
  if(keyboard) await press('Tab');
  for(const id of stages) {
    await at('[data-sword=tutorial][data-step='+id+']').waitFor();
    assert.equal(await identified.count(),1);
    const guide=engine.tutorialGuide(state);
    assert.equal(guide.id,id);
    const b=state.battle;
    assert.deepEqual(await view(at(battle)),values(b));
    if(keyboard) assert(await identified.evaluate(n=>document.activeElement===n),'keyboard focus: '+id);
    const a=id==='end'?{type:'end'}:{type:'play',uid:guide.target};
    const next=engine.stepTutorial(state,a);
    if(id==='end') {
      assert.equal(await identified.getAttribute('data-sword-action'),'end');
      if(!keyboard) await snap('lesson-end');
      if(keyboard) await press('Enter'); else await use(identified);
      await at('[data-sword=tutorial][data-step=sunder]').waitFor();
      assert.equal(next.battle.stats.blocked,10);
      assert.equal(next.battle.hp,b.hp);
      assert.match(await status.innerText(),/18/);
      assert.deepEqual([next.battle.turn,next.battle.enemy.poise],[2,8]);
      const feedback=at('[data-stroke=guard]');
      await feedback.waitFor();
      const line=trim(await feedback.innerText());
      assert.match(line,/10.*气血无损/);
      trace.push({id,from:values(b),to:values(next.battle),line});
      if(!keyboard) await snap('lesson-blocked',165);
    } else {
      assert.equal(await identified.getAttribute('data-card-id'),id);
      assert.equal(await tutor.getAttribute('data-step'),id);
      const predicted=engine.stepBattle(b,a);
      assert.deepEqual(next.battle,predicted);
      if(id==='guard') {
        assert.match(await status.innerText(),/10/);
        if(!keyboard) await snap('lesson-start');
      }
      let mode='touch';
      if(!keyboard&&!phone) {
        await identified.hover();
        await projection(io,guide.target,b,predicted,'hover');
        assert.equal(await identified.getAttribute('aria-pressed'),'false');
        mode='hover+click';
      }
      if(keyboard) {await press('Enter'); mode='keyboard';} else await use(identified);
      assert.equal(await identified.getAttribute('aria-pressed'),'true');
      const preview=await projection(io,guide.target,b,predicted,mode);
      if(id==='guard') {
        assert(preview.badges.includes('block'));
        assert.match(await status.innerText(),/可全挡/);
      }
      if(id==='sunder') assert.equal(next.battle.stats.interrupts,1);
      trace.push({id,...preview});
      if(!keyboard) await snap('lesson-'+id,240);
      if(keyboard) await press('Enter'); else await use(identified);
      if(id==='sunder') {
        await at('[data-stroke=break]').waitFor();
        const line=trim(await at('[data-stroke=break]').innerText());
        assert.match(line,/破定.*蓄力.*断/);
        trace.at(-1).line=line;
        if(!keyboard) await snap('lesson-broken',185);
      }
    }
    state=next;
  }
  await sword('tutorial-again').waitFor();
  assert.equal(await tutor.getAttribute('data-step'),'won');
  const recap=trim(await tutor.innerText());
  assert.match(recap,/10.*18.*34/);
  assert.deepEqual([state.battle.turn,state.battle.stats.taken,state.battle.result],[2,0,'won']);
  const ms=Math.round(performance.now()-start);
  if(!keyboard) await snap('lesson-won');
  step(keyboard?'lesson-keyboard':'lesson',{ms,trace,recap,turns:state.battle.turn,taken:state.battle.stats.taken});
  if(keyboard) assert(await page.evaluate(()=>document.activeElement?.tagName==='H2'));
}

async function reenter(io,engine) {
  const {at,sword,step,page,snap,press,phone,use}=io;
  const real=await io.side();
  const b=real.active.run.battle;
  assert.equal(b.mode,'tomb');
  assert(real.active.actions.length>=2);
  await alignSave(io,true);
  const before=await stamp(io);
  assert(before.deck);
  await use(sword('rehearse'));
  await at('[data-sword=tutorial][data-step=guard]').waitFor();
  await use(at('[data-sword-guide]'));
  await use(at('[data-sword-guide]'));
  await at('[data-sword=tutorial][data-step=strike]').waitFor();
  await snap('reentry');
  if(phone) await use('[aria-label="退出演练"]'); else await press('Escape');
  await sword('tutorial').waitFor({state:'detached'});
  await sword('rehearse').waitFor();
  assert.deepEqual(await io.side(),real);
  assert.deepEqual(await view(at(battle)),values(b));
  await isolated(io,'partial-rehearsal-in-fight',before);
  await snap('back-to-fight');
  // Repeat under the OS preference; the desktop path uses Tab and Enter
  // without directly focusing elements or synthesizing JavaScript clicks.
  await page.emulateMedia({reducedMotion:'reduce'});
  await at('html[data-ink-power=still]').waitFor({state:'attached'});
  const reduced=await snap('still');
  assert.equal(reduced.motion,0);
  if(!phone) {
    const prior=await stamp(io);
    await use(sword('rehearse'));
    await lesson(io,engine,true);
    assert.equal(await sword('tutorial-shallow').count(),0,'would overwrite real match');
    await use(sword('tutorial-return'));
    await sword('rehearse').waitFor();
    await isolated(io,'full-rehearsal-in-fight',prior,true);
  }
  await page.emulateMedia({reducedMotion:'no-preference'});
  const restored=phone?'eco':'rich';
  await at('html[data-ink-power='+restored+']').waitFor({state:'attached'});
  assert.deepEqual(await io.side(),real);
  step('reduced-motion',{reduced:reduced.power,restored,animations:reduced.motion,actions:real.active.actions});
}

async function tooltip(io,term,root,id) {
  const {at,phone,use,press,snap,step}=io;
  const word=root.locator('[data-sword-keyword="'+term+'"]').first();
  if(phone) await use(word); else await word.hover();
  const note=at('[data-sword-tip="'+term+'"]');
  await note.waitFor();
  const text=trim(await note.innerText());
  assert(text.startsWith(term)&&text.length>=9);
  assert.equal(await word.getAttribute('aria-describedby'),await note.getAttribute('id'));
  const shot=await snap(id);
  const box=shot.positions.tooltip;
  const metrics={};
  if(id==='posture-tip') {
    const name=await at('[data-sword-side=enemy] .wj-name').boundingBox();
    metrics.aboveMeterLabel=Math.round((name.y-box[1]-box[3])*100)/100;
    if(io.strict) assert(metrics.aboveMeterLabel>=0,'posture hint hides opponent or meters');
  } else if(id==='card-tip') {
    const button=await word.boundingBox();
    metrics.belowTerm=Math.round((box[1]-button.y-button.height)*100)/100;
    if(io.strict) assert(metrics.belowTerm>=0,'card hint hides name');
  }
  if(phone) await use(word); else await press('Escape');
  await note.waitFor({state:'detached'});
  assert(await root.isVisible(),'closing tip closed the parent');
  step(id,{text,...metrics});
}

async function pile(io,engine,kind,b) {
  const {at,use,action,snap,step,press,phone}=io;
  const cards=kind==='deck'?b.draw:b.discard;
  assert(cards.length>0);
  assert((await action(kind).innerText()).includes(String(cards.length)));
  await use(action(kind));
  const sheet=at(overlay);
  await sheet.waitFor();
  const text=trim(await sheet.innerText());
  const names=[...new Set(cards.map(c=>engine.CARDS[c.id].name))];
  assert.match(text,kind==='deck'?/牌库/:/弃牌/);
  for(const name of names) assert(text.includes(name),text);
  await snap(kind);
  if(phone) await use(sheet.locator('.ink-close')); else await press('Escape');
  await sheet.waitFor({state:'detached'});
  assert.deepEqual((await io.side()).active.run.battle,b);
  step(kind,{count:cards.length,names});
}

function pick(engine,b,floor) {
  // Save the rank-seven special for floor two. On the first bridge, wait
  // through one real hit to check the guard preview against actual HP loss.
  if(floor===1 && b.turn===2) {
    const shield=engine.legalActions(b).find(a=>a.type==='play' && engine.cardInfo(b,b.hand.find(c=>c.uid===a.uid)).block>0);
    if(b.block>=b.enemy.intent.damage) return {type:'end'};
    if(shield) return shield;
  }
  return engine.decide(floor===1?{...b,domainReady:false}:b,'read');
}

async function floorBattle(io,engine,floor) {
  const {at,action,use,swipe,page,snap,step,phone,info}=io;
  const game=async()=>(await io.side()).active.run.battle;
  const trace=[];
  let b=await game();
  assert.equal(b.result,'playing');
  assert.equal(await at(overlay).count(),0,'unexpected sheet');
  const opening=b.hand.map(c=>c.id);
  const entry=await snap(floor===1?'battle':'second');
  assert(entry.positions.player[0]<entry.positions.enemy[0]);
  assert(entry.positions.intent[0]>entry.positions.player[0]+entry.positions.player[2]);
  if(floor===1) {
    await tooltip(io,'破定',at(battle),'posture-tip');
    await pile(io,engine,'deck',b);
  }
  while(b.result==='playing'&&trace.length<80) {
    const a=pick(engine,b,floor);
    const expected=JSON.parse(JSON.stringify(engine.stepBattle(b,a)));
    assert.notDeepEqual(b,expected);
    const move={turn:b.turn,action:a.type};
    if(a.type==='play') {
      const card=b.hand.find(c=>c.uid===a.uid);
      const el=at('[data-sword-card="'+a.uid+'"]');
      const exposed=await io.raw(runKey);
      assert.equal(await el.getAttribute('data-card-id'),card.id);
      await el.scrollIntoViewIfNeeded();
      const beforeY=await faceCentre(el);
      if(!phone) {
        await page.mouse.move(7,7);
        await el.hover();
        info.gestures++;
        await projection(io,a.uid,b,expected,'hover');
        assert.equal(await el.getAttribute('aria-pressed'),'false');
      }
      await use(el);
      assert.equal(await el.getAttribute('aria-pressed'),'true');
      const p=await projection(io,a.uid,b,expected,phone?'tap':'hover+click');
      move.action=card.id;
      move.uid=a.uid;
      move.next=p.to;
      move.badges=p.badges;
      if(card.id==='cloudSplit'&&floor===1) {
        await snap('preview');
        const lift=Math.round((beforeY-await faceCentre(el))*100)/100;
        step('signature-preview',{...p,lift});
        if(phone) assert(Math.abs(lift-56)<=0.5,'selected card was not raised above thumb');
        await use(action('card'));
        const detail=at(overlay);
        await detail.waitFor();
        assert.match(await detail.innerText(),/折云分影/);
        const term=await detail.locator('[data-sword-keyword]').first().getAttribute('data-sword-keyword');
        await tooltip(io,term,detail,'card-tip');
        await use(detail.locator('.ink-close'));
        await detail.waitFor({state:'detached'});
        assert.equal(await el.getAttribute('aria-pressed'),'true');
        await projection(io,a.uid,b,expected,'after-card-sheet');
      }
      if(p.badges.includes('interrupt')) await snap('interrupt-'+floor);
      if(floor===1&&b.turn===2&&expected.block>b.block) {
        const full=expected.block>=b.enemy.intent.damage;
        assert(p.badges.includes(full?'block':'short'));
        assert.match(await at('[data-sword-intent]').innerText(),full?/可全挡/:/仍需补护\s*2/);
        await snap(full?'full-guard':'partial-guard');
      }
      assert.equal(await io.raw(runKey),exposed,'preview committed a move');
      if(phone&&trace.length%2===0) {await swipe(el);move.input='swipe';}
      else {await use(el);move.input=phone?'double-tap':'double-click';}
    } else {
      if(floor===1&&a.type==='end'&&b.turn===1) {
        const stale=at('[data-sword-card][aria-disabled=true]').first();
        assert.match(await stale.innerText(),/剑气不足/);
        await snap('no-qi');
      }
      await use(action(a.type));
    }
    const actual=await game();
    assert.deepEqual(actual,expected,'real persisted battle differs: '+floor+' '+move.action);
    trace.push(move);
    if(b.stats.interrupts<actual.stats.interrupts) {
      await at('[data-stroke=break]').waitFor();
      assert.match(await at('[data-stroke=break]').innerText(),/蓄力.*断/);
      await snap('broken-'+floor,170);
    }
    if(floor===1&&trace.length===2) await reenter(io,engine);
    if(floor===1&&trace.length===3) await pile(io,engine,'discard',actual);
    if(actual.stats.blocked>b.stats.blocked) {
      assert.equal(actual.hp,b.hp);
      assert.equal(actual.stats.blocked-b.stats.blocked,b.enemy.intent.damage);
      await snap('absorbed',185);
    }
    if(floor===2&&actual.hand.length>=8&&!trace.some(t=>t.crowded)) {
      move.crowded=actual.hand.length;
      await snap('full-hand');
    }
    b=actual;
  }
  assert.equal(b.result,'won');
  assert.equal((await io.main()).swordTrials.tombCleared,floor);
  assert.equal(b.stats.interrupts,1);
  assert.equal(b.stats.taken,0);
  if(floor===1) assert.equal(b.stats.blocked,11);
  step('win-'+floor,{opening,trace,turns:b.turn,proof:b.proof,played:b.stats.plays,interrupts:b.stats.interrupts,
    blocked:b.stats.blocked,taken:b.stats.taken});
}

export async function play(io,engine) {
  const {page,at,sword,main,side,snap,step,use,phone}=io;
  await sword('rehearse').waitFor();
  assert(await sword('skip-tutorial').isVisible());
  assert(await sword('deep').isEnabled());
  assert(await sword('shallow').isEnabled());
  await snap('entry');
  await alignSave(io);
  const initial=await stamp(io);
  assert.equal(initial.intro,null);
  assert.equal(initial.deck,null);
  await use(sword('rehearse'));
  await lesson(io,engine);
  await isolated(io,'initial-sandbox',initial,true);
  assert.equal((await main()).swordTrials.tombCleared,0);
  await use(sword('tutorial-shallow'));
  await at('[data-sword-node="1"]').waitFor();
  const run=(await side()).active;
  assert.equal(run.index,6);
  assert.equal(run.seed,565331873);
  assert.equal(run.actions.length,0);
  await snap('map');
  for(const floor of [1,2]) {
    await use('[data-sword-node="1"]');
    await at(battle).waitFor();
    assert.equal((await side()).active.run.path.length,floor);
    await floorBattle(io,engine,floor);
    await at('[data-sword-reward="0"]').waitFor();
    const before=(await side()).active;
    const index=floor===1?before.run.rewards.findIndex(id=>engine.CARDS[id].kind==='power'):0;
    assert(index>=0);
    if(floor===1) await snap('reward');
    await use('[data-sword-reward="'+index+'"]');
    const boon=at('[data-sword-boon]').first();
    await boon.waitFor();
    const id=await boon.getAttribute('data-sword-boon');
    await use(boon);
    await at('[data-sword-node="1"]').waitFor();
    assert.equal((await main()).swordTrials.tombBoons.at(-1),id);
    const after=(await side()).active;
    assert.equal(after.run.deck.length,before.run.deck.length+1);
    step('keep-'+floor,{prize:before.run.rewards[index],boon:id,actions:after.actions.length});
  }
  const two=await io.raw(runKey);
  await snap('two');
  await page.reload();
  await io.hub();
  await io.enter();
  await use(sword('open-tomb'));
  await sword('resume').waitFor();
  assert.equal(await sword('skip-tutorial').count(),0);
  assert.equal(await io.raw(markKey),'done');
  assert.equal(await io.raw(runKey),two);
  await use(sword('resume'));
  await at('[data-sword-node="1"]').waitFor();
  assert.equal((await main()).swordTrials.tombCleared,2);
  assert.equal(await io.raw(runKey),two);
  step('resume-after-refresh',{sha256:hash(two),cleared:2,marker:'done',phone});
}

// Separate fourth-rank profile for the decline path. Never erase the completion
// key to fake another first visit. Also check the shortcut outside the table.
export async function skip(io) {
  const {at,sword,use,press,snap,phone}=io;
  await io.boot(4);
  await alignSave(io);
  const before=await stamp(io);
  await use(sword('open-tomb'));
  await use(sword('skip-tutorial'));
  await sword('skip-tutorial').waitFor({state:'detached'});
  assert(await sword('shallow').isEnabled());
  assert(await sword('deep').isDisabled());
  await snap('declined');
  await use(sword('rehearse'));
  await at('[data-sword=tutorial][data-step=guard]').waitFor();
  if(phone) await use('[aria-label="退出演练"]'); else await press('Escape');
  await sword('rehearse').waitFor();
  await use(sword('exit'));
  await use(sword('open-tutorial'));
  await at('[data-sword=tutorial][data-step=guard]').waitFor();
  await use('[aria-label="退出演练"]');
  await sword('open-tomb').waitFor();
  await isolated(io,'decline-and-reopen',before);
}

// Separate contexts for the five forms and a live, occupied deep run.
// R1 and final use their respective immutable production bundles.
export async function explore(io,engine,strict) {
  const {at,use,step,phone,snap,sword,side}=io;
  const gear=at('.sd-set'), drawer=gear.locator('summary').last();
  await drawer.waitFor();
  await wait(300);
  const outer=at('.sd-page');
  const overflow=await outer.evaluate(n=>n.scrollHeight-n.clientHeight);
  const before=await drawer.boundingBox();
  await use(drawer);
  await gear.locator('details[open]').waitFor();
  await snap('kit');
  const after=await drawer.boundingBox();
  const bounds=await gear.locator('details[open]').evaluate(n=>{
    const lines=[...n.querySelectorAll('[data-sword-keyword]')];
    const r=n.getBoundingClientRect();
    const out=lines.filter(el=>{
      const b=el.getBoundingClientRect();
      return b.top<0||b.bottom>innerHeight;
    }).map(el=>el.innerText);
    return {top:r.top,bottom:r.bottom,terms:lines.length,out,
      strayTip:document.querySelector('[data-sword-tip]')?.getAttribute('data-sword-tip')??null};
  });
  const drift=after.y-before.y;
  step('open-kit',{overflow,drift,...bounds});
  if(strict) {
    assert.equal(overflow,0,'entry requires scrolling');
    assert(bounds.terms>0);
    assert.deepEqual(bounds.out,[],'kit keyword clipped');
    assert.equal(bounds.strayTip,null,'unrequested keyword');
    if(!phone) assert(Math.abs(drift)<1,'disclosure moved away');
  }
  // The first design accidentally opened a hint under a stationary mouse.
  // Keep its screenshot and measurements; only the diagnostic run can
  // dismiss that obstruction and continue toward an occupied deep session.
  if(!strict && bounds.strayTip) await io.press('Escape');
  const word=gear.locator('details[open] [data-sword-keyword]').first();
  await tooltip(io,await word.getAttribute('data-sword-keyword'),gear,'kit-tip');
  await use(drawer);
  const forms=at('[data-sword-form]');
  assert.equal(await forms.count(),5);
  const modes=[];
  for(const i of [1,2,3,4,0]) {
    const button=forms.nth(i);
    await use(button);
    assert.equal(await button.getAttribute('aria-pressed'),'true');
    modes.push(trim(await gear.locator('.sd-form-line').innerText()));
  }
  assert.equal(new Set(modes).size,5);
  step('five-forms',{modes});
  assert.equal(await side(),null,'gear preview mutated deck');
  await use(sword('deep'));
  await at('[data-sword-node="1"]').waitFor();
  await snap('deep-map');
  const route=(await side()).active;
  assert.equal(route.index,15);
  assert.equal(route.run.route.length,15);
  await use('[data-sword-node="1"]');
  await at(battle).waitFor();
  await snap('deep-battle');
  const b=(await side()).active.run.battle;
  assert.equal(b.result,'playing');
  assert.equal(await io.raw(markKey),null);
  await alignSave(io);
  const beforeIntro=await stamp(io);
  await use(sword('rehearse'));
  await lesson({...io,snap:label=>label==='lesson-won'?snap('deep-won'):Promise.resolve() },engine);
  assert.equal(await sword('tutorial-shallow').count(),0,'occupied deep run could be overwritten');
  await use(sword('tutorial-again'));
  await at('[data-sword=tutorial][data-step=guard]').waitFor();
  await use('[aria-label="退出演练"]');
  await sword('rehearse').waitFor();
  await isolated(io,'deep-replay-and-exit',beforeIntro,true);
  assert.deepEqual((await side()).active.run.battle,b);
  assert.deepEqual(await view(at(battle)),values(b));
  await snap('deep-resumed');
}
