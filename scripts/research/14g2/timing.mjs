// Compare actual event order rather than the first HP difference (inevitable on any paid upgrade).
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const dir = process.argv[2]
const read = file => JSON.parse(readFileSync(dir + '/current-' + file + '.json', 'utf8'))
const rows = []
const audit = process.env.V15_TRACE === '1' ? [] : null
function divergence(a,b,project) {
  let i = 0
  while (i < Math.min(a.length,b.length) && project(a[i])===project(b[i])) i++
  return i === a.length && i===b.length ? null : [a[i]??null,b[i]??null]
}
function compare(name,a,b) {
  if (audit) {
    assert.equal(a.hpPool, b.hpPool)
    assert(a.hits && b.hits, 'Re-run all inputs with V15_TRACE=1')
    const order = divergence(a.hits, b.hits, h => h.slice(0,3).join('/'))
    const death = divergence(a.deaths, b.deaths, h => h.join('/'))
    const group = [name, a.floor, a.team, a.form, a.stance, [a.level ?? null, b.level ?? null]]
    audit.push({ group, outcome: [a.outcome, b.outcome], ticks: [a.ticks, b.ticks], left: [a.left, b.left],
      dps: [a.dps,b.dps], attack: [a.attack,b.attack], waves: [a.waves, b.waves], death,
      order: order?.map(h => h?.slice(0,3)), last: [a.last,b.last], finalTargets: [a,b].map(f => f.hits.at(-1)?.[2]),
      anomaly: (a.ticks < b.ticks || b.left > a.left + 1e-9) && (a.outcome !== 'slain' || b.outcome === 'slain') })
  }
  if (a.ticks >= b.ticks && b.left <= a.left+1e-9) return
  if (a.outcome==='slain' && b.outcome!=='slain') return
  const row = { name, floor:a.floor, team:a.team, form:a.form, stance:a.stance,
    levels:[a.level,b.level], before:a.outcome, after:b.outcome, dt:b.ticks-a.ticks, left:b.left-a.left,
    timings:[a.ticks,b.ticks], last:[a.last,b.last], waves:[a.waves,b.waves] }
  if (a.hits && b.hits) {
    const sig = h => h.slice(0,3).join('/')
    const event = divergence(a.hits,b.hits,sig)
    const kill = divergence(a.deaths,b.deaths,hit=>hit.join('/'))
    const summary = r => {
      const boss = r.hits.filter(h=>h[2]===1)
      const seconds = new Map()
      for (const [tick,kind,target,damage] of r.hits) {
        const t = Math.floor((tick-1)/120)
        if (!seconds.has(t)) seconds.set(t,[0,0,0])
        const slot = seconds.get(t)
        slot[target===1 ? 0:1] += damage
        slot[2]++
      }
      return { target1:boss.reduce((sum,h)=>sum+h[3],0), hits:boss.length, seconds:[...seconds],
        lastDeaths:r.deaths.slice(-3), lastTarget:r.actors?.find(x=>x[0]===r.hits.at(-1)?.[2]),
        peak:r.maxTargets, total:r.targets, control:r.control, cast:r.cast.slice(0,3) }
    }
    Object.assign(row,{ event,kill, details:[summary(a),summary(b)] })
  }
  rows.push(row)
}
let count = 0
for(const f of read('fixed')) {
  compare('fixed',f.arena[0],f.arena[1])
  compare('half-full',f.arena[2],f.arena[3])
  count+=2
}
const frontiers = read('frontiers').rows
if (audit) {
  const live = new Set(frontiers.map(r => r.floor))
  for (const r of read('archive').rows) if (!live.has(r.floor)) frontiers.push(r)
}
for (const [name, group] of [['pairs',read('tactics-builds').filter(x=>['pairs','scenes'].includes(x.label))],
  ['frontiers',frontiers],['165',read('stage165')]]) {
  const prior = new Map()
  for (const b of group) {
    const id = [b.realm,b.label,b.floor,b.team,b.form,b.stance].join('/')
    const a = prior.get(id)
    if (a) {
      assert(a.level < b.level)
      count++
      compare(b.label ?? name,a,b)
    }
    prior.set(id,b)
  }
}
if (audit) {
  assert.equal(audit.length, count)
  assert.equal(audit.filter(a => a.anomaly).length, rows.length)
  writeFileSync(dir+'/current-audit.json', JSON.stringify(audit))
}
writeFileSync(dir+'/current-timing.json', JSON.stringify({ comparisons:count, rows }))
console.log(count, 'pairs;',rows.length,'exceptions;',rows.filter(x=>x.before==='won'&&x.after!=='won').length,'lost wins')
for(const r of rows.filter(x=>['fixed','half-full'].includes(x.name))) console.log(r.name,r.floor,r.dt,r.left,r.kill,r.event?.map(h=>h?.slice(0,3)))
