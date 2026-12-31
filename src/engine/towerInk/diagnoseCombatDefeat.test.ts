import { expect, it } from 'vitest'
import source from '../../../docs/design/v15-combat/r15-defeat-diagnosis-rules.json?raw'
import { DIAGNOSIS as S } from '../../data/v15Combat/diagnosis.raw'
import { diagnoseCombatDefeat, EXAM_PRODUCER, type DiagnosisOptions, type DiagnosisQuote } from './diagnoseCombatDefeat'
import type { Observation, ObservationContext } from './observation'

interface Vector {
 name:string
 floor:number
 expect:string
 seal?:'pass'|'fail'
 opportunities?:number
 counts?:Record<string,number>
 mods?:string[]
 params?:Record<string,number|string>
 mode?:ObservationContext['encounterMode']
 m4?:boolean
 action?:string
}
const vectors:Vector[]=JSON.parse(source).testVectors

// R15 reference mutations, translated to typed test inputs. Only the frozen
// M4 producer is substituted for the hypothetical director in the design.
function build(t:Vector) {
 const f=S.floorTable.find(x=>x.floor===t.floor), p=S.evidenceProfiles.find(x=>x.examId===f?.examId)??S.evidenceProfiles[0];
 const c:ObservationContext={...EXAM_PRODUCER,...(t.m4?S.sourceProfiles[0]:{}),saveEpoch:'22',
  encounterMode:t.mode??'tower',attemptID:'attempt/F'+t.floor,seed:17,setupFingerprint:'load-1',inputTapeHash:'tape-1'};
 const R=(i:number)=>JSON.stringify([c.attemptID,'event/'+i]), phaseID=t.floor+'/0/1/0', endTick=3600;
 const native:Observation={...c,tick:120,rootEventID:R(1),parentID:null,origin:'native',sourceUID:'enemy/7',targetUID:'enemy/12',
  partUID:'part/1',phaseID,castUID:'cast/7',family:'cast',type:'nativeCast',before:null,after:null,unit:'cast',causeID:null,
  accepted:true,rejection:null,terminal:false};
 const end:Observation={...native,tick:endTick,origin:'derived',parentID:R(1),causeID:R(1),sourceUID:'arena',targetUID:null,partUID:null,
  castUID:null,family:'encounter',type:'lose',before:null,after:0,unit:'hp',terminal:true};
 const closed=(m:string,n:number):Observation=>({...end,sourceUID:S.metrics.sourceUID,family:S.metrics.family,
  type:S.metrics.typePrefix+p.examId+'.'+m,after:n,unit:'count',terminal:false});
 const part=(patch:Partial<Observation>={}):Observation=>({...native,tick:420,origin:'derived',parentID:R(1),causeID:R(1),sourceUID:S.metrics.sourceUID,
  family:S.metrics.family,type:S.metrics.partSnapshot,before:100,after:18,unit:'hpOfMax',...patch});
 const hp:Observation={...native,tick:240,rootEventID:R(2),sourceUID:'enemy/7',targetUID:'player',partUID:null,castUID:null,
  family:'hit',type:'body',before:100,after:76,unit:'hp'};
 const ticket:Observation={...native,tick:250,sourceUID:'player',origin:'derived',parentID:R(1),causeID:R(1),family:'interrupt',type:'ticket',
  before:0,after:0,unit:'uses',targetUID:'enemy/7',castUID:null,partUID:null,accepted:false,rejection:'OUTSIDE_WINDOW'};
 const pt={domain:1,mainLevel:2,fullCreditLevel:1,excessLevel:1,baseDps:1,targetDps:2,targetEhp:10,spread:2,spreadLimit:2.5};
 const quote=(value:DiagnosisQuote['value']):DiagnosisQuote=>({floor:t.floor,attemptID:c.attemptID,setupFingerprint:c.setupFingerprint,sourceSHA:c.sourceSHA,value});
 const quoted=(...reasons:string[])=>quote({available:true,reasons,targetDpsGain:0.02,targetEhpGain:0,before:{...pt},after:{...pt,targetDps:2.04}});
 const req:DiagnosisOptions & {rows:Observation[],floor:number,quote?:DiagnosisQuote}={context:c,floor:t.floor,examId:p.examId,rows:[native,end],form:'sword',legalRouteIds:f?.nativeRouteIds??[],practiceReady:true};
 const rows=req.rows;
 if(t.seal){
  rows.push(closed(S.metrics.coverage,t.opportunities??p.requiredOpportunities));
  for(const a of p.alternatives)rows.push(closed(a.metric,t.counts?.[a.metric]??(t.seal==='pass'?a.atLeast:0)));
 }
 for(const mod of t.mods??[]){
  switch(mod){
   case 'part':rows.push(part());break;
   case 'tinyPart':rows.push(part({after:0.02}));break;
   case 'wrongCast':rows.push(part({castUID:'cast/unseen'}));break;
   case 'wrongPart':rows.push(part({partUID:'part/unseen'}));break;
   case 'wrongPhase':rows.push(part({phaseID:t.floor+'/0/2/0'}));break;
   case 'partTie':rows.push(part(),{...native,rootEventID:R(3),partUID:'part/b'},part({partUID:'part/b',rootEventID:R(3),parentID:R(3),causeID:R(3)}));break;
   case 'zeroDen':rows.push(part({before:0}));break;case 'deadPart':rows.push(part({after:0}));break;
   case 'windowOnly':rows.push({...native,tick:148,origin:'derived',parentID:R(1),causeID:R(1),family:'exam',type:'exam.window.closed'});break;
   case 'ticketOk':rows.push({...ticket,accepted:true,rejection:null,after:1});break;
   case 'rejectTwice':rows.push(ticket,{...ticket,tick:251});break;
   case 'postTerminalTicket':rows.push({...ticket,tick:endTick+1,terminal:true,rejection:'TERMINAL'});break;
   case 'negativeHit':rows.push({...hp,after:-1});break;case 'losePositive':end.after=1;break;case 'timeoutZero':end.type='timeout';break;case 'zeroWin':end.type='win';break;
   case 'hit':rows.push(hp);break;case 'contradictHit':rows.push(hp,{...hp,after:82});break;
   case 'derivedHit':rows.push({...hp,origin:'derived',parentID:R(1),causeID:R(1),rootEventID:R(1)});break;
   case 'dropAlternative':rows.splice(rows.findIndex(r=>r.type.endsWith('destroyedProjectileCount')),1);break;
   case 'qAuto':req.quote=quote({available:false,reason:'AUTO_ONLY'});break;
   case 'qNoMain':req.quote=quoted('BARRIER','NO_MAIN');break;
   case 'qBarrier':req.quote=quoted('BARRIER');break;
   case 'qDomain':req.quote=quoted('DOMAIN');break;
   case 'qUnknown':req.quote=quote({available:false,reason:'NEW_OR_UNKNOWN'});break;
   case 'qWrong':req.quote={...quoted('NO_MAIN'),attemptID:'unrelated'};break;
   case 'duplicate':rows.push(...rows.map(r=>({...r})));break;case 'reverse':rows.reverse();break;
   case 'mixAttempt':rows.push({...native,attemptID:'other'});break;
   case 'mixFloor':rows.push({...native,phaseID:'999/0/1/0'});break;
   case 'wrongQ':req.examId='Q8';break;case 'unknownSHA':req.context={...c,sourceSHA:'unknown'};break;
   case 'win':end.type='win';end.after=56;break;case 'noTerminal':rows.splice(rows.indexOf(end),1);break;
   case 'twoTerminals':rows.push({...end,type:'timeout'});break;
   case 'conflictCount':rows.push(closed(p.primaryMetric,1));break;
   case 'foreignAnchor':rows.at(-1)!.rootEventID=R(99);break;
   case 'wrongDirection':rows.at(-1)!.type='exam.final.Q2.remoteThreatsStopped';break;
   case 'noLegalRoute':req.legalRouteIds=[];break;case 'wrongForm':req.form='thunder';break;
   default:throw new Error(mod);
  }
 }
 return req;
}

it.each(vectors)('$name',t=>{
 const req=build(t)
 const initial=structuredClone(req)
 const diagnose=(rows:Observation[])=>diagnoseCombatDefeat(rows,t.floor,req.quote,req)
 const result=diagnose(req.rows)
 expect(result.id).toBe(t.expect)
 expect(result.text).not.toContain('{')
 if(t.params)expect(result.params).toMatchObject(t.params)
 if(t.action)expect(result.action.kind).toBe(t.action)
 expect(diagnose(req.rows.slice().reverse())).toEqual(result)
 expect(diagnose([...req.rows,...req.rows])).toEqual(result)
 expect(req).toEqual(initial)
})

it('所有考题仅给一条合法、无指定人路线，缺少可用性退回回放',()=>{
 expect(vectors).toHaveLength(74)
 for(const e of S.floorTable){
   const f=build({floor:e.floor,seal:'fail',name:'',expect:''})
   expect(diagnoseCombatDefeat(f.rows,e.floor).action.kind).toBe('reviewReplay')
   const route=S.routes.find(r=>r.id===e.nativeRouteIds[0])!
   const form=route.forms[0]
   const diag=diagnoseCombatDefeat(f.rows,e.floor,undefined,{...f,form,legalRouteIds:[route.id]})
   expect(diag).toMatchObject({diagnosisKey:e.diagnosisKey,id:'MISS_'+e.examId,
     action:{kind:'offerSameEnemyPractice',floor:e.floor,routeId:route.id,seed:17,roster:{guardians:[],form}}})
 }
})
it('客户端不能自授导演能力，换树、换规则、外部伪来源、混入另一场均拒绝',()=>{
 const {rows}=build({floor:15,seal:'fail',name:'',expect:''})
 for(const patch of [{srcTree:'other'},{sourceSHA:'fixture:director-v15'},{rulesVersion:'stale'}]){
   expect(diagnoseCombatDefeat(rows.map(r=>({...r,...patch,examFinals:true})),15).id).toBe('NONE_INVALID')
 }
 for(const k of S.contextKeys){
   const copy=structuredClone(rows)
   Object.assign(copy[1],{[k]:k==='seed'?18:'stale'})
   expect(diagnoseCombatDefeat(copy,15).id).toBe('NONE_INVALID')
 }
 expect(diagnoseCombatDefeat([],15).id).toBe('NONE_INVALID')
})
