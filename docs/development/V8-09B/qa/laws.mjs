import assert from 'node:assert/strict'
import {rotate} from './chart.mjs'
const expected=[
  ['reverse_venom',44,['600','2400','12点']], ['inverted_elements',36,['−35%','+45%']],
  ['double_pupil',48,['×1','×1.1']], ['sumeru_wheel',50,['×1.6','满效闭关']],
  ['incense_mandate',57,['×2.2']], ['wall_word',58,['65%']],
  ['emerald_rebirth',38,['1株','2株','+10%']], ['return_journey',40,['每3趟']],
  ['astral_echo',45,['72%']], ['thunder_reprise',46,['5点','25点']],
  ['mirror_imprint',43,['5趟','6趟']], ['life_guard',52,['50点']]
]
const signs='[data-law]'
const focus=s=>[s.learnedLaws,s.daoEssence,s.equippedLaws,s.daoEvidence.verifiedLaws]
export async function laws(t){
  await t.gates()
  await t.action('[data-star-action=laws]','法则星穹')
  await t.show('.law-sky')
  await t.shot('sky')
  t.check(await t.by(signs).count()===12,'十二法则')
  t.check(await t.by('[data-law-seat=empty]').count()===2,'初开二席')
  const chosen=Number(await t.by('[data-law][aria-pressed=true]').getAttribute('data-seat'))
  await rotate(t,'.law-sky',-30,'[data-law][data-seat="'+((chosen+1)%12)+'"][aria-pressed=true]')
  for(const [i,[id,cost,need]] of expected.entries()){
    const before=await t.read()
    const guide='[data-guide=law-weave-'+id+']'
    await t.action('[data-law='+id+']','试读 '+id)
    await t.show('.law-reading[data-law-view='+id+']')
    if(i===3||i===5||i===6)await t.shot(id+'-reading')
    await t.action('[data-law-open='+id+']','展开 '+id)
    await t.show('dialog[open] '+guide)
    const rows=await t.by('dialog[open] .law-pair').evaluateAll(labels=>labels.map(e=>Array.from(e.children,c=>c.innerText)))
    const value=rows.flat().join('/').replaceAll(/\s/g,'')
    t.check(need.every(part=>value.includes(part)),'规则 '+id,rows)
    if(i===3)t.check(parseFloat(rows[0][2])-parseFloat(rows[0][1])===12,'满效闭关另加十二时')
    if([0,3,6,10].includes(i))await t.shot(id+'-detail')
    assert.deepEqual(focus(await t.read()),focus(before),'只读无副作用')
    await t.action(guide,'领悟 '+id)
    const learned=await t.read()
    t.check(learned.learnedLaws.includes(id)&&learned.learnedLaws.length===i+1&&before.daoEssence-learned.daoEssence===cost,'领悟只扣一次 '+id,[before.daoEssence,learned.daoEssence])
    if(i>=2){
      await t.show('.law-replace')
      assert.deepEqual(learned.equippedLaws,before.equippedLaws,'满席不自动替换')
      if(i===3)await t.shot('exchange')
      await t.action('[data-replace-law='+before.equippedLaws[i%2]+']','换下 '+before.equippedLaws[i%2])
    }
    await t.gone('dialog[open]')
    const s=await t.read()
    await t.show('[data-law='+id+'][data-woven=true]')
    await t.show('[data-law-seat='+id+']')
    t.check(s.equippedLaws.includes(id)&&s.equippedLaws.length===Math.min(i+1,2)&&s.daoEssence===learned.daoEssence,'在席 '+id,s.equippedLaws)
    t.check((await t.by('.law-reading .law-pair strong').innerText())===rows[0][2],'试读与在位同值 '+id)
    if([3,6,11].includes(i))await t.shot(id+'-woven')
  }
  const all=await t.read()
  await t.action('[data-law=life_guard]','玄都护命')
  await t.action('[data-law-open=life_guard]','重读玄都护命')
  await t.action('[data-guide=law-weave-life_guard]','暂卸玄都护命')
  await t.gone('dialog[open]')
  t.check(!(await t.read()).equippedLaws.includes('life_guard'),'卸下')
  await t.action('[data-law-open=life_guard]','重读')
  await t.action('[data-guide=law-weave-life_guard]','重新织入')
  await t.gone('dialog[open]')
  assert.deepEqual(focus(await t.read()),focus(all),'重织不再花费道韵')
  await t.refresh()
  assert.deepEqual(focus(await t.read()),focus(all),'刷新后十二道、一对在位、道韵皆如故')
  await t.gates('laws')
  await t.show('[data-law-seat=life_guard]')
  await t.shot('restored')
  await t.action('[data-law-back]','返星盘')
  await t.show('[data-palace=path]')
}
