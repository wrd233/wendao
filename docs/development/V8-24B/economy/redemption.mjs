// Differential minimal reproduction against an independently checked-out fixed base OR the current workspace.
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {fileURLToPath} from 'node:url'
import {resolve,isAbsolute} from 'node:path'
import {writeFile} from 'node:fs/promises'
const args=process.argv.slice(2),find=key=>args.includes(key)?args[args.indexOf(key)+1]:undefined
const here=fileURLToPath(new URL('../../../../',import.meta.url)),root=resolve(find('--tree')??here)
if(typeof window!=='undefined'||typeof localStorage!=='undefined')throw Error('isolated Node only')
const b=await build({absWorkingDir:root,stdin:{resolveDir:root,contents:`
export {createInitialState,parseSave,serializeSave} from './src/engine/saveEngine'
export {seededRandom} from './src/utils/random'
export {readLifetime} from './src/engine/natalCraft/lifetime/core'
export {useGameStore} from './src/store/useGameStore'
export {applyLifetime} from './src/engine/natalCraft/lifetime/actions'
export {applyGrowth} from './src/engine/natalCraft/growth'
export {grantTreasure} from './src/engine/gachaEngine'
`},format:'esm',platform:'node',target:'node24',bundle:true,write:false,define:{'import.meta.env.DEV':'false'},logLevel:'silent'})
const e=await import('data:text/javascript;base64,'+Buffer.from(b.outputFiles[0].contents).toString('base64')),T=1798471800000
Date.now=()=>T;Math.random=e.seededRandom(240327)
const wood='relic_wooden_sword',id='old:'+wood,get=e.useGameStore.getState
const initial={...e.createInitialState(T,e.seededRandom(17)),realmIndex:5};e.useGameStore.setState({...initial,soundEnabled:false,saveEpoch:2,saveStatus:'ready',saveNow(){}})
const c=e.applyLifetime(get(),{kind:'carry',id});assert(c.ok);e.useGameStore.setState(c.patch)
assert(get().performReincarnation());if(get().pendingDestinyChoices.length)get().chooseDestiny(get().pendingDestinyChoices[0])
const bought=e.applyGrowth(get(),{kind:'smith',species:wood,method:'plain',keep:'all'});assert(bought.ok);e.useGameStore.setState(bought.patch)
const compact=s=>{const b=e.readLifetime(s);return {objects:b.items.filter(o=>o.species===wood).map(o=>[o.id,o.phase,o.carryWitness??false,o.stars,o.refine]),
 credits:[b.legacyStars?.[wood]??0,b.legacyRefine?.[wood]??0],essence:s.relicEssence,shards:s.gacha.heavenShards}}
const state=e.parseSave(e.serializeSave(get(),T),T),before=compact(state)
const source={source:'arena',sourceId:'control',eventKey:'test-signed-once'},item={kind:'relic',itemId:wood,rarity:'rare'}
const drop=e.grantTreasure(state,item,source),received={...state,...drop.nextState},after=compact(received)
const replay=e.grantTreasure(received,item,source),replayed=compact({...received,...replay.nextState})
assert.deepEqual(after,replayed,'duplicate authorized event key granted a second benefit')
assert.equal(before.objects.find(o=>o[0]===id)[1],'projection')
const redeemed=after.objects.find(o=>o[0]===id)[1]==='body';assert(after.objects.some(o=>o[0]===bought.receipt.target&&o[1]==='body'))
// Fixed 1-star rare duplicate pays precisely the original +1 unassigned star and +8 essence in BOTH builds;
 // restoring the proven physical original must not wipe this entitlement, apply it to both copies, or pay it twice.
assert.deepEqual(after.credits,[before.credits[0]+1,before.credits[1]]);assert.equal(after.essence,before.essence+8);assert.equal(after.shards,before.shards)
assert(after.objects.every(o=>o[3]===1&&o[4]===0))
const data={pressure:'Only the unrelated initial rebirth realm is constructed. Authorized single reward source is a fixture. Base and candidate run identical native carry, rebirth, plain smith and grant.',before,paid:bought.receipt,resolution:drop.result,after,replayed,redeemed}
const out=find('--out');if(out){assert(isAbsolute(out)&&!resolve(out).startsWith(resolve(root)+'/'));await writeFile(out,JSON.stringify(data,null,2)+'\n')}
console.log(JSON.stringify(data));const expected=find('--expect')??'restored';assert(['restored','blocked'].includes(expected));assert.equal(redeemed,expected==='restored','signed-projection-redemption')
