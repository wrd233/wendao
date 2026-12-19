// Small repository-only review of the fixed outcomes. External battles.ndjson is still the source for contacts and timings.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {tiers,levels,holdFloors} from './protocol.mjs'
const rec=JSON.parse(await readFile(new URL('./record.json',import.meta.url),'utf8'))
let tally=0,w=0,mixed=0;const keys=new Set()
const countBits=x=>[...x.toString(2)].filter(v=>v==='1').length
for(const [tier,block,floor,level,id,mask]of rec.winPatterns){
 const key=[tier,block,floor,level,id].join('/')
 assert(!keys.has(key));keys.add(key)
 assert(tiers.includes(tier)&&levels.includes(level)&&Number.isInteger(floor)&&id&&/^[0-9a-f]{5}$/.test(mask))
 assert.equal(block==='held'||block==='edgeHeld',holdFloors.includes(floor))
 const k=countBits(parseInt(mask,16));w+=k;tally+=20;mixed+=Number(k>0&&k<20)
}
assert.equal(rec.postRuns,tally);assert.equal(rec.postWins,w);assert.equal(rec.mixedAllCells,mixed)
assert.equal(rec.regression[0],472);assert.equal(rec.regression[1],145);assert(rec.wedgeChanged>0)
if(process.argv[2]){
 for(const [file,hex]of Object.entries(rec.sha256)){
  const data=await readFile(join(process.argv[2],file))
  assert.equal(createHash('sha256').update(data).digest('hex'),hex,'wrong raw file: '+file)
 }
}
console.log(JSON.stringify({casesPerCell:20,n:tally,won:w,mixedAllCells:mixed,old:rec.regression,verifiedRawFiles:process.argv[2]?Object.keys(rec.sha256).length:0}))
