// A deliberate optionality control. These are alternatives to real predeclared short/long held-out campaigns, not extra independent worlds.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,writeFileSync,existsSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {spawnSync} from 'node:child_process'
import {resolve,join,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {digest} from './host.mjs'
const [srcArg,engineArg,outArg]=process.argv.slice(2),src=resolve(srcArg),engine=resolve(engineArg),out=resolve(outArg),rows=[]
mkdirSync(out,{recursive:true})
for(const [kind,indices] of [['short',[3,7,31,127]],['long',[3,31]]]){
 for(const i of indices){
  const seed=17+43*i,folder=join(out,kind+'-'+seed),p=join(folder,'row.json.gz')
  if(!existsSync(p)){const x=spawnSync(process.execPath,[join(dirname(fileURLToPath(import.meta.url)),'campaign.mjs'),src,engine,folder,String(seed),'hunter',kind],{stdio:'inherit',env:{...process.env,LIFE28_DECLINE_FIELDS:'1'}});assert.equal(x.status,0)}
  const b=gunzipSync(readFileSync(p)),r=JSON.parse(b)
  assert.equal(r.fieldPreference,'decline');assert.equal(r.smithAuthority,'native-price-v2')
  assert(!r.events.some(e=>e.k==='accepted-new-hunt'))
  rows.push({seed,kind,sha:digest(b),first:r.marks['1:2:0'],asc:r.marks['1:11:0']??null,active:r.active,
   body:r.awards.length,aspect:r.awards.filter(z=>z.aspect>0).length,high:r.awards.filter(z=>z.aspect===2).length,bouts:r.attempts.length>0?r.attempts.length:0,paid:r.events.filter(e=>e.k==='optional-actual-smith').length,
   end:r.end,firstUseful:r.trials.find(z=>z.better)?.ms??null,trace:r.fingerprints.actionsNoSeedsOrClock,saves:r.snapshots.map(v=>v.sha)})
 }
}
writeFileSync(join(out,'summary.json'),JSON.stringify(rows,null,2)+'\n')
