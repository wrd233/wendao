import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {E,get,now,sha,common,specs,configure,plan,field,reset,tapes,heldTapes,commands} from './fixtures.mjs'
const dest=process.argv[2];if(!dest||!dest.startsWith('/'))throw Error('absolute external evidence path required')
await mkdir(dest,{recursive:true})
const put=(n,x)=>writeFile(join(dest,n),JSON.stringify(x)+'\n')
const old=Date.now;Date.now=()=>now
const scores=[],builds=[],traces=[],seen=new Map()
try{
 const base=common();await put('common-v21.json',JSON.parse(E.serializeSave(base,now)))
 const groups=[{id:'fixed',floors:[40,41,59,61,75],inputs:tapes},{id:'held-out',floors:[42,74,85],inputs:heldTapes}]
 await put('fixed-seal.json',{schema:1,groups,sha:sha(groups)})
 for(const b of specs){const idx=commands.length,s=configure(base,b),book=E.readLifetime(s)
  builds.push({id:b.id,roles:b.sign,plan:plan(b.form,b.stance),slots:book.slots,inputSHA:sha(s),v21:JSON.parse(E.serializeSave(s,now)),operations:commands.slice(idx)})
  for(const g of groups)for(const floor of g.floors)for(const [n,tape] of g.inputs.entries()){
    reset(s);const p=plan(b.form,b.stance),setup=get().beginInk(p,floor)
    assert(setup,'real tower did not issue this authorized floor');assert(get().launchInk(setup),'start failed')
    const h=field(setup,tape),r=h.result,f=h.facts,tr=E.relicTrail(h.a)
    // Independent native settlement: compare all fields/tape, not just victory/time. Never commit a simulated result.
    assert(get().settleInk(setup,r),'native verifier rejected a real issued encounter')
    assert.equal(get().settleInk(setup,r),false)
    const roster=sha(h.roster),k=g.id+':'+floor+':'+n
    const env=sha([h.roster,setup.enemy,setup.pills,tape])
    if(seen.has(k))assert.equal(seen.get(k),env);else seen.set(k,env)
    assert(f.standingIds.length+f.reserveIds.length+f.defeated===h.roster.length)
    assert(Math.abs(f.damage-h.roster.reduce((a,x)=>a+x.maxHp,0)+r.enemyHp)<.001,'net HP contradiction')
    const row={block:g.id,floor,build:b.id,input:n,tape:sha(tape),issued:true,accepted:true,unused:tape.length-h.used,
      roster,environment:env,entry:setup.fingerprint,attack:setup.player.attack,openingHP:setup.player.hp,endHP:r.hp,enemyHP:r.enemyHp,
      ...f,peakFlights:h.a.livePeak??0,logic:sha(h.a.log),effects:sha(tr)}
    scores.push(row)
    if(g.id==='fixed'&&n===0)traces.push({build:b.id,floor,startingRoster:h.roster,hits:h.a.log,trail:tr,result:r})
  }
  console.log('finished '+b.id)
 }
 const summarize=rs=>({n:rs.length,wins:rs.filter(x=>x.status==='win').length,
  slain:rs.filter(x=>x.status==='lose').length,timeouts:rs.filter(x=>x.status==='timeout').length,
  sums:Object.fromEntries(['hits','intercepted','parried','damage','damageTaken','ticks','unused'].map(k=>[k,Math.round(rs.reduce((a,x)=>a+x[k],0)*1e4)/1e4])),
  leaked:rs.reduce((a,x)=>a+x.standingIds.length,0),reserved:rs.reduce((a,x)=>a+x.reserveIds.length,0)})
 const summary=Object.fromEntries(groups.map(g=>[g.id,Object.fromEntries(specs.map(b=>[b.id,summarize(scores.filter(r=>r.block===g.id&&r.build===b.id))]))]))
 for(const b of specs)assert(scores.some(r=>r.build===b.id&&b.sign.some(k=>r.byMove[k]?.damage>0)),'no real signature: '+b.id)
 assert.equal(new Set(tapes.map(sha)).size,10);assert.equal(scores.filter(x=>x.block==='fixed').length,400)
 assert.equal(scores.filter(x=>x.block==='held-out').length,72)
 assert(scores.some(x=>x.status==='lose'||x.status==='timeout'));assert(scores.some(x=>x.status==='win'))
 for(const r of scores.filter(x=>x.build==='green-wood'))assert(!Object.keys(r.byMove).some(k=>/雷|霆/.test(k)),'extraneous thunder in neutral loadout')
 assert(scores.some(x=>x.build==='green-wood'&&x.intercepted>0),'live green interception missing')
 await Promise.all([put('matrix.json',scores),put('failed.json',scores.filter(x=>x.status!=='win')),put('builds-v21.json',builds),
   put('summary.json',summary),put('sample-traces.json',traces),put('commands.json',commands)])
 console.log(JSON.stringify({rows:scores.length,summary,rowsSHA:sha(scores)}))
}finally{Date.now=old}
