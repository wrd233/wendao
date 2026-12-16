import assert from 'node:assert/strict'
import { drama } from './drama.mjs'
const sheet='dialog[open][data-sheet="star:observatory"]'
const readPaper=async t=>(await t.read()).lives?.starDao?.paper
const omens=async t=>{ await t.action('[data-star-action=omens]','观兆推演台');await t.show(sheet) }
const focus=s=>[s.lives?.starDao,s.daoEvidence.verifiedLaws,s.learnedLaws,s.equippedLaws,s.talentPoints,s.starDust,s.daoEssence,s.talentRanks]
export async function journey(t,alreadyInside=false){
  const acts=['well','ferry','river'], signs=['garden','kiln','tower'], guesses=['moon','channel','channel']
  const picks=t.touch?[1,0,1]:[0,1,0]
  if(!alreadyInside)await t.gates()
  t.check(!(await readPaper(t)),'未预写推演')
  await omens(t)
  await t.show('[data-omen-id=well]')
  await t.shot('sky')
  await t.action('[data-omen-turn]','翻到手记')
  t.check(await t.by('[data-act-state=locked]').count()===3,'三折未启')
  await t.action('[data-omen-turn]','回到井边')
  for(const [i,id] of acts.entries()) {
    if(i>0)await t.action('[data-omen-next]','再观')
    await t.show('[data-omen-id=well]')
    const ids=await t.by('[data-omen-id]').evaluateAll(els=>els.map(e=>e.dataset.omenId))
    t.check(ids.length>=3 && ids.length<=4 && new Set(ids).size===ids.length,'天地异象 · '+id,ids)
    await t.action('[data-omen-id=well]','古井')
    t.check(await t.by('button:has-text("并看两处")').isDisabled(),'未足两处')
    await t.action('[data-omen-id='+ids[1]+']',ids[1])
    await t.action('button:has-text("并看两处")','并看两处')
    if(!i&&t.phase!=='round1'){
      const plates=t.by('.omen-compare b')
      const plain=await plates.allInnerTexts()
      const initial=await t.by('[data-star-guess=calendar]').innerText()
      await t.action('[data-star-guess=calendar]','先看一解')
      await t.action('[data-omen-swap]','交换两处')
      const changed=await t.by('[data-star-guess=calendar]').innerText()
      assert.deepEqual(await plates.allInnerTexts(),[...plain].reverse())
      t.check(initial!==changed && await t.by('[data-omen-predict]').isDisabled(),'易位后对照随之变，旧猜不自动落笔',[initial,changed])
      await t.action('[data-omen-swap]','再还原两处')
      t.check(!(await readPaper(t)),'推想不落字')
    }
    await t.action('[data-star-guess='+guesses[i]+']','推想 '+guesses[i])
    await t.action('[data-star-sign='+signs[i]+']','择时 '+signs[i])
    if(!i)await t.shot('sign')
    await t.action('[data-omen-predict]','立下星断')
    await t.show('.omen-banner')
    const draft=await readPaper(t)
    t.check(draft?.pending?.guess===guesses[i]&&draft.pending.sign===signs[i]&&draft.leaves.length===i,'落笔未揭 · '+id)
    t.check(await t.by('[data-omen-reveal]').count()===0,'未到时辰 · '+id)
    if(i===0){
      await t.shot('pending')
      await t.action('.omen-controls button:has-text("去看灵田")','去看灵田')
      await t.action('[data-guide=cave-cell-2-1]','洞府空田')
      await t.action('dialog[open] .ink-primary:has-text("播种")','播种')
      await t.gone('dialog[open]')
      await t.shot('sow')
      await t.home()
      await t.gates()
      await omens(t)
    }
    if(i===1){
      await t.action('.omen-controls button:has-text("归山修行")','归山修行')
      await t.refresh()
      assert.deepEqual(await readPaper(t),draft,'未揭之签刷新不丢、不抢着揭晓')
      await t.gates()
      await omens(t)
      await t.shot('returned')
    }
    if(i===2){
      await t.action('[data-omen-turn]','去读旧页')
      await t.action('.omen-unfinished','回看待揭晓的星断')
    }
    await t.show('[data-omen-reveal]',22000)
    await t.action('[data-omen-reveal]','揭晓 '+id)
    await t.show('[data-omen-result='+(i?'answered':'refuted')+']')
    const newPaper=await readPaper(t)
    const leaf=newPaper.leaves[i]
    if(t.phase!=='round1'){
      assert.ok(draft.pending.links.length>0)
      assert.deepEqual(leaf.links,draft.pending.links,'落笔当时的法则不被未来替换')
    }
    const ticks=leaf.after.tick-leaf.before.tick
    const evidence=await t.by('.omen-origin').innerText()
    if(t.phase==='final')t.check(evidence.startsWith(i===2?'候时':'星签来信'),'分清候时与世界来信',evidence)
    t.check(!newPaper.pending && newPaper.leaves.length===i+1 && (i===1 ? ticks<120&&leaf.after.heat>=leaf.before.heat+3&&evidence.includes('炉火') : i===2 ? ticks>=120 : (ticks<120&&leaf.after.beds>leaf.before.beds)),'实证 · '+id,{ticks,evidence,heat:[leaf.before.heat,leaf.after.heat],beds:[leaf.before.beds,leaf.after.beds]})
    if(!i){
      await t.shot('counterproof')
      await t.action('[data-omen-strike]','划去旧解')
      const del=await t.by('.omen-reading del').innerText()
      t.check(/月华/.test(del),'划去的是因，不是果',del)
      assert.deepEqual(await readPaper(t),newPaper)
      await t.shot('refuted')
    }else{
      t.check((await t.by('.omen-reading del').count())===0,'相应不划去')
      if(i===1)await t.shot('answered')
    }
    await drama(t,id,picks[i])
    const paper=await readPaper(t)
    t.check(paper.readings.length===i+1 && paper.readings[i].choice===picks[i],'抉择 '+id,paper.readings)
  }
  const original=await t.read()
  t.check(!original.daoEvidence.verifiedLaws?.length && !original.learnedLaws.length,'观星不冒充亲证')
  await t.action('[data-omen-turn]','观星手记')
  await t.shot('journal')
  await t.refresh()
  assert.deepEqual(focus(await t.read()),focus(original),'手记与星律刷新后不变')
  await t.gates()
  await t.action('[data-star-action=journal]','重开观星手记')
  await t.show(sheet)
  t.check(await t.by('[data-act-state=read]').count()===3,'三折已读')
  for(const [i,id] of acts.entries()) await drama(t,id,picks[i],true)
  assert.deepEqual(focus(await t.read()),focus(original),'重温未置换旧选或重发')
  await t.action('.omen-law button','手记到法则')
  await t.action('[data-law=sumeru_wheel]','须弥岁轮')
  await t.show('.law-reading [data-law-echo]')
  const reflected=await t.by('.law-reading [data-law-echo]').innerText()
  if(t.phase!=='round1')t.check(/破妄星律/.test(reflected)&&/月食井纹/.test(reflected)&&
    await t.by('[data-law-echo=broken]').count()===1,'后两次应验不冲掉首次破妄',reflected)
  await t.shot('law-echo')
  t.check(await t.by('[data-law=sumeru_wheel]').getAttribute('data-echo')==='true','井纹照见须弥')
  await t.action('[data-law-open=sumeru_wheel]','读法')
  await t.action('[data-guide=law-weave-sumeru_wheel]','织入第一席')
  await t.gone('dialog[open]')
  await t.action('[data-law-back]','法则回星盘')
  await t.action('[data-star-action=journal]','再读观星手记')
  t.check(/在位相应/.test(await t.by('.omen-law').innerText()),'法则回响照入手记')
  await t.shot('journal-echo')
  await t.refresh()
  const saved=await t.read()
  t.check(saved.equippedLaws.includes('sumeru_wheel')&&saved.schemaVersion===21,'V21 刷新恢复已织法则')
  assert.deepEqual(saved.lives.starDao,original.lives.starDao)
}
