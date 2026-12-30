// Integration of V13 native evidence and V15 *candidate* contracts; no replay credits for design graphs.
import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {ARENA_HZ,createArena,queueInput,stepArena} from '../../../src/engine/towerInk'
import {makeHordeSetup} from '../../../src/engine/towerFusion'
import {createInitialState} from '../../../src/engine/saveEngine'
import {createStarGuardiansState,grantGuardianCopy} from '../../../src/engine/starGuardians/engine'
import {STAR_GUARDIAN_MAP,type GuardianId} from '../../../src/data/starGuardians'
import {runGuardrails} from './w3-a-guardrails'

const root='docs/design/14g5/', read=(p:string)=>JSON.parse(readFileSync(root+p,'utf8'))
const sourceHashes:Record<string,string>={}
const hash=(b:string|Buffer)=>createHash('sha256').update(b).digest('hex')
const base='14891402409462bacffde61cc5507634e59dd128',macro='01baad0bd137049e746b111cd912eb5243067d86',econ='d2314518422fb958b5a606eda9936bc9508a5b9f'
function pinned(sha:string,path:string){
 const data=execFileSync('git',['show',sha+':'+path],{encoding:'utf8',maxBuffer:64*1024*1024})
 sourceHashes[sha+':'+path]=hash(data);return data
}
const inputs=['data/w2-a-guardian-kits.json','w2-b-kits.json','data/w2-c-exams.json','data/w2-d-tracks.json','w1-d-summary.json','w1-d-controls.json','w1-f-budget.json']
const [a,b,c,d,main,controls,v13f]=inputs.map(p=>{sourceHashes[p]=hash(readFileSync(root+p));return read(p)})
const g4=JSON.parse(pinned(econ,'docs/design/14g4/w2-c/summary.json'))
const g3=pinned(macro,'docs/design/14g3/V15_MACRO_CONTRACT_DRAFT.md')
assert(g3.includes('5.488029')&&g3.includes('410.039649')&&g3.includes('13 tick'))
const qs=Array.from({length:8},(_,i)=>'Q'+(i+1)), ids=Object.keys(STAR_GUARDIAN_MAP), n={
 checks:0,removeHero:0,removeForm:0,removeFaction:0,crossRoute:0,sourceNodes:0,
}
const ok=(v:unknown,why:string)=>{assert(v,why);n.checks++}
const perQ=qs.map(q=>{
 const routes=b.kits.filter((k:any)=>k.ratings[q].score>0), task=c.questions.find((t:any)=>t.id===q)
 ok(routes.length>=2,'positive pair '+q);ok(task.routes.length>=2&&task.fallback.length>5,'basic route '+q)
 const crossing=task.routes.map((r:any)=>{const k=routes.find((e:any)=>e.id===r.kit);ok(k&&r.technique&&r.carrier,'wrong author ranking '+q+' '+r.kit);n.crossRoute++;return {kit:k.id,grade:k.ratings[q].score,actors:k.core}})
 ok(crossing.some((l:any,i:number)=>crossing.slice(i+1).some((r:any)=>l.kit!==r.kit&&!l.actors.some((actor:string)=>r.actors.includes(actor)))),'same dependency '+q)
 const omit=ids.map(id=>{const left=routes.filter((r:any)=>!r.core.includes(id));ok(left.length,'monopoly '+q+id);n.removeHero++;return left.length})
 const forbidden=routes.filter((r:any)=>r.core.some((u:GuardianId)=>STAR_GUARDIAN_MAP[u].rarity==='venerable'))
 ok(!forbidden.length,'rare gate '+q)
 return{q,positive:routes.map((k:any)=>k.id),afterRemovingOneHeroMin:Math.min(...omit),crossing,baseFallback:task.fallback}
})
const ratings=b.kits.map((k:any)=>{
 const ss=qs.map(q=>k.ratings[q].score);ok(ss.includes(2)&&ss.includes(-2),'no strong/counter '+k.id)
 ok(k.gate.engrave===0&&k.gate.aperture===0&&k.gate.entryRank<=4,'late gate')
 ok(k.signatureThreshold.every((s:any)=>s.gu<=20&&s.rank<=4&&s.aperture===0&&s.engrave===0),'late signature')
 ok(k.borrow.enabled&&k.borrow.noRewards&&k.borrow.earliest.includes('14')&&k.borrow.expiry.includes('清空')&&!!k.soloFallback.loses,'trial leaks')
 const proof=k.cost.regularBudgetQuantileAnchors,days=[88,167,346].map(draws=>proof.hist.find((r:any)=>r.draws===draws));ok(days.every(Boolean),'budget anchors')
 ok(k.cost.matureDayUpperBound===null,'unproved mature date')
 return{id:k.id,primary:k.core,dead:qs.filter(q=>k.ratings[q].score<0),minimumPaid:k.cost.twoG20,drawOnly:days,drawSample:proof.n,
  practice:'early D14 rehearsal, slot wiped on exit, no natural earning claim',solo:k.soloFallback.loses,gatedDaysUnproven:k.cost.matureDayUpperBound}
})
const tracks=d.candidate
const aBy=new Map<string,any>(a.heroes.map((h:any)=>[h.id,h]));ok(aBy.size===15,'all 15')
for(const h of tracks.formGrid){
 const g=aBy.get(h.id);ok(g&&h.primitive===g.primitive,'primitive identity '+h.id)
 ok(!g.questions.includes(h.dead)&&!g.weakness.includes(h.main[1])&&!g.weakness.includes(h.alternate[1]),'contradictory dead/seat '+h.id)
 ok(g.nodes.length===7,'seven nodes');n.sourceNodes+=g.nodes.length
}
for(const d of tracks.removeOne){ok(!d.unsolved.length,'remove one hero');n.removeHero++}
for(const d of tracks.removeForm){ok(!d.unsolved.length,'remove form');n.removeForm++}
for(const d of tracks.removeFaction){ok(!d.unsolved.length,'remove faction');n.removeFaction++}
const doubleBlocks=tracks.omitPairs.filter((z:any)=>z.unsolved.length)
const conditioned=tracks.strictNoConditional.filter((z:any)=>z.unsolved.length)
const rows=c.schedule;ok(rows.length===48,'48 hard checks');for(let i=1;i<rows.length;i++)ok(rows[i].q!==rows[i-1].q,'adjacent repeat '+i)
ok(c.bosses.length===5&&c.kings.length===15&&c.chaosPairs.length===6,'encounters')
const missingPaid=ratings.map((r:any)=>({id:r.id,paired:r.drawOnly[1].both,matureFromDrawsOnly:r.drawOnly[1].firstCarrierR4Gu20PlusPartnerFromCallsOnly,n:r.drawSample}))
const upstream=g4.cases.map((x:any)=>({id:x.id,realized14:x.calendar.regular14.draws.p50,realized30:x.calendar.regular30.draws.p50,
 low14Pair:x.calendar.low14.pairReady,regular14Pair:x.calendar.regular14.pairReady,regular14R5:x.calendar.regular14.rank5Ready,
 regular14R8:x.calendar.regular14.rank8Ready,regular30R11:x.calendar.regular30.rank11Ready}))
ok(upstream[0].realized14===167&&upstream[0].regular14Pair===0.5768,'14g4 baseline')
const held=v13f.heldPairs.find((x:any)=>x.floor===606&&x.level===30)
ok(held.arms[0].opponent===held.arms[1].opponent&&held.arms[0].status==='win'&&held.arms[1].status==='timeout','V13 hostile natural quote')
const opposite=main.flips.find((x:any)=>x.from[0]===20&&x.to[0]===30)
ok(opposite.gain>0&&opposite.loss>0,'seed reversal')
const p5=controls.cases.find((x:any)=>x.g==='P|T5|20/2|20/3')
ok(p5.nativeTickDelta<0&&p5.flagTickDelta<0&&p5.before==='win'&&p5.after==='win','no fake flip')
function shiftNative(){
 const s=createInitialState(145003);s.realmIndex=5;s.starGuardians=grantGuardianCopy(createStarGuardiansState(),'xing_su').sg;s.starGuardians.activeSquad=['xing_su'];s.daoTiers={...s.daoTiers,talent_sovereign:5}
 const profile=makeHordeSetup(s,{form:'sword',stance:'A',auto:false,attachedDao:null},300)
 ok(profile.starSquad?.starShiftUnlocked,'native shift unlocked')
 // The native fight may terminate before tick 1441. This separate input-clock probe uses a durable target and reduces enemy damage equally at all four timestamps. Not evidence of a natural stage win.
 const snap={...profile,enemy:{...profile.enemy,hp:1e28,attack:1},player:{...profile.player,hp:1e6}}
 const silent=createArena(snap);stepArena(silent,1441);ok(silent.tick===1441&&!silent.log.some(h=>h.kind==='星移'),'zero-input shift');
 const a=createArena(snap);const probes=[]
 for(const [at,presses] of [[1,3],[2,1],[1440,1],[1441,1]]){
 while(a.tick<at-1&&a.status==='running')stepArena(a)
 ok(a.status==='running','native replay ended unexpectedly')
 for(let j=0;j<presses;j++)queueInput(a,{type:'starShift'})
 stepArena(a);probes.push({tick:at,presses,actual:a.log.filter(h=>h.tick===at&&h.kind==='星移').length,ready:a.starShiftReady})
 }
 ok(probes.map(x=>x.actual).join(',')==='1,0,0,1','native shift duplicate/CD')
 return{source:'Controlled V13 input-clock observation; native engine unchanged. Test target HP 1e28, enemy attack 1, player HP 1e6. No natural survival, victory or GUI claim; stop at tick 1441.',floor:300,hz:ARENA_HZ,noInput:{ticks:silent.tick,shifts:0},probes}
}
const engine=runGuardrails(a.heroes,a.familyCaps)
const envelopeInvalid=a.heroes.map((h:any)=>{const ng=h.candidateTest.negative;ok(Object.values(ng).filter(x=>x==='invalidEnvelope').length>=16,'A fix '+h.id);return Object.values(ng).filter(x=>x==='invalidEnvelope').length});
const found=[
 {id:'A01',type:'actual candidate first-draft bug',sourceSha256:'a41b96dc7a7d05c92032bc31543a47ab56d296c11d608a31c0d1f33fbfd23740',pre:{rangeNaN:true,rangeMinusOne:true,tickNaN:true,expiryNaN:true,targetsMinusOne:true,targetsFraction:true,emptyRoot:true},after:{perHeroInvalid:Number(Math.min(...envelopeInvalid)),totalRejected:envelopeInvalid.reduce((x:number,y:number)=>x+y,0),kind:'research guard fixed; not a V13 production claim'}},
 {id:'A02',type:'actual pre-join mismatch',pre:['feng_jiuge:Q3 marked strong AND dead','chen_yi:Q5 marked weak AND alternate'],after:'15/15 primary/alternate not weak, dead not strong'},
 {id:'A03',type:'mutation control',pre:'root->derived can mint root endlessly; still pending after 128',after:engine.examples.unboundedFeedback},
 {id:'A04',type:'actual design coverage limit',pre:'a single deletion suffices to certify all combined bans',after:{doubleBlocks,conditionalOnlyFails:conditioned,threeStarter:tracks.allowedOnThreeStarters}},
 {id:'A05',type:'finite native negative',pre:'advancing or raising a tier always increases wins',after:{nativeGu:opposite.contrasts,referencePriceF606:held,syntheticClock:engine.examples.timing}},
 {id:'A06',type:'actual low-budget uncertainty',pre:'having two names at D14 proves full signature and low-budget clears',after:missingPaid},
 {id:'A07',type:'actual sign-off limit',pre:'same F600 label lets old 410.039649× return transfer to future frontier',after:{keepModeIfMissingProof:true,frontierOld:5.488029,optionI:3.058692,optionII:2.152166,oldFloorOnly:410.039649,oldTicks:13}},
]
console.log(JSON.stringify({protocol:'14g5/w3-a/1',kind:'native replay + frozen upstream facts + research-only finite candidate adversarial audit',base,macro,econ,sourceHashes,checks:n,
 actualV13:{nativeShift:shiftNative(),macroPriceCounterexample:held,coarseGuReverse:opposite.contrasts,rawOutcome:main.byStatus},
 authored:{perQ,ratings,crossOwnerDeadContradictions:0,seatEdges:tracks.edges.length,conditionalOnlyFails:conditioned,combinedBanDenominator:tracks.omitPairs.length,doubleBlocks,threeStarter:tracks.allowedOnThreeStarters},
 economy:{upstream,n:g4.n,periods:['gift','low7','regular7','low14','regular14','low30','regular30'],noNaturalD60GuProof:true,perKit:missingPaid},engine,found,
 release:'No production switch. Native V15 prospective objective win rates, D14 route usability, dual-ban Q5 real alternatives, human comprehension and cross-SHA migration still need owner acceptance.'},null,2))
