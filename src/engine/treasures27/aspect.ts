import { isStock } from '../../data/natalCraft/lifetimeGrowth/templates'
import type { GameState } from '../../types/game'
import type { Lifetime23, Original23 } from '../natalCraft/lifetime/types'
import { hashFurnace } from '../natalCraft/growth/furnaceKey'

/** The mark is physical, not a spell, catalogue adjective, claim of ownership or thunder entitlement. */
export const aspect27=(o:Pick<Original23,'aspect27'>|null|undefined):0|1|2=>
 o?.aspect27===1||o?.aspect27===2?o.aspect27:0
export const aspectSpecies27=isStock
const robe='relic_jiuxiao_armor'
const batch27=(batch:string,k:string)=>batch==='frontier'||batch==='king'||batch==='entrusted'||batch==='missed-fourth'||batch==='legacy-echo'||batch==='legacy-due'||batch==='recover27-'+k
export function admitted27(s:GameState,k:string,source:string,event:string){
 const prefix=[s.ascensionCount,s.reincarnationCount,'tower',source,''].join(':')
 return event.startsWith(prefix)&&batch27(event.slice(prefix.length),k)
}
export function worldSeed27(s:GameState){
 return s.relicLifetime?.worldSeed27??hashFurnace(27,0,JSON.stringify(s.caveLeylines.slice(0,3).map(p=>[p.row,p.col,p.kind])))
}
/** Only call while admitting a real award or committing a paid forge. The permanent first three
 * leyline sites (not their buildings) seed a generation. Keep that key when the next life redraws the map. */
export function mark27(s:GameState,b:Lifetime23,k:string,serial?:number,direction=0):0|1|2{
 if(!aspectSpecies27(k))return 0
 const seed=b.worldSeed27??=worldSeed27(s)
 return roll27(seed,k,serial??s.reincarnationCount,serial===undefined?'award:'+s.ascensionCount:'smith',direction)
}
function roll27(seed:number,k:string,turn:number,domain:string,direction:number){
 const roll=hashFurnace(seed,turn,domain+':'+k)%1000
 if(roll<40||direction===2&&roll>=220&&roll<260)return 2
 return roll<220||direction===1&&roll<290?1:0
}

/** Old saves without marks stay unknown/ordinary. Structural receipt, not an online signature. */
export function validMark27(b:Lifetime23,o:Original23,s:GameState){
 if(o.aspect27===undefined)return true
 if(!aspect27(o)||!aspectSpecies27(o.species)||b.worldSeed27===undefined||typeof o.source!=='string'||!Array.isArray(o.journal)||
    !o.journal.some(row=>Array.isArray(row)&&row[0]==='acquire'&&row[3]===o.source))return false
 const key=b.worldSeed27,k=o.species
 const smith=/^smith:(field|directed):([1-9]\d*)(?::([12]):([1-9]|1[0-2]))?$/.exec(o.source)
 if(smith){
  if(!b.smith||+smith[2]>b.smith.n)return false
  const aim=smith[1]==='directed'
  if(aim&&k===robe){
   if(!smith[3])return false
   const dir=+smith[3],n=+smith[2]
   return (robeHit27(b.smith.seed,n,+smith[4])?dir:roll27(key,k,n,'smith',dir))===o.aspect27
  }
  return !smith[3]&&[0,...(aim?[1,2]:[])].some(d=>roll27(key,k,+smith[2],'smith',d)===o.aspect27)
 }
 const t=/^tower:([1-9]\d{0,3}):(\d+):(\d+):tower:\1:([^:]+):\d+$/.exec(o.source)
 return !!t&&+t[2]<=s.ascensionCount&&+t[3]<=s.reincarnationCount&&batch27(t[4],k)&&roll27(key,k,+t[3],'award:'+t[2],0)===o.aspect27
}

export const robeHit27=(seed:number,n:number,attempt:number)=>attempt===12||hashFurnace(seed,n,robe)%10000<2200
