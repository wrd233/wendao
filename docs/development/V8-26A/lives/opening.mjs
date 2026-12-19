// Read-only: independently reconstruct the ordinary first V21 from the archived native engine.
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const epoch=1790000000000,seeds=process.argv.slice(3).map(Number);assert(seeds.length&&seeds.every(Number.isSafeInteger))
let stream=0
Date.now=()=>epoch;Math.random=()=>((stream=(Math.imul(stream,1664525)+1013904223)>>>0)/4294967296)
const disk=new Map();globalThis.localStorage={getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)};globalThis.window={localStorage,matchMedia:()=>({matches:true,addEventListener(){},removeEventListener(){}})}
const g=await import(pathToFileURL(process.argv[2])),out={}
for(const seed of seeds){
  stream=seed
  const s=g.createInitialState(epoch),bytes=g.serializeSave({...s,saveEpoch:1,saveStatus:'ready'},epoch)
  out[seed]={sha:createHash('sha256').update(bytes).digest('hex'),qi:s.qi,spirit:s.spirit,stones:s.spiritStones,
    stage:[s.realmIndex,s.realmSubStage],life:s.reincarnationCount+1,floor:s.bestTowerWave}
}
console.log(JSON.stringify(out))
