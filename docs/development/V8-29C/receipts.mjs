// Real bridge, Store and V21 parser. The quota boundary is an in-memory disk.
import {build} from 'esbuild'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {hash} from '../V8-28C/audit.mjs'
const [dir,out]=process.argv.slice(2)
const {outputFiles}=await build({stdin:{resolveDir:resolve('src'),contents:`
export {applyLifetime} from './engine/natalCraft/lifetime/actions'
export {useGameStore as store} from './store/useGameStore'
export {saveSession} from './store/saveSession'
export {parseSave,SAVE_KEY} from './engine/saveEngine'
export {create28} from './store/natalCraft/forge28'
export {price,actionTitle,rowTitle} from './components/bridgeTerms28'
export {request,needsConsent} from './components/bridge28'
`},bundle:true,format:'esm',platform:'node',write:false,define:{'import.meta.env.PROD':'true','import.meta.env.DEV':'false','import.meta.glob':'empty'},banner:{js:'const empty=()=>({});'}})
const api=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'))
const {store,saveSession,parseSave,SAVE_KEY,create28,price,actionTitle,rowTitle,request,needsConsent}=api
// The inherited fixture generator stamps log metadata with wall time and a random suffix.
// Preserve log order, content, game clocks, original identities and all transaction data.
const fingerprint=s=>hash(JSON.stringify({...s,logs:s.logs.map(({timestamp,id,...entry})=>entry)}))
const results=[]
for(const file of ['lessonUsed','arms','thunder0','thunder9','detour','full']){
 const src=fs.readFileSync((file==='lessonUsed'?'docs/development/V8-28C/fixtures':dir)+'/'+file+'.json','utf8')
 const seed=JSON.parse(src)
 const now=seed.lastSavedAt
 Date.now=()=>now
 seed.realmIndex=4;seed.spiritStones=100000;seed.relicEssence=1000
 for(const k of ['corrosive_vine','green_spirit_grass','crimson_ginseng'])seed.herbs[k]=500
 function load(data=seed){
  const raw=JSON.stringify(data)
  const disk=new Map([[SAVE_KEY,raw]])
  let deny=false
  const storage={getItem:k=>disk.get(k)??null,setItem:(k,v)=>{if(deny&&k===SAVE_KEY)throw Error('quota');disk.set(k,v)},removeItem:k=>disk.delete(k)}
  globalThis.localStorage=storage;globalThis.window={localStorage:storage}
  const s=saveSession.load()
  assert.equal(s.saveStatus,'ready')
  store.setState({...s.state,saveStatus:'ready',saveEpoch:store.getState().saveEpoch+1})
  return {b:create28(store),raw:()=>disk.get(SAVE_KEY),block:()=>{deny=true}}
 }
 const objectId=file==='full'?'r511':'r1'
 if(file==='thunder9'){
   const bind=api.applyLifetime(seed,{kind:'bind',id:objectId})
   assert(bind.ok,bind.reason)
   Object.assign(seed,bind.patch)
 }
 const versions=[seed]
 for(const state of versions){
  for(const view of ['item','compare','vault','thunder','legacy']){
   const q={view,objectId:file==='arms'&&view==='item'?'old:relic_wooden_sword':objectId,floor:1}
   if(file==='full'&&view!=='vault')continue
   const rows=load(state).b.read(q).rows
   const seen=new Set()
   for(const r of rows)for(const a of r.actions){
    if(a.kind==='preview')continue
    const label=actionTitle(r,a)
    if(a.enabled&&a.operation==='confirm'&&r.kind==='difference'&&!a.confirm){
      assert(!label,'advertised already-active equipment')
      continue
    }
    assert(label,JSON.stringify([r.id,a]))
    if(!a.enabled||seen.has(label)||file==='full'&&a.operation==='toggle')continue
    seen.add(label)
    const {b,raw}=load(state)
    const p=b.read(q),row=p.rows.find(v=>v.id===r.id),act=row.actions.find(v=>v.id===a.id)
    const ticket=request(q,p,row,act,true)
    const before=raw()
    assert.equal((await b.act({...ticket,revision:'expired'})).ok,false)
    assert.equal((await b.act({...ticket,actionId:'wrong'})).ok,false)
    if(needsConsent(act,row)){
      assert.throws(()=>request(q,p,row,act),/confirmation/)
      if(act.confirm)assert.equal((await b.act({...ticket,confirmed:false})).ok,false)
    }
    assert.equal(before,raw())
    const answer=await b.act(ticket)
    if(!answer.ok){
      assert.equal(raw(),before,'refusal wrote to disk')
      assert.equal(answer.reason,'not-held-and-worn');assert.equal(a.operation,'test-shape')
      results.push({file,q,label,row:r.id,refused:answer.reason})
      console.log('refused',file,r.id,label,answer.reason)
      continue
    }
    const changed=before!==raw()
    const after=parseSave(raw(),now)
    assert(after)
    if(a.kind==='try'||a.operation==='retain'||(a.operation==='confirm'&&r.kind==='difference'&&!a.confirm))assert(!changed)
    else {
      assert(changed,label)
      const f=r.facts
      if(a.kind==='refine'||a.kind==='keep'){
        assert.equal(state.spiritStones-after.spiritStones,f.cost??0,label)
        assert.equal(state.relicEssence-after.relicEssence,f.essence??0,label)
        if(f.units)assert.equal(state.herbs[f.material]-after.herbs[f.material],f.units)
        for(const pair of String(f.herbCost??'').split(',').filter(Boolean)){
          const [id,n]=pair.split(':');assert.equal(state.herbs[id]-after.herbs[id],+n)
        }
      }
      if(file==='lessonUsed'&&label==='温养'&&state===seed){
        const quota=load(state),offer=quota.b.read(q)
        quota.block()
        const denied=await quota.b.act({...ticket,revision:offer.revision})
        assert(!denied.ok);assert.equal(quota.raw(),before)
        console.log('quota',denied.reason)
      }
      const saved=raw()
      assert(!(await b.act(ticket)).ok,'repeat '+label)
      assert.equal(saved,raw())
      if(file==='lessonUsed'&&state===seed&&['升星','锁定原件','封存此物','允许退藏'].includes(label))versions.push(after)
      if(file==='full'&&state===seed&&label==='封存此物')versions.push(after)
      if(file==='detour'&&state===seed&&label==='解除锁定')versions.push(after)
      if(file==='arms'&&state===seed&&label==='塑形·分锋')versions.push(after)
      if(file==='thunder9'&&state===seed&&a.operation==='fit')versions.push(after)
    }
    results.push({file,input:fingerprint(state),q,row:r.id,action:a.id,label,title:rowTitle(r),terms:price(r,a),changed})
   }
  }
 }
 console.log(file,results.filter(r=>r.file===file).map(r=>r.label))
}
fs.writeFileSync(out,JSON.stringify(results,null,2))
