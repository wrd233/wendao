import {describe,expect,it} from 'vitest'
import {createInitialState,serializeSave,parseSave} from '../saveEngine'
import {collectWithOrigin,awardOrigin23} from '../battleRewards/origin23'
import {readLifetime,projectLifetime,newOriginal} from '../natalCraft/lifetime/core'
import {validLifetime23} from '../natalCraft/lifetime/validate'
import {applyGrowth} from '../natalCraft/growth'
import {crossLife23} from '../natalCraft/lifetime/carry'
import {seededRandom} from '../../utils/random'
import {worldSeed27,aspect27} from './aspect'
import type {GameState} from '../../types/game'

const mirror='relic_water_mirror',herb='jade_dew_orchid'
const world=(i:number)=>({...createInitialState(1798471800000,seededRandom(i)),realmIndex:2,spiritStones:40000,herbs:{[herb]:400},bestTowerWave:31} as GameState)
function grant(s:GameState,k:string,src='frontier',ids=[mirror]){
 return {...s,...collectWithOrigin(s,ids,awardOrigin23(s,'tower',k,src))}
}
function made(s:GameState){return s.relicLifetime!.items.find(x=>x.species===mirror)!}
const directed={kind:'smith',species:mirror,method:'directed',keep:'special',target:'near'} as const

describe('水镜出生、同名不同体与独立炉账',()=>{
 it('同一世界同一世前沿与补拿只得相同镜性；重读、奖品次序、时间、已获重放不改',()=>{
  for(const [i,expected] of [[1,0],[2,1],[8,2]]){
   const s=world(i),a=grant(s,'31'),b=grant({...s,lastSavedAt:2345},'37','recover27-'+mirror,['relic_iron_cleaver',mirror])
   const o=made(a);expect(aspect27(o)).toBe(expected);expect(aspect27(made(b))).toBe(expected);expect(b.relicLifetime!.worldSeed27).toBe(a.relicLifetime!.worldSeed27)
   expect(made(b).source).not.toBe(o.source);expect(parseSave(serializeSave(a,5000),5000)!.relicLifetime).toEqual(a.relicLifetime)
   const replay=grant(a,'31');expect(replay.relicLifetime).toEqual(a.relicLifetime)
   const canonical=grant(a,'37','recover27-'+mirror);expect(canonical.relicLifetime).toEqual(a.relicLifetime)
   const empty=world(i);expect(readLifetime(empty).items.every(x=>!aspect27(x))).toBe(true);expect(empty.relicLifetime).toBeUndefined()
  }
 })
 it('校验安全拒绝错误标记、伪世界种；保存、扩地、换世保留真实种与原件的标记',()=>{
  const a=grant(world(8),'31'),original=made(a)
  const more={...a,caveLeylines:[...a.caveLeylines,{row:4,col:4,kind:'sword' as const}]}
  expect(worldSeed27(more)).toBe(worldSeed27(a))
  const b=readLifetime(a);b.carry={[mirror]:original.id}
  const take={...a,...projectLifetime(a,b)},newLife=world(57)
  expect(worldSeed27(newLife)).not.toBe(worldSeed27(take))
  const moved=crossLife23(take,{...newLife,reincarnationCount:1,ownedRelics:[...newLife.ownedRelics,mirror]},[mirror])
  expect(moved.relicLifetime!.worldSeed27).toBe(a.relicLifetime!.worldSeed27);expect(made(moved).id).toBe(original.id);expect(aspect27(made(moved))).toBe(2)
  const bad=structuredClone(a);(made(bad) as unknown as {aspect27:number}).aspect27=9;expect(validLifetime23(bad)).toBe(false)
  const fake=structuredClone(a);made(fake).source='unknown';expect(validLifetime23(fake)).toBe(false)
  const nonsense=grant(world(8),'31','unrecognized');expect(aspect27(made(nonsense))).toBe(0)
  expect(validLifetime23({...a,relicLifetime:{...a.relicLifetime!,worldSeed27:2**32}})).toBe(false)
 })
 it('定向未中或已知胚有异性仍保留；整次实际收费，不能以是否可入库窥探下一件',()=>{
  let s=grant(world(2),'31'),found=false
  for(let n=0;n<120&&!found;n++){
   const before=JSON.stringify(s),g=applyGrowth(s,directed);expect(g.ok).toBe(true);if(!g.ok)throw Error(g.reason)
   expect(JSON.stringify(s)).toBe(before);const next={...s,...g.patch}
   if(g.receipt.trait!=='near'&&g.receipt.aspect27){
    const o=next.relicLifetime!.items.find(x=>x.id===g.receipt.target)!
    expect(o.aspect27).toBe(g.receipt.aspect27);expect(o.id).not.toBe(made(s).id);expect(next.spiritStones).toBe(s.spiritStones-g.receipt.cost.stones);expect(g.receipt.essenceReturned).toBe(0);found=true
   }
   s=next
  }
  expect(found).toBe(true)
  const full=readLifetime(s)
  while(full.items.length<384){const o=newOriginal(full,mirror,'synthetic-test');full.items.push(o);full.seq++}
  const at={...s,...projectLifetime(s,full)}
  expect(applyGrowth(at,directed)).toEqual({ok:false,reason:'collection-full'})
  expect(applyGrowth({...s,spiritStones:2**60},directed)).toEqual({ok:false,reason:'materials'})
 })
})
