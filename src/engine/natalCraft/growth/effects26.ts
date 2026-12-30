import type { GameState } from '../../../types/game'
import { RELIC_MAP } from '../../../data/relicsAndTechniques'
import { gearCombat } from '../../gearSetEngine'
import { natalSpiritCombat } from '../../gearDepthEngine'
import { activeRelicInscription } from '../../phantomEngine'
import { etchKeys, relicKey, relicRank, resolveGearMechanisms, towerTrainingState } from '../../towerInk/attunement'
import { projectLifetime } from '../lifetime/core'
import type { Lifetime23, Original23 } from '../lifetime/types'
import { originalMaturity, wornOriginals23 } from './battle'
import { combineTemper26 } from './temper'

export type EffectFact26 = Readonly<{ objectId:string; key:string; personal:number; effective:number;
 condition:string; state:'active'|'masked'|'unworn'|'unavailable' }>

/** Query-time only. The personal column is the named body's own loadout, without an idle
 * lender. The effective column is the actual full loadout; no hit, kill or reward is inferred. */
export function originalEffects26(s:GameState,b:Lifetime23,o:Original23):EffectFact26[] {
 const slot=RELIC_MAP[o.species].slot, key=relicKey(o.species)!
 const sameSeat=Object.values(b.slots).includes(o.id)
 const live=s.relicLifetime?s:{...s,relicLifetime:b}
 const wearing=wornOriginals23(live).some(row=>row.id===o.id)
 const solo={...s,...projectLifetime(s,{...b,slots:{[slot]:o.id}})}
 const wornSolo=wornOriginals23(solo).some(row=>row.id===o.id)
 const full=towerTrainingState(live)
 const channels=(state:GameState)=>combineTemper26(gearCombat(state),originalMaturity(state))
 const all=channels(full),own=channels(solo)
 const rows:EffectFact26[]=[]
 const add=(name:string,personal:number,effective:number,condition:string,masked=false)=>{
  rows.push({objectId:o.id,key:name,personal,effective,condition,
   state:!wearing?(sameSeat?'unavailable':'unworn'):(masked||!personal)&&effective>0?'masked':personal>0&&effective>0?'active':'unavailable'})
 }
 if(slot==='weapon'||own.openingEcho)add('opening-echo',own.openingEcho,all.openingEcho,'first-hit-target-survives',all.openingEcho>own.openingEcho)
 if(slot==='armor'||own.retaliation)add('on-hit-answer',own.retaliation,all.retaliation,'enemy-hit-bearer-survives',all.retaliation>own.retaliation)
 const localRank=relicRank({...solo,relicStars:{[o.species]:o.stars},relicSpiritExp:{[o.species]:o.spirit}},o.species)
 const actualRank=relicRank(full,o.species)
 const contributions:{key:string;source:string;id:string;weight:number}[]=[]
 const kit=resolveGearMechanisms(live,(channel,source,id)=>contributions.push({key:channel,source,id,weight:source==='relic'?relicRank(full,id):1}))
 const covered=(channel:string,source:string)=>contributions.filter(x=>x.key===channel&&!(x.source===source&&x.id===o.species)).reduce((a,x)=>a+x.weight,0)>=2
 add(key,localRank,kit[key],'tower-'+key,actualRank>localRank||covered(key,'relic'))
 const etch=activeRelicInscription(solo,o.species),mark=etch&&etchKeys[etch.id]
 if(mark)add('etch:'+etch!.id,1,kit[mark],'tower-'+mark,covered(mark,'etch'))
 const spirit=natalSpiritCombat(full),personalSpirit=wornSolo&&b.contract===o.id?natalSpiritCombat(solo):null
 if(o.forge||b.contract===o.id)add('natal-spirit',personalSpirit?.damageScale??0,spirit?.damageScale??0,'spirit-cast',!!spirit&&b.contract!==o.id)
 return rows
}
