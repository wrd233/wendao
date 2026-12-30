import { touches } from '../../engine/towerInk/geometry'
import type { ArenaHazard, ArenaState } from '../../engine/towerInk/types'

/** The message by the point, the upper strip and the hot key must describe
 * the same instant. Input received now is first applied at tick + 1. */
export function signal(s: ArenaState, h: ArenaHazard) {
  const p = s.player
  const left = h.end - s.tick
  if (h.barrage) return { mark: '环刃', cue: '神通可清', hot: p.charge >= 100 ? 'art' : '' }
  if (!touches(h, p, p, p.radius)) return { mark: h.white ? '白尖' : '避', cue: '已离险处', hot: '' }
  if (p.dashUntil > h.end) return { mark: '闪', cue: '踏影穿锋', hot: '' }
  if (h.white) {
    if (p.guardUntil > h.end) return { mark: '守', cue: '已架势', hot: '' }
    if (p.ready.guard < h.end) {
      if (left <= 29 && p.ready.guard <= s.tick + 1) return { mark: '化解', cue: '此刻化解', hot: 'guard' }
      return { mark: '白尖', cue: '白尖将至', hot: '' }
    }
  }
  if (left <= 17 && p.ready.dash <= s.tick + 1) return { mark: '闪', cue: '此刻极闪', hot: 'dash' }
  return { mark: '避', cue: h.white ? '移出锋线' : '离开红弧', hot: '' }
}

export function urgent(s: ArenaState) {
  return s.hazards.find(h => !h.barrage && touches(h, s.player, s.player, s.player.radius)) ?? s.hazards[0]
}
