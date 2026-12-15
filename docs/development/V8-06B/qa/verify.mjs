import {run} from './driver.mjs';
import {axe,blade,art} from './seed.mjs';
const phase=process.argv[2] || 'final';
const gear='[data-hub-entry=dock-gear]';
const cs='dialog[open] .ink-close';
const lib='[data-gear=library]';
const inspect='[data-guide=gear-inspect]';
const dialog='dialog[open]';
const change='[data-weapon='+axe+']';

async function gallery({p,act,check,ready,gone,by,$,read,shot,wait,note,touch}) {
  await act(gear, '仙山 → 藏剑阁');
  await ready('.weapon-hall');
  const first=await shot('hall');
  check(first.includes('折云霜锋') && first.includes('鉴兵'),'当前主兵');
  const polished=!!(await $('.gf-attire').count());
  if (phase!=='base' && phase!=='probe') check(polished,'一行仪带已到位');
  const visibleRack=()=>$('.weapon-rack [aria-pressed=true]').evaluate(el=>{
    const strip=el.parentElement.getBoundingClientRect(), current=el.getBoundingClientRect();
    return current.left>=strip.left-1 && current.right<=strip.right+1;
  });
  const reading=()=>$('.weapon-reading').innerText();
  const forbidden=/同位真器|换上不必重养|寻回原器|共修|登塔共修|佩上法宝|借灵/;
  if (polished) {
    check(!forbidden.test(first) && !first.includes('霆鸣 ·'),'月窗无共修、铭文长条');
    check((await reading()).includes('命中分出三剑'),'当前核心战印');
  }
  note(await visibleRack(),'主兵架初见，佩剑整项可见');
  const stamp=await $('[data-gear=seals]').innerText();
  await act(inspect,'鉴兵');
  await ready(dialog);
  await shot('inspect');
  check(!await $('.gf-loan').count(),'原兵已是最高，不借灵');
  if (touch) await act(cs,'收起鉴兵');
  else await p.keyboard.press('Escape');
  await gone(dialog);
  if (!touch) check(await $(inspect).evaluate(el=>el===document.activeElement),'关鉴兵焦点还原');
  await act(change,'试换重刀');
  const swap=await shot('try');
  check((await read()).equippedBySlot.weapon===blade,'预览未佩刀');
  check(swap.includes('玄铁重刀'),'预览新兵');
  if (polished) {
    check(!forbidden.test(swap) && !(await reading()).includes('裂甲'),'试换不重复铭文和共修');
    check((await reading()).includes('得') && (await reading()).includes('金钟破定'),'试换只点明战印变化');
  }
  check(await $('[data-gear=seals]').innerText()===stamp,'试换不改实装战印');
  await act(inspect,'对比详情');
  await ready(dialog);
  const compare=await shot('compare');
  if (phase==='final') {
    check(swap.includes('斩岳近战') && !swap.includes('失'),'点明兵形变化，不谎报套装仍保留的战印已消失');
    check(compare.match(/化解震散飞弹/g)?.length===1 && compare.includes('此铭与本招相合'),'裂甲仍有名而不复述同一招');
    await act($('summary').filter({hasText:'细看原器得失'}),'展开原器得失');
    await ready('.gf-fold[open] .build-diff');
    await shot('details');
  }
  check(!await $('.gf-loan').count(),'未换上不标真借灵');
  await act(cs,'收起对比');
  await act(by('撤选'),'撤销试换');
  check((await read()).equippedBySlot.weapon===blade,'撤选未换兵');
  await wait(260);
  note(await visibleRack(),'撤选，佩剑重回视窗');
  await act(lib, '全身构筑');
  await ready('.gear-stage');
  const build=await shot('build');
  if (polished) {
    check(!forbidden.test(build) && !await $('.gear-aura-strip').count(),'全身构筑无第二叠条和规则');
    check((await $('[data-gear=seals]').innerText()).includes('青冥'),'套装简称未藏起');
  }
  check(await $('.gear-seat').count()===5,'五个器位');
  check(await $('[data-relic]').count()>=20,'图录仍有二十余器');
  await act('[data-gear=seals]','展开战印');
  await ready('[data-sheet="gear:seals"]');
  await shot('seals');
  if (!polished) await act(cs,'合起战印');
  await act('.gear-combo-pill','查合击');
  await ready('dialog[data-sheet^="gear:combo:"]');
  check((await $(dialog).innerText()).includes('青霄万剑劫'),'合击详情');
  await act(cs,'收起合击');
  if (polished) await act('[data-gear=seals]','再展战印');
  await act($('.gear-set-pill').filter({hasText:'青冥'}),'查套装');
  await ready('dialog[data-sheet="gear:set:qingming"]');
  check(await $('.gear-set-piece').count()===4,'四个套装出处');
  await act(cs,'收起套装');
  await act(lib,'回月窗');
  await act(change,'重试换刀');
  await act(by('换上主兵'),'佩刀');
  await ready('[data-gear=climb]');
  await act(inspect,'佩刀后查借灵');
  await ready(dialog);
  const equipped=await shot('borrow');
  check((await read()).equippedBySlot.weapon===axe,'已佩重刀');
  if (polished) {
    check(equipped.includes('共修借灵') && !equipped.includes('淬锋+2'),'实借时一点青玉，说明收起');
    await act('.gf-loan summary','详看共修');
    const loan=await shot('loan');
    check(loan.includes('5星') && loan.includes('淬锋+2') && loan.includes('器灵5阶'),'实际借灵明细');
    const saved=await read();
    check(saved.relicStars[axe]===1 && !saved.relicRefineLevels[axe] && !saved.relicSpiritExp[axe],'原器数据不变');
  }
  await act(cs,'收起鉴兵');
  await act('[data-gear=climb]','带刀入塔');
  await ready('[data-scene=combat]');
  await shot('tower');
}

async function guide({name, p,act,check,ready,gone,read,shot,wait,inspect:box,$,touch}) {
  const learn=name.endsWith('-learn');
  const key=learn ? 'new_technique':'inspect_sword';
  const goal=learn ? '运转一门新功法':'检视一件本命法宝';
  const target=learn ? '[data-guide=gear-technique-'+art+']' : inspect;
  const quest='[data-hub-entry=quest]';
  check((await $(quest).innerText()).includes(goal),'主线目标',goal);
  await act(quest,'点击主线');
  await ready('.guide-spotlight'+target);
  await shot('focus');
  const focus=await box(target);
  check(focus.focus && focus.center,'聚光目标可按且已获焦',focus);
  check(await $(target).count()===1,'目标唯一');
  await act(target,goal,touch?undefined:'Enter');
  if (learn) await gone(dialog);
  else await ready(dialog);
  await wait(120);
  const save=await read();
  check(!!save.mainQuest[key],'主线记住本次操作',save.mainQuest[key] || 'missing');
  if (learn) check(save.equippedTechniques.includes(art),'已运转万剑归宗篇');
  else check((await $(dialog).innerText()).includes('折云霜锋'),'查看的是佩剑');
  await p.reload();
  await ready('.hub-mountain');
  const resumed=await read();
  check(!!resumed.mainQuest[key] && (!learn || resumed.equippedTechniques.includes(art)),'刷新仍保留进度');
}

async function practice({act,ready,check,note,read,gone,by,$,shot,wait,p}) {
  await act(gear,'进藏剑阁');
  await ready('.moon-window');
  await act('.moon-window','点月窗赏兵');
  await ready(dialog);
  const close=async(label)=>{
    await act(cs,'收起'+label);
    await gone(dialog);
  };
  await act(by('立为本命道兵'),'立折云为本命');
  check((await read()).natalWeaponId===blade,'主兵成为本命道兵');
  await act(by('祭炼至灵宝'),'祭炼到灵宝');
  check((await read()).weaponForgeTier[blade]===1,'祭炼到一阶');
  await act(by(/^洗练 ·/),'洗练副词条');
  await ready('.reforge-v5-comparison');
  const rolled=await read();
  check(rolled.pendingRelicRoll?.relicId===blade,'成本已扣、待定洗练入档');
  check(rolled.pendingRelicRoll.affixes.length===2,'两条候选副词条');
  await shot('temper');
  await close('对照');
  await act(lib,'全身构筑');
  await act(by('待定洗练'),'从工具带继续洗练');
  await act(by('换用新词条'),'采用新词条');
  const settled=await read();
  check(!settled.pendingRelicRoll &&
    JSON.stringify(settled.relicAffixes[blade])===JSON.stringify(rolled.pendingRelicRoll.affixes),'换用后词条与预览相同');
  await close('养成');
  await ready('[data-guide=gear-techniques]');
  await act('[data-guide=gear-techniques]','功法页');
  await act('[data-technique='+art+']','点万剑归宗篇');
  await ready('[data-guide=gear-technique-'+art+']');
  check((await $(dialog).innerText()).includes('正在合击'),'已合击的功法');
  await close('功法');
  await act(by('法宝'),'法宝页');
  await act('[data-guide=gear-sets]','套装筛选');
  check((await $('[data-guide=gear-sets]').getAttribute('aria-pressed'))==='true','套装筛选选中');
  await act('[data-relic=relic_qingming_case]','选青冥剑匣');
  await act('[data-gear=equip]','换入青冥剑匣');
  check((await read()).equippedBySlot.artifact==='relic_qingming_case','秘宝已换');
  await close('青冥剑匣');
  await act(by(/^全部$/),'取消筛选');
  await act('[data-relic=relic_thunder_box]','再看噬雷剑匣');
  await act($('summary').filter({hasText:'试装本命位'}),'试装本命位');
  check(!(await read()).equippedBySlot.natal,'试装未生效');
  await act(by('装入本命位'),'装入本命位');
  check((await read()).equippedBySlot.natal==='relic_thunder_box','本命位实装');
  await close('噬雷剑匣');
  await act('[data-guide=sword-vault-sink]','剑匣蕴灵');
  await ready('[data-sheet="gear:vault"]');
  const current=(await read()).swordVaultLevel;
  await act(by(/^升一重 ·/),'蕴灵一重');
  check((await read()).swordVaultLevel===current+1,'升一重已记住');
  await close('剑匣蕴灵');
  await act(by('剑道修习'),'剑道修习');
  await ready('[data-sheet="gear:sword-arts"]');
  check(!!await $('[data-guide=sword-arts]').count(),'剑道修习保留主线定位');
  await close('剑道修习');
  await act(by('战力明细'),'战力明细');
  await ready('[data-sheet="gear:ledger"]');
  check((await $(dialog).innerText()).length>100,'战力明细仍可读');
  await close('战力明细');
  await act($('.gear-bulk-dissolve'),'一键炼魄');
  await ready('[data-sheet="gear:dissolve-idle"]');
  const before=await read();
  await act(by('取消'),'取消炼魄');
  check((await read()).ownedRelics.length===before.ownedRelics.length,'取消未消耗');
  await act('.gear-bulk-dissolve','重新选择炼魄');
  await act(by('确认炼魄'),'确认炼魄');
  await gone(dialog);
  const after=await read();
  check(after.relicEssence>before.relicEssence && after.ownedRelics.length<before.ownedRelics.length
    && after.equippedRelics.every(x=>after.ownedRelics.includes(x)),'炼魄仅炼化闲置器',
    [before.ownedRelics.length,after.ownedRelics.length,before.relicEssence,after.relicEssence]);
  await p.reload();
  await ready('.hub-mountain');
  const fresh=await read();
  check(fresh.equippedBySlot.natal==='relic_thunder_box' && fresh.weaponForgeTier[blade]===1 &&
    fresh.swordVaultLevel===after.swordVaultLevel && fresh.relicAffixes[blade].length===2,'本命位、祭炼、蕴灵、洗练全保留');
}

async function journey({act,ready,check,note,read,gone,by,$,shot,wait,p}) {
  const up='.scene-back-btn';
  const map='[data-hub-entry=world]';
  for (const scene of ['combat','cave','world','gear']) {
    await act(scene==='world'?map:'[data-hub-entry=dock-'+scene+']','进'+scene);
    const root='[data-scene='+scene+']';
    await ready(root);
    if (scene==='world') {
      await gone('[data-world-skip]');
      const prev=await $('[data-world-chosen]').getAttribute('data-world-chosen');
      await act('[data-world-next]','下一处');
      check(prev!==await $('[data-world-chosen]').getAttribute('data-world-chosen'),'地图切换落点');
      await shot(scene);
      await act('[data-world-back]','地图归山');
    } else {
      if (scene==='combat') {
        await act('[data-tower=prepare]','备战');
        await ready('[data-sheet="combat:prepare"]');
        await act('dialog [data-gear=seals]','塔前展开战印');
        check(await $('dialog [data-gear=seals]').getAttribute('aria-expanded')==='true','塔前战印局部展开');
        check(await $(dialog).count()===1,'不叠加第二层');
        await shot('prepare');
      }
      if (scene==='cave') {
        await ready('[data-guide=cave-seed]');
        await shot(scene);
        await act('[data-guide=cave-seed]','选种子');
        await ready('[data-sheet="cave:seeds"]');
      }
      if (scene==='gear') {
        await ready('.weapon-hall');
        await act(inspect,'鉴兵');
        await ready(dialog);
      }
      await act(cs,'收起'+scene);
      await gone(dialog);
      await act(up,'归山');
    }
    await ready('.hub-mountain');
    check(!await $(root).count(),'退出'+scene+'后不常驻');
  }
  const before=(await read()).equippedBySlot.weapon;
  check(before===blade,'切场、展卷未误换主兵');
}

async function loss({act,ready,gone,check,read,by,shot,$}) {
  await act(gear,'单兵入阁');
  await ready('.weapon-hall');
  await act(change,'不带套装和合击的试换');
  const preview=await shot('try');
  const row=await $('.weapon-reading').innerText();
  check(row.includes('得') && row.includes('金钟破定') && row.includes('失') && row.includes('分剑穿阵'),'真实失印时得失同显',row);
  check(!preview.includes('共修') && !preview.includes('借灵'),'损印时也不重复共修提示');
  await act(by('撤选'),'单兵撤选');
  check((await read()).equippedBySlot.weapon===blade,'单兵撤选未换刀');
  await act(change,'再试重刀');
  await act(lib,'不撤选，改看全身');
  await act('[data-relic=relic_silk_sword]','选流莹丝剑');
  await act('[data-gear=equip]','在全身改佩丝剑');
  await act(cs,'收起');
  await gone(dialog);
  await act(lib,'回到赏兵');
  await ready('.moon-window');
  check((await read()).equippedBySlot.weapon==='relic_silk_sword','已改佩第三把兵器');
  check((await $('.weapon-reading h3').innerText()).includes('流莹丝剑') && !await $('[data-gear=return]').count(),'不重现旧试刀');
  await shot('restore');
}

const plans=[['gear',gallery],['guide',guide,true],['learn',guide,true],['craft',practice],['route',journey]];
if (phase==='final' || phase==='probe') plans.push(['loss',loss]);
await run(phase,plans);
