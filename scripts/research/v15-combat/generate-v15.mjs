import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { deepStrictEqual } from 'node:assert'
const source='docs/design/v15-combat', output='src/data/v15Combat'
const check=JSON.parse(execFileSync(process.execPath,['scripts/research/v15-combat/validate-v15-combat-specs.ts','--json']))
const frozen=JSON.parse(readFileSync(join(source,'c6-redteam-report.json')))
// C6 pins production sources to the design branch. Integrated engine hashes differ.
// Re-run every validation and compare every design input, mutation and result.
const {sourceSHAs:_,...expected}=frozen
const {sourceSHAs:__,...actual}=check
deepStrictEqual(actual,expected)
const names = ['c1-guardians-105-nodes.json', 'c2-weapon-kit-synergies.json',
  'c3-interactive-windows.json', 'c4-48-exams-and-fixes.json','r15-defeat-diagnosis-rules.json','r15-worldboss-15kings.json']
const bytes = names.map(n => readFileSync(join(source,n)))
const [c1,c2,c3,c4,r,kings] = bytes.map(b => JSON.parse(b.toString('utf8')))
const pins = Object.fromEntries(bytes.map((b,i)=>[names[i],createHash('sha256').update(b).digest('hex')]))
function count(label,rows,want,unique) {
  if (!Array.isArray(rows) || rows.length !== want || new Set(rows.map(unique)).size !== want)
    throw Error('invalid table: '+label)
}
count('nodes',c1.nodes,120,n=>n.guardianId+':'+n.nodeKey)
count('cells',c2.synergies,30,s=>s.weaponFormId+':'+s.kitId)
count('windows',c3.windows,8,w=>w.examId)
count('routes',c4.routes,25,r=>r.routeId)
count('exams',c4.exams,48,e=>e.floor)
if (![c1,c2,c3,c4].every(x=>x.runtimeBinding?.codex2SHA===c1.runtimeBinding.codex2SHA))
  throw Error('mixed engine binding')
const pick = (x,keys) => Object.fromEntries(keys.map(k=>{
  if (!Object.hasOwn(x,k)) throw Error('missing key '+k)
  return [k,x[k]]
}))
const rows = (xs,keys) => xs.map(x=>pick(x,keys.split(' ')))
count('rules',r.rules,22,v=>v.id)
count('kings',kings.kings,15,v=>v.bossId)
const live = {
  preferences:c1.rootArbitration.kitPreferences,
  synergyLimits:pick(c2.ticketPolicy,['hardLockTicks','capPerWave','capPerBattle']),
  hz:c3.hz, familyLimits:c1.familyLimits, nativeKinds:c1.runtimeBinding.nativeKindByDesignTrigger,
  nodes:rows(c1.nodes,'guardianId nodeKey primitiveId rarity unlockRealmIdx family rootTrigger cooldownTicks hardLockTicks maxChargesPerBattle maxTargets windowTicks maxRangeWorld observationType permanentMultiplierAdded producesRoot energyRefund'),
  // For actor-specific geometry, costs and upgrade profiles use the authoring DTO to build
  // the handler map. Missing handlers MUST be ineligible, never generic stat bonuses.
  nodeParameters:c1.nodes.map(n=>n.nodeKey==='G0'?{kind:'base'}:
    {kind:'variant',...pick(n.operation,['parameter','from','to','unit','coupledParameters'])}),
  forms:c2.forms.map(f=>pick(f,['weaponFormId','combatFormId','moveTableKey','arenaForm','styles'])),
  kits:rows(c2.kits,'signature kitId guardianIds gateId anyOfPrecedingPrimitives authoritativeStateKey'),
  cells:c2.synergies.map(s=>({...pick(s,'synergyId weaponFormId kitId gateId classification preferredStance allowedPartsByStance triggerRootFamily consumeTicketFamily windowTicks maxProcsPerWave maxProcsPerBattle maxTargets hardLockTicks observationType generatesRoot energyRefund permanentMultiplierAdded outputOrigin terminal'.split(' ')),
    op:pick(s.operation,['op','shareBps','delayTicks','keepAtDonorBps','selection','geometry','maxScheduledPackets'])})),
  windows:c3.windows.map(w=>({...pick(w,['examId','windowId','visualCueRef','family','openTick','closeTick','telegraphTicks','windowTicks','geometry']),
    followthrough:w.manual.followthroughTicks,witness:w.manual.observationType,maxAffectedTargets:w.manual.maxAffectedTargets})),
  exams:rows(c4.exams,'floor domain slot encounterId role questionId secondaryQuestionIds windowId cueId bossId formation placementWorld timing primaryParams autoPass mastery diagnosisKey routeIds rewardIdentity'),
  routes:rows(c4.routes,'routeId tacticId questionId requiredGuardians requiresGu requiresVenerable requiresRepeatBreak weaponFormIds')
}
const write = (name,defs)=>writeFileSync(join(resolve(output),name),
  '// GENERATED. No hand edits.\n'+Object.entries(defs).map(([key,val])=>
    'export const '+key+' = '+JSON.stringify(val,null,1)+' as const\n').join(''))
mkdirSync(resolve(output),{recursive:true})
// Complete, unpruned audit copy is optional. Never import it in production.
if(process.argv[2]){
  mkdirSync(process.argv[2],{recursive:true})
  writeFileSync(join(process.argv[2],'v15-audit.raw.ts'),Object.entries({PINS:pins,C1:c1,C2:c2,C3:c3,C4:c4,R15:r,KINGS:kings})
    .map(([k,v])=>'export const '+k+' = '+JSON.stringify(v)+' as const\n').join(''))
}
write('diagnosis.raw.ts',{DIAGNOSIS:{
  ...pick(r,['rules','routes','floorTable','evidenceProfiles','contextKeys','rowKeys','sourceProfiles','compareAction','metrics']),
  quotePolicy:pick(r.quotePolicy,['unavailable','availableReasons'])
}})
write('v15-live.raw.ts',{PINS:pins,LIVE:live})
