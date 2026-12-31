// See U15. Only synthetic fixtures. The engine must be the clean source tree at HEAD.
// No argument produces a local manifest pinned to HEAD. --snapshot updates the portable
// published set. --check replays that set without writing (its source tree must match).
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { GameState } from '../../../src/types/game'
import { seededRandom } from '../../../src/utils/random'
import { REALMS, realmForState } from '../../../src/data/realms'
import { mainWeapon } from '../../../src/data/strongTutorials'
import { ALL_MERIDIANS } from '../../../src/data/meridians'
import { grandIdleEssencePerMin } from '../../../src/data/grandTower'
import { INVITATIONS, INVITATION_FLOORS } from '../../../src/data/progressionEconomy/invitations'
import { createGrandInitialState, parseSave, resumeCultivation, SCHEMA_VERSION, serializeSave } from '../../../src/engine/saveEngine'
import { evaluateDisclosureNode } from '../../../src/engine/disclosureEngine'
import { meridianLayerOpen } from '../../../src/engine/meridianEngine'
import { grandCultivationGoal, beginGrandBreakthroughPatch } from '../../../src/engine/tribulationEngine'
import { evaluateReincarnationGate } from '../../../src/engine/reincarnationArtifactEngine'
import { canStartAscension, startAscension, guardAscension, advanceAscension, completeAscension } from '../../../src/engine/ascensionEngine'
import { buildCaveCell, captureCaveBlueprint } from '../../../src/engine/caveBlueprint'
import { advanceIdleProduction, OFFLINE_NOTICE_SEC } from '../../../src/engine/offlineEngine'
import { readStarGuardians } from '../../../src/engine/starGuardians/engine'
import { makeHordeSetup } from '../../../src/engine/towerFusion'
import { runInkDuel } from '../../../src/engine/towerInk'
import { readLifetime, projectLifetime } from '../../../src/engine/natalCraft/lifetime/core'
import { applyGrowth } from '../../../src/engine/natalCraft/growth'
import { enhanceCapFor } from '../../../src/engine/natalCraft/growth/training'
import { readInvestment, trainWeapon } from '../../../src/engine/progressionEconomy/investment'
import { previewDelegation, type DelegationRequest } from '../../../src/engine/progressionEconomy/delegation'
import { authorize, withHandProof } from '../../../src/engine/progressionEconomy/authorizationFixture'
import { nextInvitation, invitationTarget } from '../../../src/engine/tutorialDirector'
import { sampleInvitations } from '../../../src/engine/progressionEconomy/invitationClock'
import { buildHomecomingSingleAction as choose } from '../../../src/store/worldStore'

import { useGameStore as store } from '../../../src/store/useGameStore'

const recipeIds = ['f0-fresh','f64-wake','f99-to-100','f165-investment','first-rebirth','f600-ascension'] as const
type RecipeId = typeof recipeIds[number]
const [fresh, wake, boundary, investment, rebirth, ascension] = recipeIds
const option = process.argv[2] ?? ''
assert(['','--check','--snapshot'].includes(option) && process.argv.length <= 3)
assert.equal(SCHEMA_VERSION,22)
const git = (...args:string[]) => execFileSync('git',args,{encoding:'utf8',maxBuffer:8*1024*1024}).trim()
assert.equal(git('status','--porcelain','--','src','docs/design/v15-ux-arch/v22-fixtures'),'','uncommitted runtime or recipe changes')
const srcTree = git('rev-parse','HEAD:src')
const base = 'scripts/research/v15-economy/generated-v22-fixtures'
const dir = option ? base : join(base,'current')
const read = (file:string) => readFileSync(join(dir,file),'utf8')
const commit = option === '--check' ? JSON.parse(read('manifest.json')).commit : git('rev-parse','HEAD')
assert.match(commit,/^[0-9a-f]{40}$/)
assert.equal(git('rev-parse',commit+':src'),srcTree,'regenerate against current source')
const hash = (bytes:string) => createHash('sha256').update(bytes).digest('hex')
const seed = 13, t = 1767571200000, night = 8*3600*1000
assert.equal(process.env.TZ,'UTC')
Date.now = () => t
const reset = () => { Math.random = seededRandom(seed) }
const files = new Map<string,string>()
const cases: Record<string,unknown>[] = []
const ids = new Set<string>()

function materialize(fixtureId:RecipeId, s:GameState, fileId?:string) {
  const savePath = fileId ? 'cases/'+fileId+'.save.json' : fixtureId+'.save.json'
  assert(!files.has(savePath))
  const bytes = serializeSave(s,t)
  assert.equal(JSON.parse(bytes).schemaVersion,22)
  const state = parseSave(bytes,t)
  assert(state,'parseSave rejected '+savePath)
  assert.equal(serializeSave(state,t),bytes,'non-canonical save '+savePath)
  files.set(savePath,bytes)
  const meta = {fixtureId,savePath,generatedSHA:hash(bytes),sourceSHA:commit,srcTree,clockMs:t,seed,saveVersion:22,roundtrip:'pass'}
  return {state,meta}
}
type File = ReturnType<typeof materialize>
function add(id:string, kind:'budget'|'wallet'|'duty'|'practice'|'return'|'investment'|'invite'|'av-exam',
             f:File, extra:Record<string,unknown>={}, clockMs=t) {
  assert(/^[a-z0-9-]+$/.test(id) && !ids.has(id))
  ids.add(id)
  const parsed = parseSave(files.get(f.meta.savePath)!,clockMs)
  assert(parsed)
  const canon = serializeSave(parsed,clockMs)
  assert.equal(serializeSave(parseSave(canon,clockMs)!,clockMs),canon)
  cases.push({id,kind,...f.meta,clockMs,...extra})
}

function at(s:GameState,floor:number,realmIndex=s.realmIndex):GameState {
  return {...s,realmIndex,unlockedSystems:[...REALMS[realmIndex].unlocksSystems],bestTowerWave:floor,towerPeakWave:floor}
}

function recipe(id:RecipeId):File {
  reset()
  const raw=readFileSync('docs/design/v15-ux-arch/v22-fixtures/'+id+'.json','utf8')
  const r=JSON.parse(raw,(_,value)=>value==='$clockMs'?t:value)
  assert.equal(r.schema,'v15.fixture.recipe.v1')
  assert.equal(r.targetSaveSchema,SCHEMA_VERSION)
  assert.equal(r.fixtureId,id)
  assert.equal(r.clockMs,t)
  assert.equal(r.seed,seed)
  assert.equal(r.timezone,'UTC')
  assert.equal(r.setup[0].call,'createGrandInitialState')
  const s=createGrandInitialState(t)
  if(id!==fresh) {
    const patch=r.setup.find((step:{call:string})=>step.call==='fixtureOnlyPatch').args[0]
    Object.assign(s,patch,{unlockedSystems:[...REALMS[patch.realmIndex].unlocksSystems]})
  }
  if(id===investment) {
    const book=readLifetime(s)
    const original=book.items.find(o=>o.id===book.slots.weapon)
    assert(original)
    Object.assign(original,{stars:3,enhance:60})
    Object.assign(s,projectLifetime(s,book))
    assert.equal(readLifetime(s).items.length,book.items.length)
  }
  if(id===ascension) {
    const realm=realmForState(s), req=realm.breakthroughReq
    Object.assign(s,{qi:realm.qiCap,spirit:req.spiritMin,spiritStones:req.spiritStones})
  }
  const file=materialize(id,s)
  for(const [key,value] of Object.entries(r.checkpoint)) assert.deepEqual(file.state[key as keyof GameState],value,id+' '+key)
  return file
}
const primary = Object.fromEntries(recipeIds.map(id=>[id,recipe(id)])) as Record<RecipeId,File>
const initial=primary[fresh].state, high=primary[ascension].state, first=primary[rebirth].state
assert(evaluateDisclosureNode(initial,'core_tower_cultivation').unlocked)
for(const schemaVersion of [20,21]) {
  const invalid={...JSON.parse(files.get(primary[fresh].meta.savePath)!),schemaVersion}
  assert.equal(parseSave(JSON.stringify(invalid),t),null)
}
assert(canStartAscension(high) && !high.ascensionMirrorCleared)
assert.equal(startAscension(high),null)
assert.equal(beginGrandBreakthroughPatch(high),null)
assert(!canStartAscension({...high,pendingDestinyChoices:['a']}))
assert(!canStartAscension(at(high,599)))
assert(evaluateReincarnationGate(first).ready)
const bossId='red_furnace_lord'
const bossRecord=first.worldBoss!.records[bossId]!
for(const partial of [at(first,199),at(first,200,3),{...first,worldBoss:{...first.worldBoss!,lifeRebirthSeals:2}},
    {...first,worldBoss:{...first.worldBoss!,records:{[bossId]:{...bossRecord,lifeSlain:false}}}}])
  assert(!evaluateReincarnationGate(partial).ready)

// Exercise accepted transitions on copies, leaving the distributed checkpoints
// before their decisions. No win flag is patched into the mirror or the trial.
function mount(s:GameState) {
  reset()
  store.setState({...store.getInitialState(),...s,saveEpoch:store.getState().saveEpoch+1,saveStatus:'ready'},true)
}
mount(recipeState(rebirth))
assert(store.getState().performReincarnation())
const nextLife=parseSave(serializeSave(store.getState(),t),t)
assert.equal(nextLife?.reincarnationCount,1)
assert(!store.getState().performReincarnation())
mount(recipeState(ascension))
const mirror=store.getState().createCultivationDuel('mirror')
assert(mirror)
for(let i=0;i<48000 && !mirror.getHud().result;i++) {
  const hud=mirror.getHud()
  if(hud.counterTimeLeft>0) mirror.triggerParry()
  if(hud.rage>=100) mirror.castUltimate()
  if(hud.skillCooldown<=0) mirror.castStyleSkill()
  if(hud.dashCooldown<=0) mirror.triggerDash()
  mirror.step()
}
assert.equal(mirror.getHud().result,'victory')
const won=store.getState()
assert(won.ascensionMirrorCleared)
let live:GameState={...won,...beginGrandBreakthroughPatch(won)}
assert.equal(live.spiritStones,0)
assert(live.ascensionTrial)
assert.equal(guardAscension(live,'spirit'),null)
for(let i=0;i<9;i++) {
  const trial=live.ascensionTrial!
  live={...live,ascensionTrial:advanceAscension(trial,trial.strikeTimeLeft-.4).trial}
  const guard=guardAscension(live,'spirit')
  assert(guard)
  live={...live,...guard}
  if(i===0) live=parseSave(serializeSave(live,t),t)!
  assert.equal(guardAscension(live,'spirit'),null)
  const hit=advanceAscension(live.ascensionTrial!,.4)
  assert.equal(hit.outcome,i===8?'success':'struck')
  if(i===8) {
    const newEra=completeAscension(live,hit.trial,createGrandInitialState(t))
    assert(newEra && newEra.ascensionCount===1)
    assert.equal(completeAscension(newEra,hit.trial,createGrandInitialState(t)),null)
  } else live={...live,ascensionTrial:hit.trial}
}

function resume(s:GameState, delay=night) {
  reset()
  const w=resumeCultivation(s,t+delay)
  assert.equal(w.pendingOfflineSummary?.elapsedSec,delay/1000)
  assert.equal(w.bestTowerWave,s.bestTowerWave)
  const repeated=resumeCultivation(w,t+delay)
  for (const k of ['relicEssence','spiritStones','qi'] as const) assert.equal(repeated[k],w[k])
  return w
}
const a=primary[wake].state, b=primary[boundary].state
assert.equal(grandIdleEssencePerMin(a,64),0)
assert.equal(resume(a).relicEssence,a.relicEssence)
assert.equal(grandIdleEssencePerMin(at(initial,99,1),99),0)
const rates=[99,100,200,600].map(floor=>grandIdleEssencePerMin(b,floor)*480)
assert(rates[0]<=rates[1] && rates[1]<=rates[2] && rates[2]===34 && rates[3]===34)
const credited=[99,100].map(n=>resume(at(b,n)).relicEssence-b.relicEssence)
assert(credited[0]>0 && credited[1]>=credited[0])
add('return-8h','return',primary[wake],{},t+night)

// Confirm an actual losing matchup and a purchasable high option. No battle
// result, practice rewards or speculative upgrades go into the player's file.
function loss(s:GameState) {
  const floor=s.bestTowerWave+1
  const run=runInkDuel(makeHordeSetup(s,{...s.towerInk,ecology:true},floor))
  assert(!run.won,'fixture won at F'+floor)
  return {floor,reason:run.reason,ticks:run.ticks}
}
const blade=primary[investment].state, weapon=mainWeapon(blade)!
const view=readInvestment(blade,165)!
assert.equal(view.from,60)
assert.equal(view.cap,78)
for(const target of [70,78]) {
  const q=view.choices.find(x=>x.to===target)
  assert(q?.ok && q.combat && q.attained===target)
  const cmd=trainWeapon(weapon.id,target)
  const result=applyGrowth(blade,cmd)
  assert(result.ok)
  assert.equal(q.cost,result.receipt.cost.stones)
  assert(!applyGrowth({...blade,spiritStones:q.cost-1},cmd).ok)
  assert(!applyGrowth({...blade,daoTiers:{}},cmd).ok)
}
assert.equal(serializeSave(blade,t),files.get(primary[investment].meta.savePath))
const defeat=loss(blade)
mount(blade)
const rehearsal=store.getState().previewPractice(165,{},{sourceSHA:commit,srcTree,attemptID:'w2-165'})
assert.equal(rehearsal?.summary.ticks,defeat.ticks)
assert.equal(rehearsal?.summary.reason,defeat.reason)
assert.equal(serializeSave(store.getState(),t),serializeSave(blade,t))
add('practice-165','practice',primary[investment],defeat)
add('investment-78','investment',primary[investment],{...defeat,level:78})

// Return cards are real wakes. Save the bedtime bytes, not a transient summary.
// The poor profile has trained the currently available channels, then runs short of qi.
for(const minutes of [5,15,45]) {
  const id='b'+minutes+'-'
  const zero=materialize(fresh,recipeState(fresh),id+'new')
  const mature=materialize(wake,recipeState(wake),id+'mature')
  const spent=recipeState(investment)
  const trained=applyGrowth(spent,trainWeapon(mainWeapon(spent)!.id,78))
  assert(trained.ok)
  const poor=materialize(investment,{...spent,...trained.patch,qi:0,spiritStones:0,
    unlockedMeridians:ALL_MERIDIANS.filter(n=>(n.realm??0)<=spent.realmIndex && meridianLayerOpen(spent,n)).map(n=>n.id)
  },id+'poor')
  const delay=OFFLINE_NOTICE_SEC*1000
  const full=resume(mature.state), low=resume(poor.state,delay)
  assert.equal(choose(full,full.pendingOfflineSummary).kind,'breakthrough')
  assert(grandCultivationGoal(full).ready)
  const breakthrough=beginGrandBreakthroughPatch(full)
  assert(breakthrough && breakthrough.minorSubStage===1)
  assert.equal(loss({...full,...breakthrough}).floor,65)
  assert.equal(choose(low,low.pendingOfflineSummary).kind,'wait')
  assert(!grandCultivationGoal(low).ready)
  add(id+'new','budget',zero,{minutes,profile:'new',plan:'first'})
  add(id+'mature','budget',mature,{minutes,profile:'mature',plan:'full'},t+night)
  add(id+'poor','budget',poor,{minutes,profile:'poor',plan:'wait'},t+delay)
}
function recipeState(id:RecipeId) {
  reset()
  return parseSave(files.get(primary[id].meta.savePath)!,t)!
}

assert(!evaluateDisclosureNode(initial,'gear_enhance_main').unlocked)
add('wallet-first','wallet',primary[fresh],{hasRelic:false,hasGap:false})
for (const fixture of [boundary,rebirth,ascension]) {
  const s=primary[fixture].state
  const actual=mainWeapon(s)
  assert(actual && s.ownedRelics.includes(actual.species) && enhanceCapFor(actual,s)>(actual.enhance??0))
  assert(evaluateDisclosureNode(s,'gear_enhance_main').unlocked)
  const hasGap=grandCultivationGoal(s).gates.some(g=>g.current<g.required)
  assert.equal(hasGap,fixture!==ascension)
  add('wallet-'+fixture,'wallet',primary[fixture],{hasRelic:true,hasGap})
}

// Fixed vectors include only committed data. Resolve one authorized warm batch
// through a real furnace boundary. Never derive the expected values from a page.
function fields(s:GameState, paths:string[]) {
  const blob=JSON.parse(serializeSave(s,t))
  return Object.fromEntries(paths.map(path=>{
    const value=path.split('.').reduce((obj,key)=>obj[key],blob)
    assert.notEqual(value,undefined,path)
    return [path,value]
  }))
}
function duty(name:'alchemy'|'cave'|'boss', eligible:boolean, source:GameState, request:DelegationRequest, paths:string[]) {
  const id='duty-'+name+(eligible?'-yes':'-no')
  const f=materialize(rebirth,source,id)
  const s=f.state, quote=previewDelegation({...s,saveEpoch:0,saveStatus:'ready'},request,t)
  assert.equal(!!quote,eligible,id)
  const meta={duty:name,eligible,request}
  if(!eligible) return add(id,'duty',f,meta)
  const before=fields(s,paths)
  let paid=authorize(s,request)
  if(name==='alchemy') {
    assert.equal(paid.herbs.green_spirit_grass,s.herbs.green_spirit_grass)
    paid={...paid,...advanceIdleProduction(paid,120,true)}
    assert.equal(paid.alchemy.stopped,'complete')
    assert.equal(paid.herbs.green_spirit_grass,s.herbs.green_spirit_grass-2)
    assert.equal(paid.alchemyBrewCount,s.alchemyBrewCount+1)
  } else if(name==='cave') {
    assert.equal(s.spiritStones-paid.spiritStones,quote!.cost)
    assert.deepEqual(paid.caveGrid[0][2],s.caveGrid[0][2])
    assert.equal(quote!.placements?.length,2)
  } else {
    assert.equal(paid.worldBoss!.tickets,0)
    assert.equal(paid.worldBoss!.crystals-s.worldBoss!.crystals,4)
    assert.equal(paid.relicEssence-s.relicEssence,6)
    assert.equal(readStarGuardians(paid).materials.guMortal-readStarGuardians(s).materials.guMortal,12)
    assert.deepEqual(paid.worldBoss!.records[bossId],{...s.worldBoss!.records[bossId],totalRaids:3})
  }
  const after=fields(paid,paths)
  const reopened=parseSave(serializeSave(paid,t),t)
  assert(reopened)
  assert.deepEqual(fields(reopened,paths),after)
  add(id,'duty',f,{...meta,before,after})
}
for(const eligible of [false,true]) {
  const kiln=recipeState(rebirth)
  kiln.herbs.green_spirit_grass=26
  duty('alchemy',eligible,eligible?withHandProof(kiln):kiln,{kind:'warm',batches:1,reserve:20,offline:false},
    ['herbs.green_spirit_grass','alchemy','alchemyBrewCount'])
  const cave=recipeState(rebirth)
  cave.daoUpgrades.dao_cave_blueprint=1
  if(eligible) {
    cave.caveGrid[0][0]=buildCaveCell(0,0,'meditation_mat',t)
    cave.caveGrid[0][1]=buildCaveCell(0,1,'herb_plot',t)
    cave.caveGrid[0][2]=buildCaveCell(0,2,'spirit_spring',t)
    cave.caveBlueprint=captureCaveBlueprint(cave)
    assert(cave.caveBlueprint)
    cave.caveGrid=recipeState(rebirth).caveGrid
  }
  cave.caveGrid[0][2]=buildCaveCell(0,2,'herb_plot',t)
  cave.caveGrid[0][2].farm!.keptSec=9
  cave.spiritStones=10000
  duty('cave',eligible,cave,{kind:'cave',reserve:100},['spiritStones','caveGrid'])
  const boss=recipeState(rebirth)
  boss.starGuardians=readStarGuardians(boss)
  boss.worldBoss={tickets:2,lastTicketAt:t,crystals:0,lifeRebirthSeals:0,
    records:eligible?{[bossId]:{totalRaids:1,bestBarsBroken:8,claimedBarMilestones:[1,3,5,8],lifeSlain:false,everSlain:false}}:{}}
  duty('boss',eligible,boss,{kind:'boss',bossId,count:2},['worldBoss.tickets','worldBoss.crystals','worldBoss.lifeRebirthSeals',
    'relicEssence','starGuardians.materials.guMortal',...['bestBarsBroken','lifeSlain','everSlain','totalRaids','claimedBarMilestones']
      .map(k=>'worldBoss.records.'+bossId+'.'+k)])
}

// The negative invitation is a real presentation and skip with no active time
// since the preceding exposure. Qualification must still hold on its own.
mount(recipeState(fresh))
const ticket=store.getState().observeInvitation(true,false)
assert(ticket && ticket.id===INVITATIONS[0])
assert(await store.getState().presentInvitation(ticket,()=>true))
assert(store.getState().answerInvitation(ticket,true))
const prior=store.getState().invitations
assert(prior?.shown[0].skipped)
const steps:[RecipeId,number][]=[[fresh,0],[fresh,1],[fresh,1],[boundary,2],[rebirth,5],[ascension,10]]
for(const [i,nodeId] of INVITATIONS.entries()) {
  const [from,realm]=steps[i]
  const s=at(recipeState(from),INVITATION_FLOORS[nodeId],realm)
  if(nodeId==='gear_form_compare')s.pendingCuratedPick={optionIds:['tower:relic_silk_sword','tower:relic_iron_cleaver']}
  for(const eligible of nodeId==='star_call_altar'?[true,false]:[true]) {
    const id='invite-'+(i+1)+(eligible?'':'-throttled')
    const ledger=sampleInvitations({...s,invitations:eligible?undefined:prior},undefined,{wall:t,mono:0,engaged:true})
    assert.equal(ledger?.candidate,nodeId)
    const f=materialize(from,{...s,invitations:ledger!},id)
    assert(invitationTarget(f.state,nodeId,t))
    assert.equal(nextInvitation(f.state,t)?.id,eligible?nodeId:undefined)
    add(id,'invite',f,{nodeId,eligible})
  }
}

// Use actual C4 opponents. The harness must obtain its own live trace and inputs.
const design='75d20056dd02ad269729336f8475342de2c3379c'
const c4=JSON.parse(git('show',design+':docs/design/v15-combat/c4-48-exams-and-fixes.json'))
assert.equal(c4.exams.length,48)
for(const floor of [195,165,45,65,95,145,80,245]) {
  const {questionId}=c4.exams.find((x:{floor:number})=>x.floor===floor)
  const name='exam-'+questionId.toLowerCase()
  const from=floor<50?fresh:floor<100?wake:floor<200?investment:rebirth
  const f=floor===165?primary[investment]:materialize(from,at(recipeState(from),floor-1,floor<50?1:undefined),name)
  const matchup={...loss(f.state),questionId}
  assert.equal(matchup.floor,floor)
  add(name+'-hit','av-exam',f,{...matchup,avAnswer:'hit',muted:false})
  if(['Q4','Q8'].includes(questionId)) add(name+'-late','av-exam',f,{...matchup,avAnswer:'late',muted:true})
  if(questionId==='Q1') add(name+'-auto','av-exam',f,{...matchup,avAnswer:'auto',muted:false})
}
assert.equal(cases.length,40)
for(const id of recipeIds) assert(cases.some(c=>c.savePath===primary[id].meta.savePath),'unread main file '+id)
const manifest={schema:'v15.generated-qa.v1',synthetic:true,commit,srcTree,combatDesignSHA:design,
  fixtures:recipeIds.map(id=>({...primary[id].meta,savedAt:t,clockMs:id===wake?t+night:t})),cases}
files.set('manifest.json',JSON.stringify(manifest,null,2)+'\n')
if(option!=='--check') mkdirSync(join(dir,'cases'),{recursive:true})
for(const [name,bytes] of files) {
  if(option!=='--check') writeFileSync(join(dir,name),bytes)
  assert.equal(hash(read(name)),hash(bytes),'fixture drift '+name)
}
console.log({manifest:join(dir,'manifest.json'),commit,srcTree,fixtures:recipeIds.length,cases:cases.length,
  files:files.size-1,roundtrip:'pass',rates,credited,defeat})
