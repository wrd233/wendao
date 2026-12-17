import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { hash } from '../V8-13A/browser-profile.mjs';
import { importSave } from './browser-fixture.mjs';
import { observe } from './browser-observe.mjs';

export async function walk(io, lane, origin, phase) {
  const { use, at, page, info, phone, step, hub } = io;
  page.setDefaultTimeout(9000);
  info.lane = lane;
  const high = lane === 'high';
  const reopen = await importSave(io,lane,origin);
  await wait(300);
  await at('.quest-receipt').waitFor({state:'detached'});
  const shoot = async id => {
    await page.evaluate(async () => { await document.fonts.ready; });
    await wait(430);
    const {words,...geometry} = await page.evaluate(observe);
    const shot = await io.photo(lane+'-'+id);
    const data = { id, ...shot, ...geometry, textSha256:hash(words) };
    info.screens.push(data);
    console.log(info.label,lane,id,data.chars,data.boxes,JSON.stringify(data.tags),JSON.stringify(data.problems||[]));
    if(process.env.V8_INSPECT) console.log(words);
    assert(data.chars>0);
    return data;
  };
  const close = async () => {
    await use('dialog[open] .ink-close');
    await at('dialog[open]').waitFor({state:'detached'});
  };
  const back = async () => {
    await use('.scene-back-btn');
    await hub();
  };
  const button = name => page.getByRole('button',{name, exact:true});
  const gear = async () => {
    await use(at('[data-hub-entry=gear], [data-hub-entry=dock-gear]').filter({visible:true}).first());
    if (lane==='low') {
      await at('[data-sheet="gear:intro"] .scene-intro-enter').waitFor();
      await shoot('arrival');
      await use('.scene-intro-enter');
      await at('dialog[open]').waitFor({state:'detached'});
    }
    await at('[data-scene=gear]').waitFor();
    await at('[data-guide=gear-inspect]').first().waitFor();
    await shoot('gear');
    assert.equal(await at('[data-sword-entry]').filter({visible:true}).count(),lane==='low'?0:1);
    if (high || lane==='lowgear') {
      await use('[data-weapon=relic_iron_cleaver]');
      await at('[data-weapon=relic_iron_cleaver][aria-pressed=true]').waitFor();
      await shoot('try');
      await use('[data-gear=return]');
      await use('[data-sword-entry]');
      await at('[data-guide=sword-arts]').waitFor();
      await shoot('arts');
      await close();
      if (!high) { await back(); return; }
    }
    await use('.scene-info-btn');
    await at('[data-sheet="gear:intro"]').waitFor();
    await shoot('intro');
    await close();
    await use(at('[data-guide=gear-inspect]').first());
    await at('dialog[open]').waitFor();
    await shoot('weapon');
    await close();
    await use('[data-gear=library]');
    await at('[data-guide=gear-techniques]').waitFor();
    await shoot('library');
    await use('[data-guide=gear-techniques]');
    await at('[data-technique]').first().waitFor();
    await use('[data-technique=tech_qingyun_sword]');
    await at('dialog[open]').waitFor();
    await shoot('technique');
    await close();
    await back();
  };
  const star = async () => {
    await use('[data-hub-entry=gates]');
    await at('.mountain-routes').first().waitFor();
    if (lane==='low') {
      assert.equal(await button('问道星盘').count(),0);
      assert.equal(await button('天道法则').count(),0);
      await shoot('gates');
      step('realm-lock',{star:false,laws:false});
      await close();
      return;
    }
    await use(button('问道星盘'));
    await at('[data-star-action=omens]').waitFor();
    await shoot('star');
    if (high) {
      await use('[data-palace=constellations]');
      await at('.star-wheel').waitFor();
      await shoot('constellation');
      await use('[data-star-action=back]');
    }
    await use('[data-palace=sword]');
    await at('[data-node]').first().waitFor();
    await shoot('palace');
    await use(at('[data-node]').first());
    await at('dialog[open]').waitFor();
    await shoot('node');
    await close();
    await use('[data-star-action=back]');
    if (high) {
      await use('[data-star-action=cores]');
      await at('dialog[open]').waitFor();
      await shoot('cores');
      await close();
      await use('[data-star-action=laws]');
      await at('[data-scene=laws]').waitFor();
      assert.equal(await at('[data-law]').count(),12);
      assert.equal(await at('[data-law][data-woven=true]').count(),3);
      await shoot('laws');
      await use('[data-law=sumeru_wheel]');
      await at('[data-law-view=sumeru_wheel]').waitFor();
      await use('[data-law-open=sumeru_wheel]');
      await at('dialog[open]').waitFor();
      await shoot('law-detail');
      await close();
    }
    await back();
  };
  const meridian = async () => {
    await use('[data-hub-entry=meridian]');
    await at('[data-guide=dantian]').waitFor();
    await at('[data-inner-open=trials]').waitFor();
    await shoot('meridian');
    if (high) {
      for(const layer of ['regular','extraordinary']) {
        await use('[data-inner-layer='+layer+']');
        await at('[data-guide=meridian-'+layer+']').first().waitFor();
        await shoot('meridian-'+layer);
      }
    }
    await use('[data-inner-open=map]');
    await at('[data-sheet="meridian:map"]').waitFor();
    await shoot('map');
    if (high) {
      await at('[data-guide=meridian-routes]').waitFor();
      assert.equal(await at('[data-guide=meridian-routes] .meridian-route-pill').count(),4);
    }
    await close();
    await back();
  };
  if (lane==='assets') {
    await use(at('[data-hub-entry=gear], [data-hub-entry=dock-gear]').filter({visible:true}).first());
    await use('[data-sword-entry]');
    await at('[data-guide=sword-arts]').waitFor();
    assert.deepEqual((await shoot('arts')).tags,['剑格绑定','剑意残卷']);
    await use(button('阅卷'));
    await at('[data-sheet="gear:sword-scrolls"] [data-guide=sword-scrolls]').first().waitFor();
    const grimoire=await at('[data-sheet="gear:sword-scrolls"] .tile-grid [aria-pressed]').count();
    assert.equal(grimoire,3);
    await shoot('scrolls');
    await close();
    await use('[data-gear=library]');
    await at('[data-guide=gear-sets]').waitFor();
    // A natal weapon is not a grant of an extra universal equipment slot.
    assert.deepEqual((await shoot('library')).tags,['套装筛选']);
    assert(await at('[data-scene=gear]').getByText('本命·通天',{exact:true}).count()>0);
    await back();
    await use('[data-hub-entry=gates]');
    await use(button('问道星盘'));
    await at('[data-star-action=cores]').waitFor();
    const tags=(await shoot('star')).tags;
    for (const key of ['十二星宿','虚空星孔','十二法则']) assert(tags.includes(key),key);
    await use('[data-star-action=cores]');
    await at('dialog[open]').waitFor();
    await shoot('cores');
    const inventory=await at('dialog[open] [data-guide=talents-cores]').innerText();
    for (const name of ['剑魄星核','丹火星核','阵枢星核','体魄星核','紫霄星核']) assert(inventory.includes(name),name);
    assert.match(inventory.replace(/\s/g,""),/星道1阶开启/);
    await close();
    await use('[data-star-action=laws]');
    await at('[data-scene=laws]').waitFor();
    assert.equal(await at('[data-law][data-woven=true]').count(),3);
    await shoot('laws');
    await back();
    await use('[data-hub-entry=meridian]');
    await use('[data-inner-layer=extraordinary]');
    await at('[data-guide=meridian-extraordinary]').first().waitFor();
    await shoot('meridian');
    await use('[data-inner-open=map]');
    await at('[data-guide=meridian-routes]').waitFor();
    assert.equal(await at('[data-guide=meridian-routes] .meridian-route-pill').count(),4);
    await shoot('map');
    await close();
    await back();
    await reopen();
    const after=await io.main();
    assert.deepEqual([after.daoTiers,after.everDaoTiers,after.awakenedSingularities,after.everAwakenedSingularities],[{},{},[],[]]);
    step('retained',{grimoire,cores:after.ownedStarCores.length,laws:after.equippedLaws.length,
      meridians:after.unlockedMeridians.length,unearnedSlot:after.equippedBySlot.natal});
    return;
  }
  if (lane==='lowgear') { await gear(); await reopen(); return; }
  if (lane!=='lowstar') {
    await shoot('hub');
    await use(at('.hub-fixed-dock button').filter({hasText:'仙途录'}));
    await at('[data-sheet="shell:story"]').waitFor();
    await shoot('story');
    await use(at('.story-sheet-tabs button').last());
    const entry=at('.dao-scroll-row').filter({hasText:'脉道'});
    await entry.first().waitFor();
    await shoot('paths');
    await use(entry.getByRole('button',{name:/看阶碑|可破壁|可升阶|查看阶碑/}));
    await at('[data-sheet="shell:dao:meridian_innate"]').waitFor();
    await shoot('ladder');
    await use(at('.dao-stele-node').nth(1));
    assert.equal(await at('.dao-stele-node').nth(1).getAttribute('aria-pressed'),'true');
    await close();
    await use('[data-glossary-term=spiritQi]');
    await at('[data-glossary-popover]').waitFor();
    await shoot('word');
    const card=at('[data-glossary-popover]');
    assert.equal(await card.locator('.glossary-jump').count(),1);
    if (phone) await use('.glossary-close');
    else await io.press('Escape');
    await card.waitFor({state:'detached'});
    const focus=await page.evaluate(()=>document.activeElement?.getAttribute('data-glossary-term'));
    await use('[data-glossary-term=spiritQi]');
    await use('.glossary-jump');
    await at('[data-scene=meridian]').waitFor();
    step('glossary',{focus,jump:'meridian'});
    await back();
    await gear();
  }
  await star();
  if (lane!=='lowstar') await meridian();
  await reopen();
  step('done',{phase,lane,phone});
}
