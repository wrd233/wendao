// A single optional continuation of the held-out collector, NOT a 121st or fourth-arm person.
// Compare obtaining a red ginseng sooner at a real combat/opportunity cost vs remaining offline.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join,resolve,relative,sep,isAbsolute} from 'node:path'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'
const S=process.argv.slice(2),v=(k,d)=>S.includes(k)?S[S.indexOf(k)+1]:d,hash=x=>createHash('sha256').update(x).digest('hex')
const species='relic_iron_cleaver',plan={form:'sword',stance:'A',auto:true},paths=['leave','play']
const json=async(d,k)=>JSON.parse(await readFile(join(d,k),'utf8'))
if(S.includes('--child')){
 const d=resolve(v('--child')),raw=await readFile(join(d,'source.v21.json'),'utf8'),f=JSON.parse(raw),p=v('--policy')
 let seed=1301,t=f.lastSavedAt;const start=t;Date.now=()=>t;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const disk=new Map([['wendao_changsheng_save_v1',raw]])
 globalThis.localStorage={getItem:k=>disk.get(k)??null,setItem:(k,x)=>disk.set(k,x),removeItem:k=>disk.delete(k)}
 globalThis.window={localStorage,matchMedia:()=>({matches:true,addEventListener(){},removeEventListener(){}})}
 const m=await import(pathToFileURL(join(d,'native-hunt.mjs')));m.inkSynth.enabled=false;const get=m.store.getState,target=10,trace=[]
 const snap=()=>{const s=get();return {atMs:t-start,stage:[s.realmIndex,s.realmSubStage],floor:s.bestTowerWave,stones:s.spiritStones,dao:s.daoEssence,
   herb:s.herbs.crimson_ginseng??0,allotted:s.towerInk.suppressionSeconds,assigned:s.towerInk.suppression,
   owned:s.ownedRelics.includes(species),activeIfWorn:Object.values(s.equippedRelics).includes(species)}}
 const row=(event,info={})=>trace.push({event,...snap(),...info})
 row('start',{source:hash(raw)})
 const s0=get();for(const [key,method] of [['pendingOfflineSummary','dismissOfflineSummary'],['realmCelebration','dismissRealmCelebration'],['tribulationResult','dismissTribulationResult'],['ascensionResult','dismissAscensionResult'],['refiningResult','dismissRefinementResult']]){
   if(get()[key]){get()[method]();row('dismiss-earned-notice',{key})}}
 const q=m.readForgeSources26(get(),species);assert(q?.material==='crimson_ginseng'&&get().bestTowerWave>=target,'collector26.reachable-consult')
 const route=m.readHunt26(get(),target);assert(route,'collector26.visible-boss')
 row('choose-current-target',{species,material:q.material,spot:target,normal:q.equipment.ordinary,currentHerbs:get().herbs[q.material]??0,alternative:'wait-at-same-patrol'})
 if(get().towerInk.suppression!==target)assert(get().setSuppression(target),'collector26.assign');assert.equal(get().towerInk.suppression,target)
 const legal=m.readHunt26(get(),target),horizon=Math.ceil((legal.automatic.seconds-legal.earned)*1000)
 const tick=ms=>{let rest=ms;while(rest>0){const n=Math.min(1000,rest);t+=n;get().tick(n/1000);rest-=n}}
 // Both paths are genuinely closed for the identical first interval. Only the combat ticks
 // are foreground. Sampling a claim after the first passive period must not duplicate it.
 const away=ms=>{if(ms<=0)return;const before=t;t+=ms;get().resumeFromBackground(before);if(get().pendingOfflineSummary)get().dismissOfflineSummary()}
 away(Math.ceil(Math.max(0,legal.required-legal.earned)*1000));row('common-return-at-window')
 if(p==='leave'){
   away(start+horizon-t);row('completed-passive',{firstCreditedAt:t-start})
 }else{
   const a=get(),ready=m.readHunt26(a,target);assert(ready.ready,'collector26.earned-window')
   const own={signal:new AbortController().signal,subscribe:m.store.subscribe},hunt=m.openHunt26(get,target,plan,own);assert(hunt&&hunt.launch(),'collector26.launched')
   const r=m.runInkDuel(hunt.setup),ms=Math.ceil(r.ticks*1000/120),available=start+horizon-t
   if(ms>available){tick(available);hunt.cancel();row('budget-ended',{ticks:r.ticks,actionMs:available})}
   else {tick(ms);const result=hunt.settle(r);row('real-hunt',{won:r.won,ticks:r.ticks,actionMs:ms,settlement:result,repeat:hunt.settle(r),firstCreditedAt:result.harvest?t-start:null})
    assert.equal(trace.at(-1).repeat.battle,false,'collector26.not-paid-twice')
    away(start+horizon-t)}
 }
 row('end');assert.equal(t-start,horizon,'collector26.equal-wall')
 const out=m.serializeSave(get(),t),read=m.parseSave(out,t);assert.equal(read.herbs[q.material]??0,snap().herb)
 await writeFile(join(d,p+'.v21.json'),out,{flag:'wx'});await writeFile(join(d,p+'.json'),JSON.stringify({horizon,trace,v21:hash(out)},null,2)+'\n',{flag:'wx'})
}else{
 const d=resolve(v('--out',v('--check'))),batch=resolve(v('--cohort')),src=resolve(v('--source',process.cwd()))
 const world=join(batch,'collector-1301'),bytes=await readFile(join(world,'terminal.v21.json')),ref=await json(world,'summary.json')
 assert.equal(ref.terminal.sha,hash(bytes));assert(ref.profile==='collector'&&ref.seed===1301)
 if(!S.includes('--check')){
   assert(isAbsolute(v('--out'))&&relative(src,d).startsWith('..'+sep));await mkdir(d)
   const {build}=createRequire(join(src,'package.json'))('esbuild')
   const inputs=`export {useWorldStore as store} from './src/store/worldStore';export {inkSynth} from './src/audio/inkSynth';export {readHunt26,readForgeSources26} from './src/engine/battleRewards/hunt26';export {openHunt26} from './src/store/firstJourney/hunt26';export {runInkDuel} from './src/engine/towerInk';export {serializeSave,parseSave} from './src/engine/saveEngine'`
   const binary=join(d,'native-hunt.mjs'),b=await build({absWorkingDir:src,metafile:true,stdin:{resolveDir:src,contents:inputs},bundle:true,outfile:binary,format:'esm',target:'node24',platform:'node',define:{'import.meta.env.DEV':'false','import.meta.env.PROD':'true','process.env.NODE_ENV':'"production"'}})
   const files={};for(const k of Object.keys(b.metafile.inputs).filter(k=>k!=='<stdin>').sort())files[k]=hash(await readFile(join(src,k.split('?')[0])))
   await writeFile(join(d,'inputs.json'),JSON.stringify({files,code:hash(await readFile(binary))})+'\n',{flag:'wx'});await writeFile(join(d,'source.v21.json'),bytes,{flag:'wx'})
   for(const p of paths){const a=spawnSync(process.execPath,[fileURLToPath(import.meta.url),'--child',d,'--policy',p],{stdio:'inherit'});assert.equal(a.status,0)}
 }
 const input=await json(d,'inputs.json');assert.equal(hash(await readFile(join(d,'native-hunt.mjs'))),input.code);assert.equal(hash(await readFile(join(d,'source.v21.json'))),hash(bytes))
 for(const [p,fp] of Object.entries(input.files)){
   const name=p.split('?')[0];assert(/^(src|node_modules)\//.test(name)&&!name.split('/').includes('..')&&!name.includes('\\'),'collector26.source-root')
   assert.equal(hash(await readFile(join(src,name))),fp,'collector26.actual-game-source.'+p)
 }
 const runs={};for(const p of paths){
   const o=await json(d,p+'.json'),raw=await readFile(join(d,p+'.v21.json')),end=JSON.parse(raw),last=o.trace.at(-1)
   assert.equal(hash(raw),o.v21,'collector26.real-output-bytes');assert.equal(last.herb,end.herbs.crimson_ginseng??0);assert.equal(o.trace[0].source,hash(bytes))
   assert.equal(last.atMs,o.horizon);const paid=o.trace.find(x=>x.event==='real-hunt')
   if(p==='play'){assert(paid&&paid.won&&paid.settlement.battle,'collector26.natural-win');assert(paid.settlement.harvest?.count===1&&paid.firstCreditedAt<o.horizon,
       'collector26.early-natural-credit');assert.equal(paid.repeat.battle,false)}
   else assert(!paid&&last.herb>=o.trace[0].herb+1,'collector26.natural-passive-credit')
   runs[p]={walletAtStart:o.trace[0],atDecision:o.trace.find(e=>e.event==='common-return-at-window'),elapsedMs:o.horizon,nextReceiptMs:paid?.firstCreditedAt??o.horizon,foregroundCombatMs:paid?.actionMs??0,
       actualHarvest:paid?.settlement.harvest??null,end:{herb:last.herb,stones:last.stones,dao:last.dao},sha:o.v21}
 }
 assert.deepEqual(runs.play.walletAtStart,runs.leave.walletAtStart);assert.deepEqual(runs.play.atDecision,runs.leave.atDecision,'collector26.same-opportunity');assert.equal(runs.play.elapsedMs,runs.leave.elapsedMs)
 const result={source:hash(bytes),role:'collector',seed:1301,occupation:'one shared day-eight ending, one optional extra horizon, outside 120 paired people',runs}
 if(S.includes('--check'))assert.deepEqual(result,await json(d,'audit.json'))
 else await writeFile(join(d,'audit.json'),JSON.stringify(result,null,2)+'\n',{flag:'wx'})
 console.log(JSON.stringify(result))
}
