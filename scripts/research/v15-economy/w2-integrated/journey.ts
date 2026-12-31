// One process per player. Keep the same early stops, battle plans, costs and retry policy as the control.
import assert from 'node:assert/strict'
import { Run, epoch, get, main } from '../../v13IdlePacingSim'
import { swordForms } from '../../../../src/engine/swordDeck/equipment'
import { seededRandom } from '../../../../src/utils/random'
import { evaluateReincarnationGate } from '../../../../src/engine/reincarnationArtifactEngine'
import { canReincarnate, recoverOldDomainPatch } from '../../../../src/engine/prestigeEngine'
import { WORLD_BOSS_MAP } from '../../../../src/data/playerLoopContract'
import { DAO_IDS } from '../../../../src/data/daoLadder'
import { daoMasteryDetail } from '../../../../src/engine/daoMasteryEngine'
import { starPoolUnlocked } from '../../../../src/engine/starGuardians/engine'
import { grandCultivationGoal } from '../../../../src/engine/tribulationEngine'
import { parseSave, serializeSave } from '../../../../src/engine/saveEngine'
import { readCofferEvolutionView } from '../../../../src/engine/cofferEvolutionEngine'
import { grandIdleEssencePerMin } from '../../../../src/data/grandTower'

const [minutesText, seedText, mode = 'bond', limit = '30'] = process.argv.slice(2)
const minutes = Number(minutesText), seed = Number(seedText)
assert([5,15,45].includes(minutes) && Number.isSafeInteger(seed))
const pair = ['bo_qing', 'hei_loulan'] as const
const rounded = (n: number) => Number(n.toFixed(3))
let run: Journey
Date.now = () => epoch + Math.round((run?.time ?? 0) * 1000)
Math.random = seededRandom(seed + 1000)
class Journey extends Run {
  wins = 0
  qualifiedAt?: number
  sixthAt?: number
  first65?: number
  essence65?: number
  fails65 = 0
  constructor() {
    super(minutes === 45)
    this.pulls = seededRandom(seed)
  }
  battlePlan() {
    // The historical driver could select a locked form. Respect TowerForms' real inventory gate.
    const p = super.battlePlan()
    return p.form === 'gu' && !swordForms(get()).venom_aura.learned ? { ...p, form: 'sword' as const } : p
  }
  bossId() {
    const id = evaluateReincarnationGate(get()).spec.requiredWorldBossId
    return get().bestTowerWave >= WORLD_BOSS_MAP[id].raidUnlockStage ? id : super.bossId()
  }
  guardians() {
    if (!starPoolUnlocked(get(), 'standard')) return
    if (mode === 'bond' && !get().starGuardians?.firstBond) assert(get().setFirstBond([...pair]))
    super.guardians()
  }
  collect() {
    const before = get()
    super.collect()
    if (before.reincarnationCount === 0 && readCofferEvolutionView(before).starterEssence) {
      console.error('first starter', minutes, seed, mode, rounded(this.time), before.bestTowerWave,
        before.relicEssence, get().relicEssence)
      assert.equal(readCofferEvolutionView(get()).starterEssence, 0)
    }
  }
  grow() {
    if (canReincarnate(get())) {
      assert(this.book(() => get().performReincarnation()))
      const id = get().reincarnationArtifacts?.pendingChoices[0]
      if (id) assert(this.book(() => get().pickReincarnationArtifact(id)))
      const destiny = get().pendingDestinyChoices[0]
      if (destiny) this.book(() => get().chooseDestiny(destiny))
    }
    this.put(recoverOldDomainPatch(get()))
    super.grow()
  }
  book<T>(change: () => T) {
    const prev = get().bestTowerWave
    const result = super.book(change)
    const s = get()
    if (prev < s.bestTowerWave) {
      assert.equal(s.bestTowerWave, prev + 1)
      this.wins++
      if (s.bestTowerWave === 65 && this.first65 === undefined) {
        this.first65 = this.time
        this.essence65 = s.relicEssence
      }
    }
    if (this.qualifiedAt === undefined && s.bestTowerWave >= 65 && grandIdleEssencePerMin(s, s.bestTowerWave) > 0)
      this.qualifiedAt = this.time
    if (this.sixthAt === undefined && s.relicEssence >= 6) this.sixthAt = this.time
    return result
  }
  chain(end: number) {
    const fails = this.fails
    const wins = super.chain(end)
    if (this.fails > fails && get().bestTowerWave === 64 && this.first65 === undefined) this.fails65++
    return wins
  }
  record(window: string) {
    const s = get(), w = main(s), g = grandCultivationGoal(s)
    const loaded = parseSave(serializeSave(s, Date.now()), Date.now())
    assert(loaded, 'V22 ' + window)
    assert.equal(loaded.bestTowerWave, s.bestTowerWave)
    assert.equal(loaded.relicEssence, s.relicEssence)
    assert(Math.abs(this.initial[2] + this.received[2] - this.spent[2] - s.relicEssence) < 1e-6)
    const owned = s.starGuardians?.owned
    const row = { minutes, seed, mode, window, sec: rounded(this.time), life: s.reincarnationCount + 1,
      floor: s.bestTowerWave, peak: s.towerPeakWave, realm: s.realmIndex, minor: s.minorSubStage,
      level: w.enhance ?? 0, stars: w.stars, stones: Math.floor(s.spiritStones), qi: Math.floor(s.qi),
      earned: this.received[2], spent: this.spent[2], essence: s.relicEssence, tokens: s.immortalSeekTokens,
      pulls: this.draws * 10, pair: Number(pair.every(id => owned?.[id])), roster: Object.keys(owned ?? {}).length,
      wins: this.wins, fails: this.fails, fails65: this.fails65, first65: this.first65, essence65: this.essence65,
      qualified: this.qualifiedAt, sixth: this.sixthAt,
      ...Object.fromEntries(['2★','3★','4★','5★','筑基','金丹'].map(key => [key, this.events.find(e => e.name.startsWith(key))?.at])),
      gates: g.gates.filter(t => t.current < t.required).map(t => t.id + '-' + Math.ceil(t.required-t.current)).join('|') || (g.ready ? 'ready' : 'other'),
      ...Object.fromEntries(DAO_IDS.flatMap(id => [[id,daoMasteryDetail(s,id).exp],[id+'Tier',daoMasteryDetail(s,id).effectiveTier]])) }
    if (!this.time) console.log(Object.keys(row).join(','))
    console.log(Object.values(row).map(v => typeof v === 'number' ? rounded(v) : v).join(','))
  }
}
run = new Journey()
run.record('0m')
for (const m of [5,15,30,60,120]) {
  run.play(m*60)
  run.record(m+'m')
}
run.tick(8*3600, true)
run.record('8h')
run.play(run.time+900)
run.record('return')
for (let day = 1; day <= Number(limit); day++) {
  const visits = minutes === 45 ? 2 : 1
  for (let j = 1; j <= visits; j++) {
    const end = (day-1+j/visits)*86400
    const start = end - minutes*60/visits
    assert(start > run.time)
    run.tick(start-run.time,true)
    run.play(end)
  }
  run.record('D'+day)
}
