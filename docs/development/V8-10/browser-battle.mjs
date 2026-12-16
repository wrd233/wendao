import assert from 'node:assert/strict';

// Resolve a move with the real engine in Node, then require the production UI
// to reach that same state after a trusted gesture. This code never edits a save.
function choose(engine, b) {
  // Carry a newly played heart into a second turn, even if damage is available.
  if (b.turn === 1 && b.relics.includes('reed') && b.powers.length > 1) return { type:'end' };
  const moves = engine.legalActions(b);
  for (const id of ['ember','windPact','snowPact','cloudSplit','tempered']) {
    const next = moves.find(a => a.type === 'play' && b.hand.find(c => c.uid === a.uid)?.id === id);
    if (next) return next;
  }
  return engine.decide(b,'read');
}

const saved = j => j?.run?.battle ?? j?.battle;
const center = n => {
  const r = n.getBoundingClientRect();
  return { x:r.x+r.width/2, y:r.y+r.height/2 };
};

export async function playThrough({p, cdp, mobile, phase, info, engine, at, use, side, main, glory,
  action, sword, snap, step, enterArts}) {
  const game = async () => saved((await side()).active);
  const swipe = async el => {
    const from = await el.evaluate(n=>{
      const rect = n.getBoundingClientRect();
      const x = rect.x+rect.width/2, y = rect.y+rect.height/2;
      if (!n.contains(document.elementFromPoint(x,y))) throw Error('swipe target covered: '+n.dataset.cardId);
      return {x,y};
    });
    const send = (type, pt) => cdp.send('Input.dispatchTouchEvent', {
      type, touchPoints:pt ? [{...pt, id:2, radiusX:3, radiusY:3}] : [],
    });
    await send('touchStart', from);
    await send('touchMove',{x:from.x,y:from.y-107});
    await send('touchEnd');
    info.interactions++;
  };
  let measured = false, imprinted = false, carried = false, sprouted = false;
  async function issue(a, name, stage, result) {
    if (a.type !== 'play') {
      await use(action(a.type));
      return;
    }
    const el = at('[data-sword-card="' + a.uid + '"]');
    assert.equal(await el.getAttribute('data-card-id'),name);
    if (!measured && name === 'cloudSplit') {
      assert.equal(await el.getAttribute('data-signature'),'折云霜锋');
      const face = el.locator('.wj-slip-face');
      await snap('in-hand');
      const before = await face.evaluate(center);
      await use(el);
      await at('.wj-cue[data-preview]').waitFor();
      await snap('gold');
      const lifted = await face.evaluate(center);
      const risePx = Math.round((before.y-lifted.y)*100)/100;
      if (mobile) assert(Math.abs(risePx-56)<1, String(risePx));
      step('signature.lift', {stage,risePx, preview:await at('.wj-cue').innerText()});
      measured = true;
      await use(el);
    } else if (mobile) {
      // In the first review the rapid route hit the old native-click hole
      // on soul. Exercise double tap as well; the dedicated fast end-turn
      // probe is identical on both builds. Also end the examiner duel by double tap.
      if ((phase==='round1' && name!=='snowPact') || (stage==='exam' && result==='won')) {
        const {x,y}=await el.evaluate(center);
        await p.touchscreen.tap(x,y);
        await p.touchscreen.tap(x,y);
        info.interactions+=2;
      } else await swipe(el);
    } else {
      const {x,y} = await el.evaluate(center);
      await p.mouse.click(x,y,{clickCount:2});
      info.interactions+=2;
    }
  }

  async function track() {
    if (mobile) await p.evaluate(() => {
      window.handTrace = [];
      if (window.handWatcher) return;
      window.handWatcher = true;
      for (const kind of ['pointerup','pointerdown','click']) addEventListener(kind, e => {
        const button = e.target.closest('button');
        const id = button?.dataset.swordReward !== undefined ? 'draft:'+button.dataset.swordReward :
          button?.dataset.cardId ?? button?.dataset.swordAction;
        if (id) window.handTrace.push([id,kind,Math.round(e.timeStamp*10)/10,e.isTrusted]);
      }, true);
    });
  }

  async function battle(stage) {
    await at('[data-sword-battle]').waitFor();
    assert.equal(await at('[data-sheet="gear:sword-deck-lore"]').count(),0,'unexpected intent modal at '+stage);
    let b = await game();
    const opening = b.hand.map(c=>c.id);
    const sequence = [];
    await track();
    if (stage === 1) {
      assert(opening.includes('cloudSplit') && b.hand.some(c=>c.id==='ember' && c.seedEmber));
      assert.deepEqual(b.powers,['qingmingSeal']);
      await at('[data-sword-power=qingmingSeal]').waitFor();
      if (mobile && phase==='final') assert.match(await at('[data-card-id=ember]').first().innerText(),/温1重/);
      await snap('seed');
    }
    while (b.result === 'playing' && sequence.length<80) {
      const a = choose(engine,b);
      const name = a.type==='play' ? b.hand.find(c=>c.uid===a.uid).id : a.type;
      sequence.push(name);
      const expected = JSON.parse(JSON.stringify(engine.stepBattle(b,a)));
      assert.notDeepEqual(b, expected);
      await issue(a,name,stage,expected.result);
      const actual = await game();
      if (mobile && name==='soul') {
        const trace = await p.evaluate(() => window.handTrace.slice(-6));
        assert(trace.every(e=>e[3]),'unexpected untrusted gesture');
        assert(trace.some(e=>e[0]==='soul' && e[1]==='pointerup'));
        const applied = b.soulReady && !actual?.soulReady;
        step('soul.'+stage,{applied, trace});
        assert(applied,'soul input lost');
      }
      if (actual || expected.result !== 'won') {
        if (JSON.stringify(actual)!==JSON.stringify(expected))
          console.log(info.width, stage, sequence.join(','), 'difference',Object.keys(expected).filter(k=>JSON.stringify(actual?.[k])!==JSON.stringify(expected[k])));
        assert.deepEqual(actual,expected,'stage '+stage+' after '+sequence.join(','));
      }
      if (name==='cloudSplit' && stage===1) {
        const gain = expected.hand.filter(c=>c.id==='flying').length-b.hand.filter(c=>c.id==='flying').length;
        assert(gain>=2);
        step('signature.play',{gain, qi:[b.energy,expected.energy], hand:actual.hand.map(c=>c.id)});
      }
      if (!carried && b.powers.includes('snowPact') && a.type==='end') {
        assert(actual.powers.includes('snowPact') && actual.turn===b.turn+1);
        await at('[data-sword-power=snowPact]').waitFor();
        step('power.after-end',{powers:actual.powers,turn:actual.turn});
        await snap('power');
        carried = true;
      }
      if (!imprinted && expected.stats.seedTempered > b.stats.seedTempered) {
        const mark = await glory();
        assert.equal(mark.embers,0);
        assert.equal(mark.burns.length,1);
        assert(mark.notes.some(n=>n.feat==='tempered'));
        assert(actual.hand.some(c=>c.id==="tempered"&&!c.seedEmber));
        await at('[data-card-id=tempered][data-cost="0"]').first().waitFor();
        step('ember.tempered',{stage,turn:b.turn,sealCount:mark.burns.length,notes:mark.notes});
        await snap('tempered');
        const unchanged = await side();
        await p.reload();
        await at('.hub-mountain').waitFor();
        await enterArts();
        await use(sword('open-tomb'));
        await use(sword('resume'));
        await at('[data-sword-battle]').waitFor();
        await track();
        assert.deepEqual(await side(),unchanged);
        assert.deepEqual(await glory(),mark);
        step('resume.after-temper',{turn:(await game()).turn});
        imprinted = true;
      }
      if (!sprouted && b.relics.includes('twig') && name==='cloudSplit') {
        const newCards = actual.hand.filter(c=>c.temporary && c.id!=='flying' && !b.hand.some(k=>k.uid===c.uid));
        assert(newCards.length>=1,JSON.stringify(actual.hand));
        const lines = actual.log.filter(s=>s.includes('枯木生枝'));
        assert(lines.length);
        const discovery = phase==='final' ? await at('[data-sword-insight]').innerText() : undefined;
        if (phase==='final') assert.match(discovery,/枯木生枝.*散意归风/);
        step('twig.effect',{stage,newCards:newCards.map(c=>c.id),lines,discovery});
        const twig = at('[data-sword-relic=twig]');
        await twig.waitFor();
        await snap('twig',220);
        await use(twig);
        const lore = at('[data-sheet="gear:sword-deck-lore"]');
        await lore.waitFor();
        const text = await lore.innerText();
        assert(text.includes('枯木生枝') && text.includes('青冥御阵'),text);
        await snap('lore');
        await use(lore.locator('.ink-close'));
        sprouted = true;
      }
      b = expected;
    }
    assert.equal(b.result,'won',JSON.stringify(sequence));
    step('win.'+stage,{opening,sequence,turn:b.turn,powers:b.powers,relics:b.relics});
  }

  await use(sword('shallow'));
  const lanes = [0,1,0,1,1,0];
  for (const [i,lane] of lanes.entries()) {
    const floor = i+1;
    await use('[data-sword-node="'+lane+'"]');
    const {run} = (await side()).active;
    assert.equal(run.path.length,floor);
    assert.equal(run.path.at(-1),lane);
    if (i===0) {
      step('tomb.loadout', {options:run.options});
      assert.equal(run.options.embers,1);
    }
    if (run.phase==='camp') {
      await use('[data-avg=skip]');
      await use('[data-sword-choice="1"]');
      if (floor===3) await snap('gift');
      await use(sword('continue'));
    }
    await battle(floor);
    assert.equal((await main()).swordTrials.tombCleared,floor);
    if (floor===6) break;
    const before = (await side()).active;
    const reward = before.run.rewards;
    const pick = i===0 ? reward.findIndex(id=>engine.CARDS[id].kind==='power') : -1;
    if (i===0) {
      assert.equal(reward[pick],'snowPact');
      await at('[data-sword-reward][data-kind=power]').first().waitFor();
      await snap('draft');
    }
    const prize = at('[data-sword-reward="'+pick+'"]');
    const keyboard = !mobile && floor===2;
    if (keyboard) {
      await prize.press('Enter');
      info.interactions++;
    } else await use(prize);
    if (mobile) {
      const trace = await p.evaluate(()=>window.handTrace.slice(-5));
      step('press.draft.'+floor,{trace});
      assert(trace.some(e=>e[0]==='draft:'+pick && e[1]==='pointerup' && e[3]));
    }
    const boon = at('[data-sword-boon]').first();
    const id = await boon.getAttribute('data-sword-boon');
    const after = (await side()).active;
    const resolved = after.actions.length-before.actions.length;
    assert.equal(resolved,1);
    assert.equal(after.actions.at(-1).type,'reward');
    assert.equal(after.actions.at(-1).index,pick);
    assert.equal(after.run.deck.length,before.run.deck.length+Number(pick>=0));
    assert.equal((await main()).swordTrials.tombBoons.length,floor-1);
    await use(boon);
    const borrowed = (await main()).swordTrials.tombBoons;
    assert.equal(borrowed.length,floor);
    assert.equal(borrowed.at(-1),id);
    step('reward.'+floor, {reward,pick,boon:id,resolved,borrowed:borrowed.length,keyboard});
  }
  assert(measured && imprinted && carried && sprouted);
  await sword('result').waitFor();
  await snap('six');
  await use(sword('back'));
  await use(sword('exit'));
  await use(sword('open-exam'));
  await use('[data-sword-rank="1"]');
  await use(sword('fight'));
  await use('[data-avg=skip]');
  await use(sword('accept'));
  await battle('exam');
  await use('[data-avg=skip]');
  await use(sword('review'));
  await sword('result').waitFor();
  await snap('exam');
  const archive = await glory();
  assert.deepEqual(archive.notes.map(n=>n.feat), ['tempered','tomb','exam']);
  assert(archive.notes.find(n=>n.feat==='tomb').path);
  assert.equal(archive.burns.length,1);
  assert.equal(archive.embers,0);
  step('annals',{notes:archive.notes});
  await p.reload();
  await at('.hub-mountain').waitFor();
  assert.deepEqual(await glory(),archive);
  assert.equal((await main()).swordTrials.tombCleared,6);
}
