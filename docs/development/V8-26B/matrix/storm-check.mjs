// Optional-rights ablation, same old bamboo, identical wealth, target, actions & six already-paid insights.
// No score for an unused entitlement. 0 redeemed AND 0 installed differs from 3 reserved but uninstalled.
import assert from 'node:assert/strict'
import {join,isAbsolute,relative} from 'node:path'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {arms,hash} from './cases.mjs'
import {stock,opening} from './stock.mjs'
import {runOpened} from './sim.mjs'
import {paired} from './stats.mjs'
import {here,write} from './io.mjs'
const out=process.argv[2];assert(out&&isAbsolute(out)&&relative(process.cwd(),out).startsWith('..'));await mkdir(out)
const schedule=JSON.parse(await readFile(join(here,'schedule.json'),'utf8')).schedule
const touch=arms.find(b=>b.id==='net')
const configs=[
 ['0-claimed-native',0,{...touch,shape:{...touch.shape,payload:'native'},count:0}],
 ['3-claimed-native',3,{...touch,shape:{...touch.shape,payload:'native'},count:0}],
 ['3-claimed-installed',3,touch],
 ['9-claimed-installed',9,{...touch,count:9}],
 ['9-claimed-native',9,{...touch,shape:{...touch.shape,payload:'native'},count:0}],
 ['9-claimed-3-installed',9,{...touch,count:3}],
]
const runs=[],states=[],comparisons=[]
for(const [id,n,spec] of configs){
 const b={...spec,id},a=stock('final',[b],n).get(id);assert.equal(a.record.rights.filter(t=>t==='taken').length,n)
 states.push(a.record)
 for(const q of schedule.filter(s=>['armored-solo','projectiles','dense'].includes(s.context)))for(const block of ['validation','heldout']){
  const f=opening(a,q[block],q.realm)
  for(let rep=0;rep<30;rep++){const {row}=runOpened(f.setup,f.meta,b,block,rep);runs.push({...row,context:q.context})}
 }
}
const wallets=Object.fromEntries(states.map(s=>[s.b.id,s.remaining]))
assert(states.every(s=>hash(s.paidFrom)===hash(states[0].paidFrom)))
assert.equal(hash(wallets['9-claimed-installed']),hash(wallets['9-claimed-native']));assert.equal(hash(wallets['9-claimed-native']),hash(wallets['9-claimed-3-installed']))
assert.equal(hash(wallets['3-claimed-native']),hash(wallets['3-claimed-installed']))
assert.equal(wallets['0-claimed-native'].stones-wallets['9-claimed-installed'].stones,18);assert.equal(wallets['0-claimed-native'].essence-wallets['9-claimed-installed'].essence,9)
for(const q of schedule.filter(s=>['armored-solo','projectiles','dense'].includes(s.context)))for(const block of ['validation','heldout']){
 const cells=id=>runs.filter(r=>r.context===q.context&&r.block===block&&r.build===id)
 const extraRights=paired(cells('3-claimed-native'),cells('0-claimed-native'));assert.equal(extraRights.changed,0,'unused rights changed actual physical combat')
 comparisons.push({context:q.context,block,floor:q[block],realm:q.realm,unused:extraRights,
  wallets,threeMinusNoneDifferingActualExpenditure:paired(cells('3-claimed-installed'),cells('0-claimed-native')),nineMinusThreeDifferingActualExpenditure:paired(cells('9-claimed-installed'),cells('3-claimed-installed')),
  equalPaidThreeMinusNone:paired(cells('9-claimed-3-installed'),cells('9-claimed-native')),nineMinusThree:paired(cells('9-claimed-installed'),cells('9-claimed-3-installed'))})
}
await writeFile(join(out,'storm.jsonl'),runs.map(x=>JSON.stringify(x)).join('\n')+'\n');await write(join(out,'openings.json'),states);await write(join(out,'comparison.json'),comparisons)
console.log(JSON.stringify({rows:runs.length,unusedEffect:comparisons.map(x=>x.unused.changed),nineMinusThree:comparisons.map(x=>[x.context,x.block,x.nineMinusThree.diff,x.nineMinusThree.changed])}))
