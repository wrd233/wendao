import { historicalEnhanceCap } from '../growth/training'
import { Array_isArray, JSON_stringify, Number_MAX_SAFE_INTEGER, Number_isFinite, Number_isSafeInteger, Object_entries, Object_hasOwn, Object_values } from '../../../data/natalCraft/builtinRules';
import { K_affixes, K_ascensionCount, K_ascensionTrial, K_awardReceipts, K_carryWitness, K_companion23, K_contract, K_epochOriginal, K_equippedBySlot, K_every, K_flatMap, K_history, K_holder, K_includes, K_innate, K_inscription, K_items, K_legacyRank, K_legacyRefine, K_length, K_lives, K_methods, K_mythic, K_objects, K_original23, K_originalId, K_owner, K_pendingRelicRoll, K_phase, K_rarity, K_refiningTrial, K_reincarnationCount, K_relicId, K_relicLifetime, K_shape, K_slice, K_slots, K_source, K_sources, K_species, K_spirit, K_split, K_stars, K_startsWith, K_students, K_swordSpirit, K_target, K_targetRealmIndex, K_tribulation, V_absent, V_ascension, V_breakthrough, V_inscription, V_object, V_projection, V_refinery } from '../../../data/natalCraft/compactKeys';
import { validTrail28 } from './trail28'
import { validJournal24 } from './journal'
import {validMark27} from '../../treasures27/aspect'
import { validStudy26 } from '../research/fitted26'
import {stocks,isStock} from '../../../data/natalCraft/lifetimeGrowth/templates'
import { forgeGeometry23 } from '../combat/fitted'
import { body23, owned23, readLifetime, wearable23 } from './core'
import { EQUIPMENT_SLOTS } from '../../../data/gearSets'
import { REFORGE_AFFIXES } from '../../../data/gearDepth'
import { INSCRIPTION_MAP,REFINING_TIER_MAP } from '../../../data/refining'
import { RELIC_MAP,TECHNIQUE_MAP } from '../../../data/relicsAndTechniques'
import { SWORD_SPIRITS } from '../../../data/swordDao'
import type { GameState } from '../../../types/game'
import type { Original23,Scar23 } from './types'
const nat=(v:unknown,lo=0,hi=Number_MAX_SAFE_INTEGER)=>typeof v==='number'&&Number_isSafeInteger(v)&&v>=lo&&v<=hi
const str=(v:unknown,n:number)=>typeof v==='string'&&v.trim()[K_length]>0&&v[K_length]<=n&&!/[\u0000-\u001f]/.test(v)
const set=(a:unknown[])=>new Set(a).size===a[K_length]
const kinds=[V_breakthrough,V_refinery,V_ascension]
const obj=(x:unknown)=>!!x&&typeof x===V_object&&!Array_isArray(x)
const species=(x:string)=>Object_hasOwn(RELIC_MAP,x)
const trait=(k:string,t:string)=>k!=='relic_jiuxiao_armor'&&isStock(k)&&(stocks[k] as readonly string[])[K_includes](t)
const choice=['open','later','declined','taken']
const encoder=new TextEncoder()
const bytes=(x:string)=>encoder.encode(x).byteLength
const optionalNat=(n:unknown,max:number)=>n===undefined||nat(n,0,max)
// Structural provenance only, not anti-cheat: a backup is not a server signature.
// The sequence belongs to the whole life history; one witnessed rite may be shared by genuinely different participants.
function nativeScar(x:Scar23,life:number,era:number,seq:number){
 if(!str(x.id,160)||!str(x[K_target],120)||!kinds[K_includes](x.kind)||!nat(x.life,1,life)||!choice[K_includes](x.choice)||!optionalNat(x.undo,seq))return false
 const [,e,,,q]=x.id[K_split]('/')
 return nat(+e,0,era)&&nat(+q,1,seq)&&x.id===[x.life,+e,x.kind,x[K_target],+q].join('/')
}
export const MAX_LIFETIME23_BYTES=1024*1024
export function validLifetime23(s:GameState){
 const b=s[K_relicLifetime]
 if(!b)return b===undefined
 if(!optionalNat(b.worldSeed27,0xffffffff)||b.v!==1||!nat(b.seq)||!nat(b.rites)||!nat(b.rev)||!Array_isArray(b[K_items])||b[K_items][K_length]>512||
    bytes(JSON_stringify(b))>MAX_LIFETIME23_BYTES||!Array_isArray(b[K_methods])||!set(b[K_methods])||b[K_methods].some(x=>x!=='silk-tether'&&!Object_hasOwn(TECHNIQUE_MAP,x)))return false
 const c=b.custody28,t=b.retire28,p=b.pledge28,life=s[K_reincarnationCount]+1,era=s[K_ascensionCount]
 if(c!==undefined&&(!obj(c)||c.second!==undefined&&!obj(c.second)))return false
 if(p!==undefined&&(!obj(p)||!c||c.second||Object.keys(p).length!==6||!str(p.id,150)||p.id===p.first||
   c.original?.id!==p.first||!nat(p.rev,1,b.rev)||!nat(p.seq,0,b.seq)||!nat(p.floor,1,9999)||
   !Array_isArray(p.keys)||p.keys.length!==2||p.keys[0]===p.keys[1]||p.keys.some(k=>{
    const m=typeof k==='string'&&k.length<=400&&/^([a-z0-9_]+)\|tower:([1-9]\d*):(\d+):(\d+):tower:\2:(?:frontier|missed-fourth|king):\d+$/.exec(k)
    return !m||!species(m[1])||+m[2]!==p.floor||+m[3]>era||+m[4]>=life
   })||p.rev===b.rev&&!b.items.some(o=>o?.id===p.id)))return false
 const seals=c?(c.second?[c,c.second]:[c]):[],rows=seals.length?[...b[K_items],...seals.map(v=>v.original)]:b[K_items]
 if(seals.some((v,i)=>!obj(v)||Object.keys(v).length!==(i===0&&c?.second?4:3)||!nat(v.life,1,life)||
   !nat(v.epoch,0,era)||!obj(v.original)||v.original.owner!=='self'||!['body','absent'].includes(v.original.phase)||
   v.original.phase==='body'&&v.original.holder!=='self'))return false
 if(t!==undefined&&(!obj(t)||Object.keys(t).length!==4||!str(t.id,150)||!nat(t.rev,1,b.rev)||!nat(t.life,1,life)||!nat(t.epoch,0,era)||t.rev===b.rev&&t.life===life&&t.epoch===era&&!b.items.some(x=>x?.id===t.id)))return false
 if(rows.some(o=>!obj(o))||!set(rows.map(o=>o.id)))return false
 const pupils=[...s[K_lives]?.[K_students]??[],...s[K_lives]?.[K_history][K_flatMap](h=>h[K_students])??[]]
 const actor=(v:string)=>typeof v==='string'&&(v==='self'||(v[K_startsWith]('pupil:')&&pupils.some(p=>'pupil:'+p.id===v))||
   (v[K_startsWith]('sect:')&&s.sect.disciples.some(p=>'sect:'+p.id===v)))
 for(const o of rows){
  if(!validMark27(b,o,s)||!str(o.id,150)||!species(o[K_species])||!str(o[K_innate],64)||(o[K_innate]!=='ordinary'&&!trait(o[K_species],o[K_innate]))||!str(o[K_source],256)||![o[K_species],'crucible'][K_includes](o.form)||
    !['body',V_projection,'replica',V_absent][K_includes](o[K_phase])||!actor(o[K_owner])||(o[K_holder]!==null&&!actor(o[K_holder]))||
    (o[K_phase]===V_absent)!==(o[K_holder]===null)||(!o[K_owner][K_startsWith]('pupil:')&&o[K_owner]!=='self')||
    (o[K_owner]!=='self'&&o[K_holder]!==null&&o[K_owner]!==o[K_holder])||o[K_owner][K_startsWith]('pupil:')&&!pupils.some(p=>'pupil:'+p.id===o[K_owner]&&p.gift?.id===o[K_species]&&(p.gift[K_originalId]??'gift:'+p.gift.uid)===o.id)||
    !nat(o.used)||!nat(o[K_stars],1,5)||!nat(o.refine,0,10)||!nat(o.forge,0,3)||!Number_isFinite(o[K_spirit])||o[K_spirit]<0||
    !optionalNat(o.enhance,historicalEnhanceCap(s,o))||!optionalNat(o.quality,({rare:3,epic:2,[K_mythic]:1})[RELIC_MAP[o[K_species]][K_rarity]])||!optionalNat(o.lockedAffix,1)||
    [o.bonded,o.locked,o.guardedNine,o[K_carryWitness]].some(v=>v!==undefined&&v!==true)||(o.name!==undefined&&!str(o.name,64))||
    (o[K_inscription]&&(!Object_hasOwn(INSCRIPTION_MAP,o[K_inscription].id)||!Object_hasOwn(REFINING_TIER_MAP,o[K_inscription].tierId)))||
    (o[K_swordSpirit]&&!Object_hasOwn(SWORD_SPIRITS,o[K_swordSpirit]))||
    (o[K_affixes]&&(!Array_isArray(o[K_affixes])||o[K_affixes][K_length]!==2||o[K_affixes].some(a=>!Object_hasOwn(REFORGE_AFFIXES,a.id)||!nat(a.grade,0,2))))||
    !Array_isArray(o.scars)||o.scars[K_length]>16384||o.scars.some(x=>!obj(x))||!set(o.scars.map(x=>x.id))||
    o.scars.some(x=>!nativeScar(x,s[K_reincarnationCount]+1,s[K_ascensionCount],b.rites))||
    !validStudy26(o,s,str,nat)||!validJournal24(o,s)||!validTrail28(o,s)||!validInstall(o)||!validAfter(o,s[K_reincarnationCount]+1,s[K_ascensionCount],b.rites))return false
  if(/^r\d+$/.test(o.id)&&!nat(Number(o.id[K_slice](1)),1,b.seq))return false
 }
 if(b.unassignedNine!==undefined&&(!Array.isArray(b.unassignedNine)||!set(b.unassignedNine)||b.unassignedNine.some(k=>!species(k))))return false
 if(!obj(b[K_slots])||!set(Object_values(b[K_slots])))return false
 for(const [k,id] of Object_entries(b[K_slots])){
  const o=b[K_items].find(i=>i.id===id)
  if(!EQUIPMENT_SLOTS[K_includes](k as typeof EQUIPMENT_SLOTS[number])||!o||!wearable23(o)||
     (k!=='natal'&&RELIC_MAP[o[K_species]].slot!==k)||s[K_equippedBySlot][k as typeof EQUIPMENT_SLOTS[number]]!==o[K_species])return false
 }
 if(b[K_contract]!==null&&!b[K_items].some(o=>o.id===b[K_contract]&&owned23(o)))return false
 if([b.focus,b.carry].some(m=>m!==undefined&&(!obj(m)||Object_entries(m).some(([k,id])=>!b[K_items].some(o=>o.id===id&&o[K_species]===k&&owned23(o))))))return false
 if(b[K_epochOriginal]!==undefined&&!b[K_items].some(o=>o.id===b[K_epochOriginal]&&body23(o)))return false
 if(b[K_awardReceipts]!==undefined&&(!Array_isArray(b[K_awardReceipts])||b[K_awardReceipts][K_length]>256||!set(b[K_awardReceipts])||b[K_awardReceipts].some(x=>!str(x,160)||bytes(x)>160)))return false
 const f=b.smith
 if(f?.armor27!==undefined&&(!Array.isArray(f.armor27)||f.armor27.length!==2||!nat(f.armor27[0],1,2)||!nat(f.armor27[1],0,11)))return false
 if(f&&( !nat(f.seed,0,0xffffffff)||!nat(f.n,0,1e9)||!optionalNat(f.misses,11)||(f.misses!==undefined||f[K_species]!==undefined||f[K_target]!==undefined)&&!(typeof f[K_species]==='string'&&typeof f[K_target]==='string'&&trait(f[K_species],f[K_target])&&f.misses!==undefined) ))return false
 if([b.legacyStars,b[K_legacyRefine]].some(m=>m!==undefined&&(!obj(m)||Object_entries(m).some(([k,n])=>!species(k)||!nat(n)))))return false
 if(b[K_legacyRank]!==undefined&&(!obj(b[K_legacyRank])||Object_entries(b[K_legacyRank]).some(([k,a])=>!species(k)||!Array_isArray(a)||a[K_length]!==2||!nat(a[0],1,5)||!nat(a[1],0,10))))return false
 return true
}
// Additional successful companions are compressed, never grant another right.
function validAfter(o:Original23,life:number,era:number,seq:number){
 if(o.afterNinth===undefined)return true
 if(!obj(o.afterNinth)||o.scars.length<9)return false
 const bound=Math.max(...o.scars.map(x=>Number(x.id.split('/').at(-1))))
 let count=0
 for(const [kind,r] of Object.entries(o.afterNinth)){
  if(!kinds.includes(kind as Scar23['kind'])||!Array.isArray(r)||r.length!==3||!nat(r[0],1))return false
  const ends=[r[1],r[2]].map(id=>{
    if(typeof id!=='string')return -1
    const [l,,k,target,q]=id.split('/')
    return k===kind&&nativeScar({id,kind:k as Scar23['kind'],target,life:+l,choice:'open'},life,era,seq)?+q:-1
  })
  if(ends[0]<=bound||ends[1]-ends[0]+1<r[0]||(r[0]===1)!==(r[1]===r[2]))return false
  count+=r[0]
 }
 return count>0&&count<=seq-bound
}
function validInstall(o:Original23){
 const i=o.installed;if(!i)return i===undefined
 return !forgeGeometry23(o[K_species],i[K_shape],i[K_sources])&&i[K_sources][K_every](id=>o.scars.some(x=>x.id===id&&x.choice==='taken'))
}
export function validRites23(s:GameState){
 const p=s[K_pendingRelicRoll]
 if(p?.[K_original23]!==undefined&&!s[K_relicLifetime]?.[K_items].some(o=>o.id===p[K_original23]&&o[K_species]===p[K_relicId]&&body23(o)))return false
 for(const [kind,t] of [[V_breakthrough,s[K_tribulation]],[V_refinery,s[K_refiningTrial]],[V_ascension,s[K_ascensionTrial]]] as const){
  const w=t?.[K_companion23]
  if(kind===V_refinery&&s[K_refiningTrial]?.[K_original23]!==undefined&&(!w||w[K_objects][K_length]!==1||w[K_objects][0]!==s[K_refiningTrial][K_original23]||
     !s[K_relicLifetime]?.[K_items].some(i=>i.id===s[K_refiningTrial]![K_original23]&&i[K_species]===s[K_refiningTrial]![K_relicId])))return false
  if(w===undefined)continue
  const b=readLifetime(s),life=s[K_reincarnationCount]+1
  const target=kind===V_breakthrough?String(s[K_tribulation]![K_targetRealmIndex]):kind===V_ascension?String(s[K_ascensionCount]+1):
    s[K_refiningTrial]!.tierId+':'+s[K_refiningTrial]![K_relicId]+':'+(s[K_refiningTrial]!.daoExam?'exam':V_inscription)
  if(!w||w.kind!==kind||w[K_target]!==target||w.life!==life||w.seq!==b.rites+1||w.id!==[life,s[K_ascensionCount],kind,target,w.seq].join('/')||
    !Array_isArray(w[K_objects])||w[K_objects][K_length]>5||!set(w[K_objects])||w[K_objects].some(id=>!b[K_items].some(o=>o.id===id&&body23(o))))return false
 }
 return true
}
