// Standalone real-world smoke gate, or fully enumerate and verify downloaded raw evidence.
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,mkdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {resolve,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'
import {gunzipSync} from 'node:zlib'
const here=fileURLToPath(new URL('./',import.meta.url)),root=fileURLToPath(new URL('../../../../',import.meta.url))
function call(bin,args,env=process.env){const p=spawnSync(bin,args,{cwd:root,env,encoding:'utf8'});if(p.status!==0)throw Error(bin+' '+args[0]+': '+p.stderr+'\n'+p.stdout);return p.stdout}
const arg=process.argv.slice(2)
if(arg[0]==='--check'){
 assert(arg[1],'downloaded evidence directory required');process.stdout.write(call('python3',[join(here,'report.py'),resolve(arg[1]),'--check']))
}else{
 assert(arg.length===0||arg.join(' ')==='--quick','--quick or --check <evidence>')
 const out=mkdtempSync(join(tmpdir(),'v827-journey-check-')),binary=join(out,'game.mjs')
 call(process.execPath,[join(here,'engine.mjs'),root,binary],{...process.env,LIFE27_EXPORTS:join(here,'candidate-exports.mjs')})
 const rows={}
 for(const policy of ['natural','dedicated']){
  const dir=join(out,policy)
  call(process.execPath,[join(here,'world.mjs'),JSON.stringify({source:root,binary,out:dir,mode:'pair',arm:'candidate',seed:17,pace:'mix',policy})])
  rows[policy]=JSON.parse(gunzipSync(readFileSync(join(dir,'row.json.gz'))))
 }
 const a=rows.natural,b=rows.dedicated,id='relic_venom_gourd',s=b.acquisition[id],probe=b.sourceBattles.find(x=>x.name==='wear-and-rematch'&&x.id===s.acquired.id)
 assert.equal(a.opening,b.opening);assert.equal(a.tail.realm,11);assert.equal(b.tail.realm,11)
 assert.equal(a.acquisition[id].acquired,undefined,'ignoring pursuit accidentally issued original')
 assert.equal(s.acquired.source,'tower:23:0:0:tower:23:recover27-relic_venom_gourd:0')
 assert(s.seen.world<s.acquired.world&&s.acquired.world<s.used.world)
 assert.equal(probe.after.ticks,probe.actual.ticks);assert.equal(probe.before.ticks,601);assert.equal(probe.after.ticks,421)
 assert.equal(probe.before.hp,220);assert.equal(probe.after.hp,220);assert(probe.better&&probe.same&&probe.verifiedUse&&s.benefit)
 const neg=JSON.parse(call('python3',[join(here,'negative.py'),join(out,'dedicated/row.json.gz')]))
 assert.equal(neg.failure,'benefit.real_rematch')
 console.log(JSON.stringify({seed:17,unguardedOpening:a.opening,sameEnemy:probe.enemy,original:s.acquired.id,unwornTicks:probe.before.ticks,wornActualTicks:probe.actual.ticks,negative:neg.failure,output:out}))
}
