// 在仓库根目录运行，输入为 replay.mjs 的独立进程输出。
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { createGrandInitialState } from '../../../src/engine/saveEngine'
import { grandIdleEssencePerMin } from '../../../src/data/grandTower'

const root = process.argv[2]
const out = 'scripts/research/v15-economy'
const read = (file: string) => JSON.parse(readFileSync(join(root, file), 'utf8'))
const table = (name: string, rows: (string | number)[][]) =>
  writeFileSync(join(out, name + '.csv'), rows.map(x => x.join(',')).join('\n') + '\n')
const round = (n: number) => Number(n.toFixed(5))
const base = { ...createGrandInitialState(100), realmIndex: 4 }
// 旧率只作历史对照，从冻结原表取值。线上列直接走正式函数。
const old = readFileSync('docs/design/14g1/evidence/frontier.csv', 'utf8').trim().split(/\r?\n/).map(row => row.split(','))
const rates: (string|number)[][] = [['floor','oldPerMin','newPerMin','old8h','new8h','oldD1','newD1','oldD30','newD30']]
for (const f of [64,65,95,99,100,101,120,149,150,164,199,200,300,600,800]) {
  const rate = grandIdleEssencePerMin(base, f)
  const before = Number(old[Math.min(f,600)][5])
  assert(Number.isFinite(before) && Number(old[Math.min(f,600)][0]) === Math.min(f,600))
  if (f >= 200) assert(rate >= before && rate <= before * 1.45)
  rates.push([f,...[1,480,1440,43200].flatMap(t => [round(before*t),round(rate*t)])])
}
table('rates', rates)

type Transaction = {
  sec: number; life: number; wave: number; lv?: number; stars: number; vault: number;
  vaultPurchase: boolean; essence: [number,number]; stonesDelta: number; drawsDelta: number
}
type Run = {
  seed: number; profile: string; events: { name: string; at: number }[];
  samples: { title: string; sec: number; life: number; wave: number; peak: number; lv?: number; stars: number; drawsMade: number;
    ready: boolean; needs: [string, number][]; failures: number; wallet: { essence: number; draws: number };
    flow: { essence: [number,number] } }[]
}
const series = new Map<string,Run>()
const ledger = new Map<string,Transaction[]>()
const timeline: (string|number)[][] = [['version','policy','profile','seed','point','life','floor','peak','level','stars',
  'earnedEssence','spentEssence','essence','drawsMade','tokens','ready','shortfall','failures']]
const pace: (string|number)[][] = [['version','policy','profile','seed','star2Sec','star3Sec','star4Sec','star5Sec',
  'foundationSec','fullFoundationSec','goldenSec','foundationToGoldenSec']]
function capture(version: string, policy: string, profile: string, days: number) {
  const name = [version,policy,profile].join('-')
  const seed = { light: 29, regular: 13, active: 41 }[profile]
  const data: Run = read(name + '/' + profile + '-' + seed + '-normal.json')
  assert.equal(data.samples.at(-1)?.title,'D'+days)
  series.set(name,data)
  ledger.set(name,read(name+'/transactions.json'))
  for (const row of data.samples) {
    if (!['120m','8h','return','D1','D2','D7','D14','D30'].includes(row.title)) continue
    timeline.push([version,policy,profile,data.seed,row.title,row.life,row.wave,row.peak,row.lv ?? 0,row.stars,
      ...row.flow.essence,row.wallet.essence,row.drawsMade,row.wallet.draws,Number(row.ready),
      row.needs.map(pair => pair.join('=')).join('|'),row.failures])
  }
  const at = (label: string) => data.events.find(e => e.name === label)?.at
  const foundation = at('筑基初期'), golden = at('金丹大道')
  pace.push([version,policy,profile,data.seed,...['2★','3★','4★','5★','筑基初期','筑基圆满','金丹大道'].map(k => {
    const t = at(k)
    return t === undefined ? '' : round(t)
  }), foundation && golden ? round(golden - foundation) : ''])
}
for (const version of ['V','A']) for (const policy of ['fixed15','reserve']) {
  capture(version,policy,'regular',1)
  capture(version,policy,'active',30)
}
for (const version of ['before','current']) for (const profile of ['light','regular','active'])
  capture(version,'reserve',profile,30)
capture('before','fixed15','active',30)
capture('before','fixed15','regular',2)
table('timeline',timeline)
table('pace',pace)

const delta = (t: Transaction) => t.essence[1]-t.essence[0]
const spend = (t: Transaction) => delta(t) < 0 || t.stonesDelta < 0 || t.drawsDelta < 0
const signature = (t: Transaction) => [t.sec,t.life,t.wave,t.lv,t.stars,t.vault,delta(t),t.stonesDelta,t.drawsDelta].join('/')
const forks: (string|number)[][] = [['pair','kind','arm','sec','life','floor','level','stars','vault','vaultPurchase',
  'essenceBefore','essenceAfter','stonesDelta','tokensDelta']]
function first(left: string, right: string, costsOnly: boolean) {
  // 兵解清空的钱包余量属于换世，不是一笔购买。
  const until = Math.min(...[left,right].map(name => series.get(name)!.samples.at(-1)!.sec))
  const [a,b] = [left,right].map(name => ledger.get(name)!.filter((t,i,rows) =>
    t.sec <= until && (!costsOnly || (spend(t) && (i === 0 || t.life === rows[i-1].life)))))
  let i = 0
  while (a[i] && b[i] && signature(a[i]) === signature(b[i])) i++
  if (!a[i] && !b[i]) return
  for (const [idx,t] of [a[i],b[i]].entries()) {
    const arm = [left+' / '+right,costsOnly?'spend':'flow',idx ? right:left]
    if (!t) {
      forks.push([...arm,...Array(forks[0].length-arm.length).fill('')])
      continue
    }
    forks.push([...arm,round(t.sec),t.life,t.wave,t.lv??0,
      t.stars,t.vault,Number(t.vaultPurchase),...t.essence,t.stonesDelta,t.drawsDelta])
  }
  return b[i]
}
for (const p of ['regular','active']) {
  const v = 'V-fixed15-'+p, a = 'A-fixed15-'+p, fixed = 'A-reserve-'+p
  const gift = first(v,a,false)!
  assert.equal(delta(gift),9)
  const split = first(v,a,true)!
  assert.equal(split.vaultPurchase,true)
  assert.deepEqual(split.essence,[63,15])
  first('V-reserve-'+p,fixed,true)
  const at = (key: string, title: string) => series.get(key)!.samples.find(x => x.title === title)!
  assert.equal(at(v,'8h').wallet.essence,59)
  assert.equal(at(a,'8h').wallet.essence,60)
  if (p === 'regular') {
    assert.equal(at(a,'return').lv,60)
    assert.equal(at(fixed,'return').lv,80)
    assert.equal(at(fixed,'D1').wave,at(v,'D1').wave)
  } else {
    const end = (key: string) => {
      const row = at(key,'D30')
      return [row.life,row.wave,row.lv,row.drawsMade]
    }
    assert.deepEqual(end(fixed),end(v))
    assert.equal(at(a,'D30').life + 1,at(fixed,'D30').life)
  }
  const prefix = 'before-reserve-'+p
  first(prefix, 'before-fixed15-'+p,true)
  first(prefix, 'current-reserve-'+p,true)
}
table('transactions',forks)
