// Additional uninterrupted path: the player who lights the node and fits the core
// is the same player who plants the herb, reads three plays and wears the law.
import { resolve } from 'node:path'
import { execute } from './driver.mjs'
import { rotate, back, buy, core } from './chart.mjs'
import { journey } from './journey.mjs'

const [phase,base,root]=process.argv.slice(2)
async function through(t){
  await t.gates()
  await t.show('[data-node=path_breath]')
  await rotate(t,'.armillary-dial',-90,'[data-node=sword_pair]')
  await back(t)
  await buy(t,'path_breath',1)
  await core(t)
  await t.action('[data-palace=constellations]','入十二星宿')
  await t.show('[data-star=qisha]')
  t.check(await t.by('[data-star]').count()===12,'中天十二宿')
  await t.action('[data-star=qisha]','查七杀亲和')
  await t.show('dialog[open] .sheet-actions .ink-primary')
  t.check(await t.by('dialog[open] .sheet-actions .ink-primary').isDisabled(),'亲和未足不能迎入')
  await t.close()
  await back(t)
  await journey(t,true)
  const s=await t.read()
  t.check(s.schemaVersion===21&&s.talentRanks.path_breath===1&&s.starCoreSockets[0]==='sword_core'&&
    s.lives.starDao.paper.readings.length===3&&s.equippedLaws.includes('sumeru_wheel'),
    '同一世 · 星印、剑核、三折所选与在位法则刷新后并存')
  await t.gates()
  await t.shot('homeward')
}
await execute(phase,resolve(base),resolve(root),[['through',through,'garden']])
