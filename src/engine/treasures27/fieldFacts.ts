// Opt-in read model for planning and replay; never launches or keeps an arena alive.
// These stable codes describe facts, not translated prose, bonus percentages, or an AI recommendation.
import type { ArenaState } from '../towerInk/types'
import { CARRIERS, type Species } from '../natalCraft/combat/carriers'
const familyRules={
 bamboo:[['planted-node','stationary-close-hit','ward'],['running-fold','moving-contact','fold-to-grip']],
 filament:[['crossed-spool','different-struck-bodies','cross-between'],['shifted-spool','same-body-moved-grip','fold-to-grip']],
 iron:[['braced-cast','planted-hit-on-caster','wedge-poise'],['driven-shoulder','near-dash-contact','close-push']],
 vessel:[['cache-entry','another-body-enters-stored-site','split-at-site'],['cache-repeat','repeat-contact-on-one-body','seal-one-body']],
 seal:[['stake-tension','living-staked-body-moves','pull-to-stake'],['stake-cast','later-cast-from-stake','interrupt-exact-cast']],
 robe:[['cloth-repulse','shield-actually-absorbed','push-incoming-body'],['cloth-relay','suffer-then-strike','release-on-contact']],
 mirror:[['close-counter27','real-near-contact','counter-from-close'],['held-cast27','far-telegraph-while-still','cancel-if-moved']],
} as const
export function readAspectRule27(species:string,aspect:unknown){
 if((aspect!==1&&aspect!==2)||!Object.hasOwn(CARRIERS,species))return null
 const body=CARRIERS[species as Species].body,[trigger,requires,geometry]=familyRules[body][aspect-1]
 const stanceB=aspect===2?({filament:'sweep-spends-fold-on-projectile',iron:'trade-close-dash-for-poise',vessel:'occupied-site-inherits-spent-target',
  seal:'late-stake-same-open-white-cast',robe:'trade-wounded-counter-for-ward',mirror:'stationary-guard-consumes-next-colliding-shot',bamboo:null} as const)[body]:null
 return {species,aspect,trigger,requires,geometry,stanceB,chargePerRelease:body==='mirror'?0:4,
  reserveStopsRelease:body!=='mirror',transferableByStudy:false} as const
}
/** Missing/unknown/unworn cannot be mistaken for an active, ineffective original. Full misses are
 * preserved, extra targets aren't counted as extra paid launches. No counterfactual HP is credited. */
export function readAspectCombat27(arena:ArenaState,objectId:string){
 const lane=arena.living?.find(l=>l.spec.objectId===objectId&&l.spec.source==='innate'&&l.spec.aspect27)
 if(!lane)return {ok:false,reason:'no-sealed-direct-aspect',objectId} as const
 const b=lane.spec,rule=readAspectRule27(b.species,b.aspect27)
 if(!rule)return {ok:false,reason:'invalid-sealed-aspect',objectId} as const
 const ev=lane.channel.log, attempted=ev.filter(e=>e.phase==='launch'&&e.strand===0),
  blocked=new Set(ev.filter(e=>e.phase==='end'&&e.strand===0&&(e.why==='no-flight'||e.why==='flight-cap')).map(e=>e.root)),
  released=attempted.filter(e=>!blocked.has(e.root)), contacts=ev.filter(e=>e.phase==='hit')
 // A collision can request a shove into an already occupied wall. A request is not movement.
 // Match before/after coordinates of the SAME strand, target and tick; never infer displacement
 // from later AI walking. Some fold contacts have no paired post-coordinate: report only witnessed ones.
 const positionWitnesses=ev.flatMap((first,i)=>{
  if(first.phase!=='hit'||first.target===null||!first.enemyAt)return []
  for(let j=i+1;j<ev.length&&ev[j].tick===first.tick;j++){
   const next=ev[j],after=next.enemyAt
   if(!after||next.root!==first.root||next.strand!==first.strand||next.target!==first.target)continue
   const changed=first.enemyAt.x!==after.x||first.enemyAt.y!==after.y
   if(next.why==='cloth-push'||next.why==='stake-reel'||changed)
    return [{tick:first.tick,target:first.target,root:first.root,strand:first.strand,before:first.enemyAt,after,changed,why:next.why}]
  }
  return []
 })
 const stanceEvents=ev.filter(e=>e.why.endsWith('28')), turnedProjectiles=stanceEvents.filter(e=>e.why==='turned-bolt28'||e.why==='silk-sheared-bolt28').length,
  guardSpent=stanceEvents.filter(e=>e.why==='turned-bolt28').length, actualWardAdded=stanceEvents.filter(e=>e.why==='wound-ward28').reduce((n,e)=>n+e.amount,0)
 const misses=ev.filter(e=>e.phase==='miss'||(e.phase==='end'&&(e.why==='flight-cap'||e.why==='arena-closed'||e.why==='empty-return')))
 return {ok:true,objectId,nativeTrait:b.trait??'ordinary',rule,status:arena.status,tick:arena.tick,attempts:attempted,releaseCount:released.length,
  stanceEvents,turnedProjectiles,guardSpent,actualWardAdded,abilityChargeSpent:released.length*rule.chargePerRelease,contacts,
  actualHealthDebited:contacts.reduce((sum,e)=>sum+e.amount,0),
  positiveTargets:[...new Set(contacts.filter(e=>e.amount>0&&e.target!==null).map(e=>e.target))],
  misses,interrupts:lane.channel.defused,displacementRequests:lane.channel.knots,displacements:positionWitnesses.filter(w=>w.changed).length,positionWitnesses,expiredMarks:lane.channel.expiredWindows??0,
  observation:turnedProjectiles&&!contacts.some(e=>e.amount>0)?'confirmed-projectile-intercept':!attempted.length?'no-proven-trigger':!released.length?'all-releases-blocked':!contacts.some(e=>e.amount>0)?'no-real-health-debit':'has-real-health-debit'} as const
}
