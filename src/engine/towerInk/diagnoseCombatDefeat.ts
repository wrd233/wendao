import { DIAGNOSIS as spec } from '../../data/v15Combat/diagnosis.raw'
import type { Form, Question } from '../../data/v15Combat'
import type { CombatInvestmentQuote, CombatQuotePoint } from '../combatBudget/quote'
import type { Observation, ObservationContext } from './observation'

// Frozen producer of the native casts and director projections, independent of
// the consumer commit. The original Wave 1 producer has no exam capability.
export const EXAM_PRODUCER = Object.freeze({
  sourceSHA: '67d18fd0d7d9a688f4bb3e7fdd815cdae3614861',
  srcTree: '628975077055244a67250ea3559e7583d41a5c09',
  rulesVersion: 'V15.I',
})
export interface DiagnosisQuote extends Pick<ObservationContext,'attemptID'|'setupFingerprint'|'sourceSHA'> {
  floor: number
  value: CombatInvestmentQuote
}
export interface DiagnosisOptions {
  context?: ObservationContext
  examId?: Question
  form?: Form
  practiceReady?: boolean
  legalRouteIds?: readonly string[]
}
type Rule = typeof spec.rules[number]
type Flag = Rule['predicate']
type Route = typeof spec.routes[number]
type Evidence = Pick<Observation,'tick'|'phaseID'|'rootEventID'|'castUID'|'partUID'|'sourceUID'|
  'targetUID'|'type'|'before'|'after'|'unit'>
type Action = {kind:'none'} | {kind:'reviewReplay',text:string}
  | {kind:'offerSameEnemyComparison',text:string,seed:number,floor:number}
  | {kind:'offerSameEnemyPractice',routeId:Route['id'],text:string,seed:number,floor:number,
     roster:{form:Form,guardians:readonly []}}
export interface CombatDiagnosis {
  id: Rule['id']
  diagnosisKey: typeof spec.floorTable[number]['diagnosisKey'] | null
  params: Record<string,string|number>
  text:string
  action:Action
  quoteReason:string|null
  evidence:Evidence[]
}
const finite=(v:unknown):v is number=>typeof v==='number' && Number.isFinite(v)
const int=(v:unknown):v is number=>finite(v) && Number.isSafeInteger(v) && v>=0
const str=(v:unknown):v is string=>typeof v==='string' && v.trim()!==''
const record=(v:unknown)=>v!==null&&typeof v==='object'&&!Array.isArray(v)
const cmp=(a:string,b:string)=>a<b?-1:a>b?1:0
const allKeys=[...spec.contextKeys,...spec.rowKeys]
const rowKey=(x:Observation)=>JSON.stringify(spec.rowKeys.map(k=>x[k]))
const pick=(list:Observation[])=>list.slice().sort((a,b)=>b.tick-a.tick||cmp(rowKey(a),rowKey(b)))[0]
function proof(x:Observation):Evidence {
  const {tick,phaseID,rootEventID,castUID,partUID,sourceUID,targetUID,type,before,after,unit}=x
  return {tick,phaseID,rootEventID,castUID,partUID,sourceUID,targetUID,type,before,after,unit}
}
function inAttempt(root:string,attemptID:string) {
  try {
    const tuple:unknown=JSON.parse(root)
    return Array.isArray(tuple)&&tuple.length===2&&tuple[0]===attemptID&&str(tuple[1])
  } catch { return false }
}
function validPoint(pt:CombatQuotePoint) {
  return record(pt)&&[pt.domain,pt.mainLevel,pt.fullCreditLevel,pt.excessLevel,pt.baseDps,
    pt.targetDps,pt.targetEhp,pt.spread,pt.spreadLimit].every(finite)
}
function validRow(x:Observation,c:ObservationContext,floor:number) {
  return record(x)&&allKeys.every(k=>Object.hasOwn(x,k))&&spec.contextKeys.every(k=>x[k]===c[k])
    &&int(x.tick)&&str(x.phaseID)&&x.phaseID.split('/')[0]===String(floor)
    &&(x.origin==='native'||x.origin==='derived')&&typeof x.rootEventID==='string'&&typeof x.sourceUID==='string'
    &&[x.before,x.after].every(n=>n===null||finite(n))
    &&[x.parentID,x.targetUID,x.partUID,x.castUID,x.causeID,x.rejection].every(v=>v===null||typeof v==='string')
    &&typeof x.terminal==='boolean'&&typeof x.accepted==='boolean'&&str(x.family)&&str(x.type)&&str(x.unit)
    &&(x.accepted?x.rejection===null:str(x.rejection))
}
function render(key:string,v:number|string) {
  if(typeof v!=='number'||(key!=='beforeHp'&&key!=='afterHp'))return String(v)
  if(v>0&&v<.01)return '不足0.01'
  const rounded=Number(v.toFixed(2))
  return rounded===v?String(v):'约'+rounded
}

/** Consume one immutable engine stream. A caller with a launch snapshot can
 * supply it separately. Omitted availability never implies a legal practice. */
export function diagnoseCombatDefeat(observations:readonly Observation[],floor:number,
  quote?:DiagnosisQuote,options:DiagnosisOptions={}):CombatDiagnosis {
  const c=options.context??observations?.[0]
  const level=spec.floorTable.find(f=>f.floor===floor)
  const enabled=new Set<Flag>(['always'])
  const values:Record<string,number|string>={}
  const evidence:Evidence[]=[]
  let quoteReason:string|null=null
  function select(flag:Flag):CombatDiagnosis {
    enabled.add(flag)
    const r=spec.rules.find(r=>(!r.examId||r.examId===level?.examId)&&enabled.has(r.predicate))!
    const params=Object.fromEntries(r.params.map(k=>[k,values[k]]))
    const text=r.template.replace(/\{(\w+)\}/g,(_,key)=>render(key,params[key]))
    let action:Action={kind:'reviewReplay',text:'重看同一局的预告与结算，不改配装。'}
    const {form,practiceReady,legalRouteIds}=options
    if(r.practiceAction==='none') action={kind:'none'}
    else if(practiceReady===true && level) {
      if(r.practiceAction==='compare') action={kind:'offerSameEnemyComparison',text:spec.compareAction,seed:c.seed,floor}
      if(r.practiceAction==='native'&&form&&Array.isArray(legalRouteIds)) {
        const route=spec.routes.find(t=>t.examId===level.examId&&level.nativeRouteIds.some(id=>id===t.id)
          &&t.forms.some(f=>f===form)&&legalRouteIds.includes(t.id))
        if(route) action={kind:'offerSameEnemyPractice',routeId:route.id,text:route.practiceText,
          seed:c.seed,floor,roster:{form,guardians:[]}}
      }
    }
    return {id:r.id,diagnosisKey:r.practiceAction==='none'?null:level?.diagnosisKey??null,
      params,text,action,quoteReason,evidence}
  }
  if(!record(c)||!spec.contextKeys.every(k=>k==='seed'?int(c.seed)&&c.seed<=0xffffffff:str(c[k])&&c[k]!=='unknown')
    ||!['tower','practice','daily_raid','true_kill'].includes(c.encounterMode))return select('invalid')
  if(c.encounterMode==='daily_raid'||c.encounterMode==='true_kill')return select('world')
  if(!int(floor)||!Array.isArray(observations)||level&&options.examId!==undefined&&level.examId!==options.examId)
    return select('invalid')
  const director=c.sourceSHA===EXAM_PRODUCER.sourceSHA&&c.srcTree===EXAM_PRODUCER.srcTree&&c.rulesVersion===EXAM_PRODUCER.rulesVersion
  if(!director&&!spec.sourceProfiles.some(s=>s.sourceSHA===c.sourceSHA&&s.srcTree===c.srcTree))return select('invalid')
  const unique=new Map<string,Observation>()
  for(const x of observations) {
    if(!validRow(x,c,floor))return select('invalid')
    unique.set(rowKey(x),x)
  }
  const rows=[...unique.values()]
  const terminals=rows.filter(x=>x.family==='encounter'&&x.terminal)
  if(!terminals.length)return select('notLoss')
  const end=terminals[0]
  if(terminals.length!==1||end.sourceUID!=='arena'||end.origin!=='derived'||!end.accepted||end.unit!=='hp'||
    end.before!==null||!finite(end.after)||end.after<0||(end.type==='lose'&&end.after>0)||
    (end.type==='timeout'&&end.after<=0)||end.targetUID!==null||end.partUID!==null||end.castUID!==null||
    !['win','lose','timeout'].includes(end.type)||rows.some(x=>x.tick>end.tick&&x.type!=='ticket'))return select('invalid')
  if(end.type==='win')return select('notLoss')
  if(!level)return select('unsupportedFloor')

  const natives=rows.filter(x=>x.origin==='native'&&x.accepted&&!x.terminal&&x.parentID===null&&x.causeID===null&&
    str(x.sourceUID)&&inAttempt(x.rootEventID,c.attemptID)&&['attack','hit','cast','projectile'].includes(x.family))
  const groups=new Set<string>()
  const roots=new Map<string,Observation[]>()
  for(const x of natives) {
    const list=roots.get(x.rootEventID)??[]
    list.push(x)
    roots.set(x.rootEventID,list)
    if(x.family!=='hit'&&x.family!=='attack')continue
    const key=JSON.stringify([x.rootEventID,x.family,x.type,x.sourceUID,x.targetUID,x.phaseID,x.partUID,x.castUID,x.tick])
    if(groups.has(key)||x.unit==='hp'&&(!finite(x.before)||!finite(x.after)||x.after<0||x.before<=x.after))return select('conflict')
    groups.add(key)
  }
  const anchors=(x:Observation)=>(roots.get(x.rootEventID)??[]).filter(n=>n.phaseID===x.phaseID&&n.tick<=x.tick)
  const linked=(x:Observation)=>x.origin==='derived'&&x.parentID===x.rootEventID&&x.causeID===x.rootEventID&&anchors(x).length>0
  values.endTick=end.tick
  values.elapsedSeconds=Number((end.tick/120).toFixed(2))
  evidence.push(proof(end))

  const profile=spec.evidenceProfiles.find(p=>p.examId===level.examId)!
  const k=spec.metrics,prefix=k.typePrefix+level.examId+'.'
  const audit=rows.filter(x=>x.family===k.family)
  if(!director&&audit.length)return select('conflict')
  const finals=audit.filter(x=>x.type.startsWith(k.typePrefix))
  const allowed:string[]=[k.coverage,...profile.alternatives.map(a=>a.metric)]
  const facts=new Map<string,Observation & {after:number}>()
  for(const x of finals) {
    const m=x.type.slice(prefix.length)
    if(!x.type.startsWith(prefix)||!allowed.includes(m)||!linked(x)||x.sourceUID!==k.sourceUID||x.terminal||!x.accepted||
      x.before!==null||!int(x.after)||x.unit!=='count'||x.tick!==end.tick||x.phaseID!==end.phaseID||
      x.targetUID!==null||x.partUID!==null||x.castUID!==null||facts.has(m)||x.rootEventID!==finals[0].rootEventID)
      return select('conflict')
    facts.set(m,{...x,after:x.after})
  }
  if(allowed.every(m=>facts.has(m))&&facts.get(k.coverage)!.after>=profile.requiredOpportunities) {
    const passed=profile.alternatives.find(a=>facts.get(a.metric)!.after>=a.atLeast)
    const which=passed??profile.alternatives[0]
    values.got=facts.get(which.metric)!.after
    values.need=which.atLeast
    if(profile.alternatives[1])values.other=facts.get(profile.alternatives[1].metric)!.after
    evidence.push(...allowed.map(m=>proof(facts.get(m)!)))
    if(!passed&&level.examId==='Q6') {
      const snapshots=audit.filter(x=>x.type===k.partSnapshot)
      const valid=snapshots.filter(x=>x.sourceUID===k.sourceUID&&linked(x)&&x.accepted&&!x.terminal&&str(x.castUID)
        &&str(x.partUID)&&str(x.targetUID)&&x.unit==='hpOfMax'&&finite(x.before)&&x.before>0&&finite(x.after)
        &&x.after>=0&&x.after<=x.before&&anchors(x).some(n=>n.family==='cast'&&n.castUID===x.castUID&&
          n.partUID===x.partUID&&n.targetUID===x.targetUID))
      const last=valid.reduce((max,x)=>Math.max(max,x.tick),-1)
      const latest=valid.filter(x=>x.tick===last)
      if(valid.length===snapshots.length&&latest.length===1&&latest[0].after!>0) {
        const x=latest[0],percent=x.after!/x.before!*100
        values.hpPercent=percent===100?'100%':percent<1?'不足1%':Number.isInteger(percent)?percent+'%':
          '约'+Math.min(99,Math.max(1,Math.round(percent)))+'%'
        evidence.push(proof(x))
        return select('failedAndPart')
      }
    }
    return select(passed?'passed':'failed')
  }
  const rejects=rows.filter(x=>x.type==='ticket'&&!x.terminal&&!x.accepted&&x.rejection==='OUTSIDE_WINDOW'&&
    x.unit==='uses'&&int(x.before)&&x.before===x.after&&linked(x)&&x.tick<=end.tick)
  if(rejects.length) {
    const ids=[...new Set(rejects.map(x=>x.rootEventID))].sort(cmp)
    values.rejectRoots=ids.length
    evidence.push(...ids.map(id=>proof(pick(rejects.filter(x=>x.rootEventID===id)))))
    return select('windowReject')
  }
  const hits=natives.filter(x=>x.family==='hit'&&x.targetUID==='player'&&/^enemy\/[0-9]+$/.test(x.sourceUID)&&x.unit==='hp')
  if(hits.length) {
    const h=pick(hits)
    evidence.push(proof(h))
    values.beforeHp=h.before!
    values.afterHp=h.after!
    return select('directHit')
  }
  if(quote&&record(quote)&&quote.floor===floor&&quote.attemptID===c.attemptID&&quote.sourceSHA===c.sourceSHA&&
    quote.setupFingerprint===c.setupFingerprint&&record(quote.value)) {
    const v=quote.value
    if(v.available===false&&spec.quotePolicy.unavailable.some(r=>r===v.reason)) {
      quoteReason=v.reason
      return select('quoteUnavailable')
    }
    if(v.available===true&&Array.isArray(v.reasons)&&v.reasons.length&&
      v.reasons.every(z=>spec.quotePolicy.availableReasons.some(r=>r===z))&&finite(v.targetDpsGain)&&
      finite(v.targetEhpGain)&&validPoint(v.before)&&validPoint(v.after)) {
      quoteReason=[...new Set(v.reasons)].sort(cmp).join('|')
      if(v.reasons.includes('NO_MAIN'))return select('quoteNoMain')
      if(v.reasons.includes('BARRIER'))return select('quoteBarrier')
      return select('quoteContext')
    }
  }
  return select('always')
}
