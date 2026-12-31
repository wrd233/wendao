import { OLD_DOMAIN_BOSS_AWE_MULT, grandDomShape, grandStageHpBudget, grandStageThreatMult,
  toGrandStageRef, type GrandStageRef } from '../data/grandTowerContract'
import { GRAND_DOMAINS, GRAND_MINOR_FORCE as subStage, grandDomainIndex } from '../data/grandTower'
import { lookupFloor } from '../data/v15Combat'
import { grandEcologyFor } from '../data/towerEcology'
import type { GameState } from '../types/game'
import type { DerivedStats } from '../types/modifiers'
import { battleCritical } from './battleMedicine'
import { COMBAT_BUDGET_RULES as rules } from '../data/combatBudget/rules'
import { domainBudget, type BudgetClaim } from './combatBudget/pricing'
import { gearCombat } from './gearSetEngine'
import { readResonanceView } from './resonanceEngine'
import { computeDerivedStats, coreMeridians, tribulationGrade } from './modifierEngine'
import { originalMaturity, originalStarMultiplier, wornOriginals23 } from './natalCraft/growth/battle'
import { enhanceMultiplierFor } from './natalCraft/growth/training'
import { sealChannels } from './singularityEngine'
import type { InkSetup } from './towerFusion'
import { createArena, stepArena, ARENA_HZ } from './towerInk'
import { daoAspectIncomingMult } from './towerInk/daoAspect'
import { guardianDamageMitigation } from './towerInk/guardians'

const levels = [0, ...GRAND_DOMAINS.map(d => d.endLevel)]
const realms = [...GRAND_DOMAINS.map(d => d.realmIndex), 11]

export function combatDomain(s: GameState) {
  return s.realmIndex >= 11 ? GRAND_DOMAINS.length + 1 + s.immortalRank : grandDomainIndex(s) + 1
}

/** Only the physical, equipped original can earn full credit in H. */
export function mainCredit(s: GameState, domain = combatDomain(s)) {
  const main = wornOriginals23(s).find(o => o.id === s.relicLifetime?.slots.weapon)
  const mainLevel = main?.enhance ?? 0
  const ceiling = levels[Math.min(domain, GRAND_DOMAINS.length)]
  const fullCreditLevel = Math.min(mainLevel, ceiling)
  const stars = Math.min(main?.stars ?? 1, 5, domain, 1 + Math.floor(fullCreditLevel / 20))
  return { main, mainLevel, stars, ceiling, fullCreditLevel, excessLevel: mainLevel - fullCreditLevel }
}

export { domainBudget }

const abyssFactor = (band: number) =>
  3.4 ** (Math.min(5, band) + 3 * Math.log1p(Math.max(0, band - 5) / 3))

// Each completed cycle retains its final minor stage before the 2.55 breakthrough.
// Absorb retiring edge speed into the new domain, once, at the same weapon level.
function spine(domain: number, k: number, level: number, stars: number, core: number) {
  const d = Math.min(12, domain - 1)
  const speed = d === 0 ? .05 : d === 1 ? .025 : 0
  const edgeSpeed = (1 + speed * Math.min(level, 5)) * 1.25 / (1 + speed * 5)
  return core * (2.55 * subStage[3]) ** d * subStage[k] * edgeSpeed *
    enhanceMultiplierFor(level) * originalStarMultiplier(stars) * abyssFactor(Math.max(0, domain - 13))
}

// 10e §2.1. Keep the first 35 thresholds and the final king step. Distribute
// the actual five-star weapon growth across the remaining ordinary steps in
// log space so that the three gate jumps remain steeper than adjacent slots.
function domainShape({ domain, slot }: GrandStageRef) {
  const shape = grandDomShape(slot)
  if (domain < 6 || domain > 12 || slot <= 35) return shape
  const start = grandDomShape(35)
  const end = grandDomShape(49)
  const growth = enhanceMultiplierFor(levels[domain]) / enhanceMultiplierFor(levels[domain - 1])
  const t = Math.log(Math.min(shape, end) / start) / Math.log(end / start)
  return start * growth ** t * Math.max(1, shape / end)
}

export function grandEnemy(ref: GrandStageRef): InkSetup['enemy'] {
  const { domain, slot } = ref
  const { theme, spec, title } = grandEcologyFor(ref)
  const d = Math.min(12, domain - 1)
  const entry = spine(domain, 0, levels[d], Math.min(5, Math.max(1, d)), coreMeridians().dps)
  const threshold = entry / 1.65 * domainShape(ref)
  const hp = threshold * grandStageHpBudget(slot, domain)
  const attack = (150 + 33 * realms[d]) * .12 * grandStageThreatMult(slot)
  return { name: title, domainId: d + 1, domain: theme.name, phase: spec.signatureLabel,
    boss: ref.isMiniBoss || ref.isDomainBoss, hp, attack, speed: 1, defense: 0 }
}

function scaleSquad(squad: InkSetup['starSquad'], factor: number) {
  return squad && { ...squad, members: squad.members.map(m => ({ ...m, attack: m.attack * factor })) }
}

// Cache only the unit response of a loadout to a fixed, inexhaustible reference
// target. No live HP, input tape, carried charge, chain stacks or demon roll
// participates. Changing a skill's actual timing automatically reprices its pulses.
interface Response { dps: number; ehp: number; opening: number }
const responses = new Map<string, Response>()
function referenceResponse(setup: InkSetup, domain: number, slot = 50, formation = false, returning=false): Response {
  const ref = toGrandStageRef((Math.min(13, domain) - 1) * 50 + slot)
  const attack = 10000
  const dummy: InkSetup = {
    ...setup,
    // Old-domain executions are not a source of reference DPS. Calibrating a
    // one-hit kill against the inexhaustible dummy would erase the rematch bonus.
    // Count is already embodied in bond/chronicle. oldDamage is applied after
    // pricing. Neither can change a hit on the reference, even for a box swap.
    artifacts: setup.artifacts?.old
      ? { ...setup.artifacts, swordRadius: 0, swordRain: false, oldDamage: 1, count: 0 } : setup.artifacts,
    grandStage: ref, floor: ref.stage, oldBossAwe: returning, auto: true,
    fingerprint: '', eventSeed: ref.role === 'formation' ? setup.eventSeed : 1024 ^ 0x513ab, chainStacks: 0, carryCharge: undefined, carryMomentum: undefined,
    demonIntrusion: null, heartDemonGauge: 0,
    player: { ...setup.player, attack },
    starSquad: scaleSquad(setup.starSquad, attack / setup.player.attack),
    enemy: { ...grandEnemy(ref), attack: 1, hp: 1e10 },
  }
  const key = JSON.stringify([formation,dummy])
  const prior = responses.get(key)
  if (prior) return prior
  const a = createArena(dummy)
  // Scheme I prices a fixed target. Only the encounter conversion below
  // samples the actual many-body formation; it never earns another claim.
  if (!formation) delete a.exam
  // 固定 V11 练度基准，避免蓝盾削减被反向补成红血，也不把免费护盾计入养成。
  const pricedShield = dummy.wideArena && dummy.starSquad ? dummy.player.hp * (.25 + (dummy.starSquad.aura.shieldBonus ?? 0)) : 0
  const ehp = (a.player.maxHp + a.player.shield + pricedShield) /
    ((1 - dummy.player.defense) * guardianDamageMitigation(a) * daoAspectIncomingMult(a))
  const originalCount = a.enemies.filter(e => !e.intrusion && !e.treasure).length
  // 游击群按当关预算取样，覆盖全部增援。持盾阵型、头目、域王仍取完整 30 秒攻防周期。
  const seconds = ref.role === 'blitz' || ref.role === 'elite' || ref.role === 'anomaly'
    ? grandStageHpBudget(slot) : 30
  const forming=!!a.exam
  if (forming) stepArena(a)
  const cohort = forming ? a.enemies.filter(e => !e.intrusion && !e.treasure) : null
  stepArena(a, seconds * ARENA_HZ-a.tick)
  // Count only the original roster. Adds, escapes and friendly fire cannot
  // inflate player output or charge the same attack against a second pool.
  const dealt = cohort ? cohort.reduce((sum,e)=>sum+e.maxHp-e.hp,0) : a.log.reduce((sum, hit) => hit.target > 0 && hit.target <= originalCount && hit.kind !== '爆蛊反噬'
    ? sum + hit.actual : sum, 0)
  const dps = dealt / (seconds * attack)
  if (!(dps > 0)) return slot === 50 ? { dps: 1, ehp, opening: 1 } : referenceResponse(setup, domain)
  const opening = a.log.reduce((sum, hit) => hit.target === 1 && hit.tick <= returnWindow * ARENA_HZ
    ? sum + hit.actual : sum, 0) / (returnWindow * attack)
  const result = { dps, ehp, opening: returning ? opening / OLD_DOMAIN_BOSS_AWE_MULT : opening }
  if (responses.size >= 96) responses.delete(responses.keys().next().value!)
  responses.set(key, result)
  return result
}

// Match the form's area coverage to a fixed encounter of the same kind. Preserve
// the compulsory loadout's pacing (in particular armour and waves). Calibrating
// to a king alone would price five targets as five independent guardian bonuses.
function sampleSlot(ref: GrandStageRef) {
  switch (ref.role) {
    case 'hardwall': return 15
    case 'miniboss': return ref.slot % 15
    case 'formation': return ref.slot
    case 'elite': return 13
    case 'blitz': return ref.slot % 10 === 1 ? 11 : 6
    case 'anomaly': return ref.slot % 10 === 4 ? 14 : 9
    default: return 50
  }
}

// Anchor the king encounter to the intersection of the two 10e time windows.
// Both clears use this same compulsory reference. Only the target of an actual
// rematch gets awe in exchange.ts. No live enemy health or player burst enters.
const returnWindow = (2.9 + 4.3) / 2
function kingPacing(ref: GrandStageRef, core: Response, exam: boolean) {
  if (ref.domain > 12) return 1
  const d = ref.domain - 1
  const entry = spine(ref.domain, 0, levels[d], Math.min(5, Math.max(1, d)), 1)
  const exit = spine(ref.domain, 3, levels[d + 1], Math.min(5, d + 1), 1)
  const nominal = entry / 1.65 * domainShape(ref) * grandStageHpBudget(ref.slot) / exit
  // Once coreLoadout starts pricing a golden core, leave room for the signed
  // cost of missing quality. Keep the same window for first clears and returns.
  const firstWindow = realms[d] >= 4 ? 22 : returnWindow * 2.55 * OLD_DOMAIN_BOSS_AWE_MULT
  if (exam) return nominal / firstWindow
  // Summoning kings divert attacks to their adds after the opening volley.
  return nominal / firstWindow * Math.min(1, core.dps / core.opening)
}

function channelPrices(s: GameState, stats: DerivedStats, setup: InkSetup, level: number, stars: number, trialEdge = 0) {
  const core = coreMeridians(s.unlockedMeridians)
  const { player } = setup
  const response = referenceResponse(setup, setup.grandStage!.domain)
  const mat = originalMaturity(s)
  const layers = stats.growthLayers
  const full = 'combatLayers' in stats && 'caveProjection' in stats
    ? stats as ReturnType<typeof computeDerivedStats> : computeDerivedStats(s)
  const sword = full.combatLayers.sword
  const crit = battleCritical(player.crit, player.critDamage)
  const tempo = player.speed * crit.expected * stats.swordCount ** (setup.form === 'sword' || setup.form === 'blade'
    ? .87 : setup.form === 'thunder' ? .72 : .65)
  const bridges = (1 + mat.edge + trialEdge) * mat.starLayer * layers.starMight * layers.sinkMight *
    (stats.singularities?.multiplier ?? 1) * full.caveProjection * (stats.swordDao?.layer ?? 1)
  // Strip the spine and the already priced channels before taking each relative increment.
  // This keeps e.g. the same codex entry out of the pool a second time.
  const channels = {
    edge: (1 + mat.edge) / enhanceMultiplierFor(level),
    star: mat.starLayer / originalStarMultiplier(stars),
    constellation: layers.starMight,
    sinks: layers.sinkMight,
    swordDao: stats.swordDao?.layer ?? 1,
    cave: full.caveProjection,
    optionalMore: sword.more / (layers.martialTraining * core.sword.more * layers.celestialMight),
    otherBridges: sword.bridgeMore / bridges,
    additive: sword.flat * sword.additive / (core.sword.flat * core.sword.additive),
    tempo: tempo / (core.tempo * mat.edgeSpeed),
    form: player.attack * player.speed * crit.expected / (stats.swordDamage * tempo),
    triggers: response.dps / (player.speed * crit.expected),
  }
  return { channels, response, crit: crit.expected }
}

type Baseline = (state: GameState, setup: InkSetup, level: number, stars: number) =>
  { s: GameState; setup: InkSetup; stats: DerivedStats }

export function freezeDomainBudget(s: GameState, stats: DerivedStats, setup: InkSetup, baseline: Baseline, worldBoss = false) {
  const ref = setup.grandStage!
  const domain = combatDomain(s)
  const { player } = setup
  const core = coreMeridians(s.unlockedMeridians)
  const { main, fullCreditLevel: level, stars, ceiling, mainLevel } = mainCredit(s, domain)
  const resonance = readResonanceView(s)
  const k = s.minorSubStage ?? (s.realmSubStage === 2 ? 3 : s.realmSubStage)
  const baseDps = spine(domain, k, level, stars, core.dps)
  const baseEhp = 150 + 33 * s.realmIndex
  const { channels, response, crit } = channelPrices(s, stats, setup, level, stars, resonance.extraEdge)
  const base = baseline(s, setup, level, stars)
  const reference = channelPrices(base.s, base.stats, base.setup, level, stars)
  const sample = sampleSlot(ref)
  const unit = sample === 50 ? response.dps : referenceResponse(setup, ref.domain, sample).dps
  const oldBossAwe = ref.isDomainBoss && ref.domain < domain && ref.stage <= Math.min(s.bestTowerWave, s.towerPeakWave)
  const exam = worldBoss ? undefined : lookupFloor(ref.stage)
  const pacing = sample === 50 ? kingPacing(ref, reference.response, !!exam)
    : referenceResponse(base.setup, ref.domain, sample).dps / reference.response.dps
  // Reprice only the personal opening echo at the credit ceiling. A donor lends
  // an edge, never a second echo. Other originals and quality stay fixed.
  let capped = setup
  if (main && mainLevel > ceiling && setup.gear) {
    const bag = s.relicLifetime!
    const items = bag.items.map(o => o === main ? { ...o, enhance: ceiling } : o)
    const opening = originalMaturity({ ...s, relicLifetime: { ...bag, items } }).opening
    const openingEcho = Math.max(gearCombat(s).openingEcho, opening)
    if (openingEcho !== setup.gear.openingEcho) capped = { ...setup, gear: { ...setup.gear, openingEcho } }
  }
  const cappedKing = capped === setup ? response.dps : referenceResponse(capped, ref.domain).dps
  const cappedUnit = capped === setup ? unit : referenceResponse(capped, ref.domain, sample).dps
  const effective = Math.max(mainLevel, resonance.effective)
  const otherEdge = channels.edge * enhanceMultiplierFor(level) - enhanceMultiplierFor(mainLevel)
  const edgeAt = (n: number) => enhanceMultiplierFor(n) + otherEdge
  const credited = edgeAt(Math.min(effective, ceiling))
  const excess = Math.log(edgeAt(effective) / credited * (unit / cappedUnit))
  const relative = (key: keyof typeof channels) => channels[key] / reference.channels[key]
  // Partition a single measured response. Only the part realised against both
  // targets is permanent. A favourable matchup activates c. A shortfall reduces
  // the very same trigger projection before it is signed, never a second debit
  // against unrelated weapon or mastery gains.
  const matched = sample === 50 ? cappedKing : cappedUnit / pacing
  const common = Math.min(cappedKing, matched)
  const encounter = Math.log(matched / common)
  const att = setup.daoAttach
  const active = att?.awakened ? [att.dao, ...s.activeSingularities.filter(id => id !== att.dao)] : s.activeSingularities
  const seals = sealChannels({ ...s, activeSingularities: active })
  const sealPrimary = att && att.tier < 4 ? (att.tier === 3 ? .12 * att.release : 0) : seals.mastery
  // Exactly one equipped main path, even when natural practice exceeds the exam tier.
  const primary = Math.max(sealPrimary, att && s.daoMastery ? rules.primaryByTier[att.tier] : 0)
  // Divide out the compulsory setup, main edge and the measured timing exactly
  // once. Panel, tempo and hit-rate factors of the same projection telescope
  // before signing the receipt. No clamping of individual negative deltas.
  const squad = setup.starSquad
  const aura = (1 + (squad?.aura.damageBonus ?? 0)) * (squad?.loneStar?.damageMult ?? 1)
  const solo = squad ? referenceResponse({ ...capped, starSquad: undefined }, ref.domain).dps : cappedKing
  const guardian = aura * cappedKing / solo
  const projected = relative('otherBridges') * relative('optionalMore') * relative('additive')
    * relative('tempo') * relative('form') * relative('triggers') * (common / response.dps) / guardian
  const claims: BudgetClaim[] = [
    { eventID: 'equipped-path', axis: 'p', value: primary },
    { eventID: 'main-excess', axis: 'w', value: excess },
    { eventID: 'worn-edge', axis: 'equipment', value: Math.log(credited / enhanceMultiplierFor(level) * relative('star')) },
    { eventID: 'path-support', axis: 'cultivation', value: seals.base - 1 + seals.secondary },
    { eventID: 'tribulation', axis: 'cultivation', value: tribulationGrade(s) },
    { eventID: 'sword-dao', axis: 'cultivation', value: Math.log(relative('swordDao')) },
    { eventID: 'stat-projection', axis: 'cultivation', value: Math.log(projected) },
    { eventID: 'constellation', axis: 'world', value: Math.log(relative('constellation')) },
    { eventID: 'sinks', axis: 'world', value: Math.log(relative('sinks')) },
    { eventID: 'cave', axis: 'world', value: Math.log(relative('cave')) },
    { eventID: 'squad', axis: 'guardian', value: Math.log(guardian) },
    { eventID: 'encounter-response', axis: 'c', value: encounter, active: matched > common },
    { eventID: 'survival', axis: 'e', value: response.ehp / reference.response.ehp - 1 },
  ]
  const budget = domainBudget(domain, claims)
  // The reference fight prices pet attacks, skill timing and sword pulses. Only already
  // conquered stages may release the uncompressed channels, after this measurement.
  const m = setup.artifacts
  // An empty collection or the box alone must not uncap unrelated channels.
  // The box has its own exact multiplier below.
  const premium = s.reincarnationArtifacts?.owned.star_myriad_seal ||
    (s.daoMastery && Object.values(s.daoMastery.naturalTier).some(tier => tier > 0))
  const release = m?.old && (premium || m.bond > 1 || m.stele > 1 || m.armorBreak)
    ? Math.max(budget.spread, m.team * m.stele * m.swordDamage * (1 + m.armorBreak) *
      channels.edge * channels.star * Math.max(1, channels.triggers / reference.channels.triggers))
    : budget.spread
  const targetDps = baseDps * release * (m?.oldDamage ?? 1)
  const targetEhp = baseEhp * budget.survival
  // Formation coverage changes the unit conversion, never the claims.
  // When returning, only the principal benefits from awe. Measure its
  // share in the opening, factoring awe out before the real strike.
  const group = exam && referenceResponse(setup, ref.domain, ref.slot, true, oldBossAwe)
  let responseUnit = group?.dps ?? unit
  if (exam && group) {
    const share = exam.formation[0].hpShareBps / 10000
    if (oldBossAwe && group.opening > 0) responseUnit = group.opening / share
    // An escort retires when its principal falls. An inexhaustible mob
    // pack must not charge more than the whole budget of that principal.
    if (exam.role === 'guest') responseUnit = Math.min(group.dps, unit / share)
    // Staggered assassins commit individually. Only one live caster can
    // be reversed at a time, even if a persistent area tags the reserve.
    if (exam.role === 'wall' && exam.questionId === 'Q4') responseUnit = Math.min(group.dps, response.dps)
  }
  const attack = targetDps * pacing / responseUnit
  const defenseScale = targetEhp / response.ehp
  return {
    ...setup, oldBossAwe, budget: { ...budget, baseDps, targetDps, targetEhp, pacing, channels, crit,
      claims },
    player: { ...player, attack, hp: player.hp * defenseScale, shield: player.shield * defenseScale },
    steleShield: (setup.steleShield ?? 0) * defenseScale,
    starSquad: scaleSquad(setup.starSquad, attack / player.attack),
  }
}
