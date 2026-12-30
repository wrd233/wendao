import {
  GRAND_DOMAINS,
  grandIdleStonesPerMin as rate,
  grandDomainIndex,
  grandCultivationBarView,
} from '../../src/data/grandTower'
import { MERIDIAN_NODES } from '../../src/data/meridians'
import { REALMS, realmForState } from '../../src/data/realms'
import { createGrandInitialState, parseSave, serializeSave } from '../../src/engine/saveEngine'
import { enhanceMultiplierFor as edge, enhanceCapFor } from '../../src/engine/natalCraft/growth/training'
import { projectLifetime, readLifetime } from '../../src/engine/natalCraft/lifetime/core'
import {
  createStarGuardiansState,
  grantGuardianCopy,
  claimFirstStarCallGiftPatch,
  performStarCall,
  readStarGuardians,
  setActiveGuardians,
  promoteGuardianRank,
  upgradeGuardianGu,
} from '../../src/engine/starGuardians/engine'
import { makeHordeSetup, makeWorldBossSetup } from '../../src/engine/towerFusion'
import { createArena, stepArena, inkResult, ARENA_HZ, advanceChainStage } from '../../src/engine/towerInk'
import { evaluateRealmSuppression } from '../../src/engine/realmSuppression'
import { calculateOfflineProgress, advanceIdleProduction } from '../../src/engine/offlineEngine'
import type { GameState } from '../../src/types/game'
import { frontierRushPatch, readFrontierRushView } from '../../src/engine/frontierRushEngine'
import { useWorldStore as store } from '../../src/store/worldStore'
import { seededRandom } from '../../src/utils/random'
import { canUnlockMeridian } from '../../src/engine/meridianEngine'
import {
  beginGrandBreakthroughPatch,
  advanceGrandTribulationPatch,
  grandCultivationGoal,
  lightningGuard,
  spiritGuardCost,
} from '../../src/engine/tribulationEngine'
import { getEffectiveCapsWithDao } from '../../src/engine/realmCapEngine'
import { applyGrowth } from '../../src/engine/natalCraft/growth'
import { applyLifetime } from '../../src/engine/natalCraft/lifetime/actions'
import { resolveCuratedPick } from '../../src/engine/curatedPickEngine'
import { readResonanceView, resonancePatch } from '../../src/engine/resonanceEngine'
import { claimCofferStarterPatch, readCofferEvolutionView } from '../../src/engine/cofferEvolutionEngine'
import { claimIdleChestPatch } from '../../src/engine/idleChestEngine'
import { openGrandLootBoxPatch } from '../../src/engine/heartDemonEngine'
import { evaluateDisclosureNode } from '../../src/engine/disclosureEngine'
import { weaponReserve } from '../../src/engine/progressionEconomy/reserve'
import { buySinkLevels } from '../../src/engine/sinkEngine'
import { applyHerbImmediateUsePatch } from '../../src/engine/herbImmediateUse'
import {
  createWorldBossArena,
  finalizeWorldBossOutcome,
  stepWorldBossArena,
} from '../../src/engine/towerInk/worldBossArena'
import {
  buyWorldBossShopItemPatch,
  getWorldBossAvailability,
  settleWorldBossBattlePatch,
  syncWorldBossTicketsPatch,
} from '../../src/engine/worldBossMetaEngine'
import type { GuardianId } from '../../src/data/starGuardians'
import { toGrandStageRef, grandDomShape } from '../../src/data/grandTowerContract'
import { grandEnemy } from '../../src/engine/domainBudget'
import { grandTowerWorldLimit } from '../../src/engine/towerAutoEngine'

const epoch = Date.UTC(2026, 0, 5)
const plan = (expert: boolean) =>
  ({ form: expert ? 'gu' : 'sword', stance: 'A', auto: true, ecology: true }) as const
function kit(domain: number, expert: boolean) {
  const prev = GRAND_DOMAINS[domain - 2]
  const r = prev.realmIndex,
    wave = (domain - 1) * 50
  const s: GameState = {
    ...createGrandInitialState(epoch),
    realmIndex: r,
    domainSegment: prev.domainSegment,
    minorSubStage: 3,
    realmSubStage: 2,
    bestTowerWave: wave,
    towerPeakWave: wave,
    heartDemonFrontier: wave,
    unlockedSystems: [...REALMS[r].unlocksSystems],
    unlockedMeridians: MERIDIAN_NODES.map((n) => n.id),
  }
  if (wave >= 200)
    s.worldBoss = {
      tickets: 0,
      lastTicketAt: epoch,
      crystals: 0,
      lifeRebirthSeals: 0,
      records: {
        red_furnace_lord: {
          lifeSlain: true,
          everSlain: true,
          totalRaids: 1,
          bestBarsBroken: 8,
          claimedBarMilestones: [],
        },
      },
    }
  if (expert) {
    s.ownedRelics = ['relic_cloud_sword', 'relic_qingming_case']
    s.equippedRelics = [...s.ownedRelics]
    s.equippedBySlot = {
      weapon: s.ownedRelics[0],
      armor: null,
      artifact: s.ownedRelics[1],
      ornament: null,
      natal: null,
    }
    s.starGuardians = grantGuardianCopy(createStarGuardiansState(), 'bo_qing').sg
    s.starGuardians.activeSquad = ['bo_qing']
    for (const id of (['wu_yong', 'long_gong', 'hei_loulan'] as const).slice(
      0,
      r === 1 ? 0 : r < 4 ? 1 : r === 4 ? 2 : 3,
    )) {
      s.starGuardians = grantGuardianCopy(s.starGuardians, id).sg
      s.starGuardians.activeSquad.push(id)
    }
    s.unlockedTalents = ['body_root', 'body_recover', 'sword_many', 'spirit_strike']
    s.daoTiers = { gear_soul: 2, talent_sovereign: 2 }
    s.meridianFlowFocus = 'sword'
  }
  const bag = readLifetime(s)
  const w = bag.items.find((o) => o.id === bag.slots.weapon)!
  w.enhance = prev.endLevel + (expert ? 10 : 0)
  w.stars = prev.stars
  check(
    w.enhance <= enhanceCapFor(w, s) && w.stars <= getEffectiveCapsWithDao(s).weaponStarCap,
    '夹具超限 ' + domain,
  )
  return { ...s, ...projectLifetime(s, bag) }
}

function check(value: unknown, message: string): asserts value {
  if (!value) throw Error(message)
}
const get = store.getState
const fresh = get()
const grass = 'green_spirit_grass'
const wallet = (s: GameState) => [
  s.qi,
  s.spiritStones,
  s.relicEssence,
  s.immortalSeekTokens,
  s.herbs[grass] ?? 0,
  s.worldBoss?.crystals ?? 0,
]
const label = (wave: number) => (wave ? toGrandStageRef(wave).label : '未通')
function main(s: GameState) {
  const book = readLifetime(s)
  return book.items.find((o) => o.id === book.slots.weapon)!
}
const hour = 3600
class Run {
  time = 0
  pulls = seededRandom(13)
  received = wallet(get()).map(() => 0)
  spent = this.received.slice()
  initial: number[]
  events: { at: number; wave: number; name: string }[] = []
  cross = 0
  best = 0
  winAt: number[] = []
  fails = 0
  surge = 0
  steps: Cell[][] = []
  flows: Cell[][] = []
  trial = 0
  earlyChains: Cell[][] = []
  samples: { title: string; at: number; state: GameState }[] = []
  draws = 0
  peakShare = 0
  bossBars = 0
  constructor(readonly expert: boolean) {
    reset(createGrandInitialState(epoch))
    this.initial = wallet(get())
  }
  event(name: string) {
    this.events.push({ at: this.time, wave: get().bestTowerWave, name })
  }
  book<T>(change: () => T) {
    const before = wallet(get())
    const result = change()
    wallet(get()).forEach((value, i) => {
      check(Number.isFinite(value) && value >= 0, '钱包异常 ' + i)
      const diff = value - before[i]
      if (diff > 0) this.received[i] += diff
      else this.spent[i] -= diff
    })
    return result
  }
  put(patch: Partial<GameState> | null) {
    if (!patch) return false
    this.book(() => store.setState(patch))
    return true
  }
  tick(sec: number, away = false) {
    if (sec <= 0) return
    this.time += sec
    const old = get().bestTowerWave
    this.put(away ? calculateOfflineProgress(get(), sec).nextState : advanceIdleProduction(get(), sec, true))
    check(old === get().bestTowerWave, '挂机越关')
  }
  collect() {
    this.put(claimIdleChestPatch(get()))
    for (const box of get().heartDemonPool?.pendingBoxes ?? []) this.put(openGrandLootBoxPatch(get(), box.id))
    this.put(claimCofferStarterPatch(get()))
  }
  guardians() {
    const first = this.put(claimFirstStarCallGiftPatch(get()))
    if (!get().starterGuardianPicked) return
    const probe = (s: GameState) => makeHordeSetup(s, plan(this.expert), 11).budget!.targetDps
    const before = first ? probe(get()) : 0
    while (get().immortalSeekTokens >= 10) {
      const roll = performStarCall(get(), 'standard', 10, this.pulls)
      check(roll, '请星不可用')
      this.put(roll.nextState)
      this.draws++
      if (!first) this.event('常驻十连')
    }
    if (first) {
      check(get().starGuardians?.activeSquad.length, '首抽没入阵')
      this.event('首十连入阵')
      this.surge = probe(get()) / before
    }
    const sg = readStarGuardians(get())
    const ids = Object.keys(sg.owned) as GuardianId[]
    const priority: GuardianId[] = ['bo_qing', 'wu_yong', 'long_gong']
    if (this.expert) ids.sort((a, b) => Number(priority.includes(b)) - Number(priority.includes(a)))
    const squad = ids.slice(0, getEffectiveCapsWithDao(get()).guardianSlots)
    this.put(setActiveGuardians(get(), squad))
    for (const id of squad) {
      while (this.put(promoteGuardianRank(get(), id))) this.event('升转')
      while (this.put(upgradeGuardianGu(get(), id))) {
        /* 逐级扣费 */
      }
    }
  }
  vaultReserve() { return weaponReserve(get()) }
  grow() {
    this.collect()
    for (const node of MERIDIAN_NODES)
      if (canUnlockMeridian(get(), node)) {
        this.book(() => get().unlockMeridian(node.id))
        if (['qi_1', 'small_cycle'].includes(node.id)) this.event(node.name)
      }
    this.guardians()
    if (get().pendingCuratedPick?.optionIds.includes('tower:relic_silk_sword')) {
      this.put(resolveCuratedPick(get(), 'tower:relic_silk_sword', this.pulls))
      const trial = resonancePatch(get(), 'relic_silk_sword')
      check(trial, '不能试剑')
      this.trial = readResonanceView({ ...get(), ...trial }).effective
      const result = applyLifetime(get(), { kind: 'equip', id: 'relic_silk_sword', inheritEnhance: true })
      if (result.ok) this.put(result.patch)
      this.event('首把机制兵')
    }
    if (evaluateDisclosureNode(get(), 'gear_enhance_main').unlocked) {
      const cap = getEffectiveCapsWithDao(get())
      const target = Math.min(
        get().bestTowerWave < 15 ? 5 : get().bestTowerWave < 25 ? 10 : Infinity,
        this.expert ? cap.weaponLevelCap : GRAND_DOMAINS[grandDomainIndex(get())].endLevel,
      )
      for (;;) {
        const w = main(get())
        const star = evaluateDisclosureNode(get(), 'gear_forge_star').unlocked && w.stars < cap.weaponStarCap
        const prev = w.enhance ?? 0
        if (!star && prev >= target) break
        const r = applyGrowth(get(), { kind: star ? 'star' : 'enhance', objectId: w.id })
        if (!r.ok) break
        const reserve = realmForState(get()).breakthroughReq
        if (
          get().bestTowerWave >= (reserve.minTowerWave ?? 0) &&
          get().realmIndex >= 2 &&
          get().spiritStones - r.receipt.cost.stones < (reserve.spiritStones ?? 0)
        )
          break
        this.put(r.patch)
        if (star) this.event(w.stars + 1 + '★')
        else {
          const level = main(get()).enhance!
          if ((level >= 5 && prev < 5) || Math.floor(level / 10) > Math.floor(prev / 10)) this.event('Lv.' + level)
        }
      }
    }
    const herbs = (get().herbs[grass] ?? 0) - 20
    if (herbs > 0) this.put(applyHerbImmediateUsePatch(get(), grass, 'stones', herbs))
    for (const sink of ['leyline', 'swordVault'] as const) {
      for (;;) {
        const s = get()
        const p = buySinkLevels(s, sink)
        if (!p) break
        if (
          sink === 'leyline' &&
          p.spiritStones <
            Math.max(rate(s.bestTowerWave) * 120, realmForState(s).breakthroughReq.spiritStones ?? 0)
        )
          break
        if (sink === 'swordVault' && p.relicEssence < this.vaultReserve()) break
        this.put(p)
      }
    }
  }
  advance() {
    const previous = get().realmIndex
    const goal = grandCultivationGoal(get())
    if (!goal.ready || goal.requiresAscension) return
    if (!this.put(beginGrandBreakthroughPatch(get()))) return
    while (get().tribulation) {
      this.tick(get().tribulation!.strikeTimeLeft)
      this.put(advanceGrandTribulationPatch(get(), get().tribulation!.strikeTimeLeft - 0.4))
      const t = get().tribulation!
      const guard = lightningGuard(t, 'spirit', get().spirit, spiritGuardCost(t.targetRealmIndex, get()))
      check(guard, '护法失败')
      this.put({ tribulation: guard.trial, spirit: guard.spirit })
      this.put(advanceGrandTribulationPatch(get(), 0.4))
    }
    check(get().tribulationResult?.success !== false, '渡劫失败')
    this.put({ tribulationResult: null, realmCelebration: null })
    this.event(goal.minor ? '小境' : REALMS[get().realmIndex].name + (previous === get().realmIndex ? '换段' : ''))
  }
  bossId(): import('../../src/data/playerLoopContract').WorldBossId {
    return 'red_furnace_lord'
  }
  boss() {
    if (get().bestTowerWave < 100) return
    const id = this.bossId()
    const now = epoch + Math.round(this.time * 1000)
    this.put(syncWorldBossTicketsPatch(get(), now))
    const access = getWorldBossAvailability(get(), id, now)
    const kill = access.canTrueKill && !get().worldBoss?.records[id]?.lifeSlain
    if (!kill && !access.canRaid) return
    const arena = createWorldBossArena(makeWorldBossSetup(get(), id, kill ? 'true_kill' : 'daily_raid'), 13)
    while (arena.status === 'running') stepWorldBossArena(arena)
    const result = finalizeWorldBossOutcome(arena)
    this.tick(result.durationSec)
    if (this.put(settleWorldBossBattlePatch(get(), result, now))) {
      this.bossBars += result.barsBroken
      if (kill && get().worldBoss?.records[id]?.lifeSlain) this.event(id === 'red_furnace_lord' ? '斩赤炉主' : '斩 ' + id)
    }
    while (this.put(buyWorldBossShopItemPatch(get(), 'rebirth_seal'))) this.event('信物')
    while (this.put(buyWorldBossShopItemPatch(get(), 'star_tokens'))) {
      /* 余晶换令 */
    }
  }
  battlePlan() { return plan(this.expert) }
  chain(end: number) {
    const p = this.battlePlan()
    const from = get().bestTowerWave
    const start = get().beginGrandChain(p, from + 1)
    if (!start) return 0
    const a = createArena(start.setup)
    let lost = false
    for (;;) {
      const stage = a.setup.floor
      const b = a.setup.budget!
      check(b.spread <= b.L + 1e-8, '成长超限')
      this.peakShare = Math.max(this.peakShare, b.spread / b.L)
      const before = a.tick
      stepArena(a, Math.min(ARENA_HZ * 120, Math.floor((end - this.time) * ARENA_HZ)))
      this.tick((a.tick - before) / ARENA_HZ)
      if (a.status === 'running') break
      const r = inkResult(a)
      if (stage % 4 === 0) get().calmHeartDemon()
      const receipt = this.book(() =>
        get().commitGrandChainStage(stage, r.won, {
          plan: p,
          treasureSlain: r.treasureSlain,
          intrusionKilled: !!r.intrusionOutcome && r.intrusionOutcome !== 'escaped',
        }),
      )
      check(receipt, '战报缺失')
      if (!r.won) {
        this.fails++
        lost = true
        break
      }
      check(receipt.newlyCleared && get().bestTowerWave === stage, '首破没有入账')
      this.winAt[stage] = this.time
      if (r.suppression && r.suppression.majorGap > 0) this.cross++
      if ([5, 10, 15, 25, 50].includes(stage)) this.event('产速↑' + rate(stage).toFixed(0))
      if (
        !receipt.nextSetup ||
        [5, 10, 15].includes(stage) ||
        this.time >= end ||
        stage === 25 ||
        (this.time < 2 * hour && stage % 10 === 0)
      )
        break
      advanceChainStage(a, receipt.nextSetup)
    }
    this.book(() => get().finishGrandChain(lost ? 'defeat' : 'voluntary'))
    const delta = get().bestTowerWave - from
    if (this.time <= 900 && delta > 0)
      this.earlyChains.push([
        label(from),
        label(get().bestTowerWave),
        delta,
        Math.round(this.time),
        lost ? '战败' : '停手',
      ])
    this.best = Math.max(this.best, delta)
    return get().bestTowerWave - from
  }
  play(end: number) {
    let last = 0
    while (this.time + 1 < end) {
      this.grow()
      if (end - this.time >= 16) this.advance()
      if (this.put(frontierRushPatch(get()))) this.event('蓄势')
      if (end - this.time > 120 && this.time - last > 360) {
        this.boss()
        last = this.time
      }
      this.tick(Math.min(end - this.time, this.expert ? 10 : 25))
      if (this.time + 1 >= end) break
      const wins = this.chain(end)
      if (!wins) this.tick(Math.min(end - this.time, this.expert ? 90 : 180))
    }
    check(this.time <= end + 1e-6, '跨越观察窗口')
    this.tick(end - this.time)
  }
  snapshot(title: string) {
    const s = get()
    const w = main(s)
    const unmet = grandCultivationGoal(s)
      .gates.filter((g) => g.current < g.required)
      .map((g) => g.label)
    const remaining = wallet(s)
    const need = unmet.join('、') || (grandCultivationGoal(s).ready ? '可破境' : '其他')
    this.steps.push([
      title,
      label(s.bestTowerWave),
      REALMS[s.realmIndex].name + ' · ' + s.minorSubStage,
      w.enhance + ' / ' + w.stars,
      this.cross,
      this.fails,
      rate(s.bestTowerWave).toFixed(1),
      need,
      this.draws,
      this.bossBars,
      readCofferEvolutionView(s).serial,
    ])
    this.flows.push([
      title,
      ...remaining.map((n, i) => {
        const earn = this.received[i],
          cost = this.spent[i]
        check(
          Math.abs(n - this.initial[i] - earn + cost) < 1e-8 * Math.max(1, earn),
          '收支不平 ' + title + ' ' + i,
        )
        return (
          [earn, cost, n].map((x) => Math.round(x)).join(' / ') +
          ' (' +
          (earn ? ((100 * cost) / earn).toFixed(0) + '%' : '—') +
          ')'
        )
      }),
    ])
    const now = epoch + Math.round(this.time * 1000)
    const state = parseSave(serializeSave(s, now), now)
    check(state, '读档失败 ' + title)
    if (['5m', '15m', '30m', 'D3', 'D6'].includes(title)) this.samples.push({ title, at: this.time, state })
  }
  replayNight() {
    // Each branch reopens a genuine save and starts an independent pull stream.
    const rows = this.samples.map(({ title, at, state }) => {
      const probe = new Run(this.expert)
      reset(state)
      probe.time = at
      const from = state.bestTowerWave
      probe.tick(8 * hour, true)
      const gain = get().immortalSeekTokens - state.immortalSeekTokens
      check(gain >= 10, '8h常驻池不足十连')
      const before = probe.time
      probe.play(before + 900)
      const after = get()
      const actions = probe.events.filter((e) => e.wave === from).map((e) => e.name)
      const upgrades = (main(after).enhance ?? 0) - (main(state).enhance ?? 0)
      return [
        title,
        label(from),
        gain,
        [...new Set(actions)].join('、') || '—',
        upgrades,
        probe.best,
        after.bestTowerWave - from,
        percent(rate(after.bestTowerWave) / rate(from) - 1),
        grandCultivationGoal(after)
          .gates.filter((g) => g.current < g.required)
          .map((g) => g.label)
          .join('、') || '可破境',
      ]
    })
    table(
      ['独立睡8h', '睡前', '到账令', '首胜前操作', '提升兵级', '最长单链', '15m总胜', '增速', '醒后15m缺口'],
      rows,
    )
  }
  run() {
    for (const m of [5, 15, 30, 60, 120]) {
      this.play(m * 60)
      this.snapshot(m + 'm')
    }
    const beats = new Map<number, string[]>()
    for (const e of this.events.filter((e) => e.at <= 900)) {
      const t = Math.round(e.at)
      beats.set(t, [...(beats.get(t) ?? []), e.name])
    }
    this.best = 0
    const nightWallet = wallet(get())
    const spirit = get().spirit
    const period = readCofferEvolutionView(get()).serial
    const draws = this.draws
    this.tick(8 * hour, true)
    this.snapshot('睡8h未花')
    const nightPay = wallet(get()).map((v, i) => Math.round(v - nightWallet[i]))
    check(readCofferEvolutionView(get()).serial === period + 4, '保底时钟漂移')
    check(nightPay[3] >= 10, '8h常驻池不足十连')
    const spiritGain = Math.round(get().spirit - spirit)
    const base = get().bestTowerWave,
      before = this.events.length
    this.play(this.time + 900)
    this.snapshot('醒后15m')
    const total = get().bestTowerWave - base
    const changes = [
      ...new Set(
        this.events
          .slice(before)
          .filter((e) => e.wave === base)
          .map((e) => e.name),
      ),
    ]
    const tenth = this.winAt[base + 10] - 10 * hour
    check(this.best >= 10 && changes.length >= 2, '回访没有突破')
    const firstTwo = this.winAt.filter((t) => t > 10 * hour && t <= 10 * hour + 120).length
    const night = [
      label(base),
      nightPay.join(' / '),
      spiritGain,
      this.draws - draws,
      changes.join('、'),
      firstTwo,
      this.best,
      total,
      Number.isFinite(tenth) ? tenth.toFixed(1) : '未达',
      percent(rate(base + 10) / rate(base) - 1),
      percent(rate(base + total) / rate(base) - 1),
    ]
    for (let day = 1; day <= 7; day++) {
      this.tick(day * 24 * hour - this.time - 1200, true)
      this.play(day * 24 * hour)
      this.snapshot('D' + day)
    }
    console.log('## ' + (this.expert ? '巧搭越境' : '休闲常规') + '线\n')
    table(
      [
        '时点',
        '最高',
        '境界 · 小段',
        '兵级 / 星',
        '越境胜',
        '战败',
        '灵石/分',
        '当前缺口',
        '十连',
        '碎管',
        '保底',
      ],
      this.steps,
    )
    console.log(
      '开局至 15m 共 ' +
        beats.size +
        ' 个不同秒的成长节点，首十连入阵对同一关预算 DPS 的提升为 ' +
        percent(this.surge - 1) +
        '，1-15 试剑借至 Lv.' +
        this.trial +
        '。全程最高 P×B / L 为 ' +
        percent(this.peakShare) +
        '。\n',
    )
    table(
      ['秒', '同步触发合并'],
      [...beats].map(([t, names]) => [t, names.join('、')]),
    )
    table(['起点', '首破至', '本链新关', '结束秒', '退出'], this.earlyChains)
    table(
      [
        '睡前',
        '8h到账（气 / 石 / 魄 / 令 / 草 / 晶）',
        '回神识',
        '醒后15m十连',
        '首胜前',
        '2m新关',
        '最长单链',
        '15m总胜',
        '十胜秒数',
        '十胜增速',
        '总增速',
      ],
      [night],
    )
    this.replayNight()
    table(['累计收 / 耗 / 余（耗收比）', '灵气', '灵石', '器魄', '请星令', '青灵草', '镇世魂晶'], this.flows)
  }
}
function reset(s: GameState) {
  const clean = Object.fromEntries(
    Object.keys(get())
      .filter((k) => !(k in fresh))
      .map((k) => [k, undefined]),
  )
  store.setState({ ...clean, ...fresh, ...s, saveStatus: 'ready', saveEpoch: get().saveEpoch + 1 })
}

function testPressure(domain: number, expert: boolean, charge: boolean) {
  const s = kit(domain, expert)
  s.qi = grandCultivationBarView(s).target
  s.spiritStones = realmForState(s).breakthroughReq.spiritStones ?? 0
  reset(s)
  const base = s.bestTowerWave
  const p = plan(expert)
  let peak = 0
  // Restart on both sides of the comparison after the same eight-hour sleep.
  for (const [start, stop] of [
    [1, 14],
    [15, 50],
  ]) {
    if (start === 15) {
      store.setState(calculateOfflineProgress(get(), 8 * hour).nextState)
      if (charge) {
        const patch = frontierRushPatch(get())
        check(patch, '蓄势资源不足 ' + domain + JSON.stringify(readFrontierRushView(get())))
        store.setState(patch)
      }
    }
    const entry = get().beginGrandChain(p, base + start)
    check(entry, '入塔失败 ' + domain)
    const a = createArena(entry.setup)
    for (let j = start; j <= stop; j++) {
      const stage = base + j
      check(grandTowerWorldLimit(get()) >= stage && a.setup.floor === stage, '越关')
      const b = a.setup.budget!
      check(b.spread <= b.L + 1e-8, '预算超出')
      peak = Math.max(peak, b.spread)
      const r = inkResult(stepArena(a, 120 * ARENA_HZ))
      check(r.suppression?.kind === 'cross_one', '非越境')
      if (stage % 4 === 0) get().calmHeartDemon()
      const paid = get().commitGrandChainStage(stage, r.won, {
        plan: p,
        manual: false,
        treasureSlain: r.treasureSlain,
        intrusionKilled: !!r.intrusionOutcome && r.intrusionOutcome !== 'escaped',
      })
      check(paid, '结算失败')
      if (!r.won) {
        get().finishGrandChain('defeat')
        return { wins: j - 1, reason: r.reason, peak }
      }
      check(get().bestTowerWave === stage && paid.newlyCleared, '未入账')
      if (j < stop) {
        check(paid.nextSetup, '没有下一关')
        advanceChainStage(a, paid.nextSetup)
      }
    }
    get().finishGrandChain('voluntary')
  }
  return { wins: 50, reason: '通关', peak }
}
type Cell = string | number
function table(header: string[], rows: Cell[][]) {
  for (const r of [header, header.map(() => '---'), ...rows]) console.log('|' + r.join('|') + '|')
  console.log()
}
const percent = (fraction: number) => (fraction * 100).toFixed(1) + '%'
function pressureSweep() {
  console.log('## 越境实战 · 每行从上一域圆满开始，14 关后闭关 8h，固定境界与装备\n')
  const rows: Cell[][] = []
  for (const d of [2, 4, 6, 8, 10, 11, 12]) {
    const runs = [testPressure(d, false, false), testPressure(d, true, false), testPressure(d, true, true)]
    check(runs[0].wins < 10 && runs[2].wins >= 25, '越境难度偏移 ' + d)
    const king = stepArena(createArena(makeHordeSetup(kit(d, true), plan(true), d * 50)), 120 * ARENA_HZ)
    rows.push([d, ...runs.map((r) => r.wins + ' · ' + r.reason), runs[2].peak.toFixed(3), inkResult(king).reason])
  }
  table(['域', '散装', '巧搭', '巧搭且蓄势', '最高 P×B', '满血独试王（无蓄势）'], rows)
  const gap = kit(2, true)
  const deep = inkResult(stepArena(createArena(makeHordeSetup(gap, plan(true), 151)), 120 * ARENA_HZ))
  check(deep.suppression?.kind === 'cross_two_plus', '两境压力失效')
  console.log(
    '炼气圆满独试 4-1，输出 ×' +
      deep.suppression.damageDealtMult +
      '，承伤 ×' +
      deep.suppression.damageTakenMult +
      '，结果 ' +
      deep.reason +
      '。独试不计首破。\n',
  )
}
function curves() {
  console.log('## 曲线检查\n')
  table(
    ['首域关', '灵石/分', '较前关', '兵级', '强化倍数', '较上级'],
    [5, 10, 15, 25, 50, 0, 0, 0].map((j, i) => {
      const lv = [5, 10, 20, 40, 60, 80, 100, 200][i]
      return [
        j || '—',
        j ? rate(j).toFixed(1) : '—',
        j ? percent(rate(j) / rate(j - 1) - 1) : '—',
        lv,
        edge(lv).toFixed(3),
        percent(edge(lv) / edge(lv - 1) - 1),
      ]
    }),
  )
  const rows: Cell[][] = []
  for (let d = 1; d <= 12; d++) {
    const base = (d - 1) * 50
    const realmIndex = GRAND_DOMAINS[Math.max(0, d - 2)].realmIndex
    const s = { ...createGrandInitialState(epoch), realmIndex }
    for (let j = 1; j <= 50; j++) {
      const stage = base + j
      const enemy = grandEnemy(toGrandStageRef(stage))
      check(Number.isFinite(enemy.hp) && enemy.hp > 0 && rate(stage) > rate(stage - 1), '关卡异常 ' + stage)
      check(evaluateRealmSuppression(s, stage).domain === d, '道压错域')
    }
    const idx = [15, 30, 45, 50]
    const hp = (j: number) => grandEnemy(toGrandStageRef(base + j)).hp
    rows.push([
      d,
      evaluateRealmSuppression(s, base + 1).kind,
      rate(base + 1).toFixed(1),
      rate(base + 50).toFixed(1),
      idx.map((j) => percent(rate(base + j) / rate(base + j - 1) - 1)).join(' / '),
      idx.map((j) => (hp(j) / hp(1)).toFixed(1)).join(' / '),
    ])
  }
  console.log(
    '15、30、45、50 关的标称坡度为 ' +
      [15, 30, 45, 50].map((j) => grandDomShape(j).toFixed(3)).join(' / ') +
      '，实战 HP 含时限预算与后段重排。\n',
  )
  table(['域', '前域境界道压', '首关/分', '王关/分', '单关涨幅', 'HP / 首关'], rows)
}
export { Run, reset, get, epoch, main, kit, plan }

if (process.argv[1]?.endsWith('v13IdlePacingSim.ts')) {
  console.log('# 13g2 · 600 关放置推演\n')
  console.log(
    '固定新档与抽取种子 13。双线战斗走 120 Hz 托管，战败后等 180 / 90 秒。首日先活跃 2h，睡 8h 后玩 15m，此后每天末尾玩 20m。灵气按实际入表口径，触顶不计虚收。\n',
  )
  curves()
  pressureSweep()
  for (const expert of [false, true]) new Run(expert).run()
}
