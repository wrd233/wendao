import { ACTIVE_GAP, INVITATIONS, INVITATION_FLOORS, ROLLING_CAP, ROLLING_HOUR,
  type InvitationId } from '../../data/progressionEconomy/invitations'
import type { GameState, InvitationLedger } from '../../types/game'

const nat = (x: number) => Number.isSafeInteger(x) && x >= 0
const inWindow = (l: InvitationLedger, active: number, wall: number) =>
  l.shown.filter(e => active - e.activeMs < ROLLING_HOUR).length < ROLLING_CAP &&
  l.shown.filter(e => wall - e.wallMs < ROLLING_HOUR).length < ROLLING_CAP

export function validInvitations(l: InvitationLedger) {
  if (!l || ![l.activeMs,l.wallMs,l.high].every(nat) || !Array.isArray(l.shown) ||
      l.shown.length > INVITATIONS.length || (l.compared !== undefined && l.compared !== true) ||
      (l.dispatched !== undefined && l.dispatched !== true)) return false
  const prior: InvitationLedger = { ...l, shown: [] }
  for (const e of l.shown) {
    const last = prior.shown.at(-1)
    if (!e || !INVITATIONS.includes(e.id) || prior.shown.some(p => p.id === e.id) ||
        !nat(e.activeMs) || !nat(e.wallMs) || e.wallMs > l.wallMs || e.activeMs > l.activeMs ||
        (e.skipped !== undefined && e.skipped !== true) ||
        (last && (e.activeMs - last.activeMs < ACTIVE_GAP || e.wallMs < last.wallMs)) ||
        !inWindow(prior,e.activeMs,e.wallMs)) return false
    prior.shown.push(e)
  }
  const last = l.shown.at(-1)
  return (l.visible === undefined || (!!last && last.id === l.visible && !last.skipped)) &&
    (l.candidate === undefined || (INVITATIONS.includes(l.candidate) &&
      !l.shown.some(e => e.id === l.candidate) && INVITATION_FLOORS[l.candidate] <= l.high))
}

export function emptyInvitations(): InvitationLedger {
  return { activeMs:0, wallMs:0, high:0, shown:[] }
}

// The anchor belongs to a foreground session, never to a save. A gap between
// samples longer than 30s is treated as suspension, even on a visible page.
export type ActivitySample = { wall: number; mono: number; engaged: boolean }
export function sampleInvitations(s: GameState, prev: ActivitySample | undefined, now: ActivitySample) {
  const old = s.invitations ?? emptyInvitations()
  if (!nat(now.wall) || !nat(now.mono) || now.wall < old.wallMs || now.wall < s.lastSavedAt ||
      (prev && (now.mono < prev.mono || now.wall < prev.wall))) return null
  const dt = prev && prev.engaged && now.engaged ? now.mono - prev.mono : 0
  const elapsed = prev && dt <= 30_000 && now.wall - prev.wall <= 30_000 ? Math.min(dt,now.wall-prev.wall) : 0
  const floor = s.bestTowerWave
  const high = Math.max(old.high, floor, s.towerPeakWave)
  // A late load establishes a baseline. Only the most recent live edge may
  // wait for a free seat. Never create a list of missed lessons.
  const edge = INVITATIONS.slice().reverse().find(id => INVITATION_FLOORS[id] <= floor)
  const crossed = edge && (s.invitations ? INVITATION_FLOORS[edge] > old.high : floor === INVITATION_FLOORS[edge])
  const candidate = crossed && floor === high && !old.shown.some(e => e.id === edge)
    ? edge : old.candidate === edge ? old.candidate : undefined
  return { ...old, high, candidate, wallMs:now.wall, activeMs:old.activeMs+elapsed }
}

export function hasInvitationSeat(l: InvitationLedger, now: number) {
  const last = l.shown.at(-1)
  return nat(now) && now >= l.wallMs && !l.visible && !!l.candidate &&
    (!last || l.activeMs-last.activeMs >= ACTIVE_GAP) && inWindow(l,l.activeMs,now)
}

export function closeInvitation(l: InvitationLedger | undefined, id: InvitationId, skip: boolean) {
  if (!l || !id || l.visible !== id) return null
  return { ...l, visible: undefined, shown: l.shown.map(e => skip && e.id === id ? {...e,skipped:true as const} : e) }
}
