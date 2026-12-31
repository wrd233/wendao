// Node 24; default offline design-data verifier. No package installs, filesystem writes or network.
// Optional --codex2 executes the exact pinned M4 pricing, ticket, observation and practice modules from locally fetched git objects.
// Default checks the committed report as well. --json emits the reproducible report to stdout.
import { readFileSync } from 'node:fs'
import { round16Handoff } from './r16-handoff-gate.ts'
import { resolve, posix } from 'node:path'
import { execFileSync } from 'node:child_process'
import { registerHooks, stripTypeScriptTypes } from 'node:module'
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
const SYNC_BASE='51d7993656ea3dc5174e6cc88e0febb79cbb471f'
const SYNC_SHA='4a612569ba40081e0611ea85f02bc8b771068287'
const SYNC_SRC='d6e74c1f896b2f646e0f45dc638e7f111b0d106f'
const PRICE_MODULE='src/engine/combatBudget/pricing.ts'
const QUOTE_MODULE='src/engine/combatBudget/quote.ts'
const priceFiles:Record<string,string>={
  [PRICE_MODULE]:'7b2e305275b08ddabe296545f9e1651f021ac022',
  'src/data/combatBudget/rules.ts':'6123d562422d0dd04f4ec7eed4d3e2901fd6a3c8',
  'src/data/grandTowerContract.ts':'d40eac5f4c6473b815cbea57475f6c0937cd1384',
  'src/engine/mathCurves.ts':'a6b5d78b995e69375e6965e1ec078b1e678d78bb',
  'src/data/balance.ts':'2704f2a3604d2aab7ac68f08d52c790d78e3057e',
}
const M2_MODULES=['ticketLedger','observation','practiceArena'].map(m=>'src/engine/towerInk/'+m+'.ts')
// The optional probe imports *only* source modules in this immutable Git tree. No temp checkout,
// dependency install, network requests, production edits or player saves; Node handles ESM cycles.
async function actualM4(git:(...a:string[])=>string, sample=false) {
  const entries=git('ls-tree','-r',SYNC_SHA,'src').trim().split('\n')
  const blobs=new Map(entries.map(line=>{const m=line.match(/^\d+ blob ([a-f0-9]{40})\t(.+)$/)!;return[m[2],m[1]]}))
  const seen=new Set<string>(),scheme='verified-combat-tree://m4/'
  const keyNames=(value:Row,expected:string[])=>exact(Object.keys(value),expected)
  const hooks=registerHooks({
    resolve(s,ctx,next){
      if(s.startsWith(scheme))return{url:s,shortCircuit:true}
      if(!ctx.parentURL?.startsWith(scheme))return next(s,ctx)
      check(s.startsWith('.'),'sync.runtimeExternalImport',s)
      const scene=s.endsWith('?scene'),p=posix.normalize(posix.join(posix.dirname(ctx.parentURL.slice(scheme.length)),scene?s.slice(0,-6):s))
      const f=[p,p+'.ts',p+'/index.ts'].find(s=>blobs.has(s))
      check(f?.startsWith('src/')&&/\.(ts|js)$/.test(f),'sync.runtimeRelativeImport',p)
      return{url:scheme+f+(scene?'?scene':''),shortCircuit:true}
    },
    load(url,ctx,next){
      if(!url.startsWith(scheme))return next(url,ctx)
      const f=url.slice(scheme.length).replace(/\?scene$/,''),blob=blobs.get(f)
      check(f.startsWith('src/')&&/\.(ts|js)$/.test(f)&&!!blob,'sync.runtimeRead',f)
      seen.add(f);return{format:'module',source:stripTypeScriptTypes(git('cat-file','blob',blob!),{mode:'transform'}),shortCircuit:true}
    },
  })
  try {
    const imp=(path:string)=>import(scheme+path)
    const mod=await imp(M2_MODULES[0]),obs=await imp(M2_MODULES[1]),pr=await imp(M2_MODULES[2])
    check(keyNames(mod,['TicketLedger']) && keyNames(pr,['runPracticeEncounter'])&&keyNames(obs,
      ['observationWriter','arenaPhase','attachAttempt','observeImpact','closeImpact','finishAttempt']),'sync.actualExports')
    const L=mod.TicketLedger, checks:Record<string,boolean>={}
    const pass=(n:string,b:boolean)=>{check(b,'sync.actual.'+n);checks[n]=true}
    const full=inputs().c5.runtimeBinding.fullKeys as string[]
    const meta={sourceSHA:SYNC_SHA,srcTree:SYNC_SRC,rulesVersion:'V15.I',saveEpoch:'22',encounterMode:'tower',attemptID:'actual',seed:17,setupFingerprint:'s',inputTapeHash:'t'}
    const history:Row[]=[], writer=obs.observationWriter(meta,(r:Row)=>history.push(r))
    const aRule={limit:2,hardLockTicks:12,actionTicks:2,maxTargets:2,range:3.5}
    const bRule={limit:2,hardLockTicks:12,actionTicks:2,maxTargets:2,range:3.5,protection:'ward',recoveryTicks:20}
    const mk=(observe=writer)=>new L('actual','phaseA',{gather:aRule,intercept:bRule},observe)
    const offer=(l:any,id:string,tick=100,actorUID='actor',open=tick,close=tick+4,phaseID='phaseA',kind='attack')=>
      l.issueRootEvent('native','player',tick,{eventUID:id,kind,actorUID,phaseID,sourceHp:100,targetUIDs:['b','a'],open,close})
    const claim=(id:string,family:string,tick=100,actorUID='actor',phaseID='phaseA')=>({rootEventID:id,origin:'native',tick,family,
      actor:{uid:actorUID,hp:100,phaseID},targets:['b','a'].map(uid=>({uid,hp:90,phaseID,distance:1,lineOfSight:true,hit:true}))})
    for(const [index,order] of [['gather','intercept'],['intercept','gather']].entries()){
      const l=mk(),id=offer(l,'one'),a=l.consumeTicket(claim(id,order[0])),b=l.consumeTicket(claim(id,order[1]))
      pass('sameRootAcrossFamiliesOrder'+index,a.accepted&&a.rootEventID===id&&a.parentID===id&&a.origin==='derived'&&a.energy===0&&a.actionAt===102&&
        eq(a.targetUIDs,['a','b'])&&keyNames(a,['accepted','origin','rootEventID','parentID','targetUIDs','actionAt','energy'])&&!b.accepted&&b.rejection==='SPENT'&&keyNames(b,['accepted','rejection']))
    }
    {
      const l=mk(),r1=offer(l,'a'),r2=offer(l,'b',100,'actor2')
      pass('separateNativeContactsSameTick',r1!==r2&&l.consumeTicket(claim(r1,'gather')).accepted&&l.consumeTicket(claim(r2,'intercept',100,'actor2')).accepted)
      pass('allActualObservationKeys',history.length===6&&history.every(row=>keyNames(row,full)&&Object.isFrozen(row)&&row.type==='ticket'&&row.causeID===row.rootEventID))
      pass('unsuccessfulNoExtraUse',history.filter(row=>row.rejection==='SPENT').every(row=>row.accepted===false&&row.before===row.after))
    }
    {
      const l=mk(),r=offer(l,'distinct',100,'actor',102,108)
      const kind=(q:Row)=>l.consumeTicket(q).rejection
      const alter=(f:(q:Row)=>void)=>{const q=claim(r,'gather',102);f(q);return q}
      pass('earlyAndHalfOpenEnd',kind(claim(r,'gather',101))==='OUTSIDE_WINDOW'&&kind(claim(r,'gather',108))==='OUTSIDE_WINDOW')
      pass('derivedCannotConsume',kind(alter(q=>q.origin='derived'))==='DERIVED'&&kind(alter(q=>q.parentID='other'))==='DERIVED')
      pass('geometryAndGeneration',kind(alter(q=>q.targets[0].hp=0))==='INVALID_TARGET'&&kind(alter(q=>q.targets[0].distance=4))==='RANGE'&&
        kind(alter(q=>q.targets[0].lineOfSight=false))==='MISS'&&kind(alter(q=>q.actor.phaseID='later'))==='INVALID_ACTOR')
      pass('wrongFamilyNoDebit',kind(claim(r,'no-such-rule',102))==='UNKNOWN_FAMILY'&&l.consumeTicket(claim(r,'gather',107)).accepted)
      const r2=offer(l,'last',108,'actor',108,200)
      pass('familyLockReleaseExact',kind(claim(r2,'gather',118))==='FAMILY_LOCK'&&l.consumeTicket(claim(r2,'gather',119)).accepted)
      pass('phaseChangesDropRootsKeepLimit',l.enterPhase('phaseB',120)&&kind(claim(r2,'gather',135,'actor','phaseB'))==='UNKNOWN_ROOT'&&
        kind(claim(offer(l,'new',135,'actor',135,140,'phaseB'),'gather',135,'actor','phaseB'))==='LIMIT')
      pass('sameEventNeverReissued',offer(l,'last',135,'actor',135,136,'phaseB')===null)
      l.finish();pass('afterFinishClosed',offer(l,'never',140,'actor',140,144,'phaseB')===null&&kind(claim('absent','gather',140))==='TERMINAL')
    }
    {
      const l=mk(),e={eventUID:'immutable1',kind:'attack',sourceHp:90,phaseID:'phaseA',targetUIDs:['a'],open:0,close:1}
      pass('derivedSuppressedAtIssuer',l.issueRootEvent('derived','player',0,e)===null&&l.issueRootEvent('native','player',0,{...e,parentID:'copy'})===null)
      pass('zeroHealthIssuerRejected',l.issueRootEvent('native','player',0,{...e,sourceHp:0})===null)
      const badWriter=obs.observationWriter(meta,()=>{throw new Error('ordinary telemetry failure')})
      const f=mk(badWriter),r=offer(f,'paid')
      pass('sinkExceptionNotRefunded',f.consumeTicket(claim(r,'intercept')).accepted && f.consumeTicket(claim(r,'gather')).rejection==='SPENT')
    }
    {
      const rules={p:{...bRule,hardLockTicks:1,actionTicks:1},other:{...bRule,hardLockTicks:1,actionTicks:1}}
      const l=new L('actual','phaseA',rules,writer)
      const first=offer(l,'wing'),next=offer(l,'other-wing',100,'actor2',100,140)
      pass('targetProtectionCrossFamily',l.consumeTicket(claim(first,'p')).accepted&&
        l.consumeTicket(claim(next,'other',119,'actor2')).rejection==='IMMUNE'&&l.consumeTicket(claim(next,'other',120,'actor2')).accepted)
      const t=Number.MAX_SAFE_INTEGER-5,f=mk(),r=offer(f,'max',t,'actor',t,t+1)
      pass('absoluteDeadlinesOverflowReject',f.consumeTicket(claim(r,'gather',t)).rejection==='OVERFLOW'&&
        f.consumeTicket(claim(r,'intercept',t)).rejection==='OVERFLOW')
    }
    // Independent oracle for the production transport (no reference-ledger calls). An accepted
    // path after each invalid submission proves that the invalid request has not consumed its root.
    let prng=0x61a529d3
    const random32=()=>{prng^=prng<<13;prng^=prng>>>17;prng^=prng<<5;return prng>>>0}
    const codes:Record<string,number>={},records:string[]=[]
    const caseCount=1200
    for(let i=0;i<caseCount;i++){
      const ra=random32(), targetMax=1+ra%2, phase='phaseA', t=[0,120,4096,2**31,Number.MAX_SAFE_INTEGER-50000][i%5]+random32()%97
      const span=72+random32()%73, delay=48+random32()%49, start=t+delay, hit=start+random32()%span
      const A=(i%2===0?'gather':'synergy'),B=(i%2===0?'synergy':'gather'),cd=[1,2,12,240,1200,8192][Math.floor(i/5)%6]
      const rrule={limit:2,hardLockTicks:cd,actionTicks:1,maxTargets:targetMax,range:3}
      const l=new L('independent.'+i,phase,{gather:rrule,synergy:rrule})
      const id=offer(l,'root.'+i,t,'actor',start,start+span),id2=offer(l,'second.'+i,t,'actor2',start,start+span)
      const good=()=>{const q=claim(id,A,hit);q.targets=q.targets.slice(0,targetMax);return q}
      const bad:Row=good(); let expected:string
      switch(i%14){
        case 0:bad.tick=start+span;expected='OUTSIDE_WINDOW';break
        case 1:bad.tick=start-1;expected='OUTSIDE_WINDOW';break
        case 2:bad.tick=NaN;expected='OUTSIDE_WINDOW';break
        case 3:bad.targets[0].distance=3.00001;expected='RANGE';break
        case 4:bad.targets[0].distance=Infinity;expected='RANGE';break
        case 5:bad.targets[0].lineOfSight=false;expected='MISS';break
        case 6:bad.targets[0].hit=false;expected='MISS';break
        case 7:bad.actor.hp=0;expected='INVALID_ACTOR';break
        case 8:bad.actor.phaseID='expired';expected='INVALID_ACTOR';break
        case 9:bad.targets[0].hp=0;expected='INVALID_TARGET';break
        case 10:bad.parentID=id;expected='DERIVED';break
        case 11:bad.rootEventID='unissued';expected='UNKNOWN_ROOT';break
        case 12:bad.targets=[];expected='TARGET_COUNT';break
        default:bad.targets[0].uid='unlisted';expected='INVALID_TARGET'
      }
      const rejected=l.consumeTicket(bad),paid=l.consumeTicket(good()),again=l.consumeTicket({...good(),family:B})
      const parallel=l.consumeTicket({...good(),rootEventID:id2,family:B,actor:{...good().actor,uid:'actor2'}})
      const lockUntil=hit+cd,issued=offer(l,'third.'+i,hit,'actor3',hit,lockUntil+1)
      const third={...good(),rootEventID:issued,actor:{...good().actor,uid:'actor3'},tick:lockUntil-1}
      check(rejected.rejection===expected&&paid.accepted&&paid.energy===0&&again.rejection==='SPENT'&&parallel.accepted&&
        l.consumeTicket(third).rejection==='FAMILY_LOCK'&&l.consumeTicket({...third,tick:lockUntil}).accepted,'sync.actual.seeded',i)
      codes[expected]=(codes[expected]??0)+1;records.push([i,t,start,span,hit,targetMax,A,B,cd,expected].join('/'))
    }
    const runtimeFuzz={groups:caseCount,seed:'0x61a529d3',decisionsChecked:caseCount*6,firstRefusalCounts:codes,digest:sha(records.join('\n')+'\n'),
      scope:'Actual pinned M4 TicketLedger: rejected, valid after rejection, same-root across families, independent root on same tick, family lock before/end.'}
    const sv=await imp('src/engine/saveEngine.ts'),fusion=await imp('src/engine/towerFusion.ts'),arena=await imp('src/engine/towerInk/index.ts')
    const state=sv.createGrandInitialState(100);state.realmIndex=4;state.daoTiers.alchemy_sage=2;state.bestTowerWave=state.towerPeakWave=149
    state.spiritStones=765;state.battlePillSlots=['battle_fury','battle_life'];state.pills.battle_fury=state.pills.battle_life=1
    const before=JSON.stringify(state),save=sv.serializeSave(state,9),plan={auto:true,form:'sword',stance:'A',ecology:true}
    const opts={attemptID:'r15-verify',sourceSHA:SYNC_SHA,srcTree:SYNC_SRC,saveEpoch:'22'}
    const setup=fusion.makeHordeSetup(state,plan,150),duel=arena.runInkDuel(setup)
    const no=()=>{throw Error('unexpected clock or RNG access in trial')}
    const rng=Math.random,now=Date.now
    let trial:Row,trial2:Row,borrowed:Row
    try{
      Math.random=no;Date.now=no
      trial=pr.runPracticeEncounter(state,plan,150,opts);trial2=pr.runPracticeEncounter(state,plan,150,opts)
      borrowed=pr.runPracticeEncounter(state,{...plan,guardians:['wu_yong','feng_jiuge'],form:'star',stance:'B'},15,
        {...opts,attemptID:'borrowed',seed:13,tape:[{tick:1,input:{type:'q'}}]})
    } finally {Math.random=rng;Date.now=now}
    const rejected=(run:()=>unknown)=>{try{run();return false}catch{return true}}
    pass('practiceSourceShape',keyNames(trial,inputs().c4.runtimeBinding.practiceResult)&&keyNames(trial.summary,inputs().c4.runtimeBinding.summaryKeys))
    pass('matchesUnsettledProductionDuel',Object.keys(trial.summary).every(k=>eq(duel[k],trial.summary[k]))&&trial.seed===setup.eventSeed)
    pass('pureDeterministicDuplicate',eq(trial,trial2)&&trial.encounterMode==='practice'&&trial.hz===120)
    pass('allPracticeWireRows',trial.observations.every((r:Row)=>Object.isFrozen(r)&&keyNames(r,full)&&r.sourceSHA===SYNC_SHA&&r.srcTree===SYNC_SRC&&r.encounterMode==='practice'&&r.attemptID===opts.attemptID))
    pass('oneRealTerminalNoAward',trial.observations.filter((r:Row)=>r.terminal).length===1&&trial.observations.at(-1).type===trial.summary.reason&&trial.observations.at(-1).tick===trial.summary.ticks)
    pass('borrowedPairSeparated',eq(borrowed.guardians,['wu_yong','feng_jiuge'])&&borrowed.encounterMode==='practice'&&borrowed.attemptID!==trial.attemptID&&borrowed.seed===13)
    pass('invalidOverridesReject',rejected(()=>pr.runPracticeEncounter(state,{guardians:['bo_qing','bo_qing']},15,opts))&&rejected(()=>pr.runPracticeEncounter(state,{},-1,opts))&&rejected(()=>pr.runPracticeEncounter(state,{},15,{seed:NaN})))
    pass('sourceStateAndSaveIdentical',JSON.stringify(state)===before&&sv.serializeSave(state,9)===save)
    if(sample){const e=inputs().c4.exams.find((v:Row)=>v.floor===150)!;return {context:Object.fromEntries(contextKeys.map(k=>[k,trial.observations.at(-1)[k]])),floor:150,examId:e.questionId,rows:trial.observations,form:'sword',practiceReady:true,legalRouteIds:e.routeIds}}
    return {sourceModulesRead:seen.size,runtimeFuzz,groupChecks:checks,groupCount:Object.keys(checks).length,practice:{floor:150,seed:trial.seed,
      summary:trial.summary,observations:trial.observations.length,lastType:trial.observations.at(-1).type,sourceStateAndSaveIdentical:true},
      checkout:'none; exact Git production source modules loaded in memory by Node 24, no package dependency, UI or store settlement'}
  } finally {hooks.deregister()}
}

async function codex2Probe(sample=false){
  const git=(...args:string[])=>execFileSync('git',args,{cwd:repo,encoding:'utf8',maxBuffer:4*1024*1024})
  check(git('rev-parse',SYNC_SHA+':src').trim()===SYNC_SRC,'sync.srcTree')
  const all=git('ls-tree','-r','--name-only',SYNC_SHA).trim().split('\n')
  const absent=M2_MODULES.filter(p=>!all.includes(p))
  check(absent.length===0,'sync.m2Snapshot',absent)
  for(const [i,id] of ['e83c40eb425267641382f0465f7a5c18a9d1b5f3','7169129e168ab16944a032c33162a22af244c2f7','e06ef8d54795c2fd3c33d0929f573e0513f8497a'].entries())check(git('rev-parse',SYNC_SHA+':'+M2_MODULES[i]).trim()===id,'sync.m2Blob',id)
  check(git('rev-parse',SYNC_SHA+':'+QUOTE_MODULE).trim()==='931dd5ad7179801c2eb7721fa875a16eac9f5d75','sync.quoteBlob')
  const d=inputs();runtimeBinding(d)
  const ledgerSrc=git('show',SYNC_SHA+':'+M2_MODULES[0]), obsSrc=git('show',SYNC_SHA+':'+M2_MODULES[1]), prSrc=git('show',SYNC_SHA+':'+M2_MODULES[2])
  function interfaceProps(raw:string,name:string){
    const at=raw.indexOf('interface '+name+' ');check(at>=0,'sync.interfaceMissing',name)
    const top=raw.indexOf('{',at),end=raw.indexOf('\n}',top);check(top>=at&&end>top,'sync.interfaceBraces',name)
    return [...raw.slice(top+1,end).matchAll(/^\s*(?:readonly\s+)?(\w+)(\?)?:\s*([^\n]+)$/gm)].map(m=>({
      name:m[1],optional:m[2]==='?',type:m[3].replace(/\/\/.*$/,'').trim().replace(/;$/,'').trim()}))
  }
  for(const type of ['FamilyRule','NativeEvent','TicketRequest']) {
    const props=interfaceProps(ledgerSrc,type),wire=d.c1.runtimeBinding.wireTypes[type]
    for(const opt of [false,true]) check(eq(props.filter(x=>x.optional===opt).map(x=>x.name),wire[opt?'optional':'required']),'sync.ledger.signature.'+type)
  }
  const actualObs=interfaceProps(obsSrc,'Observation'),docObs=interfaceProps(numerical,'Observation')
  check(eq(actualObs,docObs)&&eq(actualObs.map(x=>x.name),d.c5.runtimeBinding.fullKeys),'sync.observation.namesTypesNullability')
  check(exact([...ledgerSrc.matchAll(/return reject\('([A-Z_]+)'\)/g)].map(m=>m[1]),rejectionKeys),'sync.rejectionLiterals')
  check(eq(interfaceProps(prSrc,'PracticeOptions').map(x=>x.name),d.c4.runtimeBinding.practiceOptions)&&
    interfaceProps(prSrc,'PracticeOptions').every(x=>x.optional)&&prSrc.includes("'form' | 'stance' | 'auto' | 'attachedDao'")&&
    prSrc.includes('guardians?: readonly GuardianId[]'),'sync.practiceOptions')
  if(sample)return await actualM4(git,true)
  // All imports of the pinned, pure price path are resolved to these five exact blobs. No checkout,
  // package resolution, ambient URL fetch, dynamic import of caller paths or dependency installation.
  const visited=new Map<string,string>()
  function moduleURL(path:string):string{
    if(visited.has(path))return visited.get(path)!
    check(Object.hasOwn(priceFiles,path)&&git('rev-parse',SYNC_SHA+':'+path).trim()===priceFiles[path],'sync.moduleBlob',path)
    const js=stripTypeScriptTypes(git('show',SYNC_SHA+':'+path),{mode:'strip'})
      .replace(/(\bfrom\s+['"])(\.[^'"]+)(['"])/g,(_,a:string,s:string,b:string)=>
        a+moduleURL(posix.normalize(posix.join(posix.dirname(path),s))+'.ts')+b)
    const url='data:text/javascript;base64,'+Buffer.from(js).toString('base64')
    visited.set(path,url);return url
  }
  const m=await import(moduleURL(PRICE_MODULE))
  check(visited.size===Object.keys(priceFiles).length&&exact(Object.keys(m),['compileClaims','domainBudget']),'sync.runtimeExports')
  const c=(eventID:string,axis:string,value:number,active?:boolean)=>({eventID,axis,value,active})
  const root=(list:Row[],domain=5)=>m.domainBudget(domain,list)
  const reject=(op:()=>unknown)=>{try{op();return false}catch(e){return e instanceof RangeError}}
  const approx=(a:number,b:number)=>Math.abs(a-b)<1e-12
  const manual=(L:number,p:number,w:number,U:number,c:number,penalty:number)=>{
    return Math.exp(penalty)*(1+(L**.88-1)*(.2*Math.min(1,p/.6)+.32*w/(w+.8)+.48*U/(U+2.6)))*(1+(L**.12-1)*c/(c+1.1))
  }
  const cs=[c('h/p','p',.3),c('h/w','w',.8),c('h/u','equipment',2.6),c('h/c','c',1.1,true),c('h/e','e',1.5),c('h/penalty','world',-.1)]
  const fields=JSON.stringify(cs),x=root(cs)
  const checks:Record<string,boolean>={
    empty:root([]).spread===1&&root([]).survival===1,
    oracle:approx(x.spread,manual(4.5,.3,.8,2.6,1.1,-.1))&&approx(x.survival,1+(Math.sqrt(4.5)-1)*.5),
    independentE:root(cs.filter(z=>z.axis!=='e')).spread===x.spread,
    noCondition:root([c('z','c',9,false)]).spread===1&&root([c('z','c',9)]).spread===1,
    netPenalty:approx(root([c('p','cultivation',-.3),c('m','world',-.2)]).spread,Math.exp(-.5)),
    splitU:root([c('A','world',2.6)]).spread===root([c('A','equipment',1.3),c('B','guardian',1.3)]).spread,
    duplicateAcrossAxes:reject(()=>root([c('u','world',0),c('u','e',1)])),
    trimmedDuplicate:reject(()=>root([c(' X ','cultivation',1),c('X','e',1)])),
    twoPrimary:reject(()=>root([c('p1','p',.3),c('p2','p',.3)])),
    emptyID:reject(()=>root([c('  ','e',1)])),
    nonFinite:reject(()=>root([c('m','world',NaN)]))&&reject(()=>root([c('m','world',Infinity)])),
    noMutation:JSON.stringify(cs)===fields,
    anchors:eq([1,2,5,6,9,12].map(d=>root([],d).L),[2.5,2.5,4.5,4.5,5.8,5.8]),
    invalidScale:reject(()=>m.domainBudget(5,[],0))&&reject(()=>m.domainBudget(Infinity,[],1)),
    bounded:root(cs).spread<=root(cs).L&&root(cs).survival<=Math.sqrt(root(cs).L),
  }
  for(const [k,v] of Object.entries(checks))check(v,'sync.probe.'+k)
  return {sourceSHA:SYNC_SHA,srcTree:SYNC_SRC,realModuleBlobs:visited.size,pricingAssertions:Object.keys(checks).length,
    pricingSpot:{spread:x.spread,survival:x.survival,L:x.L},runtime:await actualM4(git),
    warning:'Direct M4 runtime probes do not implement the proposed Q1–Q8, new guardian/weapon, boss/abyss configs or prove their win rates.'}
}

const W1_SHA='75d20056dd02ad269729336f8475342de2c3379c'
const W1_SRC='93fc5a7866a4a99546632b511add0e28b537b74e'
const contextKeys='sourceSHA srcTree rulesVersion saveEpoch encounterMode attemptID seed setupFingerprint inputTapeHash'.split(' ')
const eventKeys='tick rootEventID parentID origin sourceUID targetUID partUID phaseID castUID family type before after unit causeID accepted rejection terminal'.split(' ')
const familyReq='limit hardLockTicks actionTicks maxTargets range'.split(' ')
const nativeReq='eventUID kind phaseID sourceHp targetUIDs open close'.split(' ')
const ticketReq='rootEventID origin tick family actor targets'.split(' ')
const rejectionKeys='TERMINAL DERIVED UNKNOWN_ROOT UNKNOWN_FAMILY OUTSIDE_WINDOW SPENT INVALID_ACTOR TARGET_COUNT INVALID_TARGET RANGE MISS LIMIT FAMILY_LOCK ACTION_COST IMMUNE OVERFLOW'.split(' ')
const modes=['daily_raid','true_kill']
const chrono=(w:Row)=>int(w.telegraphTicks,48,96)&&w.openTick===w.telegraphTicks&&int(w.windowTicks,72,144)&&w.closeTick===w.openTick+w.windowTicks
function runtimeBinding(d:Inputs){
  for(const [k,x] of Object.entries(d))check(x.runtimeBinding?.codex2SHA===SYNC_SHA&&x.runtimeBinding.srcTree===SYNC_SRC&&x.runtimeBinding.observationTypeTarget==='Observation.type','r15.binding.pin',k)
  const a=d.c1.runtimeBinding,b=d.c2.runtimeBinding,c=d.c3.runtimeBinding,e=d.c4.runtimeBinding,f=d.c5.runtimeBinding
  check(eq(a.nativeKindByDesignTrigger,{nativeAttack:'attack',nativeHitTaken:'hit',nativeCast:'cast',nativeProjectile:'projectile'})&&
    eq(a.wireTypes.FamilyRule.required,familyReq)&&eq(a.wireTypes.NativeEvent.required,nativeReq)&&eq(a.wireTypes.TicketRequest.required,ticketReq)&&
    eq(a.wireTypes.FamilyRule.optional,['protection','recoveryTicks'])&&eq(a.wireTypes.NativeEvent.optional,['parentID','actorUID'])&&eq(a.wireTypes.TicketRequest.optional,['parentID'])&&
    eq(a.actorFields,['uid','hp','phaseID'])&&eq(a.targetFields,[...a.actorFields,'distance','lineOfSight','hit'])&&exact(a.runtimeRejections,rejectionKeys)&&
    eq(a.rejectedKeys,['accepted','rejection'])&&a.preflightRejectionsAreDesignDomain===true,'r15.binding.ledger')
  check(b.nativeKindByDesignTrigger.nativeAttack==='attack'&&b.runtimeRejectedField==='rejection'&&b.noBudgetClaimFromObservedHit===true,'r15.binding.synergy')
  check(eq(f.contextKeys,contextKeys)&&eq(f.eventKeys,eventKeys)&&eq(f.fullKeys,[...contextKeys,...eventKeys])&&eq(c.observation.keys,f.fullKeys)&&
    c.observation.ticketReceiptIsMilestone===false&&eq(f.modes,['tower','daily_raid','true_kill','practice']),'r15.binding.observation')
  check(e.practiceFunction==='runPracticeEncounter'&&exact(e.practiceOverrides,['form','stance','auto','attachedDao','guardians'])&&
    exact(e.practiceOptions,['seed','tape','attemptID','sourceSHA','srcTree','saveEpoch'])&&exact(e.practiceResult,['encounterMode','attemptID','floor','seed','hz','form','stance','guardians','summary','observations'])&&
    exact(e.summaryKeys,['won','ticks','hp','enemyHp','reason','dodges','interrupts','casts']),'r15.binding.practice')
  return{pinnedCodex2SHA:SYNC_SHA,srcTree:SYNC_SRC,transportFields:27,rejectionCodes:16,
    scope:'Installed production ABI. Newly proposed identity, action and examination hooks require caller integration.'}
}
function worldTable(w:Row,d:Inputs){
  check(w.sourceSHA===W1_SHA&&w.srcTree===W1_SRC&&w.hz===120,'r15.world.base')
  const contract=source('src/data/playerLoopContract.ts'),worldSrc=source('src/engine/towerInk/worldBossArena.ts')
  const roster=[...section(contract,'export const WORLD_BOSS_SPECS:','] as const;').matchAll(/\bid: '(\w+)',[\s\S]*?name: '([^']+)',[\s\S]*?raidUnlockStage: (\d+),[\s\S]*?killUnlockStage: (\d+),[\s\S]*?mechanic: '(\w+)',/g)]
  const durations=modes.map((_,i)=>Number(contract.match(new RegExp('WORLD_BOSS_'+(i?'KILL':'RAID')+'_DURATION_SEC = (\\d+)'))?.[1])*120)
  check(roster.length===5&&eq(durations,[9000,14400]),'r15.world.authority')
  const m=table(w.mechanicWindows,'windowId','r15.world.windows')
  check(m.size===8&&w.worldModes.length===10&&exact([...m.values()].map(v=>v.mechanic+'/'+v.mode),roster.slice(0,4).flatMap(v=>modes.map(k=>v[5]+'/'+k))),'r15.world.coverage')
  for(const x of m.values()){
    const v=x.manual,a=x.auto
    check(chrono(x)&&str(x.rootBinding)&&obj(x.geometry)&&str(a.path)&&a.latencyArtificiallyAdded===0&&
      int(v.exampleContactTick,x.openTick,x.closeTick-1)&&int(v.followthroughTicks)&&v.referenceMilestoneTick===v.exampleContactTick+v.followthroughTicks&&
      a.referenceMilestoneTick-v.referenceMilestoneTick===v.referenceSavedTicks&&v.savedTicksMax===a.referenceMilestoneTick-x.openTick-v.followthroughTicks&&
      v.savedTicksMin===a.referenceMilestoneTick-(x.closeTick-1)-v.followthroughTicks&&str(x.observation.type)&&x.observation.candidateNotM4Emission===true,'r15.world.timeline',x.windowId)
  }
  for(const bm of roster)for(const [idx,mode] of modes.entries()){
    const r=w.worldModes.filter((v:Row)=>v.bossId===bm[1]&&v.mode===mode)
    const expected=[...m.values()].filter(v=>v.mode===mode&&(bm[5]==='chaos_dual_rotation'||v.mechanic===bm[5])).map(v=>v.windowId)
    check(r.length===1&&r[0].name===bm[2]&&r[0].unlockStage===Number(bm[3+idx])&&r[0].mechanic===bm[5]&&r[0].limitTicks===durations[idx]&&
      exact(r[0].windowIds,expected)&&r[0].terminalPolicy.answerProvesVictory===false,'r15.world.mode',bm[1]+'/'+mode)
  }
  const mechanicsByName=Object.fromEntries(['shell','bones','fire','core'].map((k,i)=>[k,roster[i][5]]))
  const pairsLine=worldSrc.match(/const pairs = \[([^\n]+)\] as const/)?.[1]??''
  const pairRows=[...pairsLine.matchAll(/\[(\w+), (\w+)\]/g)].map(z=>[mechanicsByName[z[1]],mechanicsByName[z[2]]])
  check(pairRows.length===6&&w.chaosPairs.length===6&&eq(w.evidence.chaosPairsObserved,pairRows),'r15.world.chaosSource')
  for(let i=0;i<6;i++){const p=w.chaosPairs.find((v:Row)=>v.seedResidue===i)
    check(p&&eq(p.mechanics,pairRows[i])&&modes.every(k=>eq(p.windowIdsByMode[k].map((id:string)=>m.get(id)?.mechanic),p.mechanics)&&
      p.windowIdsByMode[k].every((id:string)=>m.get(id)?.mode===k)),'r15.world.chaosPair',i)}
  const kings=d.c4.exams.filter((e:Row)=>e.bossId)
  check(w.kings.length===15&&new Set(w.kings.map((k:Row)=>k.floor)).size===15,'r15.kings.census')
  for(const k of w.kings){const e=kings.find((e:Row)=>e.floor===k.floor),win=d.c3.windows.find((r:Row)=>r.windowId===k.windowId)
    check(e&&win&&k.bossId===e.bossId&&k.role===e.role&&k.questionId===e.questionId&&k.cueId===e.cueId&&k.windowId===e.windowId&&k.diagnosisKey===e.diagnosisKey&&
      k.observationType===e.mastery.manualWitnessType&&eq(k.routeIds,e.routeIds)&&eq(k.cycle,e.timing)&&chrono(k)&&k.openTick===win.openTick&&k.closeTick===win.closeTick&&
      eq(k.firstAbsoluteWindow,[e.timing.firstTellTick+win.openTick,e.timing.firstTellTick+win.closeTick])&&k.noNewRewards===true&&eq(k.newFirstKillIds,[]),'r15.king.join',k.floor)}
  const ev=w.evidence
  check(ev.fullRuns.length===10&&w.worldModes.every((r:Row)=>ev.fullRuns.some((v:Row)=>v.bossId===r.bossId&&v.mode===r.mode&&v.tick===r.limitTicks&&
    v.status===(r.mode==='daily_raid'?'win':'timeout')))&&ev.boundaryCases.some((v:Row)=>v.mode==='daily_raid'&&v.barsBroken===0&&v.status==='win')&&
    ev.boundaryCases.some((v:Row)=>v.scenario==='same_tick_death'&&v.status==='lose'),'r15.world.evidence')
  return {worldModes:10,windows:8,seededChaosPairs:6,kings:15,frozenEngineRuns:ev.fullRuns.length,terminalFixtures:ev.boundaryCases.length}
}
function abyssTable(a:Row,d:Inputs){
  check(a.sourceSHA===SYNC_BASE&&a.srcTree===W1_SRC&&a.wave1DesignSHA===W1_SHA&&a.hz===120&&a.trackId==='T4'&&eq(a.range,[601,800])&&
    a.layout.requiredGrandTowerScale===600&&a.layout.bandSize===50&&a.layout.floorGroupSize===5&&a.layout.roomsPerBand===2,'r15.abyss.range')
  const rooms=table(a.rooms,'roomId','r15.abyss.rooms'), kits=table(a.kitProfiles,'kitId','r15.abyss.kits'),boons=table(a.boons,'boonId','r15.abyss.boons')
  check(rooms.size===8&&kits.size===6&&exact([...kits.keys()],ks)&&boons.size===12&&a.bands.length===4,'r15.abyss.census')
  const freq:Record<string,number>={}
  for(let i=0;i<4;i++){const b=a.bands[i]
    check(b.bandIndex===i&&b.minFloor===601+50*i&&b.maxFloor===650+50*i&&b.grandDomain===13+i&&b.roomIds.length===2&&b.roomIds.every((x:string)=>rooms.has(x)),'r15.abyss.band',i)
    for(let floor=b.minFloor;floor<=b.maxFloor;floor++){const id=b.roomIds[Math.floor((floor-b.minFloor)/5)%2];freq[id]=(freq[id]??0)+1}}
  check(Object.keys(freq).length===8&&Object.values(freq).every(n=>n===25),'r15.abyss.rotation',JSON.stringify(freq))
  const routes=new Map(d.c4.routes.map((v:Row)=>[v.routeId,v])) as Map<string,Row>
  const mapRows=(rs:Row[],a:string,b:string,aa:string[],bb:string[],classes:string[])=>{check(exact(rs.map(r=>r[a]+'/'+r[b]),aa.flatMap(x=>bb.map(y=>x+'/'+y)))&&rs.every(r=>classes.includes(r.classification)),'r15.abyss.matrix',a+'/'+b)}
  mapRows(a.kitMatchups,'kitId','roomId',ks,[...rooms.keys()],['spotlight','neutral','counter'])
  mapRows(a.boonMatchups,'boonId','kitId',[...boons.keys()],ks,['synergy','neutral','counter'])
  const rs=[...rooms.values()]
  check(exact(rs.map(r=>r.examId),qs),'r15.abyss.exams')
  for(const r of rs){
    const ids=r.autoRouteIds,paths=ids.map((x:string)=>routes.get(x))
    check(paths.length>=2&&paths.every((v:Row)=>v?.questionId===r.examId&&v.requiredGuardians.length===0&&v.requiresGu===0&&!v.requiresVenerable)&&
      new Set(paths.map((v:Row)=>v.tacticId)).size>=2&&new Set(paths.flatMap((v:Row)=>v.weaponFormIds)).size>=2,'r15.abyss.native',r.roomId)
  }
  for(const k of ks){const rows=a.kitMatchups.filter((r:Row)=>r.kitId===k)
    check(rows.some((r:Row)=>r.classification==='spotlight')&&rows.some((r:Row)=>r.classification==='counter'),'r15.abyss.noUniversal',k)}
  const sourceBoon=source('src/data/towerBoons.ts')
  for(const b of boons.values()){const m=sourceBoon.match(new RegExp("id: '"+b.boonId+"', name: '[^']+', rarity: '([^']+)'"));check(!!m&&m[1]===b.sourceRarity,'r15.abyss.realBoon',b.boonId)}
  for(const b of boons.values()){
    check(b.sourceEffectImported===false&&b.extraDamageBps===0&&b.extraTargets===0&&b.extraEnergy===0&&b.createsRoot===false&&
      b.requiredForPass===false&&b.maxChangesPerAttempt===1&&int(b.maxDelayTicks,0,22)&&typeof b.maxWaypointOffsetWorld==='number'&&b.maxWaypointOffsetWorld>=0&&b.maxWaypointOffsetWorld<=.9&&
      b.maxTurnDegrees>=0&&b.maxTurnDegrees<=30&&exact(b.offeredRoomIds,rs.filter(r=>r.offers.includes(b.boonId)).map(r=>r.roomId)),'r15.abyss.budget',b.boonId)
    for(const r of a.boonMatchups.filter((v:Row)=>v.boonId===b.boonId))check(r.classification===(b.positiveKitIds.includes(r.kitId)?'synergy':b.counterKitIds.includes(r.kitId)?'counter':'neutral'),'r15.abyss.boonClass',r.boonId+'/'+r.kitId)
  }
  const grade=(r:string)=>r==='spotlight'?2:r==='neutral'?1:0
  const score=(k:string,r:string)=>grade(a.kitMatchups.find((v:Row)=>v.kitId===k&&v.roomId===r).classification)
  for(const k of ks)for(const j of ks)if(k!==j)check(rs.some(r=>score(k,r.roomId)>score(j,r.roomId)),'r15.abyss.pairwiseDominance',k+'/'+j)
  return {bands:4,rotatedFloors:200,rooms:8,kits:6,matchups:48,boons:12,boonMatchups:72,roomCoverage:freq}
}
function diagnosisTable(a:Row,d:Inputs){
  check(a.pinnedCodex2SHA===SYNC_SHA&&a.pinnedCodex2SrcTree===SYNC_SRC&&a.wave1SHA===W1_SHA&&a.hz===120&&
    eq(a.contextKeys,contextKeys)&&eq(a.rowKeys,eventKeys),'r15.diagnosis.schema')
  check(a.floorTable.length===48&&d.c4.exams.every((e:Row)=>a.floorTable.some((r:Row)=>r.floor===e.floor&&r.diagnosisKey===e.diagnosisKey&&r.examId===e.questionId&&
    r.bossId===e.bossId&&r.role===e.role&& r.nativeRouteIds.length>=2&&r.nativeRouteIds.every((id:string)=>e.routeIds.includes(id)&&d.c4.routes.find((p:Row)=>p.routeId===id)?.requiredGuardians.length===0))),'r15.diagnosis.floor')
  const profiles=table(a.evidenceProfiles,'examId','r15.diagnosis.profiles'),rules=table(a.rules,'id','r15.diagnosis.rules')
  check(exact([...profiles.keys()],qs)&&qs.every(q=>rules.has('MISS_'+q))&&a.rules.every((r:Row,i:number)=>int(r.priority)&&
    (i===0||r.priority>a.rules[i-1].priority)&&str(r.template)&&Array.isArray(r.params)&&exact([...r.template.matchAll(/\{([^}]+)\}/g)].map(m=>m[1]),r.params)),'r15.diagnosis.totalOrder')
  check(a.metrics.missingIsZero===false&&profiles.get('Q2').alternatives.length>=2&&
    exact(a.quotePolicy.unavailable,['INVALID_FLOOR','UNSUPPORTED_MODE','AUTO_ONLY','GRAND_ONLY']),'r15.diagnosis.failClosed')
  check(Array.isArray(a.testVectors)&&a.testVectors.length>=16&&new Set(a.testVectors.map((v:Row)=>v.name)).size===a.testVectors.length&&
    a.testVectors.every((v:Row)=>str(v.name)&&rules.has(v.expect))&&rules.size<=new Set(a.testVectors.map((v:Row)=>v.expect)).size,'r15.diagnosis.counterexamples')
  return{floors:a.floorTable.length,profiles:profiles.size,priorityRules:rules.size,fixtures:a.testVectors.length}
}
function htmlTable(d:Inputs,html:string){
  const scripts=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)]
  let count=0
  for(const k of Object.keys(paths) as (keyof Inputs)[]){
    const tags=scripts.filter(s=>new RegExp('\\bid=["\']spec-'+k+'["\']').test(s[1]))
    check(tags.length===1&&/\btype=["']application\/json["']/.test(tags[0][1])&&tags[0][1].includes(paths[k]),'r15.html.dataTag',k)
    check(eq(JSON.parse(tags[0][2]),d[k]),'r15.html.dataDrift',k);count++
  }
  check(!/<(?:script|iframe|link|img)\b[^>]*\b(?:src|href)=["'](?:https?:|\/\/)/i.test(html)&&!/<iframe\b/i.test(html),'r15.html.externalAsset')
  check(html.includes('AudioContext')&&html.includes('prefers-reduced-motion'),'r15.html.soundMotion')
  return{datasets:count,embeddedRecords:{guardianNodes:d.c1.nodes.length,synergies:d.c2.synergies.length,windows:d.c3.windows.length,exams:d.c4.exams.length,cues:d.c5.cues.length},
    staticCheckOnly:true}
}
function blueprintTable(bp:string,cases:string){
  const items=[...cases.matchAll(/^\|\s*(T\d{3,4})\s*\|(.+)$/gm)],ids=items.map(v=>v[1])
  check(items.length>=80&&new Set(ids).size===items.length&&items.every((m,i)=>Number(m[1].slice(1))===i+1&&m[2].split('|').filter(t=>t.trim()).length>=3),'r15.blueprint.cases')
  check(/^```(?:ts|typescript)\b/m.test(bp)&&['FamilyRule','NativeEvent','TicketRequest','routesAfterBan','absoluteWindow','familyRule','Extract<Node','as const'].every(k=>bp.includes(k)),'r15.blueprint.types')
  return{listedCases:items.length,scope:'Machine-counted distinct cases; this is not the number of shipped, executed vitest tests.'}
}
// Per-group native contact + same-root contention + recharge boundary + a real ban/room join.
// Fixed permutations cover every G0/form/ban and all 200 abyss floors; xorshift chooses the actual
// row, tick magnitude, legal sub-tick and the adversarial envelope. No Math.random or wall time.
function fuzz15(d:Inputs,wb:Row,abyss:Row){
  let state=0x15c65e01, assertions=0
  const next=()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return state>>>0}
  const rng=(n:number)=>next()%n
  const yes=(b:boolean,msg:string,i:number)=>{assertions++;check(b,'r15.fuzz.'+msg,i)}
  const rows:string[]=[],outcomes:Record<string,number>={},banPairs=new Set<string>(),rooms=new Set<string>(),groups=1200
  const g0s=d.c1.nodes.filter((n:Row)=>n.nodeKey==='G0'), qwindows=d.c3.windows, wwindows=wb.mechanicWindows
  const routes=new Map<string,Row>(d.c4.routes.map((r:Row)=>[r.routeId,r])), kitSet=new Map<string,Row>(abyss.kitProfiles.map((r:Row)=>[r.kitId,r]))
  const ga=Array.from(guardians.keys()), extremeBase=[0,119,120,4096,2**31,Number.MAX_SAFE_INTEGER-1_000_000]
  const hist=(r:string)=>outcomes[r]=(outcomes[r]??0)+1
  const h=(tick:number,target='live.1'):Contact=>({tick,target,live:true,withinRange:true,hasLOS:true,actualHit:true,count:1,origin:'native'})
  for(let i=0;i<groups;i++){
    const gp=g0s[(i*7)%15],sy=d.c2.synergies[(i*7)%30],which=rng(3)
    const win=which===0?wwindows[rng(wwindows.length)]:qwindows[rng(qwindows.length)]
    const g:Policy={family:gp.family,lock:gp.hardLockTicks,perBattle:gp.maxChargesPerBattle,perWave:gp.maxChargesPerBattle,targets:gp.maxTargets}
    const s:Policy={family:sy.consumeTicketFamily,lock:sy.hardLockTicks,perBattle:sy.maxProcsPerBattle,perWave:sy.maxProcsPerWave,targets:sy.maxTargets}
    const [a,b]=(i%2===0)?[g,s]:[s,g]
    const base=extremeBase[rng(extremeBase.length)]+rng(96),o=base+win.openTick,c=base+win.closeTick, t=o+rng(c-o)
    const l=new ReferenceLedger('case.'+i),p=l.offer('one',o,c), before=l.digest(),ch=rng(16)
    let contact=h(t), proof=p, expected:string
    switch(ch){
      case 0:contact.tick=o-1;expected='WINDOW_CLOSED';break
      case 1:contact.tick=c;expected='WINDOW_CLOSED';break
      case 2:contact.tick=NaN;expected='WINDOW_CLOSED';break
      case 3:contact.tick=.5;expected='WINDOW_CLOSED';break
      case 4:contact.tick=Infinity;expected='WINDOW_CLOSED';break
      case 5:contact.live=false;expected='NO_HIT';break
      case 6:contact.hasLOS=false;expected='NO_HIT';break
      case 7:contact.actualHit=false;expected='NO_HIT';break
      case 8:contact.withinRange=false;expected='NO_HIT';break
      case 9:contact.target='corpse';expected='NO_HIT';break
      case 10:contact.count=a.targets+1;expected='TARGET_LIMIT';break
      case 11:contact.count=0;expected='TARGET_LIMIT';break
      case 12:contact.origin='derived';expected='DERIVED';break
      case 13:proof={...p};expected='UNKNOWN_ROOT';break
      case 14:l.phase='stale';expected='STALE_PHASE';break
      default:l.wave=99;expected='STALE_PHASE'
    }
    const got=l.apply(a,proof,contact);hist(got)
    yes(got===expected&&l.digest()===before,'badEnvelopeNoDebit',i)
    l.phase=p.phase;l.wave=p.wave
    yes(l.apply(a,p,h(t))==='ACCEPT','originalReusable',i)
    const after=l.digest();yes(l.apply(b,p,h(t))==='ROOT_USED'&&l.digest()===after,'globalRoot',i)
    yes(l.apply(b,l.offer('separate',t,t+1),h(t))==='ACCEPT','independentRootSameTick',i)
    l.wave++ // New wave does not reset family cooldown or total attempt cap.
    const when=t+a.lock, fresh=l.offer('fresh',when-1,when+1),snap=l.digest()
    yes(l.apply(a,fresh,h(when-1))==='FAMILY_LOCKED' && l.digest()===snap,'underLock',i)
    const end=l.apply(a,fresh,h(when))
    yes(end===(a.perBattle===1?'BATTLE_CAP':'ACCEPT'),'exactLockEndpoint',i)
    const bg=ga[(i*7)%15],bf=forms[Math.floor(i/15)%5],ban={guardian:bg,form:bf};banPairs.add(bg+'/'+bf)
    const exam=d.c4.exams[(i*19)%48],valid=exam.routeIds.map((id:string)=>routes.get(id)!).filter((r:Row)=>available(r,ban))
    const distinct=new Set(valid.filter((r:Row)=>r.requiredGuardians.length===0).map((r:Row)=>r.tacticId))
    yes(distinct.size>=2,'jointBanFloor',i)
    const floor=601+(i*37)%200, band=abyss.bands.find((v:Row)=>v.minFloor<=floor&&floor<=v.maxFloor)
    yes(!!band,'bandExists',i)
    const room=abyss.rooms.find((v:Row)=>v.roomId===band.roomIds[Math.floor((floor-band.minFloor)/5)%2])!
    const kit=kitSet.get(ks[(i*5)%6])!,mc=abyss.kitMatchups.find((v:Row)=>v.kitId===kit.kitId&&v.roomId===room.roomId)
    rooms.add(room.roomId)
    yes(!!mc&&['spotlight','neutral','counter'].includes(mc.classification),'abyssJoin',i)
    const roomNative=new Set(room.autoRouteIds.map((id:string)=>routes.get(id)!).filter((r:Row)=>r.requiredGuardians.length===0&&available(r,ban)).map((r:Row)=>r.tacticId))
    // The abyss line promises 2 native routes with no premium build before bans; no blanket claim
    // of 2 after a further arbitrary form ban. This sample computes, rather than assumes, survivors.
    yes(roomNative.size>=1,'oneNativeAbyssAfterJointBan',i)
    rows.push([i,which,win.windowId,gp.guardianId,sy.synergyId,bg,bf,exam.floor,floor,kit.kitId,mc.classification,roomNative.size,ch,got,end,t].join('|'))
  }
  check(banPairs.size===75&&rooms.size===8&&Object.keys(outcomes).length===6,'r15.fuzz.coverage',outcomes)
  return {groups,seed:'0x15c65e01',generator:'xorshift32 + stratified indices; 10 assertions per group',
    assertions,distinctJointBans:banPairs.size,distinctAbyssRooms:rooms.size,invalidEnvelopeOutcomes:outcomes,
    caseDigestSHA256:sha(rows.join('\n')+'\n'),scope:'Reference ledger and configuration coverage, not engine wins.'}
}

const roundFiles={
  wb:'r15-worldboss-15kings.json',abyss:'r15-abyss-boons.json',diag:'r15-defeat-diagnosis-rules.json',
  html:'v15-combat-sandbox.html',bp:'wave2-code-ready/DATA_TABLES_BLUEPRINT.ts.md',cases:'wave2-code-ready/WAVE2_TEST_CASES.md',
} as const
function gate15(d:Inputs, part='all'){
  const artifactSHAs:Record<string,string>={}
  const raw=(s:string)=>{const v=read(dir+s);artifactSHAs[s]=sha(v);return v}
  const get=(k:'wb'|'abyss'|'diag')=>JSON.parse(raw(roundFiles[k]))
  if(part==='bindings')return runtimeBinding(d)
  if(part==='bosses')return worldTable(get('wb'),d)
  if(part==='abyss')return abyssTable(get('abyss'),d)
  if(part==='diagnosis')return diagnosisTable(get('diag'),d)
  if(part==='sandbox')return htmlTable(d,raw(roundFiles.html))
  if(part==='blueprint')return blueprintTable(raw(roundFiles.bp),raw(roundFiles.cases))
  if(part==='fuzz')return fuzz15(d,get('wb'),get('abyss'))
  const bindings=runtimeBinding(d),wb=get('wb'),abyss=get('abyss'),diag=get('diag')
  const html=raw(roundFiles.html),bp=raw(roundFiles.bp),catalog=raw(roundFiles.cases)
  const world=worldTable(wb,d),abyssProof=abyssTable(abyss,d),diagnosis=diagnosisTable(diag,d)
  const sandbox=htmlTable(d,html),blueprint=blueprintTable(bp,catalog),fuzz=fuzz15(d,wb,abyss)
  const cases:Row[]=[]
  function reject(id:string, expected:string, work:()=>unknown){
    let code='ACCEPT';try{work()}catch(err){code=err instanceof GateError?err.code:'unexpected-exception'}
    check(code===expected,'r15.mutantSurvivedOrWrongCheck',id+': '+code+' expected '+expected)
    cases.push({id,observedRejection:code})}
  reject('price-event masquerades as ledger root','r15.binding.ledger',()=>{const v=structuredClone(d);v.c1.runtimeBinding.wireTypes.TicketRequest.required[0]='eventID';runtimeBinding(v)})
  reject('paid receipt masquerades as finish','r15.binding.observation',()=>{const v=structuredClone(d);v.c3.runtimeBinding.observation.ticketReceiptIsMilestone=true;runtimeBinding(v)})
  reject('one world mode borrows another clock','r15.world.mode',()=>{const v=structuredClone(wb);v.worldModes[0].limitTicks++;worldTable(v,d)})
  reject('seeded chaos pairs reordered','r15.world.chaosPair',()=>{const v=structuredClone(wb);v.chaosPairs[0].mechanics.reverse();worldTable(v,d)})
  reject('guest gets a sixteenth first kill','r15.king.join',()=>{const v=structuredClone(wb);v.kings.find((k:Row)=>k.floor===195).newFirstKillIds=['new'];worldTable(v,d)})
  reject('manual promise exceeds earliest physically possible arrival','r15.world.timeline',()=>{const v=structuredClone(wb);v.mechanicWindows[0].manual.savedTicksMax++;worldTable(v,d)})
  reject('drop fifth floor by shifting band edge','r15.abyss.band',()=>{const v=structuredClone(abyss);v.bands[0].minFloor++;abyssTable(v,d)})
  reject('one kit gets every room as a spotlight','r15.abyss.noUniversal',()=>{const v=structuredClone(abyss);for(const r of v.kitMatchups)if(r.kitId==='K1')r.classification='spotlight';abyssTable(v,d)})
  reject('nonexistent boon offered as actual ID','r15.abyss.realBoon',()=>{const v=structuredClone(abyss),old=v.boons[0].boonId;v.boons[0].boonId='boon_FAKE';for(const r of v.boonMatchups)if(r.boonId===old)r.boonId=v.boons[0].boonId;abyssTable(v,d)})
  reject('T4 echo invents one damage basis point','r15.abyss.budget',()=>{const v=structuredClone(abyss);v.boons[0].extraDamageBps=1;abyssTable(v,d)})
  reject('missing observations treated as zero','r15.diagnosis.failClosed',()=>{const v=structuredClone(diag);v.metrics.missingIsZero=true;diagnosisTable(v,d)})
  reject('floor takes a different defeat key','r15.diagnosis.floor',()=>{const v=structuredClone(diag);v.floorTable[0].diagnosisKey=v.floorTable[1].diagnosisKey;diagnosisTable(v,d)})
  reject('two diagnoses have equal priority','r15.diagnosis.totalOrder',()=>{const v=structuredClone(diag);v.rules[1].priority=v.rules[0].priority;diagnosisTable(v,d)})
  reject('defeat fixture points at invented rule','r15.diagnosis.counterexamples',()=>{const v=structuredClone(diag);v.testVectors[0].expect='notARealOutcome';diagnosisTable(v,d)})
  reject('offline HTML references a remote script','r15.html.externalAsset',()=>htmlTable(d,html+'<script src="https://invalid.example/script.js"></script>'))
  reject('HTML keeps old settings after data changes','r15.html.dataDrift',()=>{const v=structuredClone(d);v.c4.exams[0].diagnosisKey='stale';htmlTable(v,html)})
  reject('duplicate blueprint test IDs','r15.blueprint.cases',()=>blueprintTable(bp,catalog.replace(/\|\s*T002\s*\|/,'| T001 |')))
  const docs=['R15_CODEX2_SYNC_AUDIT.md','R15_WORLDBOSS_15KINGS_SPEC.md','R15_ABYSS_BOONS_SPEC.md','R15_DEFEAT_DIAGNOSIS_RULES.md']
  for(const p of docs)check(raw(p).length>=800,'r15.artifact.short',p)
  const ix=raw('README.md')
  check(ix.trimEnd().split('\n').length<=80&&[...docs,...Object.values(roundFiles)].every(p=>ix.includes('('+p+')')),'r15.index')
  return {bindings,world,abyss:abyssProof,diagnosis,sandbox,blueprint,fuzz,malformedRoundSpecs:cases,artifactSHAs}
}

async function main() {
  check(Number(process.versions.node.split('.')[0])===24,'runtime.node24',process.version)
  const args=process.argv.slice(2);check(args.length<2 && args.every(a=>a==='--json'||a==='--codex2'||a==='--practice-sample'||a==='--r16-sources'||/^--part=(bindings|bosses|abyss|diagnosis|sandbox|blueprint|fuzz)$/.test(a)),'cli.args',args)
  if(args[0]==='--codex2'||args[0]==='--practice-sample'){console.log(JSON.stringify(await codex2Probe(args[0]==='--practice-sample'),null,2));return}
  const d=inputs();
  if(args[0]==='--r16-sources'){console.log(JSON.stringify(round16Handoff(repo,d,true),null,2));return}
  if(args[0]?.startsWith('--part=')){console.log(JSON.stringify(gate15(d,args[0].slice(7)),null,2));return}
  const result=validate(d), ledger=referenceCases(d), mutations=badInputs(d), round15=gate15(d) as Row
  const round16=round16Handoff(repo,d)
  const report={schemaVersion:'V15-DOT1-C6-R1.6',scope:'frozen combat design, reference state machine and real data mutation tests; not an engine win or playtest',
    baseSourceSHA:'51d7993656ea3dc5174e6cc88e0febb79cbb471f',inputSHAs,sourceSHAs,result,ledger,mutations,round15,round16,
    releaseGates:['No V15 production win rate proved. Replay all 48 exams on integrated exact source tree at 120Hz with fixed seed, setup and input tapes.',
      'Q4 real HP loss vs miss, Q5 joint bans/native routes and Auto benchmark need actual paired engine replays.',
      'Pinned Codex 2 M4 transport, ledger and F150 isolated practice are probed by --codex2. Integrated C1–C5 trigger/cost/effect wiring, real 48-floor outcomes, world/abyss candidate schedules and production dual-client UX remain unverified.']}
  const wire=JSON.stringify(report,null,2)+'\n'
  if(args[0]==='--json'){process.stdout.write(wire);return}
  check(read(dir+'c6-redteam-report.json')===wire,'report.stale','recompute --json; review diff')
  console.log('V15 Dot 1 | Node '+process.version+' | 120 Hz | proposal gate')
  console.log('C1: '+result.guardians.guardians+' guardians / '+result.guardians.baseProofs+' G0 / '+result.guardians.upgrades+' upgrades (including G30)')
  console.log('C2: '+result.synergies.cells+' form-kit cells; graph '+result.graph.vertices+' vertices / '+result.graph.uniqueEdges+' edges / acyclic')
  console.log('C3+C5: '+result.windows+' exam windows / '+result.cues.cues+' cue contracts; C4: '+result.exams.examFloors+' checkpoints / '+result.exams.distinctKings+' kings')
  console.log('Bans: 15 guardian + 5 form + 75 joint; '+result.exams.questionChecks+' question / '+result.exams.floorChecks+' floor checks; min '+result.exams.minDistinctTactics+' tactics, '+result.exams.minWithoutGuardian+' native; Q5 special cases '+result.exams.q5ExplicitChecks)
  console.log('Red team: '+ledger.cases.length+' ledger cases (including broken-ledger positive control), '+mutations.length+' bad specs rejected; report byte-for-byte verified')
  console.log('Round 1.5: '+round15.world.worldModes+' world modes / '+round15.world.kings+' kings; '+round15.abyss.rotatedFloors+' abyss floors / '+round15.abyss.matchups+' kit-room + '+round15.abyss.boonMatchups+' boon-kit cells; '+round15.diagnosis.priorityRules+' ordered diagnosis rules / '+round15.diagnosis.fixtures+' fixtures')
  console.log('Artifacts: '+round15.sandbox.datasets+' complete embedded tables; '+round15.blueprint.listedCases+' proposed test cases; '+round15.fuzz.groups+' deterministic groups / '+round15.fuzz.assertions+' assertions; '+round15.malformedRoundSpecs.length+' R1.5 bad inputs rejected')
  console.log('Round 1.6: '+round16.mapping.floors+' floor keys / '+round16.mapping.templateCount+' U3 templates; '+round16.balance.anchorCount+' paired anchors / '+round16.malformed.length+' bad handoffs rejected')
  console.log('PASS | proposed design; run --codex2 for real pinned M4 API probes; integrated gameplay and UX not verified')
}
try {await main()} catch (e) {console.error('FAIL | '+(e instanceof Error?e.message:String(e)));process.exitCode=1}
