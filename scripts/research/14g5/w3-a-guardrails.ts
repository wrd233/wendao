// V15 research-only, fail-closed budget prototype. Not imported by the game.
// Tick all windows in [start,end). Immutable journal is issued by simulation, never by UI input.
import {strict as assert} from 'node:assert'
import {domainBudgetFor} from '../../../src/data/grandTowerContract'
import {ARENA_HZ} from '../../../src/engine/towerInk'
export type Rule={family:string,range:number,cd:number,limit:number,until:number,maxTargets:number,action:string}
type Root={battle:string,spawn:string,phase:string,uid:string,tick:number,end:number,owner:string,targets:string[],kind:'native'|'derived',parent?:string}
const initial=(roster:Rule[]=[],caps:Record<string,number>={})=>({roster,caps,battle:'b',spawn:'s1',phase:'p1',now:0,over:false,
 journal:new Map<string,Root>(),spent:new Set<string>(),actors:new Map<string,{cd:number,n:number}>(),
 families:new Map<string,{cd:number,n:number}>(),protected:new Map<string,number>(),priced:new Set<string>()})
type Ledger=ReturnType<typeof initial>
const idKey=(...s:(string|number)[])=>JSON.stringify(s)
function issue(l:Ledger,id:string,k:Partial<Root>={}):Root{
 const e={battle:l.battle,spawn:l.spawn,phase:l.phase,uid:id,tick:l.now,end:l.now+120,owner:'caller',targets:['target'],kind:'native' as const,...k}
 assert(!l.journal.has(id));l.journal.set(id,e);return e
}
type Req={uid:string,actor:string,target:string,range:number,n:number,priority:'control'|'ward'|'other',nextWave?:number}
function claim(l:Ledger,p:Rule,req:Req){
 const e=l.journal.get(req.uid), t=l.now
 if(!Number.isSafeInteger(t)||t<0||l.over||!e||e.battle!==l.battle||e.spawn!==l.spawn||e.phase!==l.phase||e.kind!=='native'||e.parent||t<e.tick||t>=e.end||e.owner!==req.actor||!e.targets.includes(req.target))return 'invalid'
 if(!Number.isFinite(req.range)||req.range<0||req.range>p.range||!Number.isSafeInteger(req.n)||req.n<1||req.n>p.maxTargets)return 'invalid'
 // One root emits at most one supplementary family payload. A single success may fan out within its cap.
 const spend=idKey(e.battle,e.uid)
 if(l.spent.has(spend))return 'duplicate'
 const ak=idKey(req.actor,p.action), fk=p.family, a=l.actors.get(ak)??{cd:0,n:0},f=l.families.get(fk)??{cd:0,n:0}
 const cohort=l.roster.filter(rule=>rule.family===p.family)
 const teamCap=l.caps[p.family]??3, teamCd=cohort.length?p.cd:Math.min(120,p.cd)
 if(a.n>=p.limit||f.n>=teamCap)return 'cap'
 if(t<a.cd||t<f.cd)return 'cooldown'
 const protKey=idKey(req.target,req.priority)
 if(req.priority!=='other'&&t<(l.protected.get(protKey)??0))return 'refractory'
 l.spent.add(spend);l.actors.set(ak,{cd:t+p.cd,n:a.n+1});l.families.set(fk,{cd:t+teamCd,n:f.n+1})
 if(req.priority!=='other')l.protected.set(protKey,(req.priority==='control'?t+240:t+Math.min(120,p.until)+120))
 // Only one paid channel/quote per root; descriptive telemetry can have many roles/labels.
 l.priced.add(idKey(e.battle,e.uid));return 'ok'
}

type Proof={save:string,uid:string,mode:string,epoch:string,domain:number,old:number,ceiling:number}
function quote(c:number,proof:Proof,arriving:Proof){
 const {old:b,ceiling:L}=proof
 if(!Number.isSafeInteger(proof.domain)||proof.domain<1||L!==domainBudgetFor(proof.domain).maxSpreadL||!['save','uid','mode','epoch'].every(k=>typeof proof[k as keyof Proof]==='string'&&String(proof[k as keyof Proof]).length>0)||![...['save','uid','mode','epoch','domain'] as const].every(k=>proof[k]===arriving[k])||
 !Number.isFinite(c)||!Number.isFinite(b)||!Number.isFinite(L)||c<=0||c>L||b<=0||b>L)return 'keep-old'
 return Math.max(c,b) // CHECK POINT ONLY: must preserve the proved price at this very snapshot. Not a formula for later investment.
}
export function runGuardrails(kits: {id:string, core:Rule}[],familyCaps:Record<string,number>){
 const examples:Record<string,unknown>={},pass:Record<string,number>={}
 const eq=(test:string,a:unknown,b:unknown)=>{assert.deepEqual(a,b,test);pass[test]=(pass[test]??0)+1}
 for(const {core:p,id} of kits){
   assert(p.cd>0&&p.limit>=1&&p.limit<=12&&p.maxTargets>=1&&Number.isFinite(p.range)&&p.range>=0)
   const req=(uid:string,n=1)=>({uid,actor:id,target:'target',range:p.range,n,priority:'other' as const})
   const l=initial();issue(l,'a',{owner:id});eq('unknownRoot',claim(l,p,req('missing')),'invalid')
   eq('justOutOfRange',claim(l,p,{...req('a'),range:p.range+0.0001}),'invalid')
   eq('invalidNegativeGeometry',claim(l,p,{...req('a'),range:-1}),'invalid')
   eq('nonfiniteGeometry',claim(l,p,{...req('a'),range:Infinity}),'invalid')
   eq('overTargetCap',claim(l,p,req('a',p.maxTargets+1)),'invalid')
   eq('wrongTarget',claim(l,p,{...req('a'),target:'sibling'}),'invalid');eq('wrongOwner',claim(l,p,{...req('a'),actor:id+'2'}),'invalid')
   eq('validBoundary',claim(l,p,req('a',p.maxTargets)),'ok');eq('sameRootSameTick',claim(l,p,req('a')),'duplicate')
   l.now=1;issue(l,'child',{owner:id,kind:'derived',parent:'a'});eq('derivedCannotMint',claim(l,p,req('child')),'invalid')
   l.now=p.cd-1;issue(l,'b',{owner:id,end:p.cd+120});eq('cdMinusOne',claim(l,p,req('b')),p.limit===1?'cap':'cooldown')
   l.now=p.cd;eq('cdExact',claim(l,p,req('b')),p.limit===1?'cap':'ok')
   const changes=initial();const accepted=[];for(let wave=0;wave<12;wave++){
     changes.now=wave*(p.cd+120);changes.spawn='spawn'+wave;changes.phase='phase'+(wave%3);
     issue(changes,'native'+wave,{owner:id});if(claim(changes,p,req('native'+wave))==='ok')accepted.push(changes.now)
   }
   eq('wavePhaseDoesNotResetBudget',accepted.length,Math.min(p.limit,3))
   const expired=initial();issue(expired,'c',{owner:id,end:10});expired.now=10;eq('halfOpenDeadline',claim(expired,p,req('c')),'invalid')
   expired.now=9;expired.phase='new';eq('stalePhase',claim(expired,p,req('c')),'invalid')
   expired.phase='p1';expired.spawn='s2';eq('staleSpawn',claim(expired,p,req('c')),'invalid')
   expired.spawn='s1';expired.over=true;eq('noPostTerminal',claim(expired,p,req('c')),'invalid')
   const monotone=initial();monotone.now=300;issue(monotone,'timer',{owner:id,end:400});monotone.now=299;eq('futureEvent',claim(monotone,p,req('timer')),'invalid')
   // Same timestamp is not a global dedup key: two genuinely independent families can resolve, but
   // aggregating the same native source to panel + X + EHP must not charge it twice.
   const d=initial();issue(d,'a',{owner:id});eq('owner1',claim(d,p,req('a')),'ok')
   eq('anotherFamilyCannotDoubleMintSameRoot',claim(d,{...p,family:'distinct',action:p.action+'.independent'},req('a')),'duplicate')
   eq('singlePriceForMultipleObservations',d.priced.size,1)
   issue(d,'b',{owner:id});eq('independentSameTick',claim(d,{...p,family:'third',action:p.action+'.third'},req('b')),'ok')
   eq('realIndependentRootsBothCount',d.priced.size,2)
 }
 const policy:Rule={action:'guard',family:'teamward',range:3,cd:240,limit:3,maxTargets:1,until:120}
 const receipt=(s:Ledger,i:number,prio:'control'|'ward',t:number)=>{
  s.now=t;const uid=prio+i+'-'+t, actor='actor'+i;s.spawn='wave'+Math.floor(t/120);issue(s,uid,{owner:actor,targets:['king']});return claim(s,{...policy,family:'different'+i,action:prio+i},{uid,actor,target:'king',n:1,range:0,priority:prio})
 }
 for(const mode of ['control','ward'] as const){
 const l=initial(), good:number[]=[];for(let t=0;t<=120*120;t+=12){
  const res=receipt(l,t%29,mode,t);if(res==='ok')good.push(t)
 }
 eq('crossFamily'+mode+'PositiveWitness',good.length>5,true)
 eq('crossFamily'+mode+'HasGaps',good.every((t,i)=>!i||t-good[i-1]>=240),true)
 const maxSpan=mode==='control'?48:120
 const covered=good.reduce((n,t)=>n+Math.min(maxSpan,14400-t),0)
 eq('crossFamily'+mode+'CannotCoverAll',covered<14400,true)
 examples[mode+'Run']={accepted:good.length,firstTicks:good.slice(0,7),covered,window:14400,maxDurationPerTicket:maxSpan,minCounterplayAfter:240-maxSpan}
 }
 const groupTests=[]
 for(const fam of [...new Set(kits.map(k=>k.core.family))]){
  const same=kits.filter(k=>k.core.family===fam);if(same.length<2)continue
  const l=initial(same.map(k=>k.core),familyCaps),accepted:string[]=[],deny:Record<string,number>={}
  for(let i=0;i<80;i++){
   const k=same[i%same.length],uid='gate'+i;l.now=i*120;l.phase='phase'+(i%3);l.spawn='wave'+i
   issue(l,uid,{owner:k.id})
   const r=claim(l,k.core,{uid,actor:k.id,target:'target',range:k.core.range,n:1,priority:'other'})
   if(r==='ok')accepted.push(k.id+'@'+l.now);else deny[r]=(deny[r]??0)+1
  }
  eq('sameFamilyAcrossRosterSwap',accepted.length,familyCaps[fam])
  groupTests.push({fam,pool:same.map(k=>k.id),accepted,deny})
 }
 const repeated=initial(),bad=new Set<string>();let fixed=0
 for(let i=0;i<8;i++){
  const oldKey=idKey('b','same-root',i);bad.add(oldKey)
  if(i===0)issue(repeated,'same-root',{owner:'c',end:99999});repeated.now=i*480;repeated.spawn='s'+(i+1)
  if(claim(repeated,policy,{uid:'same-root',actor:'c',target:'target',range:1,n:1,priority:'ward'})==='ok')fixed++
 }
 eq('waveIdentityAliasActuallyRejected',fixed,1)
 const naive={sameRootWaves:bad.size,oneBudgetWithNoWaveReset:fixed}
 const loops=(safe:boolean)=>{
  const l=initial(),queue=['r0'];issue(l,'r0',{owner:'c'});let n=0, accepted=0
  while(queue.length&&n<128){const uid=queue.shift()!;n++
   const r=safe?claim(l,policy,{uid,actor:'c',target:'target',range:1,n:1,priority:'other'}):'ok'
   if(r==='ok'){accepted++;const child='r'+n;issue(l,child,{owner:'c',kind:'derived',parent:uid});queue.push(child)}
  }return {processed:n,accepted,stillPending:queue.length}
 }
 const recursive=loops(false),capped=loops(true);eq('unsafeFeedbackNeverDrainsIn128',recursive,{processed:128,accepted:128,stillPending:1});eq('correctedFeedbackDrains',capped,{processed:2,accepted:1,stillPending:0})
 const transfer=(initial:number,due:number,open:number,end:number)=>{const early=Math.max(initial+1,due-36); return{due,early,window:[open,end],native:due>=open&&due<end,advanced:early>=open&&early<end}}
 const timing=[transfer(120,192,144,180),transfer(120,192,180,200)];eq('advanceHelpsOneWindow',timing[0].advanced&&!timing[0].native,true);eq('blindAdvanceHurtsNext',!timing[1].advanced&&timing[1].native,true)
 // Independent finite-inventory charge conservation. Duplicate/descendant -> no debit, no return; accepted ticket also costs donor.
 const charge=(source:number,receiver:number,want:number,derived:boolean,seen:boolean)=>{
   if(derived||seen||want<=0||!Number.isSafeInteger(want))return [source,receiver,0]
   const paid=Math.min(source,want,100-receiver);return [source-paid,receiver+paid,paid]
 }
 for(let src=0;src<=100;src+=5)for(let dest=0;dest<=100;dest+=5)for(const want of [0,1,36,100,101]){
 const [a,b,paid]=charge(src,dest,want,false,false)
 eq('chargeConserved',a+b,src+dest);eq('recipientNotOverCap',b<=100,true)
 eq('actualAcceptedDebit',src-a,paid);eq('actualAcceptedCredit',b-dest,paid)
 eq('descendantChargeRejected',charge(src,dest,want,true,false),[src,dest,0]);eq('repeatedChargeRejected',charge(src,dest,want,false,true),[src,dest,0])
 }
 // Head-to-head rescue claim adjudication at exact fatal HP and window boundary. This
 // is the new shared candidate ticket; it must never overwrite extant V13 multi-owner rights.
 const rescue=(mode:'classic'|'candidate',owned:boolean,rootSource:'direct'|'derived',hp:number,afterShieldDamage:number,tick:number,book:{spent:boolean,end:number})=>{
  if(mode==='classic')return 'route-old-engine'
  if(!owned||rootSource!=='direct'||hp<=0||!Number.isFinite(afterShieldDamage)||afterShieldDamage<hp)return 'not-fatal-or-not-owned'
  if(tick<book.end)return 'in-existing-window'
  if(book.spent)return 'spent'
  book.spent=true;book.end=tick+120;return 'saved'
 }
 const deathBook={spent:false,end:0},rescueTrace:string[]=[]
 for(const [mode,own,src,hp,damage,tick] of [
  ['classic',true,'direct',50,50,5],['candidate',true,'direct',50,49,10],
  ['candidate',false,'direct',50,50,11],['candidate',true,'derived',50,50,12],['candidate',true,'direct',50,50,13],
  ['candidate',true,'direct',1,1,13],['candidate',true,'direct',1,1,132],['candidate',true,'direct',1,1,133],
  ['candidate',true,'direct',1,1,600]] as const)rescueTrace.push(rescue(mode,own,src,hp,damage,tick,deathBook))
 eq('actualFatalAndSingleSharedRescue',rescueTrace,['route-old-engine','not-fatal-or-not-owned','not-fatal-or-not-owned','not-fatal-or-not-owned','saved','in-existing-window','in-existing-window','spent','spent'])
 // A D14 tutorial stub must not be dual-purpose live inventory/rewards. One action is attested
 // under fight+owner+expiry; no real-world date or quantity is inferred.
 const lease={fight:'lesson:1',mode:'practice',start:1,end:240,owner:'loan',noReward:true}
 const can=(mode:string,fight:string,tick:number,payout:boolean,owner:string)=>mode===lease.mode&&fight===lease.fight&&Number.isSafeInteger(tick)&&tick>=lease.start&&tick<lease.end&&!payout&&owner===lease.owner
 let leaseOK=0
 for(const mode of ['practice','tower','boss','idle'])for(const fight of ['lesson:1','lesson:2'])for(const t of [0,1,239,240,241])for(const payout of [false,true])for(const owner of ['loan','sibling'])if(can(mode,fight,t,payout,owner))leaseOK++
 eq('trialOnlyTwoPositiveEnvelopeCells',leaseOK,2)
 const migration=[];for(let d=1;d<=13;d++){
 const L=domainBudgetFor(d).maxSpreadL
 for(const b of [1,L*.8,L,L+.001])for(const c of [L*.3,L*.95,L,L+1]){
  const p:Proof={save:'U',uid:'old-wood#01',mode:'frontier',epoch:'v13',domain:d,old:b,ceiling:L}
  const acc=quote(c,p,p)
  if(c>L||b>L){eq('incompatibleMigrationKeepsOriginalMode',acc,'keep-old');continue}
  eq('forgedCapRejected',quote(c,{...p,ceiling:L*10},{...p,ceiling:L*10}),'keep-old');eq('provedSnapshotValueNotLost',typeof acc==='number'&&acc>=b&&acc>=c&&acc<=L,true)
  for(const key of ['save','uid','mode','epoch','domain'] as const){const altered={...p,[key]:key==='domain'?d+1:p[key]+'rename'};eq('mismatched'+key+'CannotBorrowProof',quote(c,p,altered),'keep-old')}
 }migration.push({domain:d,L})
 }
 return{source:'Explicit conservative candidate envelope, not V15 runtime and not a new pricing formula.',hz:ARENA_HZ,pass,assertions:Object.values(pass).reduce((a,b)=>a+b,0),
 examples:{...examples,groupTests,rescueTrace,leaseOK,unboundedFeedback:{unsafe:recursive,bounded:capped},timing,naiveWaveReset:naive,migration},limits:'No auto imitation of manual instructions: event gating, never RPS/DPS or predicted real win. Legacy mode can retain authentic rights; new PVP/old boss/future epoch cannot inherit temporary repricing.'}
}
