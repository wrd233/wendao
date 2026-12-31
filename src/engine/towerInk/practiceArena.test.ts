import { describe, expect, it, vi } from 'vitest'
import { createGrandInitialState, serializeSave } from '../saveEngine'
import { makeHordeSetup, type InkSetup } from '../towerFusion'
import { createArena, inkResult, queueInput, runInkDuel, stepArena } from './index'
import { gainCharge, impact, sealStrike } from './exchange'
import { gather } from './tide'
import { arenaPhase, attachAttempt, observationWriter, type Observation } from './observation'
import { TicketLedger } from './ticketLedger'
import { runPracticeEncounter } from './practiceArena'

const plan = { auto: true, form: 'sword', stance: 'A', ecology: true } as const
function prepared() {
  const s = createGrandInitialState(100)
  s.realmIndex = 4
  s.daoTiers.alchemy_sage = 2
  s.bestTowerWave = s.towerPeakWave = 149
  s.spiritStones = 765
  s.battlePillSlots = ['battle_fury', 'battle_life']
  s.pills.battle_fury = s.pills.battle_life = 1
  return s
}
const meta = { attemptID: 'check', encounterMode: 'tower' as const, setupFingerprint: 'test',
  seed: 17, inputTapeHash: 'in', saveEpoch: '22', rulesVersion: 'I', srcTree: 'test', sourceSHA: 'test' }

describe('只读观测与同敌试演', () => {
  it('相同种子及输入逐刻深比，开启与关闭观测直至终局完全一致', () => {
    const setup = makeHordeSetup(prepared(), plan, 15, undefined, undefined, false, meta.seed)
    const fight: InkSetup = { ...setup, gear: { ...setup.gear!, openingEcho: .2 },
      player: { ...setup.player, attack: setup.enemy.hp * .09 } }
    const off = createArena(fight), on = createArena(structuredClone(fight))
    const rows: Observation[] = []
    const writer = observationWriter(meta, row => { rows.push(row); if (rows.length === 1) throw Error('sink') })
    attachAttempt(on, new TicketLedger(meta.attemptID, arenaPhase(on), {}, writer))
    for (const s of [on, off]) queueInput(s, { type: 'q' })
    while (off.status === 'running') {
      stepArena(off)
      stepArena(on)
      expect(on, '第 ' + off.tick + ' 刻').toStrictEqual(off)
    }
    expect(inkResult(on)).toEqual(inkResult(off))
    expect(rows.filter(r => r.terminal)).toHaveLength(1)
    expect(rows.at(-1)).toMatchObject({ ...meta, tick: off.tick, type: off.status, terminal: true })
    const echo = rows.find(r => r.type === '剑影')!
    expect(echo.origin).toBe('derived')
    expect(rows.some(r => r.origin === 'native' && r.rootEventID === echo.parentID && r.before! > r.after!)).toBe(true)
    expect(rows.every(Object.isFrozen)).toBe(true)
  })

  it('派生击杀巫祝与收珠不回能，原生命中仍结算', () => {
    const setup = makeHordeSetup(prepared(), plan, 15)
    for (const derived of [true, false]) {
      const s = createArena(setup)
      const e = s.enemies[0]
      Object.assign(e, { hp: 1, archetype: 'shaman_lantern' })
      gainCharge(s, -100)
      if (derived) sealStrike(s, e, '反震', 1000)
      else impact(s, e, '去', 1000)
      expect(e.hp).toBe(0)
      gather(s, true)
      expect(s.flow.picked).toBe(1)
      if (derived) expect(s.player.charge).toBe(0)
      else expect(s.player.charge).toBeGreaterThanOrEqual(15)
    }
  })

  it('相同战备与敌人逐项匹配实战，终局没有结算凭证或战利品', () => {
    const s = prepared()
    const setup = makeHordeSetup(s, plan, 150)
    expect(setup.pills).toHaveLength(2)
    const duel = runInkDuel(setup)
    const original = structuredClone(s)
    const save = serializeSave(s, 9)
    const clock = vi.spyOn(Date, 'now'), rng = vi.spyOn(Math, 'random')
    try {
      const trial = runPracticeEncounter(s, plan, 150)
      expect(trial.encounterMode).toBe('practice')
      expect(trial.seed).toBe(setup.eventSeed)
      expect(duel).toMatchObject(trial.summary)
      expect(Object.keys(trial.summary).sort()).toEqual(['casts','dodges','enemyHp','hp','interrupts','reason','ticks','won'])
      expect(trial.observations.at(-1)).toMatchObject({ encounterMode: 'practice', setupFingerprint: setup.fingerprint,
        terminal: true, tick: duel.ticks })
      expect(rng).not.toHaveBeenCalled()
      expect(clock).not.toHaveBeenCalled()
    } finally { clock.mockRestore(); rng.mockRestore() }
    expect(s).toEqual(original)
    expect(serializeSave(s, 9)).toBe(save)
  })

  it('未持有双核可临时试演，换人换兵形、输入带、重试与错误退场均隔离', () => {
    const s = prepared(), original = structuredClone(s)
    const overrides = { guardians: ['wu_yong', 'feng_jiuge'], form: 'star', stance: 'B', auto: true } as const
    const options = { seed: 13, tape: [{ tick: 1, input: { type: 'q' } }] } as const
    const trial = runPracticeEncounter(s, overrides, 15, options)
    expect(trial).toMatchObject({ hz: 120, seed: 13, encounterMode: 'practice', form: 'star', stance: 'B',
      guardians: overrides.guardians })
    expect(trial.observations.every(row => row.encounterMode === 'practice' && row.attemptID === trial.attemptID)).toBe(true)
    expect(trial).toEqual(runPracticeEncounter(s, overrides, 15, options))
    expect(() => runPracticeEncounter(s, { guardians: ['bo_qing','bo_qing'] }, 15)).toThrow()
    expect(() => runPracticeEncounter(s, {}, -1)).toThrow()
    expect(() => runPracticeEncounter(s, {}, 15, { seed: NaN })).toThrow()
    expect(() => runPracticeEncounter(s, overrides, 15, { tape: [{ tick: 0, input: { type: 'q' } }] })).toThrow()
    expect(s).toEqual(original)
  })
})

it('显式换尝试 ID 隔离根，超席拒绝，回放不含结算凭证',()=>{
  const s=prepared(),before=serializeSave(s,12)
  const overrides={auto:true,form:'star',stance:'A',guardians:['wu_yong','feng_jiuge'],
    tactics:{kit:'K1',profiles:{wu_yong:'G0'}}} as const
  const run=(attemptID:string)=>runPracticeEncounter(s,overrides,115,{...meta,attemptID,
    tape:[{tick:1,input:{type:'q'}}]})
  const a=run('a'), b=run('b')
  expect(a.summary).toEqual(b.summary)
  expect(a.exam).toEqual(b.exam)
  expect(a.observations[0].inputTapeHash).toBe(b.observations[0].inputTapeHash)
  expect(a.observations[0].setupFingerprint).toBe(b.observations[0].setupFingerprint)
  const roots=new Set(a.observations.map(r=>r.rootEventID))
  expect(b.observations.some(r=>roots.has(r.rootEventID))).toBe(false)
  expect(a.observations.some(r=>r.type==='ticket'&&r.accepted)).toBe(true)
  expect(Object.keys(a).sort()).toEqual(['attemptID','encounterMode','exam','floor','form','guardians',
    'hz','observations','seed','stance','summary'])
  expect(()=>runPracticeEncounter(s,{guardians:['bo_qing','wu_yong','long_gong','chen_yi','chu_du']},15)).toThrow(RangeError)
  expect(serializeSave(s,12)).toBe(before)
})
