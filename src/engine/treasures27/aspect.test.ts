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

describe('七家再寻、保底交接与记录容量边界',()=>{
 const robe='relic_jiuxiao_armor',wood='relic_wooden_sword'
 const stocked=(seed:number)=>{const a=grant(world(seed),'29','frontier',[robe]);return {...a,herbs:{...a.herbs,crimson_ginseng:200,green_spirit_grass:200}}}
 it('雷甲只以真实物件/图样开炉；两方向材料真扣，留获实物，旧槽无自动绑定',()=>{
  const cmd={kind:'smith',species:robe,method:'directed',target:'far',keep:'special'} as const
  expect(applyGrowth(world(8),cmd)).toEqual({ok:false,reason:'unknown-pattern'})
  let s:GameState=stocked(8);const before=s.spiritStones,slots=readLifetime(s).slots
  const ids=new Set<string>();let got=0
  for(let n=1;n<=12;n++){const r=applyGrowth(s,cmd);if(!r.ok)throw Error(r.reason);s={...s,...r.patch};const x=r.receipt.target&&s.relicLifetime!.items.find(o=>o.id===r.receipt.target)
   if(x){expect(x.innate).toBe('ordinary');expect(ids.has(x.id)).toBe(false);ids.add(x.id)}expect(readLifetime(s).slots).toEqual(slots);expect(validLifetime23(s)).toBe(true)
   if(r.receipt.aspect27===2){got=n;break}}
  expect(got).toBeGreaterThan(0);expect(s.spiritStones).toBe(before-80*got);expect(s.herbs.crimson_ginseng).toBe(200-2*got)
  const bad=structuredClone(s);bad.relicLifetime!.items.find(o=>o.species===robe)!.innate='near';expect(validLifetime23(bad)).toBe(false)
  const archived=structuredClone(s);const known=archived.relicLifetime!.items.find(o=>o.aspect27)!;known.journal=known.journal?.filter(r=>r[0]!=='acquire');expect(validLifetime23(archived)).toBe(false)
 })
 it('真实旧客户端在保留护甲元组时也能改追另一种；返回雷甲不能套用陈旧保底',()=>{
  const s=stocked(8);const b=readLifetime(s);b.smith={n:14,seed:15588,armor27:[1,11],species:wood,target:'swift',misses:1};const oldUpdate={...s,...projectLifetime(s,b)};expect(validLifetime23(oldUpdate)).toBe(true)
  const out=applyGrowth(oldUpdate,{kind:'smith',species:robe,method:'directed',target:'near',keep:'all'});if(!out.ok)throw Error(out.reason)
  expect(out.receipt.source).toBe('smith:directed:15:1:1');expect(out.patch.relicLifetime?.smith?.target).toBeUndefined()
 })
 it('383件可确认一炉，384一视同仁拒绝，不扣钱；预留格仍可安全承接第一次自然真获奖',()=>{
  const start=grant(world(8),'31'),b=readLifetime(start)
  while(b.items.length<383){const o=newOriginal(b,wood,'control:occupied');b.seq++;b.items.push(o)}
  let s={...start,...projectLifetime(start,b)};const p=applyGrowth(s,{kind:'smith',species:mirror,method:'plain',keep:'all'});if(!p.ok)throw Error(p.reason)
  s={...s,...p.patch};const before=serializeSave(s,121);expect(s.relicLifetime!.items).toHaveLength(384)
  for(const m of ['field','directed'] as const){const r=applyGrowth(s,{kind:'smith',species:mirror,method:m,...(m==='directed'&&{target:'near'}),keep:'special'});expect(r).toEqual({ok:false,reason:'collection-full'})}
  expect(serializeSave(s,121)).toBe(before);const award=grant(s,'29','frontier',[robe]);expect(award.relicLifetime!.items).toHaveLength(385);expect(award.relicLifetime!.items.at(-1)?.aspect27).toBe(2);expect(validLifetime23(award)).toBe(true)
 })
})
