/** Compare actual F23 Store callbacks, live V21 bytes, and the public consumer receipt at the same seed. */
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {resolve,join,isAbsolute} from 'node:path'
import {pathToFileURL} from 'node:url'
const opt=k=>process.argv.includes(k)?process.argv[process.argv.indexOf(k)+1]:null
const root=resolve(opt('--source')??'.'),route=opt('--route'),out=opt('--out'),prior=process.argv.includes('--prior')
assert(route&&isAbsolute(route)&&out&&isAbsolute(out)&&!out.startsWith(root+'/'));await mkdir(out,{recursive:false})
const load=k=>import(pathToFileURL(join(root,k)))
const {E,get,plan,mount}=await load('docs/development/V8-26B/research/fixture.mjs')
const {engine}=await load('docs/development/V8-22B/combat/api.mjs')
const R=await engine("export {readTowerSettlement} from './src/engine/lootReceipt'")
const raw=JSON.parse(await readFile(join(route,'checkpoint-realm-10.json'),'utf8')).bytes,id='relic_venom_gourd',floor=23
const hash=x=>createHash('sha256').update(x).digest('hex'),files=[],cases=[]
async function store(name,bytes){files.push({name,bytes:Buffer.byteLength(bytes),sha256:hash(bytes)});await writeFile(join(out,name),bytes,{flag:'wx'})}
for(const mode of ['steady','one-primary-write','reset-in-publish','first-write-refused']){
  Date.now=()=>JSON.parse(raw).lastSavedAt;Math.random=E.seededRandom(17)
  const disk=mount(raw),setup=get().beginInk(plan,floor);assert(setup&&get().launchInk(setup))
  const before=get(),beforeBytes=disk.raw(),battle=E.runInkDuel(setup);assert(battle.won)
  let writes=0,visible=0,initialNew=null,paidBytes=null,initialNewBytes=null
  const write=globalThis.localStorage.setItem.bind(globalThis.localStorage)
  globalThis.localStorage.setItem=(key,value)=>{if(key===E.SAVE_KEY){++writes;if(mode==='first-write-refused'||mode==='one-primary-write'&&writes>1)throw Error('controlled storage barrier')}write(key,value)}
  const off=E.store.subscribe(s=>{
    if(s.ownedRelics.includes(id)&&!visible++){
      paidBytes=disk.raw();assert(JSON.parse(paidBytes).ownedRelics.includes(id),'observer beat durable payment')
      if(mode==='reset-in-publish'){get().hardReset();initialNew=JSON.stringify(get().daoEvidence);initialNewBytes=disk.raw()}
    }
  })
  const accepted=get().settleInk(setup,battle);off()
  const after=get(),receipt=R.readTowerSettlement(before,after,{won:true,floor}),afterBytes=disk.raw()
  const bundle={mode,ticks:battle.ticks,accepted,attemptedPrimaryWrites:writes,visible:visible>0,receipt:!!receipt,
    saveStatus:after.saveStatus,epochChanged:after.saveEpoch!==before.saveEpoch,actualFloor:after.bestTowerWave,
    originals:JSON.parse(afterBytes).relicLifetime?.items.filter(o=>o.species===id&&o.phase==='body').map(o=>[o.id,o.source])??[]}
  if(mode==='reset-in-publish'){
    assert(initialNewBytes&&paidBytes&&bundle.epochChanged);const clean=JSON.stringify(after.daoEvidence)===initialNew
    Object.assign(bundle,{newWorldUntouched:clean,cleanArchiveSameBytes:initialNewBytes===afterBytes,newWeaponForms:after.daoEvidence.weaponForms??[],initialNewForms:JSON.parse(initialNew).weaponForms??[]})
    await store('paid-before-switch-v21.json',paidBytes);await store('new-world-at-reset-v21.json',initialNewBytes)
    await store('new-world-after-callback-v21.json',afterBytes)
    if(prior){assert.equal(clean,false);assert(after.daoEvidence.weaponForms.includes('flying_sword'))}
    else{assert.equal(accepted,false);assert.equal(clean,true);assert.equal(initialNewBytes,afterBytes);assert.equal(writes,2)}
    assert.equal(receipt,null)
  }else if(mode==='first-write-refused'){
    assert.equal(accepted,false);assert.equal(receipt,null);assert.equal(beforeBytes,afterBytes);assert.equal(visible,0)
  }else{
    assert.equal(bundle.originals.length,1);assert.equal(accepted,true)
    if(mode==='one-primary-write'&&prior){assert.equal(after.saveStatus,'unavailable');assert.equal(receipt,null);assert(writes>1)}
    else{assert(receipt);if(!prior)assert.equal(writes,1);assert.equal(after.saveStatus,'ready')}
    await store(mode+'-v21.json',afterBytes)
  }
  cases.push(bundle)
}
await writeFile(join(out,'result.json'),JSON.stringify({prior,sourceFixture:hash(raw),cases,files},null,2)+'\n',{flag:'wx'})
console.log(JSON.stringify(cases))
