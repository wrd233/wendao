import assert from 'node:assert/strict'
import {reopen,e,T,s,mount,save,clone,inventory,book,get,tx,grow,life,tower,strikes,duel,now,write,sha,wood,old,stats,fights,plan} from './runtime.mjs'
const link=(kind,objectId,x={})=>({type:'growth',action:{kind,objectId,...x}})
const live=(kind,id,x={})=>({type:'life',action:{kind,id,...x}})
const smith=(method='plain')=>({type:'growth',action:{kind:'smith',species:wood,method,keep:'all',...(method==='directed'&&{target:'stout'})}})
const stance={payload:'native',trigger:'ward',aim:'threat',branches:1,hold:0,tether:false}
const routes=['hold','old-sword','drop-and-swap','collect','fixed-set','free-forge']
export async function alternatives(seed,inputs,out){
 const rows=[]
 for(const [label,txt] of Object.entries(inputs)){
  const saved=reopen(txt,T);assert(saved)
  const source=inventory(saved),w=saved.bestTowerWave,floors=[Math.max(1,w-(w<=8?3:w>64?13:9)),Math.max(2,w-(w<=8?0:3)),Math.min(110,w+1)]
  const cap={stones:Math.min(6800,source.stones),spirit:Math.min(260,source.spirit),essence:Math.min(80,source.essence),...Object.fromEntries(Object.entries(source.allHerbs).map(([k,v])=>['herb:'+k,Math.min(24,v)]))}
  for(const mode of routes){
   now(T);Math.random=e.seededRandom(seed^0x240832);mount(reopen(txt,T))
   const acts=[],spent={}
   const ok=(sum,k)=>sum<=(cap[k]??0)+1e-8
   const attempt=(req)=>{
    const q=e.previewOriginalAction23(req);if(!q.ok){acts.push({req,reason:q.reason});return false}
    const w=q.preview.wallet,pre={stones:-w.stones,spirit:-w.spirit,essence:-w.essence,...Object.fromEntries(w.herbs.map(([k,v])=>['herb:'+k,-v]))}
    e.cancelOriginalAction23(q.ticket)
    if(!Object.entries(pre).every(([k,n])=>n<=0||ok((spent[k]??0)+n,k))){acts.push({req,reason:'same-source-budget'});return false}
    const a=tx(req);if(!a.ok){acts.push({req,reason:a.reason});return false}
    acts.push(a);for(const d of a.debit)if(d.change<0)spent[d.resource]=(spent[d.resource]??0)-d.change
    return true}
   if(mode==='old-sword'){
    for(const k of ['enhance','star','quality','refine'])for(let n=0;n<10&&attempt(link(k,old));n++);
   }else if(mode==='drop-and-swap'){
    const options=book().items.filter(o=>e.body23(o)&&o.id!==old&&e.RELIC_MAP[o.species].slot==='weapon')
    const target=options.at(-1)
    if(target){attempt(live('equip',target.id));for(let n=0;n<2&&attempt(link('enhance',target.id));n++);}
    else acts.push({reason:'no-other-native-weapon'})
   }else if(mode==='collect'){
    for(let i=0;i<3&&attempt(smith(s().realmIndex>=2?'field':'plain'));i++);
    const options=book().items.filter(o=>e.body23(o)&&o.species===wood)
    for(const o of options.slice(-3))attempt(link('enhance',o.id))
    const target=options.find(o=>o.innate!=='ordinary')??options.at(-1);if(target)attempt(live('equip',target.id))
   }else if(mode==='fixed-set'){
    const kits={}
    for(const o of book().items.filter(e.body23)){const r=e.RELIC_MAP[o.species]
      if(r.gearSet)(kits[r.gearSet]??={})[r.slot]??=o.id}
    const kit=Object.values(kits).sort((a,b)=>Object.keys(b).length-Object.keys(a).length)[0]
    if(kit){for(const id of Object.values(kit))attempt(live('equip',id))
     for(const id of Object.values(kit))attempt(link('enhance',id))}
    else acts.push({reason:'no-owned-set-pieces'})
   }else if(mode==='free-forge'){
    if(book().contract!==old)attempt(live('bind',old))
    attempt({type:'forge',id:old,shape:stance});attempt(link('enhance',old))
   }
   assert(Object.entries(spent).every(([k,v])=>ok(v,k)),JSON.stringify(spent))
   const state=clone(s()),result=fights(state,floors);assert(result.every(x=>x.open),'comparison used inaccessible floor')
   rows.push({seed,label,mode,source:sha(txt),cap,spent,acts,owned:book().items.filter(e.body23).length,slots:book().slots,
    sets:e.activeGearSets(state).map(t=>[t.id,t.count,t.two,t.four]),result,stats:stats(state),bamboo:get().id})
  }
 }
 await write(out,'same-source-choices-'+seed+'.json',rows)
 return rows.map(r=>({label:r.label,mode:r.mode,seed:r.seed,paid:r.spent,sets:r.sets,results:r.result.map(x=>[x.floor,x.won,x.ticks,x.hp])}))
}
export async function ascension(natural,out){
 // Explicitly stock the unrelated late-stage realm requirements in a separate checkpoint.
 // Actual natural item's ownership, gear stats, rites and loadout are preserved; do NOT model the unrelated realm gates as passive income.
 const p=reopen(natural,T);assert(p);const oldItem=get(old,p)
 assert(!oldItem.installed&&oldItem.stars===5,'traditional control carries only actual prior investment')
 const constructed=e.prepareWorld(p,'ascension');const last={...constructed,towerInk:{...constructed.towerInk,requested:null,trusted:null},ascensionMirrorCleared:false,tribulationResult:null,ascensionResult:null,realmCelebration:null}
 const gained={};for(const k of ['realmIndex','realmSubStage','bestTowerWave','towerInk','qi','spirit','spiritStones','pocketCores','equippedLaws','daoEvidence','unlockedMeridians'])
  if(JSON.stringify(last[k])!==JSON.stringify(p[k]))gained[k]=[p[k],last[k]]
 mount(last);Math.random=e.seededRandom(240892);const pre=save(),mv=s().attemptBreakthrough();assert.equal(mv,'ascension')
 assert.equal(s().beginAscension(),false);const mirror=duel();assert.equal(mirror?.result,'victory','traditional mirror: '+JSON.stringify(mirror))
 assert(s().ascensionMirrorCleared);assert(s().beginAscension());const seals=get().scars.length,moves=strikes('ascension')
 assert.equal(moves.length,9);assert(s().ascensionResult?.success);assert(s().ascensionCount===p.ascensionCount+1)
 const result={kind:'constructed unrelated late gate; natural earned starter, unchanged global enemy and no installed Shape. Official interactive heart demon -> nine guards -> native completion, not a 100h natural ascension.',
  preNatural:sha(natural),prepared:gained,pre:JSON.parse(pre),old:oldItem,mirror,entry:mv,guards:moves,end:s().ascensionResult,after:JSON.parse(save()),newRites:book().rites}
 await write(out,'traditional-ascension.json',result)
 return {mirror,guards:moves.length,hpAfterLastGuard:moves.at(-1).hp,reward:s().ascensionResult.source,era:s().ascensionCount}
}
export async function distribution(out){
 const rows=[],samples={},bins=[]
 for(const [name,first] of [['original',47717],['unseen',98124577]]){
  const study=[]
  for(let i=0;i<200;i++){const seed=first+Math.imul(i,2654435761),init={...e.createInitialState(812,e.seededRandom(seed)),realmIndex:2,spiritStones:960,herbs:{green_spirit_grass:24}}
   for(const method of ['field','directed']){
    let state=structuredClone(init),steps=[],firstHit=0,kept=0,seen=0
    for(let j=0;j<(method==='field'?24:12);j++){
     const req={kind:'smith',species:wood,method,keep:'special',...(method==='directed'&&{target:'twin'})},a=e.applyGrowth(state,req);assert(a.ok)
     if(j===4){const re=reopen(e.serializeSave(state,812),812);assert(re);const a2=e.applyGrowth(re,req)
      assert.deepEqual(a2.receipt,a.receipt,'reloading before committing changed funded draw')}
     state={...state,...a.patch};steps.push(a.receipt);if(a.receipt.target)kept++
     if(a.receipt.trait==='twin'){firstHit||=j+1;seen++}
    }
    const row={seed,method,firstHit,kept,seen,essence:state.relicEssence};study.push(row)
    assert.equal(state.spiritStones,0);assert.equal(state.herbs.green_spirit_grass,0)
    if(method==='directed')assert(firstHit>0&&firstHit<=12)
    const edge=method==='directed'&&firstHit===12?'pity':method==='field'&&!firstHit?'field-miss':null
    if(edge&&!samples[edge])samples[edge]={seed,method,steps,after:JSON.parse(e.serializeSave(state,812))}
   }}
  const count=m=>{const set=study.filter(r=>r.method===m);return {n:set.length,hit:set.filter(r=>r.firstHit).length,twins:set.reduce((n,r)=>n+r.seen,0),
   medianAdded:set.map(r=>r.kept).sort((a,b)=>a-b)[100],latest:Math.max(...set.map(r=>r.firstHit))}}
  const bracket={name,field:count('field'),directed:count('directed')}
  assert.equal(bracket.field.hit,81);assert.equal(bracket.directed.hit,200);assert.equal(bracket.directed.latest,12)
  bins.push(bracket);rows.push({name,study})
 }
 await write(out,'200-world-repeat.json',{bins,rows,samples})
 return bins
}
