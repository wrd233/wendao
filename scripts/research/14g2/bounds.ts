import { profile, clearedGate } from 'v13-profile'
import { grandEnemy, combatDomain } from '../../../src/engine/domainBudget'
import { toGrandStageRef, domainBudgetFor } from '../../../src/data/grandTowerContract'
import { GRAND_DOMAINS } from '../../../src/data/grandTower'
import { createArena } from '../../../src/engine/towerInk'
import { wornOriginals23 } from '../../../src/engine/natalCraft/growth/battle'
import { write, setup, fight, assert } from './lab'

const hold = process.env.HOLD === '1'
const rows = [], borders = []
const extra = [601,615,650,651,700,850,901,1250]
const {s,plan} = profile(0,'A')
const main = wornOriginals23(s)[0]
function at(d) {
  const spec = GRAND_DOMAINS[Math.min(12,d)-1]
  s.realmIndex = d>12 ? 11 : spec.realmIndex
  s.domainSegment = d>12 ? 0 : spec.domainSegment
  s.minorSubStage = 3
  s.ascensionCount = d>12 ? 1 : 0
  s.immortalRank = Math.max(0,Math.min(5,d-13))
  s.relicStars[main.species] = main.stars = spec.stars
  main.enhance = spec.endLevel
  if (d>4) s.worldBoss = clearedGate(s)
}
for (const floor of [...Array.from({length:600},(_,i)=>i+1),...extra]) {
  const ref = toGrandStageRef(floor)
  const { domain:d, slot } = ref
  at(d)
  assert.equal(combatDomain(s),Math.min(d,18))
  s.bestTowerWave = s.towerPeakWave = s.heartDemonFrontier = floor-1
  const enemy = grandEnemy(ref)
  assert.equal((d-1)*50+slot,floor)
  assert.equal(ref.abyss,floor>600)
  assert.equal(ref.isDomainBoss,slot===50)
  assert.equal(ref.isHardWall,[15,30,45].includes(slot))
  assert(enemy.hp>0 && Number.isFinite(enemy.hp) && enemy.attack>0 && Number.isFinite(enemy.attack))
  if (!hold) borders.push({floor,slot,d,role:ref.role,hp:enemy.hp,attack:enemy.attack})
  if (ref.abyss ? hold : !(hold ? [7,17,31,46] : [6,14,15,16,50]).includes(slot)) continue
  if (slot===50) s.bossInsightLevels['tower:'+floor] = 3
  const z = setup(s,floor,plan)
  const a = createArena(z)
  const roster = a.enemies.filter(e=>!e.treasure && !e.intrusion)
  const ratio = roster.reduce((sum,e)=>sum+e.maxHp,0)/enemy.hp
  assert(Math.abs(ratio-1)<1e-5,'health ' + floor + ' ' + ratio)
  const b = z.budget
  const { maxSpreadL:L } = domainBudgetFor(b.domain)
  assert(b.spread <= L && b.survival <= Math.sqrt(L))
  const r = fight(z)
  rows.push({ ...r, slot, d, ratio })
  console.log(floor,r.outcome,r.seconds)
}
write('bounds-'+(hold?'hold':'main')+'.json',{ rows,borders })
assert.equal(rows.length,hold ? 48 : 68)
