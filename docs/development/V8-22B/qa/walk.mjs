import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { coldRecorder } from './cold-resources.mjs';

const KEY = 'wendao_changsheng_save_v1';
const bamboo = 'relic_wooden_sword';
const blade = 'relic_iron_cleaver';
export async function walk({page,id,phone,info,phase,dir,origin,sha}) {
  const $ = selector => page.locator(selector);
  const wait = ms => page.waitForTimeout(ms);
  const read = () => page.evaluate(key => {
    const s = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (!s) return null;
    return {schema: s.schemaVersion, realm:s.realmIndex, weapon:s.equippedBySlot?.weapon,
      owned:s.ownedRelics, natal:s.natalWeaponId, floor:s.bestTowerWave, rewardFloor:s.towerRewardWave,
      combatPlan:[s.towerInk?.form,s.towerInk?.stance,s.towerInk?.auto], choiceCount:s.pendingCuratedPicks?.length, spirit:s.spirit,
      trial:s.tribulation, result:s.tribulationResult, stones:s.spiritStones, mainQuest:s.mainQuest};
  }, KEY);
  const check = (where, value) => info.facts.push({where, value});
  const see = async (locator, timeout) => (typeof locator === 'string' ? $(locator) : locator).waitFor({state:'visible',timeout});
  const press = async (locator,label,{settle=110,timeout=8000,landed}={}) => {
    const l = typeof locator === 'string' ? $(locator) : locator;
    await see(l,timeout);
    await l.scrollIntoViewIfNeeded({timeout});
    const mark = await page.evaluate(() => window.__qaGestures.length);
    let lateAcknowledgement=false;
    try { if(phone)await l.tap({timeout});else await l.click({timeout}); }
    catch(e){
      // When a real tap replaces the target during navigation, Playwright may
      // time out waiting for its acknowledgement. Accept only expected
      // destination AND a trusted pointer event captured after this action.
      if(!landed||!String(e).includes('Timeout')||!await $(landed).isVisible())throw e;
      lateAcknowledgement=true;
    }
    const events = await page.evaluate(mark => window.__qaGestures.slice(mark),mark);
    const gesture = events.find(e => e.type === 'pointerdown' && e.pointer === (phone?'touch':'mouse') && e.trusted);
    assert(gesture, `${label}: expected trusted ${phone?'touch':'mouse'} pointer`);
    info.actions.push({label,gesture,clickTrusted:events.some(e=>e.type==='click'&&e.trusted),...(lateAcknowledgement?{lateAcknowledgement}: {})});
    if (settle) await wait(settle);
  };
  const snap = async label => {
    await page.evaluate(()=>document.fonts.ready);
    const data = await page.evaluate(() => ({
      view:document.querySelector('.app-shell')?.dataset.view,
      title:document.querySelector('dialog[open] h2')?.textContent,
      towerFloor:document.querySelector('.vt-stage')?.dataset.towerFloor ?? document.querySelector('.vt-gate')?.dataset.towerFloor,
      towerPhase:document.querySelector('.vt-stage')?.dataset.towerFlow,
      form:document.querySelector('.scene-frame .ink-tag-jade')?.textContent,
      paused:document.querySelector('[data-ink-duel]')?.dataset.paused,
      outcome:document.querySelector('.vt-report')?.dataset.outcome,
      pausedClock:document.querySelector('.tribulation-scene')?.dataset.window,
      viewport:[innerWidth,innerHeight],touch:navigator.maxTouchPoints
    }));
    assert.deepEqual(data.viewport,phone?[390,844]:[1280,800]);
    assert.equal(data.touch>0,phone);
    const bytes=await page.screenshot({type:'jpeg',quality:83,timeout:15000});
    const file=label+'.jpg';
    await writeFile(join(dir,file),bytes);
    info.shots.push({label,file,sha256:sha(bytes),...data,save:await read()});
  };
  const reopen = async () => {await page.reload({waitUntil:'domcontentloaded'});await see('.hub-fixed-dock',7000);await wait(170);};
  const header = '.hub-fixed-dock';
  const gear = async () => {
    if (await $('.scene-back-btn:visible').count()) await press('.scene-back-btn:visible','返回仙山');
    await press('[data-hub-entry=dock-gear]:visible','进入真实装备堂',{landed:'.weapon-hall'});
    await see('.weapon-hall',8000);
  };
  const expectWeapon = async weapon => page.waitForFunction(([k,w])=>JSON.parse(localStorage.getItem(k)??'{}').equippedBySlot?.weapon===w,[KEY,weapon],{timeout:7500});
  const select = async weapon => {
    const entry = $('[data-weapon="'+weapon+'"]');
    await press(entry, '试选 '+weapon);
    assert.equal(await entry.getAttribute('aria-pressed'),'true');
  };
  const swap = async weapon => {
    await press($('.hall-actions').getByRole('button',{name:'换上主兵'}),'明确换上 '+weapon);
    await expectWeapon(weapon);
  };
  const cold = id==='fresh'?await coldRecorder(page,origin):null;
  await page.goto(origin,{waitUntil:'domcontentloaded'});
  await see(header,8000);
  if (cold) {
    const first = await cold.sample('first visible mountain dock, no input');
    const settled = await page.waitForLoadState('networkidle',{timeout:5000}).then(()=>true,()=>false);
    const quiet = await cold.sample('pre-input after network idle or bounded observation');
    info.coldNavigation = {settled,first,quiet};
    assert(quiet.cdp.some(x=>x.kind==='Document'&&x.bodyChunkBytes>0));
    assert(quiet.cdp.every(x=>!x.fromServiceWorker&&!x.fromDiskCache&&x.contentEncoding==='identity'));
    await cold.close();
  }
  await wait(180);
  if (await $('[data-avg=skip]:visible').count()) await press('[data-avg=skip]:visible','跳过可撤的序幕');
  if (id==='fresh') {
    await snap('01-natural-mountain');
    await press('[data-guide=dantian]:visible','新档亲自吐纳');
    await page.waitForFunction(k=>['complete','claimed'].includes(JSON.parse(localStorage.getItem(k)??'{}').mainQuest?.meditate),KEY);
    await snap('02-first-breath');
    await press('[data-hub-entry=meridian]:visible','新档前往经脉');
    await see('[data-guide=meridian-qi_1]',7000);
    await snap('03-natural-meridian');
    assert.equal((await read()).weapon,bamboo);
    return;
  }
  if (id==='equipment') {
    await gear();
    const beforePlan=(await read()).combatPlan;
    await snap('01-old-bamboo-equipped');
    await select(blade);
    await snap('02-blade-preview-old-still-equipped');
    assert.equal((await read()).weapon,bamboo);
    if (phase==='final') {
      await reopen();
      await gear();
      assert.equal((await read()).weapon,bamboo);
      assert.equal(await $('[data-weapon="'+bamboo+'"]').getAttribute('aria-pressed'),'true');
      await snap('02b-reload-while-only-previewing');
      await select(blade);
    }
    await press('[data-gear=return]','撤回试装');
    assert.equal((await read()).weapon,bamboo);
    await select(blade);
    await swap(blade);
    assert.deepEqual((await read()).combatPlan,beforePlan,'changing worn equipment cannot silently rewrite separately selected tower plan');
    check('tower-plan-independent',{beforePlan,afterPlan:(await read()).combatPlan});
    await snap('03-explicit-wear-blade');
    await reopen();
    await gear();
    assert.equal((await read()).weapon,blade);
    await snap('04-blade-persisted');
    await select(bamboo);
    await swap(bamboo);
    await reopen();
    assert.equal((await read()).weapon,bamboo);
    await snap('05-original-return-persisted');
    return;
  }
  if (id==='frontier') {
    const startFromHall = async (weapon,label,leave) => {
      await press('[data-gear=climb]','从装备堂 '+label+' 入塔');
      const go='[data-guide=tower-enter]:visible';
      await see(go,9000);
      const floor=await $('.vt-gate').getAttribute('data-tower-floor');
      assert.equal(floor,'5');
      await snap(label+'-tower-before-fight');
      assert.equal((await read()).weapon,weapon);
      await press(go,'打第 5 层：'+label,{settle:0});
      await see('[data-ink=canvas]',9000);
      if (leave) {
        // Pause before waiting for fonts or taking a screenshot; the target keeps moving.
        await press('[data-ink=pause]','真实暂停',{settle:0});
        await see('[data-ink=resume]',5000);
        await snap(label+'-paused');
        const paused = await read();
        await press('[data-ink=leave]','中途退出不领战果');
        await see(go,9000);
        const exited = await read();
        assert.equal(exited.floor,paused.floor);
        assert.equal(exited.rewardFloor,paused.rewardFloor);
        check('mid-fight-exit',{weapon,realFloor:floor,noClearOrReceipt:true});
        await snap(label+'-quit-to-lobby');
      } else {
        if(phase==='final'){
          await press('[data-ink=pause]:visible','换刀同敌后暂停',{settle:0});
          await see('[data-ink=resume]',7000);
          await snap(label+'-new-weapon-paused');
          await press('[data-ink=resume]','恢复同一场直到自然结算',{settle:0});
          await $('[data-ink=resume]').waitFor({state:'hidden',timeout:7500});
        }
        if(await $('.vt-report:visible').count()===0) await snap(label+'-active');
        await see('.vt-report:visible',44000);
        const report=$('.vt-report:visible');
        check('actual-fight-result',{weapon,realFloor:floor,outcome:await report.getAttribute('data-outcome'),hp:await report.getAttribute('data-remaining-hp'),enemyHp:await report.getAttribute('data-remaining-enemy-hp'),ticks:await report.getAttribute('data-ticks')});
        await snap(label+'-settled');
        assert.equal(await report.getAttribute('data-outcome'),'win');
        if(phase==='final'){
          const awarded=await read();
          await press('[data-tower=rematch]','前往原敌再战');
          await see(go,7000);
          assert.equal(await $('.vt-gate').getAttribute('data-tower-floor'),'5');
          const toggle=$('[data-tower=auto]');
          if(await toggle.getAttribute('aria-pressed')==='false')await press(toggle,'明确改成神识托管（单独对照）');
          await press(go,'托管重打旧第 5 层',{settle:0});
          await see('.vt-report:visible',45000);
          assert.equal(await report.getAttribute('data-outcome'),'win');
          const second=await read();
          assert.deepEqual(second.owned,awarded.owned,'no duplicate first-holding award');
          assert.equal(second.rewardFloor,awarded.rewardFloor,'no repeat milestone credit');
          check('autoplay-after-manual',{gear:second.weapon,before:awarded.floor,after:second.floor,
            fixedAwardWave:second.rewardFloor, noNewFirstHolding:true,ticks:await report.getAttribute('data-ticks')});
          await snap(label+'-auto-rematch-no-new-first-holding');
        }
      }
    };
    await gear();
    await startFromHall(bamboo,'01-bamboo-manual',true);
    await gear();
    await select(blade);
    await swap(blade);
    await startFromHall(blade,'02-blade-manual-same-floor',false);
    return;
  }
  if (id==='tribulation') {
    const before=await read();
    assert.equal(before?.realm,1);
    await snap('01-ready-for-foundation');
    await press('[data-guide=breakthrough]:visible','开始真实筑基渡劫');
    await see('.tribulation-scene[data-window]',8000);
    await snap('02-actual-first-rite');
    let reloaded = false;
    const action=$('dialog[open]').getByRole('button',{name:/神识护持/});
    for(let i=0;i<240;i++){
      const state=await read();
      if(state?.realm===2) break;
      if(phase==='final'&&!reloaded&&state?.trial?.strike>=1) {
        const strike=state.trial.strike;
        await page.reload({waitUntil:'domcontentloaded'});
        await see('.tribulation-scene[data-window]',7000);
        const resumed=(await read())?.trial;
        assert(resumed?.strike>=strike&&resumed.targetRealmIndex===2,'mid-rite reload must resume');
        check('mid-rite-resume',{before:strike,after:resumed.strike});
        await snap('03b-mid-rite-reload');
        reloaded=true;
      }
      if(await action.isVisible()&&await action.isEnabled()) {
        // Sample the live target only inside its brief enabled guard window.
        // Touch/Mouse goes through native CDP hit testing, not DOM dispatch.
        const hit=await action.evaluate(b=>{
          if(b.disabled)return null;
          const r=b.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
          if(!b.contains(document.elementFromPoint(x,y)))return null;
          return {x,y,mark:window.__qaGestures.length};
        }).catch(()=>null);
        if(hit){
          if(phone)await page.touchscreen.tap(hit.x,hit.y);else await page.mouse.click(hit.x,hit.y);
          const proof=await page.evaluate(({mark,k})=>{
            const state=JSON.parse(localStorage.getItem(k)??'{}');
            return {events:window.__qaGestures.slice(mark), guard:document.querySelector('.tribulation-scene[data-window]')?.dataset.guard,
              spirit:state.spirit,strike:state.tribulation?.strike};
          },{mark:hit.mark,k:KEY});
          const gesture=proof.events.find(e=>e.type==='pointerdown'&&e.pointer===(phone?'touch':'mouse')&&e.trusted);
          if(gesture&&proof.guard==='spirit'){
            info.actions.push({label:'真实护持一道天雷',gesture,clickTrusted:proof.events.some(e=>e.type==='click'&&e.trusted),strike:proof.strike,guard:proof.guard});
          } else check('guard-window-elapsed','动作未计为成功护持');
        }
      }
      await wait(68);
    }
    const after=await read();
    assert.equal(after?.realm,2,'actual scheduled lightning must complete');
    assert.equal(after.weapon,bamboo);
    if(phase==='final') assert(reloaded);
    await snap('04-real-rite-complete');
    await reopen();
    assert.equal((await read()).realm,2);
    assert.equal((await read()).weapon,bamboo);
    await snap('05-earned-foundation-after-reload');
    return;
  }
  throw Error('Unknown profile: '+id);
}
