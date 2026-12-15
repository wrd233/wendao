import { inspectCave } from '../../game/cave'
import type { OperationId } from '../../game/contracts'
import { recordAspect, type AspectEvidence } from '../../game/cultivation'
import { qing, sword } from '../../game/relationships'
import { BATTLE_MOVES, COMMON_MOSS, floorBattle, simulateBattle, towerFingerprint, towerFloor } from '../../game/tower'
import { towerBuild } from '../features/tower/journey'
import { towerGear } from './activitiesTower'
import type { Grand } from './grand'

// Observe a successful world transition before G05 publication. A hypothetical
// duel, preview, blocked action, migrated rank or old-life event is never a
// witness. Evidence is kept once per kind and body, not per UI click.
export function observePersonal(old: Grand, next: Grand, operation: OperationId): Grand {
  const p = next.personal
  const { growth: g } = p.self
  let gates = p.self.gates
  if (g.actor !== old.personal.self.growth.actor || g.r > 3 || g.r < 2 || gates.aspect) return next
  const witness = { actor: g.actor, event: `event:r10:${operation}`, mode: '实事' } as const
  const found = (e: AspectEvidence) => {
    if (!gates.evidence.some(v => v.kind === e.kind || v.event === e.event)) gates = recordAspect(g, gates, e)
  }
  const receipt = gates.history.at(-1)
  if (gates.history.length > old.personal.self.gates.history.length && receipt?.outcome === '落境') {
    const t = receipt.thunder
    if (t?.success && !t.mindSpent && t.hits.every(h => !h.guard)) {
      found({ ...witness, kind: '护断', by: '自守', threat: t.total, endured: t.hits[0].before })
    }
  }
  const before = old.activities, after = next.activities
  if (before.board !== after.board) {
    const from = inspectCave(before.board), to = inspectCave(after.board)
    if (to.water.warm && !from.water.warm && from.water.stone && to.furnaceSeconds < from.furnaceSeconds) {
      found({ ...witness, kind: '相生', from: '古木', to: '丹炉', flow: to.water.warm, checked: '改向' })
    }
  }
  const changes = g.book.history.slice(old.personal.self.growth.book.history.length)
  const returned = changes.find(m => m.request.subject === sword && m.request.action.kind === 'return')
  if (returned) {
    const loan = old.personal.self.growth.book.history.slice().reverse().find(m =>
      m.request.subject === sword && m.request.action.kind === 'loan' && m.request.action.to === qing)
    const afterMs = Number(returned.request.position.at.value)
    if (loan && afterMs > Number(loan.request.position.at.value)) {
      found({ ...witness, kind: '交接', peer: qing, beforeMs: Number(loan.request.position.at.value),
        afterMs, reply: returned.request.position.event })
    }
  }
  const prev = before.tower.exploration, curr = after.tower.exploration
  if (curr.stele.mossSpent > prev.stele.mossSpent && curr.stele.outflow > 0 &&
    changes.some(m => m.request.subject === COMMON_MOSS && m.request.action.kind === 'consume')) {
    found({ ...witness, kind: '异用', subject: COMMON_MOSS, normal: '养苔', applied: '试石辨水', output: curr.stele.outflow })
  }
  if (curr.stele.observations > prev.stele.observations && p.guess && next.time > p.guess.atMs) {
    found({ ...witness, kind: '辨迹', signs: [prev.stele.original, '回槽留水' + prev.stele.retained],
      guess: p.guess.text, result: '留水' + curr.stele.retained, atMs: p.guess.atMs, observedMs: next.time })
  }
  if (prev.shore.phase === 'stems' && prev.shore.lotus && next.field.harvested > old.field.harvested) {
    const picked = changes.find(m => m.request.action.kind === 'receive' && m.request.action.material.name === '青灵草')
    if (picked) found({ ...witness, kind: '留株', kept: prev.shore.lotus, harvested: picked.request.subject,
      yield: Number(picked.request.quantity?.value ?? 0) })
  }

  // Reproduce only actual victories whose build, lifetime, duration and
  // full G12 fingerprint match. A gear change alone is not a hit.
  const tower = after.tower
  const wins = tower.frontier.wins.slice(before.tower.frontier.wins.length)
  let prior = p.swordBeat
  if (before.tower.gear.style !== tower.gear.style) {
    const beforeKit = towerBuild(towerGear(before.tower, old.personal.self.growth))
    const nextKit = towerBuild(towerGear(tower, g))
    if (beforeKit.form === '御剑' && nextKit.form === '御剑') {
      prior = BATTLE_MOVES.御剑[beforeKit.style].parts[1][0] * 100
    }
  }
  // The verified replay, not the G12 fallback (a different encounter), is
  // the only source for a live victory. Never re-observe a prior receipt.
  const latest = next.arena?.last
  if (latest?.id === operation && latest.status === 'win' && latest.actor === g.actor) {
    const { replay, result } = latest.packet
    const contacts = result.log.filter(e => !e.source && !e.q && e.target && e.actual > 0)
    if (replay.config.form === '御剑' && prior) {
      const afterMs = BATTLE_MOVES.御剑[replay.config.stance].parts[1][0] * 100
      const secondHits = contacts.filter(e => e.kind === '回').length
      if (prior !== afterMs && secondHits) found({ ...witness, kind: '回锋', beforeMs: prior, afterMs, secondHits })
    } else if (replay.config.form === '引雷') {
      const hits = contacts.filter(e => e.kind === '霆' || e.kind === '余')
      const i = hits.findIndex((e, n) => n > 0 && hits[n - 1].tick === e.tick && hits[n - 1].target !== e.target)
      if (i > 0) found({ ...witness, kind: '传导', from: String(hits[i - 1].target),
        to: String(hits[i].target), power: Math.round(hits[i].actual * 10_000) })
    }
  } else if (wins.length) {
    const kit = towerBuild(towerGear(tower, g))
    const kind = kit.form === '御剑' && prior ? '回锋' : kit.form === '引雷' ? '传导' : null
    if (kind && !gates.evidence.some(e => e.kind === kind)) for (const win of wins) {
      if (win.life !== tower.frontier.life || win.fingerprint !== towerFingerprint(win.floor, kit)) continue
      const fight = simulateBattle(floorBattle(kit, towerFloor(win.floor)))
      if (!fight.won || fight.tick !== win.ticks) continue
      const contacts = fight.events.filter(e => e.source === 'ordinary' && e.actual > 0)
      if (kind === '回锋' && prior) {
        const afterMs = BATTLE_MOVES.御剑[kit.style].parts[1][0] * 100
        const secondHits = contacts.filter(e => e.kind === '回').length
        if (prior !== afterMs && secondHits) found({ ...witness, kind, beforeMs: prior, afterMs, secondHits })
      } else {
        const strikes = contacts.filter(e => e.kind === '霆' || e.kind === '余')
        const initial = strikes.find(e => strikes.some(s => s.target !== e.target && s.tick === e.tick))
        const chain = initial && strikes.find(e => e.tick === initial.tick && e.target !== initial.target)
        if (initial && chain) found({ ...witness, kind: '传导', from: initial.target, to: chain.target,
          power: Math.round(chain.actual * 10_000) })
      }
      if (gates.evidence.some(e => e.kind === kind)) break
    }
  }
  return { ...next, personal: { ...p, swordBeat: prior, self: { ...p.self, gates } } }
}
