// Node 24; design-data verifier. No production imports, package installs, writes or network.
// Default checks the committed report as well. --json emits the reproducible report to stdout.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'

type Row = Record<string, any>
type Inputs = { c1: Row; c2: Row; c3: Row; c4: Row; c5: Row }
const repo = fileURLToPath(new URL('../../../', import.meta.url))
const dir = 'docs/design/v15-combat/'
const paths = {
  c1: 'c1-guardians-105-nodes.json', c2: 'c2-weapon-kit-synergies.json',
  c3: 'c3-interactive-windows.json', c4: 'c4-48-exams-and-fixes.json', c5: 'c5-audiovisual-lexicon.json',
} as const
const inputSHAs: Record<string,string> = {}, sourceSHAs: Record<string,string> = {}
const sha = (s: string | Buffer) => createHash('sha256').update(s).digest('hex')
const read = (p: string) => readFileSync(resolve(repo, p), 'utf8')
function source(path: string) { const raw = read(path); sourceSHAs[path] = sha(raw); return raw }
function inputs(): Inputs {
  return Object.fromEntries(Object.entries(paths).map(([k,p]) => {
    const raw = read(dir + p); inputSHAs[p] = sha(raw); return [k, JSON.parse(raw)]
  })) as Inputs
}
class GateError extends Error {
  code: string
  constructor(code: string, detail: unknown) { super(code + ': ' + String(detail)); this.code = code }
}
function check(yes: unknown, code: string, detail: unknown = ''): asserts yes { if (!yes) throw new GateError(code, detail) }
const eq = (a: unknown,b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const sorted = (s: Iterable<string>) => [...s].sort()
const exact = (a: string[], b: Iterable<string>) => Array.isArray(a) && eq(sorted(a), sorted(b))
const str = (s: unknown): s is string => typeof s === 'string' && s.trim().length > 0
const obj = (v: unknown): v is Row => !!v && typeof v === 'object' && !Array.isArray(v)
const int = (x: any, min=0, max=Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(x) && x >= min && x <= max
const content = (x: unknown) => str(x) || (obj(x) && Object.keys(x).length > 0)
function table(list: Row[], key: string, label: string) {
  check(Array.isArray(list) && list.length, label + '.rows')
  const out = new Map<string, Row>()
  for (const item of list) {
    check(obj(item) && str(item[key]) && !out.has(item[key]), label + '.unique', item?.[key])
    out.set(item[key], item)
  }
  return out
}
function section(s: string, begin: string, end: string) {
  const i = s.indexOf(begin), j = s.indexOf(end, i+begin.length)
  check(i >= 0 && j > i, 'source.anchor', begin); return s.slice(i,j)
}
const gsrc = source('src/data/starGuardians.ts'), bsrc = source('src/data/towerBestiary.ts')
const esrc = source('src/data/towerEcology.ts'), msrc = source('src/engine/towerInk/moves.ts')
const fsrc = source('src/engine/towerInk/chainPush.ts'), cueSrc = source('src/audio/inkSynth.ts')
const enSrc = source('src/engine/combat/CombatEngine.ts')
const numerical = source('docs/contracts/V15_NUMERICAL_COMBAT_CONTRACT.md')
const guardianSec = section(gsrc, 'export const STAR_GUARDIANS:', '] as const')
const guardians = new Map([...guardianSec.matchAll(/^\s+id: '([a-z_]+)',[\s\S]*?^\s+rarity: '(elite|venerable)'/gm)].map(m=>[m[1],m[2]]))
const beasts = [...section(bsrc,'export const TOWER_BEASTS =','} as const').matchAll(/^  (\w+): \{/gm)].map(m=>m[1])
const archetypes = [...section(esrc,'export const ENEMY_ARCHETYPES:', 'export interface TowerBoss').matchAll(/^    id: '(\w+)'/gm)].map(m=>m[1])
const bosses = new Map([...section(esrc,'export const TOWER_BOSS_SPECS:', 'export const TOWER_BOSS_MAP:').matchAll(/\{ id: '(\w+)', name: '([^']+)'/g)].map(m=>[m[1],m[2]]))
const formNames = new Map([...section(fsrc, 's.config.form = ({','} as const)').matchAll(/(\w+): '([^']+)'/g)].map(m=>[m[1],m[2]]))
const forms = [...formNames.keys()]
const fusion = source('src/engine/towerFusion.ts')
const combatForms = new Map([...section(fusion,'export const inkForms =','} as const;').matchAll(/(?:\[K_(\w+)\]|(\w+)): '(\w+)'/g)].map(m=>[m[1]??m[2],m[3]]))
const actualDrawCaps=Object.fromEntries([...section(source('src/components/towerInk/clock.ts'),'export const DRAW_CAPS =','} as const').matchAll(/(\w+): (\d+)/g)].map(m=>[m[1],Number(m[2])]))
const sourceHalf=Object.fromEntries([...source('src/engine/towerInk/geometry.ts').matchAll(/export const ((?:CLASSIC|WIDE)_HALF_[XY]) = ([\d.]+)/g)].map(m=>[m[1],Number(m[2])]))
const sourceMoves=new Map<string,{name:string;parts:{beat:number;kind:string}[]}>()
for (const m of section(msrc,'export const BATTLE_MOVES =','} as const').matchAll(/^  (.+): \{\n    甲: move\((.*)\),\n    乙: move\((.*)\),/gm)) {
  for (const [stance,row] of [['A',m[2]],['B',m[3]]]) {
    const name=row.match(/^'([^']+)'/)![1]
    const parts=[...row.matchAll(/\[(\d+), '([^']+)'/g)].map(v=>({beat:Number(v[1]),kind:v[2]}))
    sourceMoves.set(m[1]+'/'+stance,{name,parts})
  }
}
const moveTable = new Map<string, Record<string, string[]>>()
for (const m of section(msrc,'export const BATTLE_MOVES =','} as const').matchAll(/^  (.+): \{\n    甲: move\((.*)\),\n    乙: move\((.*)\),/gm)) {
  const parts = (s: string) => [...s.matchAll(/\[\d+, '([^\']+)'/g)].map(v=>v[1])
  moveTable.set(m[1], { A: parts(m[2]), B: parts(m[3]) })
}
const qs = Array.from({length:8},(_,i)=>'Q'+(i+1))
const ks = Array.from({length:6},(_,i)=>'K'+(i+1))
const kpair = [
  ['wu_yong','feng_jiuge'],['dongfang_changfan','zi_shan'],['bo_qing','hei_loulan'],
  ['chu_du','chen_yi'],['bai_ningbing','lu_weiyin'],['qihai_laozu','long_gong'],
]
const schedule = [...section(numerical,'### 4.2','## 5.').matchAll(/F(\d+) · (Q\d)([^|]*)/g)].map(m=>({
  floor:Number(m[1]),questionId:m[2],bossName:[...bosses.values()].find(n=>m[3].includes(n)) ?? null,
}))
const native = ['nativeAttack','nativeHitTaken','nativeCast','nativeProjectile']
const nodeKeys = ['G0','G10','G20','G30','A3','A9','E30','E60']
check(guardians.size===15 && beasts.length===6 && archetypes.length===10 && bosses.size===15 &&
  forms.length===5 && moveTable.size===5 && schedule.length===48, 'source.census',
  [guardians.size,beasts.length,archetypes.length,bosses.size,forms.length,moveTable.size,schedule.length])
type Edge = [string,string]
function proveDAG(edges: Edge[]) {
  const graph = new Map<string,Set<string>>()
  for (const [a,b] of edges) {
    if (!graph.has(a)) graph.set(a, new Set())
    graph.get(a)!.add(b); if (!graph.has(b)) graph.set(b,new Set())
  }
  const open = new Set<string>(), done = new Set<string>()
  function visit(x: string) {
    check(!open.has(x),'graph.cycle',x); if (done.has(x)) return
    open.add(x); for (const y of graph.get(x)!) visit(y)
    open.delete(x); done.add(x)
  }
  for (const x of graph.keys()) visit(x)
  for (const x of native) check(![...graph.values()].some(ys=>ys.has(x)), 'graph.newRoot',x)
  return { vertices:graph.size, uniqueEdges:[...graph.values()].reduce((sum,s)=>sum+s.size,0), acyclic:true }
}
function validateGuardians(c1: Row, edges: Edge[]) {
  const nodes: Row[] = c1.nodes, proofs = table(c1.zeroGuCases,'caseId','c1.proof')
  check(nodes.length===120 && proofs.size===15, 'c1.census')
  const locks = new Map<string,number>()
  const listed = table(c1.guardians,'guardianId','c1.guardian')
  check(exact([...listed.keys()],guardians.keys()),'c1.idSet')
  for (const [id,rarity] of guardians) {
    const grouped = nodes.filter(n=>n.guardianId===id), g0 = grouped.find(n=>n.nodeKey==='G0')
    check(exact(grouped.map(n=>n.nodeKey),nodeKeys) && g0,'c1.keys',id)
    const proof=proofs.get('g0.'+id), expected=proof?.expected, setup=proof?.setup
    const gd=listed.get(id)!
    check(gd.rarity===rarity && str(gd.zeroCardAlternative) && str(gd.action) && gd.primitiveId===g0.primitiveId, 'c1.baseDescriptor',id)
    check(proof?.guardianId===id && qs.includes(proof.questionId) && setup?.ownedRank===(rarity==='elite'?0:2) &&
      setup.guLevel===0 && setup.apertureCount===0 && setup.engraveLevel===0 && setup.profile==='G0' && setup.otherVenerables===0 &&
      setup.sourceOrigin==='native' && setup.rootKind===g0.rootTrigger && str(setup.rootEventID) && expected?.type===g0.observationType &&
      expected.accepted===true && expected.uniqueRootDebits===1 && expected.producesRoot===false && expected.incrementalEnergyFromDerived===0 &&
      Number.isFinite(expected.before) && Number.isFinite(expected.after) && expected.before!==expected.after &&
      str(expected.metric) && str(expected.unit) && proof.negativeControl?.expectedEffectCount===0 && str(proof.negativeControl.change) &&
      proof.sameTickReplay?.accepted===false && proof.sameTickReplay.newRootDebits===0 && proof.sameTickReplay.rejection==='ROOT_USED',
      'c1.proofVector',id)
    for (const n of grouped) {
      check(n.rarity === rarity && n.unlockRealmIdx===({G0:rarity==='elite'?0:2,G10:4,G20:4,G30:4,A3:6,A9:6,E30:7,E60:7} as Row)[n.nodeKey], 'c1.unlock',id+'/'+n.nodeKey)
      for (const k of ['primitiveId','family','rootTrigger','costOrTradeoff','observationType','zeroGuUsableProof'])
        check(str(n[k]), 'c1.'+k,id+'/'+n.nodeKey)
      for (const k of ['cooldownTicks','windowTicks','hardLockTicks','maxTargets','maxChargesPerBattle'])
        check(int(n[k],1), 'c1.'+k,id+'/'+n.nodeKey)
      check(n.producesRoot===false && n.energyRefund===0 && n.permanentMultiplierAdded===0, 'c1.conservation',id)
      check(native.includes(n.rootTrigger), 'c1.rootKind',n.rootTrigger)
      check(n.primitiveId===g0.primitiveId && n.family===g0.family && n.rootTrigger===g0.rootTrigger &&
        n.zeroGuUsableProof===g0.zeroGuUsableProof && n.zeroGuUsableProof==='g0.'+id && proofs.has(n.zeroGuUsableProof), 'c1.baseMechanism',id)
      check(Array.isArray(n.rejectionCodes) && ['ROOT_USED','FAMILY_LOCKED','WINDOW_CLOSED','NO_TARGET','DERIVED'].every(code=>n.rejectionCodes.includes(code)), 'c1.rejects',id)
      check(!locks.has(n.family) || locks.get(n.family)===n.hardLockTicks,'c1.familyLock',n.family)
      const f=c1.familyLimits[n.family]
      check(obj(f) && f.hardLockTicks===n.hardLockTicks && int(f.targetRecoveryTicks,1) && int(f.maxChargesPerBattle,1) &&
        n.maxChargesPerBattle<=f.maxChargesPerBattle && n.terminal===true &&
        n.role===(n.nodeKey==='G0'?'core-at-base':n.nodeKey==='G20'?'former-core-slot-now-optional':'remaining-growth-profile'),
        'c1.sharedLimits',id+'/'+n.nodeKey)
      check(n.cooldownTicks>=n.hardLockTicks && Number.isFinite(n.maxRangeWorld) && n.maxRangeWorld>0 &&
        Math.abs(n.rangeLogicalPxAtZoom1-40*n.maxRangeWorld)<1e-8,'c1.unitsAndLock',id+'/'+n.nodeKey)
      if (n.nodeKey!=='G0') {
        const op=n.operation
        check(obj(op) && Object.hasOwn(gd.defaultProfile,op.parameter) && eq(gd.defaultProfile[op.parameter],op.from) &&
          !eq(op.from,op.to) && n.maxTargets<=g0.maxTargets && n.maxChargesPerBattle<=g0.maxChargesPerBattle,
          'c1.profile',id+'/'+n.nodeKey)
      }
      locks.set(n.family,n.hardLockTicks)
      edges.push([n.rootTrigger,n.family],[n.family,n.observationType])
    }
  }
  return { guardians:guardians.size, elites:[...guardians.values()].filter(x=>x==='elite').length,
    baseProofs:proofs.size, upgrades:nodes.length-proofs.size, familyLocks:Object.fromEntries([...locks].sort()) }
}
function validateSynergies(c2: Row, edges: Edge[]) {
  const f = table(c2.forms,'weaponFormId','c2.forms'), k = table(c2.kits,'kitId','c2.kits')
  check(exact([...f.keys()],forms) && exact([...k.keys()],ks),'c2.catalog')
  check(c2.ticketPolicy.oneRootOneOwner===true && c2.ticketPolicy.hardLockTicks===360 && c2.ticketPolicy.capPerWave===2 &&
    c2.ticketPolicy.capPerBattle===4 && ['zeroEnergy','zeroPersistentWrites','noPermanentMultiplier','noExtraNativeAttacks'].every(k=>c2.ticketPolicy[k]===true),'c2.globalCaps')
  for (const form of f.values()) {
    check(form.combatFormId===combatForms.get(form.weaponFormId), 'c2.fusionId',form.weaponFormId)
    for (const [stance,ch] of [['A','甲'],['B','乙']]) {
      const m=sourceMoves.get(form.moveTableKey+'/'+stance), row=form.styles[stance]
      check(m && row.arenaStance===ch && row.name===m.name && eq(row.parts,m.parts),'c2.nativeStyles',form.weaponFormId+'/'+stance)
    }
  }
  for (const [i,kid] of ks.entries()) check(exact(k.get(kid)!.guardianIds,kpair[i]),'c2.kitPair',kid)
  const cells = table(c2.synergies,'synergyId','c2.cells')
  const occupied = new Set<string>(), classes = new Map<string,number>()
  for (const s of cells.values()) {
    const form = f.get(s.weaponFormId), key = s.weaponFormId+'/'+s.kitId
    check(form && k.has(s.kitId) && !occupied.has(key),'c2.product',key); occupied.add(key)
    check(form.arenaForm===formNames.get(s.weaponFormId) && moveTable.has(form.moveTableKey),'c2.moveSource',s.weaponFormId)
    check(['core','neutral','negative'].includes(s.classification),'c2.class',key)
    classes.set(s.classification,(classes.get(s.classification)??0)+1)
    for (const stance of ['A','B']) {
      const parts=s.allowedPartsByStance?.[stance], real=moveTable.get(form.moveTableKey)![stance]
      check(Array.isArray(parts) && parts.every((part:string)=>real.includes(part)),'c2.realPart',key+'/'+stance)
    }
    check(s.allowedPartsByStance.A.length + s.allowedPartsByStance.B.length>0,'c2.noParts',key)
    for (const key2 of ['damageOrEffectFormula','tradeoffOrFailCase','observationType','output']) check(str(s[key2]), 'c2.'+key2,key)
    check(s.triggerRootFamily==='nativeAttack' && s.consumeTicketFamily==='synergy' && s.gateId===s.kitId,'c2.ticket',key)
    check(s.hardLockTicks===360 && int(s.windowTicks,1) && int(s.maxProcsPerWave,1,2) && int(s.maxProcsPerBattle,1,4) &&
      s.maxProcsPerBattle>=s.maxProcsPerWave && int(s.maxTargets,1,3), 'c2.limits',key)
    check(s.generatesRoot===false && s.energyRefund===0 && s.permanentMultiplierAdded===0 && s.outputOrigin==='derived' && s.terminal===true,'c2.conservation',key)
    edges.push([s.triggerRootFamily,s.consumeTicketFamily],[s.consumeTicketFamily,s.output])
    check(s.output===s.observationType && obj(s.operation),'c2.output',key)
    const op=s.operation
    check(op.budgetSource==='oneLandedNativeContact' && Array.isArray(op.shareBps) && op.shareBps.length>=1 &&
      op.shareBps.length===op.maxScheduledPackets && op.delayTicks.length===op.shareBps.length &&
      op.shareBps.every((x:number)=>int(x,1,10000)) && op.delayTicks.every((x:number)=>int(x)) && int(op.keepAtDonorBps,0,10000) &&
      op.keepAtDonorBps+op.shareBps.reduce((a:number,b:number)=>a+b,0)===10000,'c2.packetBudget',key)
  }
  check(occupied.size===30 && classes.size===3,'c2.coverage')
  return { cells:occupied.size, classificationCounts:Object.fromEntries([...classes].sort()) }
}
function validateWindows(c3: Row) {
  const l=c3.ledger
  check(l?.maxAcceptedPerRoot===1 && l.createsRoot===false && l.energyRefund===0 && l.permanentMultiplierAdded===0 && l.refundOnWaveChange===false,'c3.ticketInvariant')
  const w=table(c3.windows,'examId','c3.windows')
  check(exact([...w.keys()],qs),'c3.census')
  for (const [qid,v] of w) {
    check(v.windowId==='WIN_'+qid && int(v.windowTicks,72,144) && int(v.telegraphTicks,48,96) &&
      v.openTick===v.telegraphTicks && v.closeTick===v.openTick+v.windowTicks, 'c3.interval',qid)
    check(obj(v.auto) && obj(v.manual) && content(v.auto.passPredicate) && content(v.manual.predicate), 'c3.route',qid)
    const m=v.manual, a=v.auto
    check(int(m.exampleContactTick,v.openTick,v.closeTick-1) && int(m.followthroughTicks) &&
      int(a.referenceMilestoneTick) && int(m.referenceMilestoneTick) && int(m.referenceSavedTicks) &&
      m.referenceMilestoneTick===m.exampleContactTick+m.followthroughTicks && m.referenceSavedTicks===a.referenceMilestoneTick-m.referenceMilestoneTick &&
      m.savedTicksMin===a.referenceMilestoneTick-(v.closeTick-1)-m.followthroughTicks && m.savedTicksMax===a.referenceMilestoneTick-v.openTick-m.followthroughTicks &&
      int(m.savedTicksMax,m.savedTicksMin) && m.referenceSavedTicks>=m.savedTicksMin && m.referenceSavedTicks<=m.savedTicksMax,
      'c3.manualBudget',qid)
  }
  check(eq(c3.input?.mobile?.viewportCssPx,[390,844]) && Array.isArray(c3.input?.mobile?.targetCssPx) &&
    c3.input.mobile.targetCssPx.length===2 && c3.input.mobile.targetCssPx.every((p:number)=>int(p,44)),
    'c3.mobileCss')
  check(eq(c3.coordinates?.landscapeDesignPx,[800,480]) && eq(c3.coordinates?.wideHalfWorld,[sourceHalf.WIDE_HALF_X,sourceHalf.WIDE_HALF_Y]) &&
    eq(c3.coordinates?.classicHalfWorld,[sourceHalf.CLASSIC_HALF_X,sourceHalf.CLASSIC_HALF_Y]), 'c3.worldVsCSS')
  return w
}
type Ban = { guardian: string|null; form: string|null; forbidRepeatBreak?: boolean }
function available(r: Row, b: Ban) {
  return !r.requiresVenerable && r.requiresGu===0 && !(b.forbidRepeatBreak && r.requiresRepeatBreak) &&
    (!b.guardian || !r.requiredGuardians.includes(b.guardian)) && r.weaponFormIds.some((f:string)=>f!==b.form)
}
function validateExams(c4: Row, ws: Map<string,Row>) {
  check(c4.hz===120 && c4.exams.length===48, 'c4.census')
  const routes=table(c4.routes,'routeId','c4.routes')
  for (const r of routes.values()) {
    check(qs.includes(r.questionId) && Array.isArray(r.requiredGuardians) && r.requiredGuardians.every((g:string)=>guardians.get(g)==='elite') &&
      r.requiresGu===0 && r.requiresVenerable===false && typeof r.requiresRepeatBreak==='boolean' &&
      Array.isArray(r.weaponFormIds) && r.weaponFormIds.length>0 && r.weaponFormIds.every((f:string)=>forms.includes(f)), 'c4.routeBuild',r.routeId)
    check(str(r.tacticId) && Array.isArray(r.timeline) && r.timeline.length>=2 && r.timeline.every((p:Row,i:number)=>{
      return int(p.tick) && str(p.action) && (!i || p.tick>=r.timeline[i-1].tick)
    }), 'c4.timeline',r.routeId)
    const min=r.minimum
    check(obj(min) && min.apertureCount===0 && min.engraveLevel===0 && min.gearSetPiecesRequired===0 &&
      Array.isArray(min.uniqueItemsRequired) && !min.uniqueItemsRequired.length && min.daoRequired===null && min.pillRequired===null && min.paidCurrency===0 &&
      r.weaponFormIds.includes(r.exampleFormId) && ['A','B'].includes(r.stance) && str(r.failedIf),'c4.lowCost',r.routeId)
    const p=r.passPredicate
    check(obj(p) && str(p.metric) && p.op==='>=' && Number.isFinite(p.value) && p.value>0 &&
      content(p.where) && str(p.unit), 'c4.passPredicate',r.routeId)
  }
  const expected = new Map(schedule.map(x=>[x.floor,x]))
  const floors=new Set<number>(), counts=new Map<string,number>(), diagKeys = new Set<string>()
  const bossIds = new Set<string>()
  for (let i=0; i<c4.exams.length; i++) {
    const e:Row=c4.exams[i], orig=expected.get(e.floor), id=e.questionId
    check(orig?.questionId===id && !floors.has(e.floor) && (i===0 || c4.exams[i-1].floor<e.floor) &&
      e.domain===Math.ceil(e.floor/50) && e.slot===(e.floor%50 || 50),'c4.schedule',e.floor)
    floors.add(e.floor); counts.set(id,(counts.get(id)??0)+1)
    check(!i || c4.exams[i-1].questionId!==id,'c4.neighbor',e.floor)
    const role=[195,395,595].includes(e.floor)?'guest':e.floor%50===0?'domainBoss':'wall'
    check(e.role===role && e.bossName===orig!.bossName &&
      (role==='wall' ? e.bossId===null : bosses.get(e.bossId)===e.bossName && !bossIds.has(e.bossId)),'c4.boss',e.floor)
    if (e.bossId) bossIds.add(e.bossId)
    check(Array.isArray(e.formation) && e.formation.length>0 && e.formation.every((p:Row)=>
      beasts.includes(p.beastId) && int(p.count,1) && int(p.hpShareBps,1,10000) &&
      (p.kind==='mob' ? archetypes.includes(p.archetypeId) : p.kind==='boss' && p.archetypeId===null && bosses.has(p.bossId) && p.bossId===e.bossId)) &&
      e.formation.reduce((sum:number,p:Row)=>sum+p.hpShareBps,0)===10000, 'c4.formation',e.floor)
    check(e.windowId===ws.get(id)!.windowId && e.cueId==='AV_'+id &&
      Array.isArray(e.secondaryQuestionIds) && e.secondaryQuestionIds.every((q:string)=>qs.includes(q) && q!==id) &&
      str(e.diagnosisKey) && obj(e.autoPass) && obj(e.mastery),'c4.presentation',e.floor)
    const t=e.timing,w=ws.get(id)!
    check(int(t.firstTellTick,120) && t.telegraphTicks===w.telegraphTicks && t.windowTicks===w.windowTicks && t.closeOffsetTicks===w.closeTick &&
      int(t.repeatEveryTicks,w.closeTick) && int(t.maxCycles,1) && int(t.deadlineTicks) &&
      t.firstTellTick+(t.maxCycles-1)*t.repeatEveryTicks+t.closeOffsetTicks<=t.deadlineTicks && e.mastery.manualWitnessType===w.manual.observationType,'c4.timing',e.floor)
    check(!diagKeys.has(e.diagnosisKey) && e.rewardIdentity?.newRewards===false && e.rewardIdentity.newFirstKillIds?.length===0 &&
      e.rewardIdentity.guestDoesNotIssueBossFirstKill===(role==='guest'),'c4.rewardAndKey',e.floor)
    diagKeys.add(e.diagnosisKey)
    check(Array.isArray(e.routeIds) && new Set(e.routeIds).size===e.routeIds.length && e.routeIds.every((rid:string)=>routes.get(rid)?.questionId===id),'c4.routeLink',e.floor)
    const alts=e.autoPass.anyOf
    check(Array.isArray(alts) && alts.length>0 && e.routeIds.every((rid:string)=>{
      const p=routes.get(rid)!.passPredicate;return alts.some(a=>a.metric===p.metric && a.op===p.op && p.value>=a.value)
    }),'c4.routePassJoin',e.floor)
    if (id==='Q2') check(alts.some(a=>a.metric==='destroyedProjectileCount' && a.value===2 && a.sameVolley===true && a.distinct==='projectileUID'),'c4.q2Volley',e.floor)
    if (id==='Q8') {
      const core=e.primaryParams.returnCore
      check(core?.kind==='live_emitter_part' && core.validFromOffsetTicks===w.openTick && core.launchWindowEndExclusiveTicks===w.closeTick &&
        int(core.flightMaxTicks,1,96) && core.coreRadiusWorld>0 && core.coreRadiusWorld<1 &&
        str(core.entityBind) && core.accept.includes(w.manual.observationType),'c4.q8LiveCore',e.floor)
    }
  }
  check(bossIds.size===15 && floors.size===48 && qs.every(q=>counts.get(q)===6),'c4.frequency')
  // Work with each wall's declared routeIds; a route on a different floor cannot fill a gap.
  const banGrid:Ban[]=[
    ...[...guardians.keys()].map(guardian=>({guardian,form:null})),
    ...forms.map(form=>({guardian:null,form})),
    ...[...guardians.keys()].flatMap(guardian=>forms.map(form=>({guardian,form}))),
  ]
  const candidates = (ids:string[],b:Ban) => ids.map(id=>routes.get(id)!).filter(r=>available(r,b))
  const diversity = (rs:Row[]) => ({
    n: new Set(rs.map(r=>r.tacticId)).size,
    actions: new Set(rs.map(r=>JSON.stringify(r.timeline.map((p:Row)=>p.action)))).size,
    g0: new Set(rs.filter(r=>r.requiredGuardians.length===0).map(r=>r.tacticId)).size,
  })
  let minRoutes=Infinity, minIndependent=Infinity
  const summary:Row[]=[]
  for (const b of banGrid) {
    const byQ:Row={}
    for (const q of qs) {
      let min=Infinity, free=Infinity
      for (const e of c4.exams.filter((x:Row)=>x.questionId===q)) {
        const rs=candidates(e.routeIds,b), hits=diversity(rs)
        check(hits.n>=2 && hits.actions>=2 && hits.g0>=1, 'c4.banCoverage',JSON.stringify({b,floor:e.floor,hits}))
        min=Math.min(min,hits.n); free=Math.min(free,hits.g0)
      }
      byQ[q]=[min,free]; minRoutes=Math.min(minRoutes,min); minIndependent=Math.min(minIndependent,free)
    }
    summary.push({...b,perQuestionMinima:byQ})
  }
  const special:[string,string|null,boolean][]=[['bo_qing','gu',false],['chu_du','sword',false],['chu_du',null,true]]
  for (const [g,f,noRepeat] of special) {
    const fixture=c4.q5BanCases.find((it:Row)=>exact(it.bannedGuardians,[g]) && exact(it.bannedWeaponFormIds,f?[f]:[]) && it.disallowRepeatBreak===noRepeat)
    check(fixture && Array.isArray(fixture.routeIds) && fixture.routeIds.every((r:string)=>routes.get(r)?.questionId==='Q5'),'c4.q5Fixture',g+'/'+f)
    const rs=candidates(fixture.routeIds,{guardian:g,form:f,forbidRepeatBreak:noRepeat}), d=diversity(rs)
    check(rs.length===fixture.routeIds.length && d.n>=2 && d.actions>=2 && d.g0>=1,'c4.q5Proof',g+'/'+f)
    for (const e of c4.exams.filter((x:Row)=>x.questionId==='Q5'))
      check(diversity(candidates(e.routeIds,{guardian:g,form:f,forbidRepeatBreak:noRepeat})).n>=2,'c4.q5Floor',e.floor)
  }
  const q4=c4.q4Fix,w4=ws.get('Q4')!, fix=q4.proposed, dmg=fix.damage, past=q4.source.historicFixture
  check(q4.source.actor==='blink_assassin' && archetypes.includes(q4.source.actor) && past.warnings===55 && past.heroRedHpDebits===0 &&
    past.perWarningReasonTrace===false && q4.q4NoNewRewards===true,'c4.q4Provenance')
  check(q4.windowId===w4.windowId && q4.cueId==='AV_Q4' && fix.hz===120 && fix.lockTickOffset===0 && fix.windupTicks===w4.telegraphTicks &&
    fix.responseWindowTicks===w4.windowTicks && fix.openOffsetTicks===w4.openTick && fix.closeOffsetTicks===w4.closeTick &&
    fix.impactOffsetTicks===w4.closeTick,'c4.q4Clock')
  check(fix.behindWorld>0 && fix.lungeLengthWorld>fix.behindWorld && fix.strikeRadiusWorld>0 && fix.heroRadiusWorld>0 && fix.guardianReceiverRadiusWorld>0 &&
    fix.minimumSafeLateralOffsetWorld>fix.strikeRadiusWorld+Math.max(fix.heroRadiusWorld,fix.guardianReceiverRadiusWorld) &&
    fix.minimumSafeLateralOffsetWorld<sourceHalf.CLASSIC_HALF_Y && eq(fix.arena.wideHalfExtents,[sourceHalf.WIDE_HALF_X,sourceHalf.WIDE_HALF_Y]) &&
    eq(fix.arena.classicHalfExtents,[sourceHalf.CLASSIC_HALF_X,sourceHalf.CLASSIC_HALF_Y]),'c4.q4Geometry')
  check(dmg.referenceRatioMin>0 && dmg.referenceRatioMin<=dmg.referenceRatioNominal && dmg.referenceRatioNominal<=dmg.referenceRatioMax &&
    dmg.referenceRatioMax<=dmg.perTargetMaxHpDebitFrac && dmg.maxHitsPerCast===1 && dmg.maxTargetsPerRoot===1 &&
    int(dmg.maxPressureCastsPerCycle,1,2) && Math.abs(dmg.heroDoubleStrikeBoundAtFullHp-dmg.maxPressureCastsPerCycle*dmg.perTargetMaxHpDebitFrac)<1e-9 &&
    dmg.heroDoubleStrikeBoundAtFullHp<1 && int(dmg.sameTargetFamilyRecoveryTicks,w4.windowTicks) && int(dmg.secondLockedCastOffsetTicks,dmg.sameTargetFamilyRecoveryTicks) &&
    dmg.zeroNewRootOnBlock===true && dmg.zeroEnergyOnDerived===true,'c4.q4Damage')
  const raw=q4.source.currentControlledProbe.arms, stationary=raw.find((x:Row)=>x.name==='still'),
    escape=raw.find((x:Row)=>x.name==='leave'), back=raw.find((x:Row)=>x.name==='backline')
  check(stationary?.heroIntersects===true && stationary.heroHpAfter<stationary.heroHpBefore &&
    escape?.heroIntersects===false && escape.heroHpAfter===escape.heroHpBefore &&
    back?.heroIntersects===false && back?.healerIntersects===true && back.heroHpAfter===back.heroHpBefore && back.healerHpAfter===stationary.healerHpAfter,
    'c4.q4OriginalControl')
  for (const e of c4.exams.filter((x:Row)=>x.questionId==='Q4')) {
    const p=e.primaryParams
    check(p.secondaryRootOffsetTicks===dmg.secondLockedCastOffsetTicks &&
      eq(p.resolveAtOffsetsTicks,[fix.impactOffsetTicks,p.secondaryRootOffsetTicks+fix.impactOffsetTicks]) &&
      p.rollsPerRoot===1 && p.minimumSafeLateralOffsetWorld>fix.strikeRadiusWorld+fix.heroRadiusWorld,'c4.q4FloorClock',e.floor)
    if (p.leapDiscRadiiWorld) check(p.leapDiscRadiiWorld.length===2 &&
      p.minimumSafeLateralOffsetWorld>Math.max(...p.leapDiscRadiiWorld)+fix.heroRadiusWorld,'c4.q4LeapSafe',e.floor)
  }
  for (const e of c4.exams.filter((x:Row)=>x.questionId==='Q5')) {
    const p=e.primaryParams
    check(new Set(p.phaseIDs).size>=2 && int(p.phasePeriodTicks,e.timing.closeOffsetTicks) &&
      p.repeatBreakNeeded===false && p.spawnsFromMechanic===0 && e.formation.reduce((z:number,r:Row)=>z+r.count,0)===1,'c4.q5Solo',e.floor)
  }
  return { examFloors:floors.size,distinctKings:bossIds.size,assignedPerQuestion:Object.fromEntries(counts),routes:routes.size,
    singleGuardianBans:15,singleFormBans:5,jointBans:75,questionChecks:summary.length*8,floorChecks:summary.length*48,
    minDistinctTactics:minRoutes,minWithoutGuardian:minIndependent,q5ExplicitChecks:special.length,
    metric:'Each entry is [min distinct tactics, min no-guardian tactics] across all six matching checkpoints. Eligibility/declared action sequences only; not engine wins.',
    cases:summary }
}
function validateCues(c5: Row, ws:Map<string,Row>) {
  const cues=table(c5.cues,'examId','c5.cues')
  check(exact([...cues.keys()],qs),'c5.census')
  check(cueSrc.includes('playInk(name: string, interval: number, notes: readonly InkNote[])'), 'c5.synthSymbol')
  const audioNames=new Set<string>()
  for (const [q,c] of cues) {
    const w=ws.get(q)!
    for (const key of ['windowId','telegraphTicks','windowTicks','openTick','closeTick'])
      check(c[key]===w[key],'c5.timing',q+'/'+key)
    check(c.opening?.durationTicks===120 && str(c.opening.seal) && [...c.opening.seal].length>=2 &&
      [...c.opening.seal].length<=4 && Array.isArray(c.opening.primitives) && c.opening.primitives.length>0 &&
      /^#[\da-f]{6}$/i.test(c.opening.accentHex) && content(c.opening.reducedMotion),'c5.opening',q)
    check(content(c.states?.telegraph) && content(c.states?.open) && content(c.states?.feedback?.accepted) &&
      content(c.states?.feedback?.missed) && obj(c.audio),'c5.states',q)
    check(c.cueId==='AV_'+q && c.states.feedback.accepted.observationType===w.manual.observationType &&
      ['telegraph','open','accepted','missed'].every(k=>str(c.reducedMotion?.[k])),
      'c5.binding',q)
    const st=[c.states.telegraph,c.states.open,c.states.feedback.accepted,c.states.feedback.missed]
    for (const k of ['shape','icon','label'])
      check(st.every(v=>str(v[k])) && new Set(st.map(v=>v[k])).size===4, 'c5.shapeIconLabel',q+'/'+k)
    check(c.audio?.functionName==='playInk' && c.audio.binding==='inkSynth.playInk' && c.audio.newFunction===false,'c5.cueSymbol',q)
    for (const stage of ['telegraph','open','accepted']) {
      const a=c.audio[stage];check(str(a.name) && !audioNames.has(a.name) && a.intervalSeconds===c5.audioPolicy.perNameIntervalSeconds,'c5.audioName',q+'/'+stage)
      audioNames.add(a.name)
      check(Array.isArray(a.notes) && a.notes.length>=1 && a.notes.length<=c5.audioPolicy.maxNotesPerCue &&
        a.notes.every((n:any[])=>Array.isArray(n) && n.length>=5 && n.length<=6 && ['brush','sine','triangle'].includes(n[0]) &&
          n.slice(1).every(Number.isFinite) && n[1]>0 && n[2]>0 && n[3]>0 && n[4]>0 && n[4]<=c5.audioPolicy.maxTuplePeak && (n.length!==6 || n[5]>=0)) &&
        a.notes.reduce((sum:number,n:any[])=>sum+n[4],0)<=c5.audioPolicy.maxPeakSumPerCue+1e-9,'c5.audioTuple',q+'/'+stage)
    }
  }
  check(c5.audioPolicy.maxNotesPerCue<=2 && c5.audioPolicy.sameLogicalTickMax===1 && c5.audioPolicy.sameRenderFrameMax===1 && c5.audioPolicy.noCatchUp===true &&
    c5.audioPolicy.globalMinIntervalTicks>=1 && c5.audioPolicy.maxTuplePeak<=0.03 && c5.audioPolicy.maxPeakSumPerCue<=0.045,'c5.audioPolicy')
  check(c5.observationBinding.readOnly===true && c5.observationBinding.mintsRoot===false && c5.observationBinding.grantsReward===false && c5.observationBinding.writesSave===false,'c5.sideEffects')
  const caps = Object.fromEntries([...enSrc.matchAll(/const (MAX_SWORDS|MAX_EFFECTS|MAX_DAMAGE_NUMBERS|MAX_INK_PARTICLES) = (\d+);/g)].map(m=>[m[1],Number(m[2])]))
  check(eq(Object.values(caps),[112,40,32,96]),'c5.engineCaps')
  const cap=c5.renderBudget.hardCaps
  check(Object.entries(actualDrawCaps).every(([k,v])=>cap[k]===v) && c5.renderBudget.narrowParticleCap===32 && c5.renderBudget.quietParticleCap===0,'c5.towerDrawCaps')
  check(cap.swords===caps.MAX_SWORDS && cap.effects===caps.MAX_EFFECTS && cap.labels===caps.MAX_DAMAGE_NUMBERS && cap.particles===caps.MAX_INK_PARTICLES,'c5.configCaps')
  return {cues:cues.size,sourceCaps:caps,audioNames:audioNames.size}
}
function validate(d: Inputs) {
  for (const [k,x] of Object.entries(d)) {
    check(x.sourceSHA==='51d7993656ea3dc5174e6cc88e0febb79cbb471f' && (x.hz??x.time?.hz)===120,'join.sourceAndClock',k)
    if (x.srcTree!==undefined) check(x.srcTree==='93fc5a7866a4a99546632b511add0e28b537b74e','join.srcTree',k)
  }
  const edges:Edge[]=[]
  const g=validateGuardians(d.c1,edges), s=validateSynergies(d.c2,edges)
  const w=validateWindows(d.c3), e=validateExams(d.c4,w), av=validateCues(d.c5,w)
  for (const win of w.values()) {
    check(d.c1.familyLimits[win.family] && str(win.manual.observationType),'join.c3family',win.examId)
    // A red circle annotates an existing native family's spend; never a new authority or root.
    edges.push([win.family,win.manual.observationType])
  }
  const graph=proveDAG(edges)
  check(exact(d.c2.families.outputs,d.c2.synergies.map((x:Row)=>x.output)),'c2.declaredGraph')
  const gateKeys=['lastGatherImpact','lastOrbOrInterrupt','currentBreach','currentAnchorOrLantern','currentShelter','lastInterceptOrCoreHit']
  const eligiblePrimitives=[['WY_GATHER'],['DF_ORB','ZS_INTERRUPT'],['BQ_FRACTURE','HL_BREACH'],['CD_ANCHOR','CY_LANTERN'],['LW_WALL','BN_FROST'],['QH_RETURN','LG_INTERCEPT']]
  for (const kit of d.c2.kits) {
    const cores=d.c1.nodes.filter((n:Row)=>n.nodeKey==='G0' && kit.guardianIds.includes(n.guardianId)).map((n:Row)=>n.primitiveId)
    check(kit.authoritativeStateKey===gateKeys[ks.indexOf(kit.kitId)] && exact(kit.anyOfPrecedingPrimitives,eligiblePrimitives[ks.indexOf(kit.kitId)]),'join.gate',kit.kitId)
    check(exact(cores,kit.g0CorePrimitiveIds) && kit.anyOfPrecedingPrimitives.every((p:string)=>cores.includes(p)) &&
      kit.requiresEffectiveGu===0 && kit.requiresVenerable===false,'join.c1c2',kit.kitId)
  }
  check(d.c3.input.desktop.keyCode===d.c5.presentation.keyboard && eq(d.c3.input.mobile.targetCssPx,d.c5.presentation.responsePinMinCssPx),'join.input')
  return { guardians:g, synergies:s, graph, windows:w.size, exams:e, cues:av }
}
// Deliberately small executable reference contract, NOT a towerInk implementation or combat win test.
// Native issuer holds the registry. Requesting an unregistered id, or changing origin/phase/actor,
// cannot mint access to another family's budget. No callbacks into damage, Observation or the save.
type Policy = { family:string, lock:number, perBattle:number, perWave:number, targets:number }
type EventProof = {id:string, attempt:string, phase:string, wave:number, open:number, close:number, origin:string, target:string}
type Contact = {tick:number, target:string, live:boolean, withinRange:boolean, hasLOS:boolean, actualHit:boolean, count:number, origin:string}
class ReferenceLedger {
  readonly attempt:string; phase='p1'; wave=1
  issued = new Map<string,EventProof>(); spent=new Set<string>(); ready=new Map<string,number>()
  battleN=new Map<string,number>(); waveN=new Map<string,number>()
  constructor(attempt='trial') { this.attempt=attempt }
  offer(id:string, open:number, close:number): EventProof {
    check(!this.issued.has(id) && str(id) && int(open) && int(close,open+1),'reference.badIssuance',id)
    const p={id,attempt:this.attempt,phase:this.phase,wave:this.wave,open,close,origin:'native',target:'live.1'}
    this.issued.set(id,Object.freeze(p)); return p
  }
  digest() {
    return JSON.stringify([[...this.spent],[...this.ready],[...this.battleN],[...this.waveN]])
  }
  apply(p: Policy, proof:EventProof, c:Contact, variant:'atomic'|'perFamilyRoot'='atomic'):string {
    const original=this.issued.get(proof.id), fam=p.family
    if (!original || original!==proof || proof.attempt!==this.attempt) return 'UNKNOWN_ROOT'
    if (proof.origin!=='native' || c.origin!=='native') return 'DERIVED'
    if (this.phase!==proof.phase || this.wave!==proof.wave) return 'STALE_PHASE'
    if (!Number.isSafeInteger(c.tick) || c.tick<proof.open || c.tick>=proof.close) return 'WINDOW_CLOSED'
    if (c.target!==proof.target || c.live!==true || c.hasLOS!==true || c.withinRange!==true || c.actualHit!==true)
      return 'NO_HIT'
    if (!int(c.count,1,p.targets)) return 'TARGET_LIMIT'
    const id = variant==='perFamilyRoot' ? fam+':'+proof.id : proof.id
    if (this.spent.has(id)) return 'ROOT_USED'
    if ((this.ready.get(fam)??0)>c.tick) return 'FAMILY_LOCKED'
    const waveKey=this.wave+'/'+fam
    if ((this.battleN.get(fam)??0)>=p.perBattle) return 'BATTLE_CAP'
    if ((this.waveN.get(waveKey)??0)>=p.perWave) return 'WAVE_CAP'
    // No promise/handler/generation between checks and these single-threaded mutations.
    this.spent.add(id); this.ready.set(fam,c.tick+p.lock)
    this.battleN.set(fam,(this.battleN.get(fam)??0)+1); this.waveN.set(waveKey,(this.waveN.get(waveKey)??0)+1)
    return 'ACCEPT'
  }
}
function referenceCases(d:Inputs) {
  const rows:Row[]=[], s=d.c2.synergies.find((x:Row)=>x.classification==='core' && x.maxProcsPerWave===2) ??
    d.c2.synergies.find((x:Row)=>x.classification==='core')
  const g=d.c1.nodes.find((x:Row)=>x.nodeKey==='G0' && x.rootTrigger==='nativeAttack')
  check(s && g,'reference.actualPolicies')
  const synergy:Policy={family:s.consumeTicketFamily,lock:s.hardLockTicks,perBattle:s.maxProcsPerBattle,perWave:s.maxProcsPerWave,targets:s.maxTargets}
  const guardian:Policy={family:g.family,lock:g.hardLockTicks,perBattle:g.maxChargesPerBattle,perWave:g.maxChargesPerBattle,targets:g.maxTargets}
  const hit=(tick:number):Contact=>({tick,target:'live.1',live:true,withinRange:true,hasLOS:true,actualHit:true,count:1,origin:'native'})
  const row=(id:string, threat:string, guardrail:string, got:unknown,want:unknown) => {
    check(eq(got,want),'reference.'+id,JSON.stringify(got));rows.push({id,threat,guardrail,observed:got,expected:want,status:'PASS'})
  }
  for (const [i,policies] of [[synergy,guardian],[guardian,synergy]].entries()) {
    const l=new ReferenceLedger(), r=l.offer('one-native',0,100)
    const a=l.apply(policies[0],r,hit(2)), before=l.digest(), b=l.apply(policies[1],r,hit(2))
    row('L0'+(i+1),'同原生根被不同原语族同时抢，调换先后','尝试级根键与原语族券一并核销；拒绝不再付费',[a,b,l.digest()===before,l.spent.size],['ACCEPT','ROOT_USED',true,1])
  }
  {
    const l=new ReferenceLedger(), r=l.offer('native',0,100)
    row('L03','负对照：刻意把根键改为 family+ID','不正确的突变账本应出现双付；正确的两种先后均拒二次',
      [l.apply(synergy,r,hit(2),'perFamilyRoot'),l.apply(guardian,r,hit(2),'perFamilyRoot'),l.spent.size],['ACCEPT','ACCEPT',2])
  }
  {
    const l=new ReferenceLedger()
    row('L04','同刻独立原生根并非同根重放','不可仅用 tick 当去重键，两族各自真命中仍可过',
      [l.apply(synergy,l.offer('seq:1',1,3),hit(2)),l.apply(guardian,l.offer('seq:2',1,3),hit(2))],['ACCEPT','ACCEPT'])
  }
  {
    const l=new ReferenceLedger(), cnt:Record<string,number>={}
    for(let i=0;i<4096;i++) {
      const result=l.apply(synergy,l.offer('s'+i,1,3),hit(2));cnt[result]=(cnt[result]??0)+1
    }
    row('L05','4096 个同帧独立原生攻击，高攻速/多段不共根也要限次','全队同族硬锁而非个人冷却、跨目标不重置',cnt,{ACCEPT:1,FAMILY_LOCKED:4095})
  }
  {
    const v=d.c3.windows.reduce((a:Row,b:Row)=>a.windowTicks<=b.windowTicks?a:b)
    const l=new ReferenceLedger(), r=l.offer('tap',v.openTick,v.closeTick), tally:Record<string,number>={}
    for(let t=v.openTick-1;t<=v.closeTick;t++) {
      const code=l.apply(synergy,r,hit(t));tally[code]=(tally[code]??0)+1
    }
    row('L06','最短红圈每刻点击；首尾边界都测','输入须真命中；同根仅核销一次，close tick 已关窗',tally,{WINDOW_CLOSED:2,ACCEPT:1,ROOT_USED:v.windowTicks-1})
  }
  {
    const l=new ReferenceLedger(); const r=l.offer('r1',0,5), before=l.digest()
    const failed = [{actualHit:false},{target:'corpse'},{live:false},{withinRange:false},{hasLOS:false},{count:-1},{count:0.5},{count:synergy.targets+1}].map(p=>l.apply(synergy,r,{...hit(1),...p}))
    const same=before===l.digest(), ok=l.apply(synergy,r,hit(1))
    row('L07','空点、死体、无视线、越距、坏目标数后再作合法命中','全部预检置于核销之前；合法根不被污染',
      [failed,same,ok],[['NO_HIT','NO_HIT','NO_HIT','NO_HIT','NO_HIT','TARGET_LIMIT','TARGET_LIMIT','TARGET_LIMIT'],true,'ACCEPT'])
  }
  {
    const l=new ReferenceLedger(),r=l.offer('only',1,5), before=l.digest()
    const bad=[NaN,-1,0,5,6,Infinity,1.1].map(t=>l.apply(synergy,r,hit(t)))
    row('L08','非整刻、NaN、过早/过晚与无穷窗','时钟必须是非负安全整数；拒绝不改账',
      [bad,l.digest()===before,l.apply(synergy,r,hit(4))],[Array(7).fill('WINDOW_CLOSED'),true,'ACCEPT'])
  }
  {
    const l=new ReferenceLedger(),r=l.offer('root',1,10);const d1=l.apply(synergy,r,{...hit(3),origin:'derived'})
    const clone={...r,id:'copy'},d2=l.apply(synergy,clone,hit(3)),d3=l.apply(synergy,{...r},hit(3))
    row('L09','伪原生、派生回灌、复制 ID 借权','只有本次原生签发记录是真；观察/子效果另造字符串无权',
      [d1,d2,d3,l.spent.size,l.apply(synergy,r,hit(3))],['DERIVED','UNKNOWN_ROOT','UNKNOWN_ROOT',0,'ACCEPT'])
  }
  {
    const l=new ReferenceLedger(), r=l.offer('carry',1,200)
    l.wave++;const a=l.apply(synergy,r,hit(99)),r2=l.offer('moved',0,200);l.phase='p2'
    const b=l.apply(synergy,r2,hit(99)), r3=l.offer('ok',0,200);const c=l.apply(synergy,r3,hit(99))
    row('L10','在关闭/换波/换相位后重放已预告窗口','换波不返根；旧相位证明不能给新相位结算',[a,b,c,l.spent.size],['STALE_PHASE','STALE_PHASE','ACCEPT',1])
  }
  {
    const l=new ReferenceLedger(),first=l.offer('old',0,2)
    const a=l.apply(synergy,first,hit(0));l.wave++
    const fresh=l.offer('new',0,synergy.lock+1);const early=l.apply(synergy,fresh,hit(synergy.lock-1))
    const remaining=l.apply(synergy,fresh,hit(synergy.lock))
    row('L11','换波、换位及个人 CD 归零绕同族锁','全队硬锁仅受单调战斗时钟影响；边界 lock 可再受理',
      [a,early,remaining],['ACCEPT','FAMILY_LOCKED','ACCEPT'])
  }
  {
    const l=new ReferenceLedger();const wins:string[]=[]
    for(let i=0;i<=synergy.perBattle;i++) {
      l.wave++;const t=i*synergy.lock;wins.push(l.apply(synergy,l.offer('round.'+i,t,t+1),hit(t)))
    }
    row('L12','换波刷满每场化学联动次数','每场券跨波持久，不能由每波额度重开',wins,[...Array(synergy.perBattle).fill('ACCEPT'),'BATTLE_CAP'])
  }
  {
    const l=new ReferenceLedger(), old=l.offer('first',0,2)
    const trial=new ReferenceLedger('new-practice-attempt'), test=trial.apply(synergy,old,hit(1))
    row('L13','从试演拷贝原生票到另一场/同 tick','注册表与尝试隔离，两个合法原根不共享已付状态',
      [test,trial.spent.size,l.apply(synergy,old,hit(1)),trial.apply(synergy,trial.offer('first',0,2),hit(1))],
      ['UNKNOWN_ROOT',0,'ACCEPT','ACCEPT'])
  }
  {
    const k1=d.c2.kits.find((x:Row)=>x.kitId==='K1'), f=d.c1.nodes.find((x:Row)=>x.guardianId==='feng_jiuge' && x.nodeKey==='G0')
    const sp=d.c2.ticketPolicy, order:string[]=sp.priority, age=sp.minimumSetupAgeTicks
    const guardianKey='G0 guardian primitive', synergyKey='optional C2 synergy'
    check(age===1 && sp.acceptsObservationAsGate===false &&
      order.indexOf(guardianKey)>=0 && order.indexOf(synergyKey)>order.indexOf(guardianKey),'c2.arbitrationContract')
    // Inputs here represent candidates derived from the SAME current contact. G0 and C2 do not
    // gain ordering by collector insertion order. A gate failure never enters the payment loop.
    type Setup = { root:string; source:'combat'|'Observation'; tick:number; key:string; primitive:string }
    const decide=(indexOrder:string[], eligibleG0:boolean, setup:Setup,now:number) => {
      const ledger=new ReferenceLedger(), r=ledger.offer('next',now,now+1)
      const paid:string[]=[]
      for (const k of [...indexOrder].sort((a,b)=>order.indexOf(a)-order.indexOf(b))) {
        const isG0=k===guardianKey
        if (isG0 && !eligibleG0) continue
        if (!isG0 && (setup.root===r.id || now<setup.tick+age || setup.source!=='combat' ||
          setup.key!==k1.authoritativeStateKey || !k1.anyOfPrecedingPrimitives.includes(setup.primitive))) continue
        const p=isG0?{family:f.family,lock:f.hardLockTicks,perBattle:f.maxChargesPerBattle,perWave:f.maxChargesPerBattle,targets:f.maxTargets}:synergy
        if(ledger.apply(p,r,hit(now))==='ACCEPT') paid.push(k)
      }
      return [paid,ledger.spent.size]
    }
    const forward=[guardianKey,synergyKey],reverse=[...forward].reverse()
    const setup:Setup={root:'earlier-gather',source:'combat',tick:10,key:k1.authoritativeStateKey,primitive:'WY_GATHER'}
    row('L14','FJ 原生改拍与 K1 联动同刻同根；两序列收集','先按权威优先序筛可支付候选，数组顺序不得决定赢家；G0 无资格则不占票',
      [decide(forward,true,setup,11),decide(reverse,true,setup,11),decide(forward,false,setup,11)],[[[guardianKey],1],[[guardianKey],1],[[synergyKey],1]])
    row('L15','前置动作同刻才成立、伪造 Observation 或复用原根','K1 必须消费下一独立原生命中，读取前一刻前已存在的战斗事实，而非观测',
      [decide(forward,false,setup,10),decide(forward,false,{...setup,source:'Observation'},11),decide(forward,false,{...setup,root:'next'},11),
        decide(forward,false,{...setup,primitive:'FJ_RELAY'},11),decide(forward,false,setup,11)],[[[],0],[[],0],[[],0],[[],0],[[synergyKey],1]])
  }
  const arb=d.c1.rootArbitration, g0Ids=new Set(d.c1.nodes.filter((n:Row)=>n.nodeKey==='G0').map((n:Row)=>n.primitiveId))
  check(Array.isArray(arb.fixtures) && arb.fixtures.length>=9,'c1.arbitrationFixtures')
  let count=0
  for (const f of arb.fixtures) {
    for (const order of [f.candidates,[...f.candidates].reverse()]) {
      const valid=order.filter((id:string)=>!f.ineligible?.includes(id)), eligibleG0=valid.filter((id:string)=>g0Ids.has(id))
      const pref=arb.kitPreferences[f.kit];check(Array.isArray(pref),'c1.arbitrationKit',f.kit)
      const winner=eligibleG0.includes(f.explicitIntent)?f.explicitIntent:
        (pref.find((p:Row)=>eligibleG0.includes(p.prefer) && f.trueFlags.includes(p.requires))?.prefer ??
          ([...eligibleG0].sort()[0] ?? (valid.includes('C2_FINISH') && f.previousDistinctRootArmed?'C2_FINISH':null)))
      check(winner===f.winner,'c1.arbitrationWinner',f.kit+'/'+f.winner);count++
    }
  }
  row('L16','K6 先挡后返、K1 聚与抢拍、K3 拆盾与终端争取同根','先验资格与层级；明确意图仅在层内；两次相反采集顺序给出相同赢家',count,2*arb.fixtures.length)
  return {guardiansSample:g.guardianId,selectedSynergy:s.synergyId, source:'isolated reference contract, not production replay',cases:rows}
}
function badInputs(d:Inputs) {
  const cases:Row[]=[]
  const inject=(id:string,desc:string,edit:(v:Inputs)=>void,code:string) => {
    const v=structuredClone(d);edit(v)
    let result='ACCEPT'
    try { validate(v) } catch (e) { if (!(e instanceof GateError)) throw e;result=e.code }
    check(result===code,'mutation.'+id,result+' != '+code)
    cases.push({id,injected:desc,expected:code,rejectedBy:result,status:'PASS'})
  }
  inject('M01','同一人的 G30 改成第二个 G0；总行数仍 120',v=>{v.c1.nodes.find((x:Row)=>x.nodeKey==='G30').nodeKey='G0'},'c1.keys')
  inject('M02','把一名普通本体的裸卡锁到 R6',v=>{v.c1.nodes.find((x:Row)=>x.nodeKey==='G0'&&x.rarity==='elite').unlockRealmIdx=6},'c1.unlock')
  inject('M03','G30 乘区 +0.01',v=>{v.c1.nodes[2].permanentMultiplierAdded=.01},'c1.conservation')
  inject('M04','E60 暗加新券族/换根',v=>{v.c1.nodes.find((x:Row)=>x.nodeKey==='E60').family='secondPool'},'c1.baseMechanism')
  inject('M05','派生回 1 点能',v=>{v.c2.synergies[0].energyRefund=1},'c2.conservation')
  inject('M06','把联动输出接回 nativeAttack',v=>{v.c2.synergies[0].output=v.c2.synergies[0].observationType='nativeAttack'},'graph.cycle')
  inject('M07','保留30格行数但重复一种兵形×作业',v=>{const [a,b]=v.c2.synergies;b.weaponFormId=a.weaponFormId;b.kitId=a.kitId},'c2.product')
  inject('M08','批准不存在的兵形部件',v=>{v.c2.synergies[0].allowedPartsByStance.A=['NO_SUCH_MOVE']},'c2.realPart')
  inject('M09','红圈缩到 71 刻',v=>{v.c3.windows[0].windowTicks=71},'c3.interval')
  inject('M10','把 43 CSSpx 的点击命中区域当 44px',v=>{v.c3.input.mobile.targetCssPx=[43,48]},'c3.mobileCss')
  inject('M11','换入指代资产而非行为的假敌人',v=>{v.c4.exams[0].formation[0].archetypeId='assassin_sprite'},'c4.formation')
  inject('M12','计数不变，篡改第一个关口的题型',v=>{v.c4.exams[0].questionId='Q8'},'c4.schedule')
  inject('M13','Q5 所有路线偷偷依赖千蛊，复现失解',v=>{for (const r of v.c4.routes) if(r.questionId==='Q5'){r.weaponFormIds=['gu'];r.exampleFormId='gu'}},'c4.banCoverage')
  inject('M14','可读前摇与真实生效相差一刻',v=>{v.c5.cues[0].openTick++},'c5.timing')
  inject('M15','提示层向存档写入',v=>{v.c5.observationBinding.writesSave=true},'c5.sideEffects')
  inject('M16','把非源音型伪装成合法提示',v=>{v.c5.cues[0].audio.open.notes[0][0]='unknown-tone'},'c5.audioTuple')
  inject('M17','改分包保留 10001 bps，总额超出已付一击',v=>{v.c2.synergies[0].operation.keepAtDonorBps++},'c2.packetBudget')
  inject('M18','同一角色改名伪装成第二个可用 G0 原语',v=>{v.c2.kits[0].g0CorePrimitiveIds[0]='fictional'},'join.c1c2')
  inject('M19','裸卡夹具偷偷装了三窍',v=>{v.c1.zeroGuCases[0].setup.apertureCount=3},'c1.proofVector')
  inject('M20','红圈换波退还已扣的唯一根',v=>{v.c3.ledger.refundOnWaveChange=true},'c3.ticketInvariant')
  inject('M21','对空前件集作 every()，试图获得无条件 K1',v=>{v.c2.kits[0].anyOfPrecedingPrimitives=[]},'join.gate')
  inject('M22','把战斗权威聚怪记录换成只读 Observation',v=>{v.c2.kits[0].authoritativeStateKey='Observation'},'join.gate')
  inject('M23','前置原语重复以冒充两个独立原因',v=>{v.c2.kits[0].anyOfPrecedingPrimitives.push(v.c2.kits[0].anyOfPrecedingPrimitives[0])},'join.gate')
  inject('M24','将升级效果改为凭空增长属性，旗标仍声称永久增量为0',v=>{v.c1.nodes.find((n:Row)=>n.nodeKey==='G20').operation.parameter='permanentDamageMultiplier'},'c1.profile')
  inject('M25','把 Q4 演出像素误当世界半径，横移永远躲不开',v=>{v.c4.q4Fix.proposed.strikeRadiusWorld=42},'c4.q4Geometry')
  inject('M26','Q4 原生根允许扣血两次',v=>{v.c4.q4Fix.proposed.damage.maxHitsPerCast=2},'c4.q4Damage')
  inject('M27','关口复用对的 WIN id 却偷偷延长一个 tick',v=>{v.c4.exams[0].timing.windowTicks++},'c4.timing')
  inject('M28','裸卡路线暗需九窍',v=>{v.c4.routes[0].minimum.apertureCount=9},'c4.lowCost')
  inject('M29','F100 虎跃覆盖大于安全横移距离，伪安全线',v=>{v.c4.exams.find((x:Row)=>x.floor===100).primaryParams.minimumSafeLateralOffsetWorld=1.14},'c4.q4LeapSafe')
  inject('M30','孤王题偷偷补小怪充当免费原生根',v=>{v.c4.exams.find((x:Row)=>x.floor===600).formation[0].count=2},'c4.q5Solo')
  inject('M31','Q2 保留可读文字却从机读 OR 裁掉借柱挡弹路径',v=>{v.c4.exams.find((x:Row)=>x.questionId==='Q2').autoPass.anyOf.pop()},'c4.routePassJoin')
  inject('M32','Q8 错把绘制的印当可受击真核',v=>{v.c4.exams.find((x:Row)=>x.questionId==='Q8').primaryParams.returnCore.kind='drawn_stamp'},'c4.q8LiveCore')
  return cases
}
function main() {
  check(Number(process.versions.node.split('.')[0])===24,'runtime.node24',process.version)
  const args=process.argv.slice(2);check(args.length<2 && args.every(a=>a==='--json'),'cli.args',args)
  const d=inputs(), result=validate(d), ledger=referenceCases(d), mutations=badInputs(d)
  const report={schemaVersion:'V15-DOT1-C6-W1.1',scope:'frozen combat design, reference state machine and real data mutation tests; not an engine win or playtest',
    baseSourceSHA:'51d7993656ea3dc5174e6cc88e0febb79cbb471f',inputSHAs,sourceSHAs,result,ledger,mutations,
    releaseGates:['No V15 production win rate proved. Replay all 48 exams on integrated exact source tree at 120Hz with fixed seed, setup and input tapes.',
      'Q4 real HP loss vs miss, Q5 joint bans/native routes and Auto benchmark need actual paired engine replays.',
      'Verify real Codex 2 ledger global root atomicity, immunity and practice zero settlement; then test DOM touch, audio/motion accessibility with players.']}
  const wire=JSON.stringify(report,null,2)+'\n'
  if(args[0]==='--json'){process.stdout.write(wire);return}
  check(read(dir+'c6-redteam-report.json')===wire,'report.stale','recompute --json; review diff')
  console.log('V15 Dot 1 | Node '+process.version+' | 120 Hz | proposal gate')
  console.log('C1: '+result.guardians.guardians+' guardians / '+result.guardians.baseProofs+' G0 / '+result.guardians.upgrades+' upgrades (including G30)')
  console.log('C2: '+result.synergies.cells+' form-kit cells; graph '+result.graph.vertices+' vertices / '+result.graph.uniqueEdges+' edges / acyclic')
  console.log('C3+C5: '+result.windows+' exam windows / '+result.cues.cues+' cue contracts; C4: '+result.exams.examFloors+' checkpoints / '+result.exams.distinctKings+' kings')
  console.log('Bans: 15 guardian + 5 form + 75 joint; '+result.exams.questionChecks+' question / '+result.exams.floorChecks+' floor checks; min '+result.exams.minDistinctTactics+' tactics, '+result.exams.minWithoutGuardian+' native; Q5 special cases '+result.exams.q5ExplicitChecks)
  console.log('Red team: '+ledger.cases.length+' ledger cases (including broken-ledger positive control), '+mutations.length+' bad specs rejected; report byte-for-byte verified')
  console.log('PASS | design contract only; integrated gameplay and UX not verified')
}
try {main()} catch (e) {console.error('FAIL | '+(e instanceof Error?e.message:String(e)));process.exitCode=1}
