import { TALENT_MAP } from '../../data/talents'
import { TECHNIQUE_MASTERY_RANKS } from '../../data/gearDepth'
import { phantomStage, PHANTOM_STAGES } from '../../engine/phantomEngine'
import { MAX_RELIC_LEVEL } from '../../engine/progressionEngine'
import { scaleSegment } from './accounts'
import { CONSTELLATION_MAP, CONSTELLATION_POINT_COST } from '../../data/constellations'
import { STAR_CORE_MAP } from '../../data/starCores'
import { SPIRIT_FIRES } from '../../data/alchemyDepth'
import { CURIO_MAP } from '../../data/curios'
import { RELIC_MAP, TECHNIQUE_MAP } from '../../data/relicsAndTechniques'
import { HERB_MAP } from '../../data/herbs'
import { PILL_MAP } from '../../data/pills'
import { footprintAt } from '../../engine/caveFootprint'
import type { GameState } from '../../types/game'
import { demand, natural, type Boundary } from './reader'

// Old marks beyond a new cap stay on the old label. Only the part of the
// tier actually attained changes scale. No fictitious raw material is issued.
function mapTraining(exp:number, former:readonly number[], current:readonly number[]) {
  let oldBand = 0
  while (oldBand+1 < former.length && exp >= former[oldBand+1]) oldBand++
  const band = Math.min(oldBand,current.length-1)
  const earned = exp - former[oldBand]
  const needed = (former[oldBand+1] ?? former[oldBand]) - former[oldBand]
  const size = (current[band+1] ?? current[band]) - current[band]
  const progress = size > 0 && needed > 0 ? scaleSegment(earned,needed,size).filled : 0
  return { oldBand, band, earned, needed, mapped:current[band]+progress, legacyExcess:Math.max(0,exp-former[current.length-1]) }
}

const oldWarmth = Array.from({ length:MAX_RELIC_LEVEL+1 },(_,i)=>25*i*i)
const oldMastery = TECHNIQUE_MASTERY_RANKS.map(level=>level.exp)

function indexRelics(s: GameState, blocked: Set<string>, conflicts: string[]) {
  const slots = Object.entries(s.equippedBySlot)
  const grants = new Map(Object.entries(s.sectTeaching).flatMap(([to,grant]) =>
    grant.relicId ? [[grant.relicId, to] as const] : []))
  const worn = [...s.equippedRelics, ...slots.flatMap(([,id])=>id ? [id] : [])]
  const referenced = new Set([...s.ownedRelics, ...worn, ...grants.keys(), ...s.inheritedRelicIds,
    ...blocked, ...s.starterReplicaIds, ...s.phantomRelicIds, ...(s.natalWeaponId ? [s.natalWeaponId] : []), ...(s.pendingRelicRoll ? [s.pendingRelicRoll.relicId] : [])])
  return [...referenced].map(id => {
    const positions = slots.filter(([,ref])=>ref===id).map(([k])=>k)
    const qty = s.ownedRelics.filter(k=>k===id).length
    const missing = !Object.hasOwn(RELIC_MAP,id) || qty !== 1
    const disagrees = positions.length > 1 || s.equippedRelics.filter(k=>k===id).length !== positions.length ||
      positions.some(slot=>slot !== 'natal' && RELIC_MAP[id]?.slot !== slot) ||
      (s.starterReplicaIds.includes(id) && s.phantomRelicIds.includes(id))
    const borrower = grants.get(id)
    const guardEcho = s.phantomRelicIds.includes(id)
    const stage = phantomStage(s,id)
    const unavailable = !!borrower && (stage < 4 || s.starterReplicaIds.includes(id) ||
      s.pendingRelicRoll?.relicId === id || s.refiningTrial?.relicId === id)
    const locked = blocked.has(id) || missing || disagrees || unavailable
    if (locked) conflicts.push('旧器 ' + id + '：' + (blocked.has(id) || unavailable ? '赐物与在手、携物、未决或他人记录冲突'
      : missing ? '缺号或重号' : '佩位不一致') + '，封存待裁')
    const mode = locked ? '封存' : s.starterReplicaIds.includes(id) ? '复刻'
      : guardEcho && stage < 4 ? '护道影' : borrower ? '借用' : '真物'
    // A V21 grant was revocable. Ownership and physical custody are distinct.
    const pending = s.pendingRelicRoll?.relicId === id ? s.pendingRelicRoll : null
    const pledged = s.inheritedRelicIds.includes(id)
    if (pledged && (mode !== '真物' || pending)) conflicts.push('行囊旧器 ' + id + ' 失权或有未决事项，须重选')
    return {
      id, mode, number: 'item:旧器:' + encodeURIComponent(id), quantity: qty,
      holder: locked ? null : borrower ? 'person:弟子' + borrower : 'person:旧主',
      slot:locked ? null : positions[0] ?? null, mayDispose:mode === '真物' && !pending && s.natalWeaponId !== id && s.refiningTrial?.relicId !== id,
      carried: mode === '真物' && !pending && s.refiningTrial?.relicId !== id && pledged, natal:s.natalWeaponId === id,
      legacyShadow: !guardEcho ? null : { stage, scale:PHANTOM_STAGES[stage].baseScale,
        fulfilled:!locked && stage === 4, replayCreates:0 },
      spirit:mapTraining(s.relicSpiritExp[id] ?? 0,oldWarmth,[0,30,100,220,400,700]),
      stars:s.relicStars[id] ?? 0, refine:s.relicRefineLevels[id] ?? 0, warmth:s.relicSpiritExp[id] ?? 0,
      forge:s.weaponForgeTier[id] ?? 0, inscription:s.relicInscriptions[id] ?? null,
      affixes:s.relicAffixes[id] ?? null, pending,
      repeatedDebit:0,
    }
  })
}

function starMap(s: GameState, conflicts:string[]) {
  const used = new Set<string>()
  const sockets = s.starCoreSockets.map(id => {
    if (!id) return null
    if (used.has(id) || !s.ownedStarCores.includes(id) || !Object.hasOwn(STAR_CORE_MAP,id)) {
      conflicts.push('星核 ' + id + ' 缺物或重复实插，留空待核')
      return null
    }
    used.add(id)
    return id
  })
  const spent = Object.entries(s.talentRanks).reduce((sum,[id,n])=>sum+(Object.hasOwn(TALENT_MAP,id) ? TALENT_MAP[id].cost*n : 0),0)
  const lit = [...new Set(s.litConstellations)]
  const missing = lit.filter(id=>!Object.hasOwn(CONSTELLATION_MAP,id))
  const mapped = lit.filter(id=>Object.hasOwn(CONSTELLATION_MAP,id))
  const unknown = Object.keys(s.talentRanks).filter(id=>!Object.hasOwn(TALENT_MAP,id))
  const difference = s.talentPointsEarned - s.talentPoints - spent - mapped.length*CONSTELLATION_POINT_COST
  // A missing home may only recover *evidenced* paid points. Never guess an
  // unmapped name's cost, nor rebate points that can already be accounted for.
  const refund = Math.max(0,Math.min(difference,missing.length*CONSTELLATION_POINT_COST))
  if (difference !== refund || unknown.length) conflicts.push('星印点差待核：' + (difference-refund) + '；缺印 ' + unknown.join('、'))
  return {
    sockets, lit:mapped, missing, refund, earned:s.talentPointsEarned, spent, points:s.talentPoints+refund,
    ranks:Object.fromEntries(Object.entries(s.talentRanks).filter(([id])=>Object.hasOwn(TALENT_MAP,id))),
    unresolved:unknown, choices:s.talentPresets.slice(0,3),
    active:[...new Set(s.activeConstellations.filter(id=>mapped.includes(id)))],
    keptMilestones:s.rewardedTalentKeystones,
  }
}

function estate(s:GameState, conflicts:string[]) {
  const cores = new Map<number,GameState['pocketCores'][number]>()
  for (const core of s.pocketCores) {
    demand(natural(core.id,'旧洞天核号') > 0 && !cores.has(core.id),'洞天核缺号或重号 ' + core.id)
    demand(natural(core.generation,'旧核代次') > 0 &&
      [core.qiPerSec,core.spiritPerSec,core.relicExpPerSec].every(n=>Number.isFinite(n) && n>=0), '洞天核缺代次或产率')
    cores.set(core.id,core)
  }
  const installed = new Map<number,string>()
  const anchors = s.caveGrid.flat().flatMap(cell => {
    if (!cell.buildingId) return []
    const key = cell.row + ':' + cell.col
    const id = cell.pocketCoreId
    const locked = cell.buildingId === 'pocket_core' && (id === undefined || !cores.has(id) || installed.has(id))
    if (locked) conflicts.push('洞天核 ' + (id ?? '未详') + ' 缺号或重复落位 ' + key + '，此位停用')
    else if (id !== undefined) installed.set(id,key)
    return [{ ...cell, key, locked, cells:footprintAt(cell.buildingId,cell), bound:cell.boundBuildCashPaid ?? 0 }]
  })
  return {
    width:s.caveGrid.length, anchors, terrain:s.caveLeylines, blueprintIntent:s.caveBlueprint, rebuildApproved:false,
    nodes:Math.min(3,Math.floor(s.leylineLevel/5)), nodeAppliesTo:'原宅', nodesNeedChoice:true,
    cores:[...cores.values()].map(c=>({ ...c, site:installed.get(c.id) ?? '核库', importedAsClosed:true,
      migratedRateMultiplier:1, isOldCarry:s.ascensionCount > 0 && s.epochInheritance?.kind === 'core' && s.epochInheritance.id === c.id })),
  }
}

function frozenWork(s:GameState) {
  const batch = s.alchemy.batch
  const dispatched = s.clones.slots.flatMap((slot,index)=>slot.job === 'idle' ? [] : [{ ...slot, index }])
  const reserved = s.bazaar.slots.filter(slot=>slot.locked && !slot.sold)
  const processes = [
    ['炉',batch], ['普通劫',s.tribulation], ['引雷',s.refiningTrial], ['九霄',s.ascensionTrial],
    ['在途',dispatched.length ? dispatched : null], ['黑市',s.bazaar.oddity ?? null],
    ['锁价',reserved.length ? reserved : null], ['洗练',s.pendingRelicRoll], ['擢选',s.pendingCuratedPick],
    ['宗战',s.sect.expedition], ['大比',s.sectTournament?.status === 'active' ? s.sectTournament : null],
    ['护宗',s.sectInvasion], ['求援',s.rescueEvent],
  ] as const
  return {
    ongoing:processes.flatMap(([kind,task])=>task ? [{
      kind, rules:'V21', input:JSON.stringify(task), repeatDebit:0, allowNewBatch:false,
      lock:kind === '炉' ? '已在制，沿旧方完炉' : '按存证续，不补造选择',
    }] : []),
    furnace:batch ? { ...batch, remaining:batch.durationSec-batch.elapsedSec, charged:true } : null,
    serial:s.sweepSerial, pity:s.sweepRelicPity, armed:s.battlePillSlots,
    allowAuto:false, lockedOffers:s.bazaar, queued:s.queuedCuratedPicks,
    paidAttempts:[s.tribulation,s.refiningTrial,s.ascensionTrial].filter(Boolean).length,
    debtFromGateHint:0,
  }
}

export function readEstate(edge:Boundary, bankGrass:number) {
  const { state:s, blocked } = edge
  const conflicts:string[] = []
  const relics = indexRelics(s,blocked,conflicts)
  const star = starMap(s,conflicts)
  const cave = estate(s,conflicts)
  const herbs = { ...s.herbs }
  if (bankGrass) herbs.green_spirit_grass = natural((herbs.green_spirit_grass ?? 0) + bankGrass,'青灵草')
  const lots = (items:Record<string,number>, table:object, category:string) => Object.entries(items).flatMap(([id,count])=>{
    if (!Object.hasOwn(table,id)) {
      conflicts.push(category + ' ' + id + ' 旧件缺定义，不自动换物')
      return []
    }
    return count ? [{ id, count, category, nature:'普通' }] : []
  })
  const known = [...new Set(s.unlockedTechniques)].filter(id=>Object.hasOwn(TECHNIQUE_MAP,id))
  const running = [...new Set(s.equippedTechniques.filter(id=>known.includes(id)))]
  const study = known.map(id=>{
    const exp = s.techniqueMasteryExp[id] ?? 0
    const progress = mapTraining(exp,oldMastery,[0,10,40,120,360])
    return { id, exp, progress, rank:progress.band+1, active:running.includes(id), main:id === s.mainTechniqueId,
      branch:s.techniqueBranch[id] ?? null, manual:s.techniqueManuals.includes(id),
      stars:s.techniqueStars[id] ?? 0, refine:s.techniqueRefineLevels[id] ?? 0 }
  })
  const bonds:Record<string,string> = {}
  const bonded = new Set<string>()
  for (const [id,spirit] of Object.entries(s.boundSwordSpirits)) {
    if (!relics.some(r=>r.id===id && r.mode==='真物') || !s.tamedSwordSpirits.includes(spirit) || bonded.has(spirit)) {
      conflicts.push('剑灵 ' + spirit + ' 与旧器 ' + id + ' 失托或重复；保留旧约待重认')
    } else { bonds[id] = spirit; bonded.add(spirit) }
  }
  if (s.mainTechniqueId && !running.includes(s.mainTechniqueId)) conflicts.push('旧主法未运转：' + s.mainTechniqueId)
  const people = s.sect.disciples.map(d=>({ ...d, person:'person:弟子'+d.id, teaching:s.sectTeaching[d.id] ?? null }))
  const held = [...new Set(s.sect.controlledVeins)]
  const owned = <T extends string>(ids:readonly T[],catalog:object,label:string) => [...new Set(ids)].filter(id=>{
    const valid = Object.hasOwn(catalog,id)
    if (!valid) conflicts.push(label + ' ' + id + ' 缺号，封存不入物账')
    return valid
  })
  const cores = owned(s.ownedStarCores,STAR_CORE_MAP,'星核')
  const fires = owned(s.spiritFires,SPIRIT_FIRES,'异火')
  const curios = owned(s.ownedCurios,CURIO_MAP,'奇珍')
  const displayed = [...new Set(s.equippedCurios)].filter(id=>{
    if (!curios.includes(id)) conflicts.push('奇珍 ' + id + ' 不在实物清单，不展出')
    return curios.includes(id)
  })
  function pack<T extends string>(items:readonly T[],stock:readonly T[],label:string) {
    return [...new Set(items)].filter(id=>{
      if (!stock.includes(id)) conflicts.push(label + ' ' + id + ' 无随身实物，须重选')
      return stock.includes(id)
    })
  }
  const packed = {
    starCores:pack(s.inheritedStarCores,cores,'星核'),
    curios:pack(s.inheritedCurios,curios,'奇珍'),
    spiritFire:pack(s.inheritedSpiritFire ? [s.inheritedSpiritFire] : [],fires,'异火')[0] ?? null,
  }
  const inUse = s.spiritFire && fires.includes(s.spiritFire) ? s.spiritFire : null
  if (s.spiritFire && !inUse) conflicts.push('异火缺物：' + s.spiritFire)
  if (s.epochInheritance && (s.epochInheritance.kind === 'core'
    ? !cave.cores.some(c=>c.id === s.epochInheritance?.id)
    : !relics.some(r=>r.id === s.epochInheritance?.id && r.mode !== '封存' && r.mode !== '借用'))) {
    conflicts.push('纪元携物缺号或失权，所选不重发')
  }
  return {
    conflicts, relics, bonds, star, cave, lots:[...lots(herbs,HERB_MAP,'草'), ...lots(s.pills,PILL_MAP,'丹')],
    fire:inUse, fires, curios, displayed, cores, packed, work:frozenWork(s),
    books:{ known, running, study, historical:s.historicalTechniques, edited:s.techniqueManuals,
      origin:'旧卷未详', learnedIsNotAuthorship:true },
    sect:{ people, name:s.sect.name, publicVeins:held, hereditary:s.hereditaryVeinId,
      historicalWins:s.sectRts.firstClearedVeins, chiefs:s.chiefDiscipleId, school:s.activeSchoolId,
      seals:s.earnedSchoolSeals, claims:s.claimedSchoolTrials, steles:s.sectSteles,
      pending:s.sectLegacyPending, supplies:s.sectLegacySupplies, departedNotRevived:true },
    chronicle:{ entries:s.reincarnationChronicle, choices:s.storyChoices, wins:s.storyBossVictories,
      quest:s.mainQuest, cluesOnly:s.logs.slice(0,25), known:[...new Set(s.discoveredCodex)], claims:s.claimedCodexMilestones },
  }
}
