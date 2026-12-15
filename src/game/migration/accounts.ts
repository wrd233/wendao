import { IMMORTAL_TALENT_MAP } from '../../data/ascension'
import { DAO_UPGRADE_MAP, daoUpgradeCost } from '../../data/destinies'
import { DAO_IDS, DAO_LADDER } from '../../data/daoLadder'
import { isGreaterPass, subStageCost } from '../../data/heartDemon'
import { REALMS as OLD } from '../../data/realms'
import { TOWER_BOSS_INTERVAL } from '../../data/gacha'
import { ABYSS_BAND_SIZE } from '../../data/abyss'
import { calculatePrestigeDaoFruits } from '../../engine/prestigeEngine'
import { towerTreasurePayout } from '../../engine/towerProgress'
import { ASPECTS, REALMS, aspectOptions, type GateBook } from '../cultivation'
import type { GameState, SingularityId } from '../../types/game'
import { demand, natural } from './reader'

function fraction(n: number) {
  demand(Number.isFinite(n) && n >= 0 && n <= Number.MAX_SAFE_INTEGER, '旧段数值越界')
  const [digits, exp] = String(n).split('e')
  const [integer, part = ''] = digits.split('.')
  const shift = Number(exp ?? 0) - part.length
  return [BigInt(integer + part) * 10n ** BigInt(Math.max(0,shift)), 10n ** BigInt(Math.max(0,-shift))]
}

export function scaleSegment(amount: number, oldTotal: number, newTotal: number) {
  const [a,b] = fraction(amount)
  const from = BigInt(natural(oldTotal,'旧段')), to = BigInt(natural(newTotal,'新段'))
  const value = from ? a * to / (b * from) : a / b
  return { filled: Number(value > to ? to : value), reserve: Math.max(0, amount - (oldTotal || newTotal)) }
}

function growth(s: GameState) {
  const r = s.realmIndex, stage = s.realmSubStage
  const oldTotal = isGreaterPass(r) && stage < 2 ? subStageCost(s) : OLD[r].breakthroughReq.qi
  // The G11 immortal row has no next segment. It carries the actual stock.
  const newTotal = REALMS[r].segments[stage] ?? null
  const qi = newTotal === null ? { filled: s.qi, reserve: 0 } : scaleSegment(s.qi,oldTotal,newTotal)
  const cap = REALMS[r].mindCap + 80 * (s.daoUpgrades.dao_spirit_cap ?? 0)
  return {
    r, s: stage, oldTotal, newTotal, oldQi: s.qi, qi: qi.filled, qiReserve: qi.reserve,
    mind: Math.min(cap,s.spirit), mindCap: cap, mindReserve: Math.max(0,s.spirit-cap),
    used: { qi: false, mind: false }, grade: s.goldenCoreGrade, aspect: null as string | null,
    aspectSource:null as string|null, maySelect: r >= 4 && s.goldenCoreGrade > 0, gradeReward: 0, foundation: s.tribulationFoundation,
    meridians: [...new Set(s.unlockedMeridians)], pastGates: Array.from({ length:r },(_,i) => i+1),
    confirmedFight: s.goldenCoreCombatProof, mirrorPassed: s.ascensionMirrorCleared,
    openedAt: s.greaterMeridianRoute, preselectedOnly: true, carryRule: '本用途补真实缺口一次，无售、折果或倍率',
  }
}
export type LegacyGrowth = ReturnType<typeof growth>

export function useReserve(state: LegacyGrowth, pool:'qi'|'mind', deficit: number) {
  demand(pool === 'qi' || pool === 'mind','旧储不可跨用途')
  const amount = pool === 'qi' ? state.qiReserve : state.mindReserve
  demand(!state.used[pool] && amount > 0 && natural(deficit,'缺口') > 0, '无旧储、已核销或没有真实缺口')
  const credit = Math.min(deficit,amount)
  return {
    credit,
    next: { ...state, [pool + 'Reserve']: amount-credit, used: { ...state.used, [pool]: true } },
  }
}
export function selectLegacyAspect(state: LegacyGrowth, name:string, book?: GateBook) {
  // A legacy grade is not proof of a technique. Use the published G11
  // evidence validator; a label or another person's events cannot unlock it.
  const witness = book?.actor === 'person:旧主' ? aspectOptions(book).find(a=>a.name === name)?.event : null
  demand(state.maySelect && !state.aspect && Object.hasOwn(ASPECTS,name) &&
    (name === '混元' || witness), '未证丹相或已选相')
  return { ...state, maySelect:false, aspect:name, aspectSource:witness ?? null }
}

function issuedLife(s: GameState) {
  const prior = s.reincarnationChronicle.filter(e => e.lifeNumber <= s.reincarnationCount)
  return {
    life: s.reincarnationCount + 1, entitlement: natural(calculatePrestigeDaoFruits(s),'旧应得'),
    paid: false, highestSettled: Math.max(0,...prior.map(e => natural(e.peakRealmIndex,'旧已结峰'))),
    currentOnly: s.realmIndex, trials: s.trials, chronicle: s.reincarnationChronicle,
    selected: s.activeDestinyId, proof: s.carriedProofId, carriedOpened: !!s.daoEvidence.carriedProofOpened,
    gaps: Math.max(0,s.reincarnationCount-new Set(prior.map(e=>e.lifeNumber)).size),
  }
}
export function settleLegacyLife(life: ReturnType<typeof issuedLife>, earned: number) {
  natural(earned,'本笔实得')
  const credit = life.paid ? 0 : Math.max(earned,life.entitlement)
  return { credit, supplement: Math.max(0,credit-earned), next: { ...life, paid:true } }
}

const ends = [
  ['daoUpgrades','dao_auto_meridian','果'], ['daoUpgrades','dao_cave_blueprint','果'],
  ['immortalTalents','primordial_memory','源'], ['immortalTalents','everlasting_chart','源'],
] as const
const caps = { dao_qi_mult:32, dao_sword_mult:36, dao_spirit_cap:30, dao_offline_extend:78, dao_sect_resonance:90 }

function effect(id: keyof typeof caps, n:number) {
  switch (id) {
    case 'dao_qi_mult': return { former: 1.35**n, now: [0,2,4,6,7,8,9,10,11,12,13][n], unit:'内修点' }
    case 'dao_sword_mult': return { former: 1.30**n, now: .18*n/(3+n), unit:'本人普通兵形增幅' }
    case 'dao_spirit_cap': return { former: 80*n, now: 80*n, dew: .04*n, unit:'识容' }
    case 'dao_offline_extend': return { former: 4*n, now: 4*n, discovery: .06*n, unit:'小时' }
    case 'dao_sect_resonance': return { former: 1.28**n, now: .3*n/(2+n), unit:'实际连携延时' }
  }
}

function exchange(s: GameState, sourceHash: string) {
  const fruitBefore = s.daoFruits, sourceBefore = s.immortalSource
  const daoUpgrades = { ...s.daoUpgrades }, immortalTalents = { ...s.immortalTalents }
  const unresolved = [daoUpgrades,immortalTalents].flatMap((tree,i) =>
    Object.entries(tree).flatMap(([id,level])=>{
      if (Object.hasOwn(i ? IMMORTAL_TALENT_MAP : DAO_UPGRADE_MAP,id)) return []
      delete tree[id]
      return [{ tree:i ? 'immortalTalents' : 'daoUpgrades',id,level }]
    }))
  const retired = ends.map(([tree,id,currency]) => {
    const config = (tree === 'daoUpgrades' ? DAO_UPGRADE_MAP : IMMORTAL_TALENT_MAP)[id]
    const purchased = Object.hasOwn(s[tree],id) && s[tree][id] === 1
    delete (tree === 'daoUpgrades' ? daoUpgrades : immortalTalents)[id]
    return { id, name:config.name, currency, tree, purchased, amount: purchased ? config.baseCost : 0,
      claim: sourceHash + ':' + tree + ':' + id, closed:true }
  })
  const refunds = retired.filter(x => x.purchased)
  const after = (n:number,c:'果'|'源') => natural(n + refunds.reduce((sum,f)=>sum+(f.currency === c ? f.amount : 0),0),c)
  const columns = (Object.keys(caps) as Array<keyof typeof caps>).map(id => {
    const level = daoUpgrades[id] ?? 0
    const spent = Array.from({ length:level },(_,i)=>daoUpgradeCost(DAO_UPGRADE_MAP[id],i))
    return { id, level, priorCost:spent.reduce((a,b)=>a+b,0), effect:effect(id,level),
      reassignOnly:spent.reduce((a,b)=>a+Math.min(caps[id],b),0), cash:0 }
  })
  return { fruitBefore, sourceBefore, fruitAfter:after(fruitBefore,'果'), sourceAfter:after(sourceBefore,'源'),
    retired, refunds, daoUpgrades, immortalTalents, columns, unresolved }
}

function ranks(s:GameState) {
  const ranks = Object.fromEntries(DAO_IDS.map(id => {
    const current = s.daoTiers[id] ?? 0, peak = Math.max(current,s.everDaoTiers[id] ?? 0)
    return [id, { name:DAO_LADDER[id].name, current:Math.min(7,current), peak:Math.min(7,peak),
      legacyTitle: DAO_LADDER[id].tiers[peak-1]?.[0] ?? null, newProof:false }]
  })) as Record<SingularityId,{name:string;current:number;peak:number;legacyTitle:string|null;newProof:boolean}>
  return {
    ranks, privileges:s.legacyV20Privileges, untilLife:s.reincarnationCount+1,
    awakened:s.awakenedSingularities, activePreset:s.activeSingularities,
    known:s.everAwakenedSingularities, clues:s.daoClues, evidence:s.daoEvidence,
    challenges:s.swordTrials, crossRealm:s.crossRealmRecords, main:null, reviewCapacity:true,
    laws:[...new Set(s.equippedLaws.filter(id=>s.learnedLaws.includes(id)))],
  }
}

function oldTower(s:GameState, raw:Record<string,unknown>) {
  const tower = s.realmIndex < 11 && s.bestTowerWave <= 100 ? s.bestTowerWave : null
  const abyss = s.ascensionCount ? Math.max(0,s.abyssBestWave-100) : 0
  const peak = Math.max(s.towerPeakWave, s.abyssBestWave, tower ?? 0)
  // Keep repair claims separate from the two wallets: a conversion never
  // pretends an unpaid old seal to be part of the purchase refund.
  const hasSeal = Object.hasOwn(raw,'towerRewardWave'), hasToken = Object.hasOwn(raw,'towerTokenWave')
  const payout = hasSeal ? towerTreasurePayout(s.towerRewardWave, peak, s.ascensionCount > 0) : null
  if (payout) for (const n of Object.values(payout)) natural(n,'旧碑差额')
  const tokensMissing = hasToken ? Math.max(0,Math.floor(peak/TOWER_BOSS_INTERVAL)-Math.floor(s.towerTokenWave/TOWER_BOSS_INTERVAL)) : 0
  const bank = s.towerAuto.bankedLoot
  const cash = (v:number) => Math.max(0,Math.floor(v+1e-9))
  const banked = { spiritStones:cash(bank.spiritStones), relicEssence:cash(bank.relicEssence), herbs:cash(bank.herbs) }
  const residue = { spiritStones:bank.spiritStones-banked.spiritStones,
    relicEssence:bank.relicEssence-banked.relicEssence, herbs:bank.herbs-banked.herbs }
  return {
    tower, abyss, bestTowerWave:s.bestTowerWave, abyssBestWave:s.abyssBestWave,
    towerRights: { peak, oldPeak:s.towerPeakWave, passage:tower, next:tower !== null ? tower+1 : null,
      manual:[...new Set(s.towerManualFirstClears)], actualNewWins:[], unlockedProduction:[],
      imprint:tower === null ? 0 : Math.min(tower,s.imprintedSweepWave),
      suggestion:s.towerAuto.blockedBossWave, pendingBattleDrugCharge:0, banked, residue,
      paidSeal:s.towerRewardWave, paidToken:s.towerTokenWave, payout, tokensMissing, settled:false,
      hasSeal, hasToken, pendingEvidence:[...(!hasSeal ? ['旧碑水位'] : []),...(!hasToken ? ['旧令水位'] : [])] },
    heaven: { count:s.ascensionCount, rank:s.immortalRank, firstGiftUsed:s.ascensionCount>0, firstGrant:0,
      oldBands:Math.floor(abyss/ABYSS_BAND_SIZE), carried:s.epochInheritance,
      retentionApplied:false, daoEssence:s.daoEssence, appliedAtCrossingOnly:true },
  }
}

export function redeemOldTower(rights: ReturnType<typeof oldTower>['towerRights']) {
  demand(!rights.settled, '旧碑令已兑，禁止重领')
  return {
    payout:rights.payout, tokens:rights.tokensMissing,
    next:{ ...rights, paidSeal:rights.payout?.through ?? rights.paidSeal,
      paidToken: rights.hasToken ? Math.max(rights.paidToken, Math.floor(rights.peak/TOWER_BOSS_INTERVAL)*TOWER_BOSS_INTERVAL)
        : rights.paidToken,
      payout:null, tokensMissing:0, settled:true },
  }
}
export function missingReward(required:number, sameLayerAndGroupRedeemed:number) {
  return Math.max(0,natural(required,'本层同奖')-natural(sameLayerAndGroupRedeemed,'已兑件数'))
}

export function accountFor(s:GameState, sourceHash:string, raw:Record<string,unknown>) {
  const tower = oldTower(s,raw)
  const spiritStones = s.spiritStones+tower.towerRights.banked.spiritStones
  const relicEssence = s.relicEssence+tower.towerRights.banked.relicEssence
  natural(Math.floor(spiritStones),'灵石加塔库')
  natural(Math.floor(relicEssence),'器魄加塔库')
  return {
    ...exchange(s,sourceHash), ...tower, realmIndex:s.realmIndex, ascensionCount:s.ascensionCount,
    dao:ranks(s), pendingDestinyChoices:[...s.pendingDestinyChoices], life:issuedLife(s),
    growth:growth(s), spiritStones, relicEssence,
  }
}
