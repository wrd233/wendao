// Optional independent recount of the superseded second-round download. This is NOT the final cohort.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {join,resolve} from 'node:path'
import {digest} from './host.mjs'
import {seeds} from './campaign.mjs'
const [raw,dest]=process.argv.slice(2).map(x=>resolve(x)),manifest=JSON.parse(readFileSync(join(raw,'world.mjs.json')))
assert.equal(manifest.binary,'8282df335ca278f90e69aaff63381c675202aa2caa94a8638b941ebc2a13666e')
const rows=[]
for(const seed of seeds.slice(0,32))for(const p of ['hunter','wander']){
 const b=gunzipSync(readFileSync(join(raw,'long',seed+'-'+p,'row.json.gz'))),r=JSON.parse(b)
 const reunions=r.events.filter(v=>v.k==='accepted-new-hunt'&&v.intent==='reunion')
 const missed=reunions.filter(v=>v.life===2&&v.d===5&&v.result[0]&&!v.first.length&&v.pre.stock===v.post.stock)
 const others=reunions.filter(v=>!missed.includes(v));assert(others.every(v=>v.life===1&&[23,31].includes(v.d)&&v.result[0]&&v.first.length===1))
 rows.push({seed,policy:p,rows:digest(b),emptyTwice:missed.length,given:others.length})
}
const output={version:1,manifest,definition:'actual second-life signed fifth-floor auto wins with zero received original and zero target stock, not projected drop probabilities',rows}
writeFileSync(dest,JSON.stringify(output)+'\n');console.log(Object.fromEntries(['hunter','wander'].map(p=>[p,rows.filter(r=>r.policy===p).reduce((z,v)=>z+v.emptyTwice,0)])))
