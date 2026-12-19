// Vary one voluntary operation on an authentic first-life ascender. Do not edit or grant a body.
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
const sha=x=>createHash('sha256').update(x).digest('hex'),S=process.argv.slice(2),v=k=>S[S.indexOf(k)+1]
const named='old:relic_wooden_sword',species='relic_wooden_sword',arm=['keep','uncarry']
const load=async d=>JSON.parse(await readFile(d,'utf8'))
if(S.includes('--child')){
 const d=resolve(v('--child')),kind=v('--arm'),raw=await readFile(join(d,'source.v21.json'),'utf8'),f=JSON.parse(raw)
 let r=17;Date.now=()=>f.lastSavedAt;Math.random=()=>((r=(Math.imul(r,1664525)+1013904223)>>>0)/4294967296)
 const disk=new Map([['wendao_changsheng_save_v1',raw]])
 globalThis.localStorage={getItem:k=>disk.get(k)??null,setItem:(k,x)=>disk.set(k,x),removeItem:k=>disk.delete(k)}
 globalThis.window={localStorage,matchMedia:()=>({matches:true,addEventListener(){},removeEventListener(){}})}
 const kit=await import(pathToFileURL(v('--engine')));kit.inkSynth.enabled=false
 const get=kit.store.getState,api=kit.createOriginalApi23(get)
 const owners=s=>{const b=kit.readLifetime(s);return {life:s.reincarnationCount+1,ascensions:s.ascensionCount,realm:[s.realmIndex,s.realmSubStage],stones:s.spiritStones,
  bag:s.inheritedRelicIds,epoch:s.epochInheritance,knowledge:s.ownedRelics.includes(species),objects:b.items.filter(x=>x.species===species).map(x=>({id:x.id,phase:x.phase,
      owner:x.owner,holder:x.holder??null,stars:x.stars,quality:x.quality??0,enhance:x.enhance??0,used:x.used,shownName:x.name??null}))}}
 const before=owners(get());assert.equal(before.realm[0],11);assert.equal(before.life,1);assert(before.bag.includes(species))
 const actions=[]
 if(kind==='uncarry'){const req={type:'life',action:{kind:'uncarry',id:named}},quote=api.previewOriginalAction23(req);assert(quote.ok,'lives26.carry-removal-quote')
   const a=api.commitOriginalAction23(quote.ticket,{deliberate:true});assert(a.ok);actions.push({method:'commitOriginalAction23',request:req,result:a.ok})}
 const prepared=owners(get());assert.equal(prepared.stones,before.stones,'lives26.carry-removal-cost')
 assert(get().beginMortalEpoch());actions.push({method:'beginMortalEpoch',result:true});const after=owners(get())
 const b=kit.serializeSave(get(),f.lastSavedAt),parsed=kit.parseSave(b,f.lastSavedAt);assert(parsed);assert.deepEqual(owners(parsed),after)
 await writeFile(join(d,kind+'.v21.json'),b,{flag:'wx'})
 await writeFile(join(d,kind+'.json'),JSON.stringify({input:sha(raw),before,prepared,actions,after,save:sha(b)},null,2)+'\n',{flag:'wx'})
}else{
 const dir=resolve(v(S.includes('--check')?'--check':'--out')),route=resolve(v('--route-batch')),m=await load(join(route,'native-manifest.json')),
  source=await readFile(join(route,'traditional-17/life-1-out.v21.json')),bin=join(route,'native-engine.mjs'),fp=sha(source)
 assert.equal(sha(await readFile(bin)),m.binarySHA);const snap=(await load(join(route,'traditional-17/checkpoints.json'))).find(x=>x.label==='life-1-out')
 assert.equal(fp,snap.sha,'lives26.carry-source-is-authentic-first-life')
 if(!S.includes('--check')){await mkdir(dir);await writeFile(join(dir,'source.v21.json'),source,{flag:'wx'})
  for(const p of arm){const child=spawnSync(process.execPath,[fileURLToPath(import.meta.url),'--child',dir,'--engine',bin,'--arm',p],{stdio:'inherit'});assert.equal(child.status,0)}}
 assert.equal(sha(await readFile(join(dir,'source.v21.json'))),fp)
 const sample={};for(const k of arm){const x=await load(join(dir,k+'.json')),raw=await readFile(join(dir,k+'.v21.json')),s=JSON.parse(raw);assert.equal(x.input,fp);assert.equal(sha(raw),x.save)
   assert.equal(s.reincarnationCount+1,2);assert.equal(x.after.life,2);assert.equal(s.realmIndex,0);assert.deepEqual(x.actions.map(a=>a.method),k==='keep'?['beginMortalEpoch']:['commitOriginalAction23','beginMortalEpoch'])
   assert.equal(x.before.objects.find(o=>o.id===named).phase,'body');assert.equal(x.prepared.bag.includes(species),k==='keep')
   const old=x.after.objects.find(o=>o.id===named);assert.equal(old.phase,k==='keep'?'projection':'absent');assert.equal(old.stars,5)
   if(k==='uncarry'){const other=x.after.objects.find(o=>o.id!==named);assert(other&&other.phase==='replica'&&other.stars===1)}
   assert.equal(s.relicLifetime.items.find(o=>o.id===named).phase,old.phase);sample[k]=x}
 assert.deepEqual(sample.keep.before,sample.uncarry.before);assert.deepEqual(sample.keep.prepared.epoch,sample.uncarry.prepared.epoch)
 const summary={sourceSHA:fp,engine:m.binarySHA,kept:sample.keep.after.objects,removed:sample.uncarry.after.objects,terminalSHA:[sample.keep.save,sample.uncarry.save]}
 if(S.includes('--check'))assert.deepEqual(summary,await load(join(dir,'audit.json')))
 else await writeFile(join(dir,'audit.json'),JSON.stringify(summary,null,2)+'\n',{flag:'wx'})
 console.log(JSON.stringify(summary))
}
