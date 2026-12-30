import { isV3 } from './pokerV3Types.ts'
import type { Card, Relic, Session } from './pokerTypes.ts'

interface Voice {
  /** Source of the actual effect; echo is just the physical link shown by the UI. */
  id: string
  source: number
  echo?: number
}
export function voices(s: Session): Voice[] {
  const seats = s.relics
  const mute = s.rules.some(r => r.id === 'mute')
  const blocked = (i: number) => i === 4 && mute || isV3(s) && (i === s.muted || s.relics[i].fragile === 0)
  return seats.map((_, index) => {
    let source = index, seen = 0
    let echo: number | undefined
    while (source < seats.length && !blocked(source) && (seen & (1 << source)) === 0) {
      seen |= 1 << source
      const id = seats[source].id
      if (id !== 'mirror' && id !== 'shell') return { id, source, echo }
      source = id === 'mirror' ? source + 1 : 0
      if (echo === undefined && source < seats.length && source !== index) echo = source
    }
    // Cycles, an empty neighbour and a sealed seat are deliberately silent.
    return { id: '', source: -1, echo }
  })
}

/** All copies read their source's current inscription, not a second hidden counter. */
export function growMoon(relics: Relic[], eaten: Card[]): Relic[] {
  if (!eaten.length) return relics
  const added = eaten.reduce((sum, c) => sum + 2 * c.rank, 0)
  return relics.map(r => r.id === 'moon' ? { ...r, growth: (r.growth ?? 0) + added, eye: (r.eye ?? 0) + 2 * eaten.length } : r)
}

export function factor(id: string, r: Relic, silver: number) {
  if (id === 'soil') return 100 + 35 * (r.growth ?? 0)
  if (id === 'bank') return 100 + 20 * Math.floor(silver / 5)
  return 100
}

export function relicBadge(s: Session, index: number): string {
  const seat = s.relics[index]
  if (!seat) return ''
  const voice = voices(s)[index]
  if (!voice.id) return index === 4 && s.rules.some(r => r.id === 'mute') ? '禁鸣' : '空照'
  const r = s.relics[voice.source]
  const badge: Record<string, string> = {
    moon: '+' + (r.growth ?? 0) + '底 +' + (r.eye ?? 0) + '眼',
    wine: '+' + (r.eye ?? 0) + '眼',
    bank: '×' + factor('bank', r, s.silver) / 100, soil: '×' + factor('soil', r, s.silver) / 100,
    grain: '+' + Math.max(0, 52 - s.stock.length) * 15 + '底', bone: s.stock.length <= 43 ? '×3' : s.stock.length + '张',
    chime: s.opened >= 2 ? '×4' : s.opened + '匣', hook: s.curses ? '×4' : '待煞',
    triple: '同花 ×3', twin: '四色归二', compass: '四张成局', dice: '隔点连顺', bird: '尊阶再响',
    phoenix: '首牌再响二次', black: '全牌计分', thunder: '改牌 ×1.4',
  }
  if (voice.source !== index) return '照·' + (badge[r.id] || r.name)
  return badge[r.id] ?? ''
}
