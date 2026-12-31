// Independent Round 1.6 joins. Runs offline: published key bindings ≠ a live diagnosis or win rate.
// validate-v15-combat-specs.ts --r16-sources adds an audit of the exact read-only Git objects.
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
type Row = Record<string, any>
const UX = '702bb20d14efe0a8a6c676bc67d6c3f6a6a88788'
const BASE = 'b27da9d301a039604cabcf44ab885f6afb556ddf'
const M4 = '4a612569ba40081e0611ea85f02bc8b771068287'
const srcTreeM4 = 'd6e74c1f896b2f646e0f45dc638e7f111b0d106f'
const D = 'docs/design/v15-combat/', U = 'docs/design/v15-ux-arch/'
const references: Record<string, [string,string,string]> = {
  'U3_INVITES_HOMECOMING_DEFEAT_SPEC.md':[UX,U,'9caac0385e67e10c2cdef1a4681d22d3df029161'],
  'U6_AB_REGRESSION_AND_BLIND_TEST.md':[UX,U,'cdeb9ae8a8ea2edd833cfec0885c5c8183409af8'],
  'u16-q-copy-map.json':[UX,U,'3ae34b6a37c34bc512ef5ad68c216c62b97800e1'],
  'U16_Q1_Q8_COPY_DIAGNOSIS_HANDOFF.md':[UX,U,'edd12097e8ba60eeb372bbf0c62297cf24b0d336'],
  'c4-48-exams-and-fixes.json':[BASE,D,'2f3bb3bb31cedafe1f2e0d3ffb7ebdf249f1770d'],
  'r15-defeat-diagnosis-rules.json':[BASE,D,'ed3716f09e6edba2ab2038dc67e9598a755e8960'],
  'R15_DEFEAT_DIAGNOSIS_RULES.md':[BASE,D,'1cd6df19d3ccff86026ffb143dd980a2b14cb3e9'],
}
const qids = Array.from({length:8},(_,i)=>'Q'+(i+1))
const tids = Array.from({length:12},(_,i)=>String(i+1).padStart(2,'0'))
const extras = tids.slice(8)
const anchors = [15,65,165,300,600]
const same = (a:any,b:any) => JSON.stringify(a)===JSON.stringify(b)
const str = (s:any) => typeof s==='string' && s.trim().length>0
const sameSet = (a:any[],b:any[])=> Array.isArray(a)&&Array.isArray(b)&&same([...a].sort(),[...b].sort())
const hash = (s:Buffer|string) => createHash('sha256').update(s).digest('hex')
class Reject extends Error {
  code: string
  constructor(code:string, info:any){super(code+': '+String(info??''));this.code=code}
}
function need(condition:any, code:string, info?:any):asserts condition {if(!condition)throw new Reject('r16.'+code,info)}
function by(rows:Row[], key:string, code:string):Map<any,Row>{
  need(Array.isArray(rows),code)
  const map=new Map(rows.map(x=>[x[key],x]))
  need(rows.every(x=>x[key]!=null)&&map.size===rows.length,code)
  return map
}
function auditMap(m:Row,c4:Row,diag:Row) {
  for(const [name,[commit,prefix,blob]] of Object.entries(references)) {
    const r=m.sourceRefs?.[name];need(r?.commit===commit && r.path===prefix+name && r.blob===blob,'sourcePin',name)
  }
  const fs=by(m.floorBindings,'floor','floorKey'), ds=by(diag.floorTable,'floor','r15FloorKey')
  const keys=new Set<string>(),counts=Object.fromEntries(qids.map(x=>[x,0]))
  need(fs.size===48 && ds.size===48,'floorCount')
  for(const e of c4.exams) {
    const row=fs.get(e.floor), old=ds.get(e.floor)
    need(!!row && !!old && row.encounterId===e.encounterId && row.questionId===old.examId && row.questionId===e.questionId &&
      qids.includes(row.questionId) && row.diagnosisKey===e.diagnosisKey && row.diagnosisKey===old.diagnosisKey && !keys.has(row.diagnosisKey),
    'floorIdentity',e.floor)
    keys.add(row.diagnosisKey);counts[row.questionId]++
    need(row.role===e.role && row.bossId===e.bossId && row.windowId===e.windowId && row.cueId===e.cueId &&
      same(row.routeIds,e.routeIds) && same(row.secondaryQuestionIds,e.secondaryQuestionIds) &&
      same(row.nativeRouteIds,old.nativeRouteIds) && row.nativeRouteIds.length>=2,'floorLinks',e.floor)
    need(row.u3Id===tids[qids.indexOf(e.questionId)] && sameSet(row.independentU3Ids,extras),'floorTemplate',e.floor)
  }
  need(keys.size===48&&Object.values(counts).every(n=>n===6),'distribution')
  const ts=by(m.templates,'u3Id','templateUnique')
  need(sameSet([...ts.keys()],tids),'templateCount')
  for(const id of tids) {
    const t=ts.get(id)!,core=Number(id)<=8
    need(t.scope===(core?'floor_primary':'cross_floor_conditional')&&str(t.receiptKind)&&str(t.requiredFacts)&&str(t.refuseExample),'templateContract',id)
    need(Number.isInteger(t.sourceLine)&&t.sourceLine>=1&&str(t.copy)&&t.sourceVariants?.base===t.copy && str(t.freeAction)&&str(t.sourceEvidence) &&
      sameSet(t.placeholders,[...new Set([...t.copy.matchAll(/\{([^}]+)\}/g)].map(x=>x[1]))]),'templateCopy',id)
    if(core){
      need(str(t.dot2U16?.eventType)&&str(t.dot2U16?.notEnough)&&str(t.dot2U16?.defeatGate),'templateGate',id)
      const q='Q'+Number(id),w=t.wordCompatibleNativeRoutes
      need(Array.isArray(w)&&w.length>0&&new Set(w).size===w.length&&
        w.every((rid:string)=>diag.routes.some((r:Row)=>r.id===rid&&r.examId===q)) &&
        m.floorBindings.filter((f:Row)=>f.questionId===q).every((f:Row)=>w.some((rid:string)=>f.nativeRouteIds.includes(rid))),'wordRoute',id)
      if(id==='01')need(same(w,['R_Q1_rank'])&&diag.routes.find((r:Row)=>r.id===w[0])?.forms.includes('sword'),'literalSword')
      if(id==='08')need(same(w,['R_Q8_mirror']),'literalIntercept')
    }
    else need(t.dot2CrossId===['actual_stones_shortfall','actual_essence_shortfall','observed_dao_pressure','matched_both_lost_rush'][Number(id)-9],'crossGuard',id)
  }
  const a=m.runtimeAdmission,b=m.u6BlindGate,p=m.r15Precedence
  need(a?.codex2SHA===M4 && a.codex2SrcTree===srcTreeM4 && same(a.admittedRichProfiles,[])&&same(a.boundContext,diag.contextKeys)
    &&sameSet(a.worldModes,['daily_raid','true_kill']),'liveAdmission')
  const integrity=a.rawRootIntegrity
  need(integrity?.inconsistentRawDisposition==='suppress_text_and_action'&&
    integrity.hpRootPolicy==='one_distinct_settled_row_per_attempt_root'&&
    integrity.terminalRootPolicy==='empty_null_links_or_same_attempt_linked_root','nativeEvidenceIntegrity')
  need(sameSet([...p.block,...p.primaryRefinable,...p.retainExisting,...p.crossRefinable],diag.rules.map((x:Row)=>x.id)) &&
    sameSet(p.block,['NONE_INVALID','NONE_WORLD','NONE_NOT_LOSS','NONE_UNSUPPORTED_FLOOR','EVIDENCE_CONFLICT']) &&
    same(p.crossPriority,['12','11','09','10']),'precedence')
  need(b?.status==='protocol_not_executed' && sameSet(b.arms,['V','E','C','I'])&& b.eligibleMinPerMetric===6 && b.passFraction===.8 &&
    b.sessionMinutes===30 && b.offscreenMinutes===15 && sameSet(b.cases,['14-defeat','15-practice','16-exit']),'blindProtocol')
  need(['wallet','inventory','medicine','firstClear','drops','experience','save','officialRetry','automaticPractice','eventCreation']
    .every(x=>m.interaction?.zeroEffects?.includes(x)),'noSideEffect')
  return {floors:fs.size,qualifiedPrimaryPerFloor:1,independentConditionalPerFloor:extras.length,
    templateCount:ts.size,primaryTemplates:8,conditionalTemplates:4,distribution:counts,liveRichDiagnosisProfiles:a.admittedRichProfiles.length,
    blindStudyStatus:b.status,scope:'Lookup eligibility, not causal attribution, runtime trigger, user comprehension or a recorded participant study.'}
}
function gitSourceParity(repo:string,m:Row){
  const run=(args:string[])=>execFileSync('git',args,{cwd:repo,encoding:'utf8',maxBuffer:16*1024*1024})
  const data:Record<string,string>={}
  for(const [name,[rev,prefix,blob]] of Object.entries(references)) {
    need(run(['rev-parse',rev+':'+prefix+name]).trim()===blob,'gitBlob',name)
    data[name]=run(['show',rev+':'+prefix+name])
  }
  const u16=JSON.parse(data['u16-q-copy-map.json']),old=by(u16.exams,'floor','uxExams')
  for(const row of m.floorBindings) {
    const r=old.get(row.floor)!
    need(r && ['encounterId','questionId','u3Diagnosis','windowId','cueId','diagnosisKey','role','routeIds','secondaryQuestionIds']
      .every(k=>same(k==='u3Diagnosis'?row.u3Id:row[k],r[k])) && r.useOnlyWhenEvidenceMatches===true,'uxFloorParity',row.floor)
  }
  const line=data['U3_INVITES_HOMECOMING_DEFEAT_SPEC.md'].split(/\r?\n/)
  for(const t of m.templates) {
    const raw=line[t.sourceLine-1], matches=raw?.match(/^\|(\d\d) ([^|]+)\|“(.+)”\|(.+)\|$/)
    need(matches && matches[1]===t.u3Id && matches[2]===t.sourceEvidence && matches[3]===t.copy && matches[4]===t.freeAction,'uxTextParity',t.u3Id)
    if(t.scope==='floor_primary') {
      const u=u16.questions['Q'+Number(t.u3Id)]
      need(u?.u3Diagnosis===t.u3Id&&['eventType','defeatGate','defeatCopy','notEnough'].every(k=>u[k]===t.dot2U16[k]),'uxQParity',t.u3Id)
    } else need(u16.otherU3Diagnosis[t.u3Id]===t.dot2CrossId,'uxOtherParity',t.u3Id)
  }
  const blind=data['U6_AB_REGRESSION_AND_BLIND_TEST.md']
  need(['V：V13','E：V15-Economy-Only','C：V15-Combat-Only','I：V15-Integrated','30 分钟真人盲测','有效样本至少 6','Wilson 95%'].every(s=>blind.includes(s)),'uxBlindVersion')
  return {pinnedDot2SHA:UX,sourceBlobs:Object.keys(data).length,joinedFloors:old.size,verbatimU3Rows:m.templates.length,
    note:'Read-only git show at exact SHAs, never a fetch or a Wave 3 UI/user test.'}
}

export function round16Handoff(repo:string,d:Record<string,Row>,compareSources=false) {
  const read=(rel:string)=>readFileSync(resolve(repo,rel),'utf8')
  const dirJson=(name:string)=>JSON.parse(read(D+name))
  const m=dirJson('r16-diagnosis-alignment.json'), old=dirJson('r15-defeat-diagnosis-rules.json')
  const b=dirJson('r16-balance-sensitivity.json')
  const mapping=auditMap(m,d.c4,old)
  const balance=auditBalance(b,d)
  const malformed:Row[]=[]
  const bad=(id:string,expected:string,run:()=>unknown)=>{
    let got='ACCEPT';try{run()}catch(e){got=e instanceof Reject?e.code:'UNRECOGNIZED_EXCEPTION'}
    need(got==='r16.'+expected,'badCaseSurvivedOrWrongCheck',id+':'+got)
    malformed.push({id,observedRejection:got})
  }
  const mm=(id:string,expected:string,fn:(v:Row)=>void)=>bad(id,expected,()=>{const x=structuredClone(m);fn(x);auditMap(x,d.c4,old)})
  const bb=(id:string,expected:string,fn:(v:Row)=>void)=>bad(id,expected,()=>{const x=structuredClone(b);fn(x);auditBalance(x,d)})
  mm('same floor points to a different C4 key','floorIdentity',x=>{x.floorBindings[0].diagnosisKey=x.floorBindings[1].diagnosisKey})
  mm('two floors share an ID','floorKey',x=>{x.floorBindings[1].floor=x.floorBindings[0].floor})
  mm('resource denial is unconditional on an exam','floorTemplate',x=>{x.floorBindings[0].u3Id='09'})
  mm('lose the optional pressure diagnosis','floorTemplate',x=>{x.floorBindings[1].independentU3Ids.splice(2,1)})
  mm('native route replaced by another scenario','floorLinks',x=>{x.floorBindings[0].nativeRouteIds=['R_bogus']})
  mm('fabricate a production rich-receipt implementation','liveAdmission',x=>{x.runtimeAdmission.admittedRichProfiles.push('release-pretend')})
  mm('world mode routes to generic tower terminal','liveAdmission',x=>{x.runtimeAdmission.worldModes=['daily_raid']})
  mm('unknown proof drops attempt identity','liveAdmission',x=>{x.runtimeAdmission.boundContext=x.runtimeAdmission.boundContext.filter((k:string)=>k!=='attemptID')})
  mm('stale M4 root still permits displaying old factual text','nativeEvidenceIntegrity',x=>{x.runtimeAdmission.rawRootIntegrity.inconsistentRawDisposition='fallback_to_last_hit'})
  mm('a settled HP debit is reused with a new target or tick','nativeEvidenceIntegrity',x=>{x.runtimeAdmission.rawRootIntegrity.hpRootPolicy='accept_if_stamped'})
  mm('foreign terminal cause is treated as a matched last hit','nativeEvidenceIntegrity',x=>{x.runtimeAdmission.rawRootIntegrity.terminalRootPolicy='any_string'})
  mm('count plans as finished blind tests','blindProtocol',x=>{x.u6BlindGate.status='all_passed'})
  mm('synthetic pointer clicks pay real loss slots','noSideEffect',x=>{x.interaction.zeroEffects=x.interaction.zeroEffects.filter((v:string)=>v!=='medicine')})
  mm('source branch silently floats','sourcePin',x=>{x.sourceRefs['u16-q-copy-map.json'].commit='HEAD'})
  mm('say sword strike on the poison-only route','literalSword',x=>{x.templates[0].wordCompatibleNativeRoutes=['R_Q1_fuse']})
  mm('promise a deflection when offering only gap travel','literalIntercept',x=>{const r=x.templates.find((t:Row)=>t.u3Id==='08');r.wordCompatibleNativeRoutes=[m.floorBindings.find((f:Row)=>f.u3Id==='08')!.nativeRouteIds.find((id:string)=>id!=='R_Q8_mirror')]})
  mm('swap stones and essence quote guards','crossGuard',x=>{x.templates.find((r:Row)=>r.u3Id==='09').dot2CrossId='actual_essence_shortfall'})
  mm('lose the top evidence conflict refusal','precedence',x=>{x.r15Precedence.block=x.r15Precedence.block.filter((v:string)=>v!=='EVIDENCE_CONFLICT')})
  bb('substitute another floor for a required anchor','anchors',x=>{x.anchors[0].floor++})
  bb('remove one anchor','anchors',x=>{x.anchors.pop()})
  const extra=balanceMutations(bb)
  const files=['r16-diagnosis-alignment.json','R16_DIAGNOSIS_U3_U6_ALIGNMENT.md','r16-balance-sensitivity.json','R16_BALANCE_SENSITIVITY.md']
  const ix=read(D+'README.md')
  need(ix.trimEnd().split('\n').length<=80&&files.every(p=>ix.includes('('+p+')')),'index')
  const shas=Object.fromEntries([...files.map(p=>D+p),'scripts/research/v15-combat/r16-balance-sensitivity.ts','scripts/research/v15-combat/r16-handoff-gate.ts']
    .map(p=>{const raw=read(p);need(raw.length>100,'emptyArtifact',p);return[p,hash(raw)]}))
  const different=compareSources?gitSourceParity(repo,m):undefined
  if(compareSources) {
    // A matching count and plausible Chinese sentence do not establish provenance.
    bad('plausible but unapproved copy substituted for U3 line','uxTextParity',()=>{const v=structuredClone(m);v.templates[0].copy+='！';gitSourceParity(repo,v)})
  }
  return {mapping,balance,malformed,additionalBalanceControls:extra,artifactSHAs:shas,...(different?{directPinnedSourceComparison:different}:{})}
}

const near=(a:number,b:number)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=1e-7*Math.max(1,Math.abs(b))
const integer=(n:any,min=0)=>Number.isSafeInteger(n)&&n>=min
function auditBalance(b:Row,d:Record<string,Row>) {
  need(b.source?.designSHA===BASE && b.source?.codex2SHA===M4 && b.source?.srcTree===srcTreeM4 && b.methodology?.hz===120 && same(b.methodology.seeds,[17,42,73]),'balancePin')
  need(b.methodology.practiceRuns===45 && same(b.methodology.arms,['ownedR0-G0','ownedR4-G0','ownedR4-G20']),'practiceCensus')
  const g0=b.controls?.antiGreedy?.g0Greedy,h0=b.controls?.antiGreedy?.g20Greedy,wait=b.controls?.antiGreedy?.g20Wait
  need(g0?.first==='RANGE'&&g0.second==='ACCEPTED'&&g0.usefulDeliveries===1&&h0?.first==='ACCEPTED'&&h0.second==='FAMILY_LOCK'&&h0.usefulDeliveries===0&&
    wait?.first==='HELD'&&wait.second==='ACCEPTED'&&wait.usefulDeliveries===1,'opportunityCost')
  const c=b.controls?.competingCasts
  need(c?.g0FirstEligible?.first==='RANGE'&&c.g0FirstEligible.second==='ACCEPTED'&&c.g0FirstEligible.designatedCancellations===1&&
    c.g20FirstEligible.first==='ACCEPTED'&&c.g20FirstEligible.second==='FAMILY_LOCK'&&c.g20FirstEligible.designatedCancellations===0&&
    c.g20Prioritize.first==='HELD'&&c.g20Prioritize.second==='ACCEPTED'&&c.g20Prioritize.designatedCancellations===1,'competingCast')
  const access=by(b.controls.accessTests,'name','accessControl')
  const guByCase:Record<string,number>={'R2-neutral':0,'R3-neutral':0,'R3-starT4':20,'R2-starT7':20,'R2-star-seal':20,'R4-stored19':19,'R10-owned-rank3':0}
  need(Object.entries(guByCase).every(([k,g])=>access.get(k)?.expected===g&&access.get(k)?.effective.guLevel===g),'realmSealOverrides')
  const all=by(b.controls.all15IsolatedRadiusProfiles,'guardianId','rankProfile')
  need(all.size===15&&d.c1.guardians.every((g:Row)=>{const row=all.get(g.guardianId),p=d.c1.nodes.find((n:Row)=>n.guardianId===g.guardianId&&n.nodeKey==='G20')
    return row&&p&&row.fromWU===p.operation.from&&row.toWU===p.operation.to&&near(row.radialGainWU,row.toWU-row.fromWU)&&row.outerCost===p.costOrTradeoff}),'rankProfile')
  const f=by(b.anchors,'floor','anchors')
  need(sameSet([...f.keys()],anchors),'anchors')
  const rows=[], seen=new Set()
  for (const floor of anchors) {
    const a=f.get(floor)!,e=d.c4.exams.find((r:Row)=>r.floor===floor),g=a.geometry
    const n=d.c1.nodes.find((r:Row)=>r.nodeKey==='G0'&&r.guardianId===a.guardianId)
    const u=d.c1.nodes.find((r:Row)=>r.nodeKey==='G20'&&r.guardianId===a.guardianId)
    need(!!e && !!n && !!u && a.questionId===e.questionId && u.unlockRealmIdx===4 && n.permanentMultiplierAdded===0 && u.permanentMultiplierAdded===0,'anchorJoin',floor)
    const w=d.c3.windows.find((r:Row)=>r.examId===e.questionId)
    need(g?.designAdmissionOnly===true && g.primitive===n.primitiveId && g.family===u.family && same(g.examWindowAbsolute,[e.timing.firstTellTick+w.openTick,e.timing.firstTellTick+w.closeTick]),'designWindow',floor)
    need(g.range0WU===n.maxRangeWorld && g.range20WU===u.maxRangeWorld && near(g.deltaWU,u.maxRangeWorld-n.maxRangeWorld) && g.rank20OuterConstraint===u.costOrTradeoff,'rangeContract',floor)
    need(near(g.fullDiskFootprintUpperRatio,(g.range20WU/g.range0WU)**2) && g.fullDiskFootprintUpperRatio>1,'footprint',floor)
    if (floor===65) {
      const sc=g.semanticControls
      need(a.guardianId==='chu_du'&&g.fixedSemanticFixture?.onExamRoot===false&&sc?.canonicalFirstTargetUID==='player'&&
        sc.uncoveredFirstLungeG0==='NOT_LETHAL_SELF_HIT'&&sc.uncoveredFirstLungeG20==='NOT_LETHAL_SELF_HIT'&&
        sc.canonicalFirstLungePaidByChu===0&&sc.noExamClearFromExtraSelfHit===true,'f65TargetRole')
    }
    const routes=e.routeIds.filter((id:string)=>{const r=d.c4.routes.find((x:Row)=>x.routeId===id);return r&&r.requiresGu===0&&r.requiredGuardians.length===0})
    need(routes.length>=2&&same(g.rawKeyIndependentNativeRoutes,routes),'remainingNativeRoute',floor)
    const paired=g.paired
    need(paired && ['both','g0Only','g20Only','neither'].every(k=>integer(paired[k])) && paired.both>0 && paired.g0Only===0 && paired.g20Only>0 && paired.neither>0 &&
      paired.both+paired.g0Only+paired.g20Only+paired.neither===g.trials,'pairedGrid',floor)
    const byRadius=g.byRadius as Row[]; const Ns=g.conditionGrid.length*g.sampleNativeContactTicks.length
    need(g.trials===byRadius.length*Ns && byRadius.every((r,i)=>integer(r.g0Accepted)&&integer(r.g20Accepted)&&r.g20Accepted>=r.g0Accepted&&r.g20Accepted<=Ns &&
      (r.distanceWU>g.range0WU ? r.g0Accepted===0 : r.g0Accepted===r.g20Accepted) && (r.distanceWU<=g.range20WU||r.g20Accepted===0) &&
      (i===0 || near(r.distanceWU-byRadius[i-1].distanceWU,g.unitGridWU))), 'radialLedger',floor)
    need(byRadius.reduce((s,r)=>s+r.g0Accepted,0)===paired.both+paired.g0Only && byRadius.reduce((s,r)=>s+r.g20Accepted,0)===paired.both+paired.g20Only,'radialLedger',floor)
    const edge=by(g.local,'label','edgeLabel')
    const edgeShape=(key:string,range:number,g0:boolean,g20:boolean)=>{const v=edge.get(key);return v&&near(v.distanceWU,range)&&v.g0.accepted===g0&&v.g20.accepted===g20}
    need(edgeShape('base edge',g.range0WU,true,true)&&edgeShape('outer start',g.range0WU+.0001,false,true)&&edgeShape('upgrade edge',g.range20WU,false,true)&&edgeShape('beyond',g.range20WU+.0001,false,false),'boundary',floor)
    const pp=checkPriceRealmTrial(a,e,n,u)
    rows.push({floor,question:e.questionId,guardian:a.guardianId,pairedDesignCases:g.trials,changedAdmission:paired.g20Only,...pp})
    seen.add(a.guardianId)
  }
  need(seen.size===anchors.length,'guardianProfiles')
  return {anchorCount:f.size,anchors:rows,scope:'Separate fixed-claim quotes, frozen native engine/practice observations and candidate tolerance grids. No natural distribution or implemented V15 rate.'}
}
function balanceMutations(bad:(id:string,code:string,fn:(v:Row)=>void)=>void) {
  const cases:[string,string,(v:Row)=>void][]=[
    ['treat economics fixture as an actual progression law','realmFixture',v=>{v.anchors[0].realmFixture.g20Equippable=true}],
    ['give G20 a permanent DPS bonus','fixedPrice',v=>{v.anchors[2].price.spread20*=1.02}],
    ['hide a changed baseline by swapping seed','pairedSeed',v=>{v.anchors[2].trial.arms[2].runs[0].seed=90}],
    ['declared victory contradicts the observed terminal','nativeSample',v=>{const q=v.anchors[4].trial.arms[0].runs[0];q.won=!q.won}],
    ['inflate the number of distinct real trajectories','endpointAccounting',v=>{v.anchors[4].trial.distinctEndpointTuplesPerArm[0]++}],
    ['skip protection for the target of the second actual cast','competingCast',v=>{v.controls.competingCasts.g20FirstEligible.second='ACCEPTED'}],
    ['assume star-seal override does not exist','realmSealOverrides',v=>{v.controls.accessTests.find((r:Row)=>r.name==='R2-star-seal').expected=0}],
    ['wipe the cost of using G20 on the wrong root','opportunityCost',v=>{v.controls.antiGreedy.g20Greedy.usefulDeliveries=1}],
    ['alter an unused guardian radius to hide best-strategy bias','rankProfile',v=>{v.controls.all15IsolatedRadiusProfiles[0].toWU+=1}],
    ['replace a real M4 frontier check by an old stage','frontierQuote',v=>{v.anchors[0].frontier.native0.reasons.push('OLD_STAGE')}],
    ['call hypothetical self-hit the first lunge on the player','f65TargetRole',v=>{v.anchors.find((r:Row)=>r.floor===65).geometry.fixedSemanticFixture.onExamRoot=true}],
    ['wrong Q at F300','anchorJoin',v=>{v.anchors.find((r:Row)=>r.floor===300).questionId='Q3'}],
    ['treat designed tolerance sweep as live gameplay','designWindow',v=>{v.anchors[0].geometry.designAdmissionOnly=false}],
    ['forge a larger G20 range','rangeContract',v=>{v.anchors[0].geometry.range20WU+=10}],
    ['claim unlimited coverage from a radius change','footprint',v=>{v.anchors[1].geometry.fullDiskFootprintUpperRatio=100}],
    ['delete a no-guardian route','remainingNativeRoute',v=>{v.anchors[0].geometry.rawKeyIndependentNativeRoutes.pop()}],
    ['attribute impossible accept to base card above base radius','radialLedger',v=>{const g=v.anchors[0].geometry;g.byRadius.find((r:Row)=>r.distanceWU>g.range0WU).g0Accepted=1}],
    ['turn beyond-range refusal into a successful use','boundary',v=>{v.anchors[0].geometry.local.find((r:Row)=>r.label==='beyond').g20.accepted=true}],
    ['pad total encounter count in design grid','pairedGrid',v=>{v.anchors[1].geometry.trials++}],
  ]
  for(const [id,code,fn] of cases)bad(id,code,fn)
  return cases.length
}

function checkPriceRealmTrial(a:Row,e:Row,n:Row,u:Row) {
  const f=a.realmFixture, p=a.price,t=a.trial,z=a.frontier
  const smooth=(v:number)=>{const t=Math.min(1,Math.max(0,v));return t*t*(3-2*t)}
  const L=2.5+2*smooth((e.domain-2)/3)+1.3*smooth((e.domain-6)/3)
  // At this deliberately fixed side ledger, unit H and k=1: every positive bucket is half-saturated.
  const s=Math.exp(-.1)*(1+.5*(L**.88-1))*(1+.5*(L**.12-1)), v=1+.5*(Math.sqrt(L)-1)
  need(f?.domain===e.domain&&f.slot===e.slot&&f.towerPeakWave===e.floor-1&&f.otherGuardianCount===0&&f.noExtraDaoOrSeal===true&&
    integer(f.playerRealm)&&f.playerRealm===[1,2,4,5,10][anchors.indexOf(e.floor)]&&typeof f.g20Equippable==='boolean'&& f.g20Equippable===(f.playerRealm>=4),'realmFixture',e.floor)
  need(p?.domain===e.domain&&p.HNormalized===1&&near(p.L,L)&&p.deadlineTicks===e.timing.deadlineTicks&&
    near(p.spread0,s)&&near(p.spread20,s)&&near(p.survival0,v)&&near(p.survival20,v)&&p.deltaPureDps===0&&p.deltaPureSurvival===0&&p.addedPermanentMultiplier===0,'fixedPrice',e.floor)
  const arms=t?.arms
  need(Array.isArray(arms)&&same(arms.map((r:Row)=>r.arm),['naked','sameRankG0','ownedG20'])&&same(arms.map((r:Row)=>[r.ownedRank,r.ownedGu]),[[0,0],[4,0],[4,20]])&&
    arms[1].effectiveRank===arms[2].effectiveRank&&arms[2].g20Equippable===f.g20Equippable&&arms[2].g20Equippable===(arms[2].effectiveGu>=20&&arms[2].effectiveRank>=4),'pairArms',e.floor)
  need([z?.native0,z?.rank4Gu0,z?.rank4Gu20].every((q,i)=>q?.price?.domain===e.domain && near(q.price.targetDps,arms[i].quoteTargetDps) && q.price.targetDps>0 && near(q.price.targetEhp,arms[i].quoteTargetEhp)&&q.price.targetEhp>0 &&
    Array.isArray(q.reasons)&&!q.reasons.includes('OLD_STAGE')),'frontierQuote',e.floor)
  const rs = arms.map((r:Row)=>r.runs)
  need(rs.every((rr:Row[])=>Array.isArray(rr)&&same(rr.map(s=>s.seed),[17,42,73])),'pairedSeed',e.floor)
  for(let i=0;i<3;i++){
    const sample=rs.map((rr:Row[])=>rr[i]),h=sample[0].inputTapeHash
    need(str(h)&&sample.every((r:Row)=>r.inputTapeHash===h&&integer(r.ticks,1)&&r.ticks<=p.deadlineTicks&&
      ['won','slain','timeout'].includes(r.reason)&&typeof r.won==='boolean'&&r.won===(r.reason==='won')&&integer(r.observationCount,1)),'nativeSample',e.floor)
  }
  if(!f.g20Equippable)need(same(rs[1],rs[2])&&near(arms[1].memberAttack,arms[2].memberAttack),'sealedArms',e.floor)
  const multi=rs.map((runs:Row[])=>new Set(runs.map(r=>JSON.stringify([r.reason,r.ticks,r.hp,r.enemyHp,r.casts,r.interrupts]))).size)
  need(same(t.distinctEndpointTuplesPerArm,multi)&&t.g20WonOnly===rs[2].filter((r:Row,i:number)=>r.won&&!rs[1][i].won).length&&
    t.g0WonOnly===rs[1].filter((r:Row,i:number)=>r.won&&!rs[2][i].won).length,'endpointAccounting',e.floor)
  return {nativePracticeRuns:9,distinctNativeEndpointsPerArm:multi,fixtureG20Equippable:f.g20Equippable}
}
