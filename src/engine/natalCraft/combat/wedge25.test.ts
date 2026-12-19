import {describe,it,expect} from 'vitest'
import {createInitialState} from '../../saveEngine'
import {makeHordeSetup} from '../../towerFusion'
import {createArena,runInkDuel} from '../../towerInk'
import {seededRandom} from '../../../utils/random'
import type {ArenaHit} from '../../towerInk/types'
import {canonicalShape23,forgeKey23,sameHousing24} from './forgeSemantic'
import {forgeOccupancy23,forgeGeometry23} from './fitted'
import {newChannel,stepChannel} from './trajectory'
import type {Shape} from './shaping'

const species='relic_wooden_sword', flat:Shape={payload:'native',trigger:'outward',aim:'origin',hold:0,branches:0,tether:false}
const wedge:Shape={...flat,edge:'wedge'}
function contacts(shape:Shape,settings:{poise?:number;open?:number;slip?:number;targets?:number;hp?:number;source?:'link'|'innate'}={}){
  // Geometric unit control only: a real derived strike on upright stationary bodies. The integration
  // suite runs unmodified opponents; no public result's poise, reward, outcome or inputs are replaced.
  const a=createArena(makeHordeSetup(createInitialState(17,seededRandom(17)),{form:'sword',stance:'A',auto:false},5))
  const count=settings.targets??1
  a.player.x=a.player.y=0
  a.enemies=Array.from({length:count},(_,i)=>({...a.enemies[0],id:i+1,role:'挡',x:2+i*.7,y:0,
    hp:settings.hp??1e6,maxHp:1e6,spawnTick:0,radius:.1,poise:settings.poise??20,maxPoise:20,openUntil:settings.open??0}))
  const c=newChannel(),b={objectId:'synthetic-control',species,shape,sources:[],source:settings.source} as const
  const native={tick:1,source:0,target:1,kind:'去',phase:'常',actual:1,damage:1} as ArenaHit
  for(a.tick=1;a.tick<=40;a.tick++){
    if(a.tick===3&&settings.slip)a.enemies[0].y+=settings.slip
    stepChannel(a,c,b,a.tick===1?[native]:[])
  }
  return {c,actual:c.log.filter(h=>h.phase==='hit'),enemies:a.enemies,log:a.log}
}
describe('V8-25B finite contact shape',()=>{
  it('keeps old billing identities, charges one occupancy and rejects unrecognized shaping',()=>{
    expect(canonicalShape23({...flat,route:'sealed',timing:'steady'})).toEqual(flat)
    expect(forgeKey23({shape:flat,sources:[]})).toBe('["native","outward","origin",0,0,false,"sealed",[]]')
    expect(forgeOccupancy23(wedge)).toBe(forgeOccupancy23(flat)+1)
    expect(sameHousing24({shape:flat,sources:[]},{shape:wedge,sources:[]})).toBe(false)
    expect(canonicalShape23(wedge)).toEqual(wedge)
    expect(forgeGeometry23(species,{...flat,edge:'invalid' as 'wedge'},[])).toBe('invalid')
    const atCap={...flat,branches:2,hold:2,tether:true} as const
    expect(forgeGeometry23(species,atCap,[])).toBeNull()
    expect(forgeGeometry23(species,{...atCap,edge:'wedge'},[])).toBe('no-room')
  })
  it('converts direct HP only once, exposing an opening rather than granting true damage or a global buff',()=>{
    const normal=contacts(flat,{poise:4}), shaped=contacts(wedge,{poise:4})
    expect(shaped.actual[0].amount/normal.actual[0].amount).toBeCloseTo(.6,4)
    expect(normal.actual[0].pressure25).toBeUndefined()
    expect(normal.enemies[0].openUntil).toBe(0)
    expect(shaped.actual[0].pressure25).toEqual({poise:4,broken:true})
    expect(shaped.enemies[0].openUntil).toBe(shaped.actual[0].tick+360)
    expect(shaped.log.filter(h=>h.kind===shaped.actual[0].mechanism)).toHaveLength(1)
    const already=contacts(wedge,{open:200,poise:0})
    expect(already.actual[0].pressure25).toEqual({poise:0,broken:false})
    expect(already.enemies[0].openUntil).toBe(200)
    expect(already.actual[0].amount/contacts(flat,{open:200,poise:0}).actual[0].amount).toBeCloseTo(.6,4)
  })
  it('attributes the first actual finishing contact only; a shared resonance is not the original’s kill',()=>{
    const fitted=contacts({...wedge,branches:2},{hp:1,targets:3}),innate=contacts(flat,{hp:1,source:'innate'}),link=contacts(flat,{hp:1,source:'link'})
    expect(fitted.actual.map(h=>h.target)).toEqual([1,2,3])
    expect(fitted.c.firstKill25).toEqual([fitted.actual[0].tick,1])
    expect(innate.c.firstKill25).toEqual([innate.actual[0].tick,1])
    expect(link.actual).toHaveLength(1);expect(link.c.firstKill25).toBeUndefined()
    expect(contacts(flat).c.firstKill25).toBeUndefined()
  })
  it('exposes only a fully replayed field after terminal validation; the old result stays unchanged',()=>{
    const setup=makeHordeSetup(createInitialState(17,seededRandom(17)),{form:'sword',stance:'A',auto:true},5)
    let stopped=0
    const ordinary=runInkDuel(setup),observed=runInkDuel(setup,[],a=>{expect(a.status).not.toBe('running');stopped=a.tick})
    expect(observed).toEqual(ordinary);expect(stopped).toBe(observed.ticks)
    let invalidReached=false
    expect(()=>runInkDuel(setup,[{tick:14400,input:{type:'guard'}}],()=>{invalidReached=true})).toThrow()
    expect(invalidReached).toBe(false)
  })
  it('occupies a narrower endpoint, and never multiplies pressure by the number of surviving branches',()=>{
    // Half-width .95 vs .741, no extra radius for this small target.
    expect(contacts(flat,{slip:.85}).actual).toHaveLength(1)
    expect(contacts(wedge,{slip:.85}).actual).toHaveLength(0)
    const one=contacts(wedge),three=contacts({...wedge,branches:2},{targets:3})
    expect(three.actual).toHaveLength(3)
    const sum=three.actual.reduce((n,h)=>n+(h.pressure25?.poise??0),0)
    expect(sum).toBeCloseTo(one.actual[0].pressure25!.poise,6)
    expect(three.c.counter).toBe(1)
    expect(three.actual.reduce((n,h)=>n+h.amount,0)).toBeCloseTo(one.actual[0].amount,3)
  })
})
