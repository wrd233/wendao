// Node 24. Two real rites in the existing V22 harness -> verified tower practice -> real
// V23 transaction facade. This process has neither the developer's real storage nor a UI.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,writeFile} from 'node:fs/promises'
import {isAbsolute,join} from 'node:path'
import {engine} from '../../V8-22B/combat/api.mjs'
const opt=process.argv.slice(2),out=opt.includes('--out')?opt[opt.indexOf('--out')+1]:null
if(out&&!isAbsolute(out))throw Error('--out needs an absolute evidence directory')
if(out)await mkdir(out,{recursive:true})
const save=(name,x)=>out?writeFile(join(out,name),typeof x==='string'?x:JSON.stringify(x,null,2)+'\n'):Promise.resolve()
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const e=await engine(`
export * from './src/engine/natalCraft/combat/forgeSemantic'
export * from './src/engine/natalCraft/combat/formalForge'
export * from './src/engine/natalCraft/lifetime/core'
export * from './src/engine/natalCraft/lifetime/actions'
export {openV21Laboratory,registerV21Object} from './src/engine/natalCraft/identity'
export * from './src/store/natalCraft/index'
export * from './docs/development/V8-22B/identity/rites'
export {useGameStore} from './src/store/useGameStore'`)
const wood='relic_wooden_sword',silk='relic_silk_sword'
const oldRandom=Math.random,snapshotTime=1798471800000
const nodeOnly=typeof window==='undefined'&&typeof localStorage==='undefined'
assert(nodeOnly,'Refuse to touch browser or player storage')
let draws=0;const rng=e.seededRandom(234791)
Math.random=()=>{draws++;return rng()}
try{
 const basics=gma=>[gma.herbs.green_spirit_grass??0,gma.herbs.corrosive_vine??0]
 const fresh=e.createInitialState(snapshotTime,e.seededRandom(44))
 const store=e.useGameStore,read=store.getState
 // Award the practice copy in this isolated starting file. First clear, named equip, binding,
 // inscription rites, use, costs and reload below are real; the date/realm checkpoint is not native progression.
 const silkGrant=e.collectRelics(fresh,[silk]);store.setState({...fresh,...silkGrant,
   equippedTechniques:['tech_qingyun_sword'],mainTechniqueId:'tech_qingyun_sword',saveNow:()=>{},saveEpoch:23,saveStatus:'ready'})
 const prior=store.getState()
 const choose=(type,op)=>{const p=e.previewOriginalAction23(type==='life'?{type,action:op}:op)
  assert(p.ok,p.reason);const result=e.commitOriginalAction23(p.ticket,{deliberate:true});assert(result.ok,result.reason)
  return {p,result}}
 choose('life',{kind:'equip',id:silk,slot:'weapon'})
 const plan={form:'sword',stance:'A',auto:true},floor=1,start=read().beginInk(plan,floor);assert(start);assert(read().launchInk(start))
 const bout=e.runInkDuel(start);assert(bout.won);assert(read().settleInk(start,bout))
 assert(e.readLifetime(read()).methods.includes('silk-tether'),'Not a V22 inferred technique: must be written by actual production combat')
 choose('life',{kind:'equip',id:wood,slot:'weapon'})
 const checkpoint=e.prepareWorld(read(),'refinery')
 const x=e.openV21Laboratory(checkpoint,'audit23','smith','archive',{stones:40,essence:15})
 const l=e.registerV21Object(x,null,checkpoint,{objectId:'reference-bamboo',speciesId:wood,from:'observed-now',receipt:'witness'})
 assert(l.ok)
 const f=e.performRite(checkpoint,l.ledger,'reference-bamboo',wood,'first-live-attempt',{kind:'refinery',guard:'manual',withReload:true})
 const g=e.performRite(f.game,f.ledger,'reference-bamboo',wood,'second-live-attempt',{kind:'refinery',guard:'manual',withReload:true})
 const game=g.game,book=e.readLifetime(game),o=book.items.find(x=>x.species===wood)
 assert(o?.used>=2);assert.equal(o.scars.length,2);assert(o.scars.every(r=>r.choice==='open'))
 const ids=o.scars.map(x=>x.id),id=o.id
 store.setState({...game,saveNow:()=>{},saveEpoch:24,saveStatus:'ready'})
 choose('life',{kind:'bind',id})
 for(const r of ids)choose('life',{kind:'take',id,rite:r})
 const A={payload:'thunder',trigger:'return',aim:'origin',hold:0,branches:1,tether:true}
 const B={payload:'native',trigger:'ward',aim:'threat',hold:0,branches:0,tether:false}
 const flip={tether:true,branches:1,route:'sealed',hold:0,aim:'origin',trigger:'return',payload:'thunder'}
 const payload=(shape,sourceIds)=>({type:'forge',id,shape,sourceIds})
 const s=read(),raw=s=>e.serializeSave(s,snapshotTime),before=raw(s),reserved=draws
 const first=e.previewOriginalAction23(payload(A,ids))
 assert(first.ok,first.reason);assert.deepEqual(first.preview.forge.cost,{green_spirit_grass:1,corrosive_vine:1})
 const cancel=e.previewOriginalAction23(payload(B,[]));assert(cancel.ok);assert(e.cancelOriginalAction23(cancel.ticket))
 assert(!e.commitOriginalAction23(cancel.ticket,{deliberate:true}).ok)
 assert(!e.commitOriginalAction23(first.ticket,{deliberate:false}).ok)
 assert.deepEqual(raw(read()),before);assert.equal(reserved,draws)
 const ab=e.commitOriginalAction23(first.ticket,{deliberate:true});assert(ab.ok&&!ab.duplicate)
 const a=read(),round=e.parseSave(raw(a),snapshotTime)
 assert(round&&e.activeForge23(round,id)?.sources.length===ids.length)
 assert.equal(e.activeForge23(a,id).shape.trigger,'return')
 assert.deepEqual(basics(a),basics(s).map(n=>n-1))
 const no=e.previewOriginalAction23(payload(flip,[...ids].reverse()))
 assert.deepEqual(no,{ok:false,reason:'unchanged'})
 assert.deepEqual(e.commitOriginalAction23(first.ticket,{deliberate:true}),{ok:true,duplicate:true})
 assert.deepEqual(raw(read()),raw(a))
 // New real request to replace the technique then come back does not use the old material twice.
 const sem=e.quoteForge23(a,id,flip,'another-request',[...ids].reverse());assert.deepEqual(sem.cost,{})
 const bPhase=choose('forge',payload(B,[])),bs=read();assert(!bPhase.result.duplicate);assert.deepEqual(basics(bs),basics(a))
 assert.equal(e.activeForge23(bs,id).shape.trigger,'ward')
 const replay=e.commitOriginalAction23(first.ticket,{deliberate:true});assert(replay.ok&&replay.duplicate)
 assert.equal(e.activeForge23(read(),id).shape.trigger,'ward')
 choose('forge',payload(flip,[...ids].reverse()));const last=read()
 assert.deepEqual(basics(last),basics(s).map(n=>n-2));assert.equal(e.forgeKey23(e.activeForge23(a)),e.forgeKey23(e.activeForge23(last)))
 // Permute seven public keys exhaustively. Arrays are source sets, not random order; duplicate IDs are illegal.
 let count=0;const reorder=(keys,fn,buf=[])=>{if(!keys.length)return fn(buf);for(let i=0;i<keys.length;i++)reorder(keys.filter((_,j)=>i!==j),fn,[...buf,keys[i]])}
 const expected=e.forgeKey23({shape:A,sources:ids})
 reorder(Object.keys(flip),ks=>{const sh=Object.fromEntries(ks.map(k=>[k,flip[k]]));for(const srcs of [ids,[...ids].reverse()]){
   const withRoute={shape:sh,sources:srcs};const {route:_,...without}=sh
   assert.equal(e.forgeKey23(withRoute),expected);assert.equal(e.forgeKey23({shape:without,sources:srcs}),expected)
   for(const variation of [sh,without]){
     const billed=e.quoteForge23(a,id,variation,'reordered:'+count,srcs)
     assert.equal(billed.reason,'unchanged');assert.deepEqual(billed.cost,{})
     const refused=e.confirmForge23(a,billed,true);assert.deepEqual(refused,{ok:false,reason:'unchanged'});count++
   }
 }})
 assert.equal(count,20160)
 const data={prepared:'mid-game, two genuine inscription rites through the existing Store; separately awarded silk practice copy; actual verified F1; no real player save',
  source:id,rituals:ids.map((id,i)=>({id,strikes:[f,g][i].rows.length,midload:!![f,g][i].midway,
   cost:[f,g][i].paid,kind:'refinery'})),silkPractice:{won:bout.won,ticks:bout.ticks,
    realMasteryBefore:prior.daoEvidence.combatMastery?.tech_qingyun_sword??0,realMasteryAfter:a.daoEvidence.combatMastery?.tech_qingyun_sword??0},
  equalShapesCompared:count,sourcePermutations:2,
  stages:[['before',s],['A',a],['B',bs],['A-return',last]].map(([k,x])=>({stage:k,budget:basics(x),rev:x.relicLifetime.rev,
    plan:e.activeForge23(x,id)?.shape??null,sourceCount:e.activeForge23(x,id)?.sources.length??0})),
  canceled:true,staleReplayDoesNotRevert:true,equivalent:no.reason,identicalReceipt:replay,deterministicInputs:'seed=234791',
  outputKey:expected}
 if(opt.includes('--negative')){
   // Inject the exact old double-charge *into a receipt copy*, not the game. The independent
   // reconciliation must reject this purported no-op even though the two installed plans are equal.
   const wrong=basics(a).map(n=>n-1)
   assert.deepEqual(wrong,basics(a),'Negative control: equivalent forge charged the same herbs twice')
 }
 await save('transactions.json',data)
 for(const [k,x] of [['before',s],['a',a],['b',bs],['a-again',last]])await save(k+'.v21.json',raw(x))
 await save('rite-midway.v21.json',f.midway.v21)
 await save('rite-strikes.json',[f.rows,g.rows])
 console.log(JSON.stringify({ok:true,hash:hash(data),...data}))
}finally{Math.random=oldRandom}
