// One isolated process per profile. Use the V13 driver's actual Store, battle and production actions.
import { mkdirSync, writeFileSync } from 'node:fs'
import { Run, get, main, epoch, reset } from '../v13IdlePacingSim'
import { seededRandom } from '../../../src/utils/random'
import { serializeSave, parseSave } from '../../../src/engine/saveEngine'
import { starPoolUnlocked } from '../../../src/engine/starGuardians/engine'
import { canReincarnate, recoverOldDomainPatch } from '../../../src/engine/prestigeEngine'
import { evaluateReincarnationGate } from '../../../src/engine/reincarnationArtifactEngine'
import { grandCultivationGoal } from '../../../src/engine/tribulationEngine'
import { grandIdleStonesPerMin } from '../../../src/data/grandTower'
import { WORLD_BOSS_MAP } from '../../../src/data/playerLoopContract'
import { readWorldBossState } from '../../../src/engine/worldBossMetaEngine'
import { previewIdleChest } from '../../../src/engine/idleChestEngine'
import { readFrontierRushView } from '../../../src/engine/frontierRushEngine'

const [dir, profile = 'regular', seedText = '13', daysText = '30', mode = 'normal'] = process.argv.slice(2)
if (!dir || !['light', 'regular', 'active'].includes(profile))
  throw Error('dir light|regular|active [seed] [days] [night]')
mkdirSync(dir, { recursive: true })
const key = dir + '/' + profile + '-' + seedText + '-' + mode
const seed = Number(seedText)
const tracked = () => {
  const s = get()
  return {
    qi: s.qi,
    stones: s.spiritStones,
    spirit: s.spirit,
    essence: s.relicEssence,
    draws: s.immortalSeekTokens,
    grass: s.herbs.green_spirit_grass ?? 0,
    crystals: s.worldBoss?.crystals ?? 0,
    seals: s.worldBoss?.lifeRebirthSeals ?? 0,
    tickets: s.worldBoss?.tickets ?? 0,
    dew: s.timeDew,
    reforge: s.reforgeStones,
    starDust: s.starDustLevel ?? 0,
  }
}
const samples: unknown[] = []
let active: Life | undefined
const now = () => epoch + Math.round((active?.time ?? 0) * 1000)
Date.now = now
Math.random = seededRandom(seed + 1000)
const current = () => {
  const s = get(),
    g = grandCultivationGoal(s),
    gate = evaluateReincarnationGate(s)
  return {
    wave: s.bestTowerWave,
    life: s.reincarnationCount + 1,
    peak: s.towerPeakWave,
    realm: s.realmIndex,
    minor: s.minorSubStage,
    lv: main(s)?.enhance,
    stars: main(s)?.stars,
    rate: grandIdleStonesPerMin(s.bestTowerWave),
    needs: g.gates
      .filter((t) => t.current < t.required)
      .map((t) => [t.label, Math.ceil(t.required - t.current)]),
    gate: gate.seals.filter((t) => !t.met).map((t) => t.id),
    ready: g.ready,
    availableTickets: readWorldBossState(s, now()).tickets,
    chest: previewIdleChest(s).stones,
    rush: readFrontierRushView(s).ready,
    wallet: tracked(),
  }
}
class Life extends Run {
  initialWallet = tracked()
  ledger: Record<string, number[]> = {}
  captures: { title: string; save: string; time: number }[] = []
  failures: unknown[] = []
  previousPeak = 0
  lastLoss = -1
  turns = 0
  constructor() {
    super(profile === 'active')
    this.pulls = seededRandom(seed)
    active = this
  }
  book<T>(change: () => T) {
    const before = tracked()
    const result = super.book(change)
    const after = tracked()
    for (const id of Object.keys(before) as (keyof typeof before)[]) {
      const d = after[id] - before[id]
      if (!Number.isFinite(d) || after[id] < 0) throw Error('invalid ' + id)
      const pair = (this.ledger[id] ??= [0, 0])
      pair[d >= 0 ? 0 : 1] += Math.abs(d)
    }
    return result
  }
  bossId() {
    const s = get(),
      id = evaluateReincarnationGate(s).spec.requiredWorldBossId
    return s.bestTowerWave >= WORLD_BOSS_MAP[id].raidUnlockStage ? id : super.bossId()
  }
  guardians() {
    if (starPoolUnlocked(get(), 'standard')) super.guardians()
  }
  vaultReserve() {
    return reserve ? reserve(get()) : super.vaultReserve()
  }
  grow() {
    this.turns++
    const s = get()
    if (canReincarnate(s)) {
      this.previousPeak = s.bestTowerWave
      if (!this.book(() => get().performReincarnation())) throw Error('rebirth failed')
      const id = get().reincarnationArtifacts?.pendingChoices[0]
      if (id && !this.book(() => get().pickReincarnationArtifact(id))) throw Error('artifact failed')
      const destiny = get().pendingDestinyChoices[0]
      if (destiny) this.book(() => get().chooseDestiny(destiny))
      this.event('轮回 ' + id)
    }
    if (this.put(recoverOldDomainPatch(get()))) this.event('旧域重修')
    super.grow()
  }
  chain(end: number) {
    // A guided player revisits a failed frontier after the last passive gate clears.
    if (reserve && get().bestTowerWave === this.lastLoss && get().bestTowerWave >= 100) {
      const gaps = grandCultivationGoal(get()).gates.filter((g) => g.current < g.required)
      if (gaps.length === 1 && gaps[0].id === 'spirit') return 0
    }
    const before = this.fails
    const wins = super.chain(end)
    this.lastLoss = this.fails > before ? get().bestTowerWave : -1
    if (this.fails > before) this.failures.push({ sec: this.time, ...current() })
    if (this.previousPeak && get().bestTowerWave >= this.previousPeak) {
      this.event('追平 ' + this.previousPeak)
      this.previousPeak = 0
    }
    return wins
  }
  record(title: string, capture = false) {
    const snap = current()
    for (const [id, [earn, spend]] of Object.entries(this.ledger)) {
      const k = id as keyof typeof snap.wallet
      if (Math.abs(this.initialWallet[k] + earn - spend - snap.wallet[k]) > 1e-7 * Math.max(1, earn))
        throw Error('unbalanced ' + id)
    }
    const save = serializeSave(get(), now())
    if (!parseSave(save, now())) throw Error('invalid save at ' + title)
    if (capture) this.captures.push({ title, save, time: this.time })
    if (capture || ['8h', 'return', 'D1', 'D7', 'D30'].includes(title))
      writeFileSync(key + '-' + title + '.save', save)
    const row = {
      title,
      sec: this.time,
      ...snap,
      failures: this.fails,
      longest: this.best,
      turns: this.turns,
      initial: this.initialWallet,
      flow: structuredClone(this.ledger),
    }
    samples.push(row)
    console.log(title, row.life, row.wave, row.lv, JSON.stringify(row.needs), row.failures)
    writeFileSync(
      key + '.json',
      JSON.stringify({ profile, seed, samples, events: this.events, failures: this.failures }),
    )
    this.best = 0
  }
}
const reserve =
  mode === 'reserve'
    ? (await import('../../../src/engine/progressionEconomy/reserve')).weaponReserve
    : undefined
const r = new Life()
const minutes = profile === 'light' ? [5, 15] : [5, 15, 30, 60, 120]
for (const m of minutes) {
  r.play(m * 60)
  r.record(m + 'm', true)
}
if (mode === 'night') {
  const rows = []
  for (const sample of r.captures)
    for (const h of [2, 8, 24]) {
      const n = new Life()
      n.time = sample.time
      n.pulls = seededRandom(seed + sample.time)
      Math.random = seededRandom(seed + 1000 + sample.time)
      reset(parseSave(sample.save, now())!)
      const before = current()
      n.tick(h * 3600, true)
      const wake = current()
      n.play(n.time + 900)
      rows.push({
        at: sample.title,
        h,
        before,
        wake,
        after: current(),
        longest: n.best,
        decisions: n.turns,
        events: n.events,
      })
      writeFileSync(key + '-windows.json', JSON.stringify(rows))
    }
} else {
  r.tick(8 * 3600, true)
  r.record('8h')
  r.play(r.time + 900)
  r.record('return')
  for (let day = 1; day <= Number(daysText); day++) {
    const sessions = profile === 'active' ? 2 : 1
    for (let j = 1; j <= sessions; j++) {
      const end = 86400 * (day - 1 + j / sessions)
      const seconds = profile === 'light' ? 300 : 1200
      if (end - seconds <= r.time) continue
      r.tick(end - seconds - r.time, true)
      r.play(end)
    }
    r.record('D' + day)
  }
}
