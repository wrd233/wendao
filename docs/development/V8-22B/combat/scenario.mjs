import assert from 'node:assert/strict'
import {engine} from './api.mjs'
export const init=()=>engine(`
  export * from './src/engine/natalCraft/combat/workshop';
  export * from './src/engine/natalCraft/combat/compare';
  export * from './src/engine/natalCraft/identity';
  export * from './docs/development/V8-22B/identity/rites';
  export {grantTreasure} from './src/engine/gachaEngine';
`)
export const wood='relic_wooden_sword',silk='relic_silk_sword',blade='relic_iron_cleaver'
export const basic={payload:'thunder',trigger:'return',aim:'origin',hold:0,branches:0,tether:false}
export const behavior={
  [wood]:'return',[silk]:'outward',[blade]:'impact',relic_water_mirror:'reflection',relic_venom_gourd:'reservoir',relic_earth_seal:'ward',
}
export function scribe(e,game,ledger,id,hero,shape,ref,workshop){
 let w=workshop??e.openWorkshop(game,ledger)
 const q=e.quoteShape(game,ledger,w,hero,id,shape,ref)
 assert.deepEqual(q.issues,[]);const action={scope:ledger.header.scope,who:hero,deliberate:true}
 assert.equal(e.confirmShape(game,ledger,w,q,{...action,deliberate:false}).ok,false)
 const x=e.confirmShape(game,ledger,w,q,action);assert(x.ok)
 w=x.workshop;const repeated=e.confirmShape(game,ledger,w,q,action);assert(repeated.ok&&repeated.duplicate);assert.equal(repeated.workshop,w)
 const build=e.activeShape(game,ledger,w,hero,id);assert(build)
 return {build,workshop:w,quote:q}
}
export function bench(e){
 const game=e.createInitialState(812,e.seededRandom(812));Object.assign(game,e.collectRelics(game,[wood,blade,silk]))
 game.herbs={...game.herbs,green_spirit_grass:3,corrosive_vine:2}
 return game
}
export function ownedMaterials(game){return {...game,herbs:{...game.herbs,green_spirit_grass:3,corrosive_vine:2}}}
// Acquisition and mastery transactions go through the real collection/equip/mastery paths on this same V21.
export function practice(e,game,l){
 const gained={...game,...e.collectRelics(game,[silk])}
 l=e.ok(e.registerV21Object(l,game,gained,{objectId:'companion-silk',speciesId:silk,receipt:'bench-silk-grant',from:game.ownedRelics.includes(silk)?'observed-now':'acquisition'}))
 return e.practiceSilk(l,gained,'companion-silk')
}
export function genuineRite(e,species){
 const f=e.makeRiteFixture(species,'refinery',{withReload:true})
 const l=e.choose(f.ledger,'take-for-duel',{kind:'take',object:f.objectId,rite:f.attempt},f.hero)
 const shape={...basic,trigger:behavior[species]}
 const g=ownedMaterials(f.game);const x=scribe(e,g,l,f.objectId,f.hero,shape,'one-bond')
 return {game:g,ledger:l,object:f.objectId,who:f.hero,rite:f.rows,setup:x,shape,attempt:f.attempt,terminal:l.completed.at(-1),paid:f.paid}
}
