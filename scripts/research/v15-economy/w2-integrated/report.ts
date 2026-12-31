import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { DAO_IDS } from '../../../../src/data/daoLadder'
import { grandIdleEssencePerMin } from '../../../../src/data/grandTower'
import { createGrandInitialState, resumeCultivation, parseSave, serializeSave } from '../../../../src/engine/saveEngine'
import { cofferEvolutionPatch } from '../../../../src/engine/cofferEvolutionEngine'
import { applyGrowth } from '../../../../src/engine/natalCraft/growth'
import { projectLifetime, readLifetime } from '../../../../src/engine/natalCraft/lifetime/core'
import { readInvestment } from '../../../../src/engine/progressionEconomy/investment'
import { quoteCombatInvestment } from '../../../../src/engine/combatBudget/quote'
import { makeHordeSetup } from '../../../../src/engine/towerFusion'
import { profile } from './study'

const [root, out] = process.argv.slice(2)
type Row = Record<string, string|number>
function read(name: string) {
  const [head,...lines] = readFileSync(root+'/'+name+'.csv','utf8').trim().split('\n')
  const keys = head.split(',')
  return lines.map(line => {
    const values = line.split(',')
    assert.equal(values.length, keys.length)
    return Object.fromEntries(keys.map((key,i) => [key, values[i] || (key === 'level' ? '0' : '')]))
  })
}
function write(name:string, rows:Row[]) {
  const keys = Object.keys(rows[0])
  writeFileSync(out+'/'+name+'.csv', [keys.join(','),...rows.map(r => keys.map(k => r[k]).join(','))].join('\n')+'\n')
}
const timeline: Row[] = [], study: Row[] = [], summary: Row[] = []
const controlled = profile(15)
const specialists = DAO_IDS.map(id => profile(15,id).get(id)!.effective[6])
for (const minutes of [5,15,45]) for (const seed of [13,29,41,73,103]) {
  const player = read(minutes+'-'+seed)
  assert.equal(player.length,38)
  const w = (name:string) => player.find(row => row.window === name)!
  const last = w('D30')
  assert.equal(+last.sec,2592000)
  assert.equal(+w('8h').floor,+w('120m').floor)
  assert.equal(+last.earned - +last.spent, +last.essence)
  timeline.push(...player)
  summary.push({minutes,seed, first65:last.first65, fails65:last.fails65, wallet65:last.essence65,
    waitSec: Number((+last.sixth - +last.qualified).toFixed(3)), secondStar:last['2★'], F120:w('120m').floor,
    stock120:w('120m').essence, stockWake:w('8h').essence, FReturn:w('return').floor, D1Peak:w('D1').peak,
    D7Peak:w('D7').peak, D7Pair:w('D7').pair, D7Pulls:w('D7').pulls, D30Life:last.life,
    D30Floor:last.floor, D30Peak:last.peak, D30Pulls:last.pulls, D30Roster:last.roster })
  if (minutes !== 15) continue
  const days = player.slice(8).map(d => ({realm:+d.realm,wins:+d.wins,pulls:+d.pulls}))
  const balanced = profile(15,undefined,days)
  DAO_IDS.forEach((id,i) => {
    const solo = profile(15,id,days).get(id)!
    study.push({seed,id, towerOnlyExp30:last[id], towerOnlyEffective30:last[id+'Tier'],
      controlBalanced3:controlled.get(id)!.effective[2], constrainedBalanced3:balanced.get(id)!.effective[2],
      controlFocus7:specialists[i], constrainedRaw7:solo.raw[6], constrainedCapped7:solo.capped[6],
      constrainedExam7:solo.exam[6], constrainedFocus7:solo.effective[6]})
  })
}
write('timeline',timeline)
write('summary',summary)
write('study',study)
write('controls',['450','540','wishlist','15-13'].flatMap(name =>
  read(name).map(d => ({cap:name==='450'||name==='540'?name:960,...d}))))
const rates:Row[] = []
let prev = 0
for (let floor=64; floor<=800; floor++) {
  const s = { ...createGrandInitialState(13), realmIndex:floor<=100?2:4, bestTowerWave:floor, towerPeakWave: floor }
  const raw = grandIdleEssencePerMin(s,floor)*480
  assert(raw>=prev && (floor < 200 || raw === 34))
  prev = raw
  if (![64,65,95,99,100,101,120,164,199,200,300,600,800].includes(floor)) continue
  const t = 13 + 28800000
  const after = resumeCultivation(s,t,undefined,true)
  const reloaded = parseSave(serializeSave(after,t),t)!
  const paid = reloaded.relicEssence-s.relicEssence, remainder = reloaded.idleChestBank!.pendingEssence
  const roll = (cofferEvolutionPatch(s,28800).relicEssence ?? 0) - s.relicEssence
  assert(Math.abs(paid + remainder - roll - raw)<1e-7, [floor, paid, remainder, roll, raw].join('/'))
  rates.push({floor,raw,roll,paid,remainder})
}
write('rates',rates)
const times = (fn:()=>unknown,n:number) => {
  for (let i=0;i<5;i++) fn()
  const a = Array.from({length:n},()=>{const start = performance.now(); fn(); return performance.now()-start}).sort((a,b)=>a-b)
  return [.5,.95].map(p=>a[Math.ceil(n*p)-1].toFixed(3))
}
const s = { ...createGrandInitialState(13), realmIndex:3, bestTowerWave:164, towerPeakWave:164, minorSubStage:3 as const,
  realmSubStage:2 as const, daoTiers:{gear_soul:3}, spiritStones:265873 }
const book = readLifetime(s)
Object.assign(book.items.find(o=>o.id===book.slots.weapon)!, {stars:3,enhance:60})
let before = { ...s, ...projectLifetime(s,book) }
const quotes:Row[] = []
for (const to of [70,78]) {
  const invest = () => readInvestment(before,165)!
  const offer = invest().choices.find(c=>c.to===to)!
  assert(offer.ok)
  const paid = applyGrowth(before,offer.command)
  assert(paid.ok)
  const after = {...before,...paid.patch}
  const quote = () => quoteCombatInvestment(before,after,before.towerInk,165)
  const q = quote()
  assert(q.available)
  assert.deepEqual(offer.combatQuote,q)
  const [a,b] = [before,after].map(p=>makeHordeSetup(p,{...p.towerInk,ecology:true},165).budget!)
  const [read50,read95] = times(invest,20), [quote50,quote95] = times(quote,100)
  quotes.push({from:q.before.mainLevel,to,cost:offer.cost,remaining:after.spiritStones,dpsGain:q.targetDpsGain,
    ehpGain:q.targetEhpGain,dpsError:q.targetDpsGain-(b.targetDps/a.targetDps-1),ehpError:q.targetEhpGain-(b.targetEhp/a.targetEhp-1),
    read50,read95,quote50,quote95})
  before = after
}
write('quotes',quotes)
