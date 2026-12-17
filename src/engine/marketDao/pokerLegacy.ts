import { relics } from '../../data/marketDao/artifacts.ts'
import { goods } from '../../data/marketDao/catalog.ts'
import { enterWatch, newSession, shop } from './pokerSession.ts'
import type { Pattern, School, Session } from './pokerTypes.ts'
import type { Pattern as OldPattern, School as OldSchool, Session as OldSession } from './types.ts'

const routes: Record<OldSchool, School> = {
  玉瓷清供: '同花改色', 浑水摸鱼: '顺子跳空', 连环复判: '尊阶复判',
  孤品独绝: '吞噬精简', 聚宝生息: '玄铁留手', 血契豪赌: '血契豪赌',
}
const studies: Record<OldPattern, Pattern> = {
  孤品单鉴: '散牌', 成双成对: '对子', 两两相映: '两对', 同窑三绝: '三条',
  三才清供: '顺子', 四象同朝: '同花', 五德镇堂: '葫芦', 浑水摸鱼: '同花顺',
}

// Preserve every occupied seat in place. Reserve the two starter mappings
// and any genuine guest tokens before choosing school/rarity equivalents.
// Otherwise an earlier substitute could displace a purchased fifth-seat legend.
function heirlooms(old: OldSession, fresh: Session) {
  const fixed = old.relics.map(r => r.id === 'bell' ? fresh.relics[0].id : r.id === 'ink' ? 'mirror' :
    r.legendary && fresh.unlocked.includes(r.id) ? r.id : undefined)
  const used = new Set(fixed)
  return old.relics.map((item, i) => {
    const candidates = relics.filter(r => !r.legendary && !used.has(r.id))
    const school = routes[item.school]
    const wanted = item.id === 'last' ? 'shell' : item.id
    const match = relics.find(r => r.id === fixed[i]) ??
      candidates.find(r => r.id === wanted && (r.school === school || wanted === 'mirror' || wanted === 'black')) ??
      candidates.find(r => r.school === school && r.rarity === item.rarity) ??
      candidates.find(r => r.school === school)!
    used.add(match.id)
    return { ...match }
  })
}

// The forty old inventory positions have a stable one-to-one correspondence
// with physical IDs 1–40. Transfer paid changes only, not original decorations.
// Washing a counterfeit becomes the same-price patina and never gives cash.
function workshop(old: OldSession, fresh: Session) {
  const byId = new Map(old.stock.map(g => [g.id, g]))
  const stock: Session['stock'] = []
  for (const card of fresh.stock) {
    const original = goods[Number(card.id) - 1]
    if (!original) { stock.push(card); continue }
    const held = byId.get(original.id)
    if (!held) continue
    const paid = held.finish !== original.finish || held.era !== original.era || old.reservedCraft.includes(held.id)
    stock.push(paid ? { ...card, finish: held.finish === '点翠贴金' ? '点翠' : '包浆' } : card)
  }
  const reserved = old.reservedCraft.map(id => String(goods.findIndex(g => g.id === id) + 1))
  return { stock, reserved, destroyed: fresh.stock.length - stock.length }
}

/** Called on an independently replayed V8-18A night only. No read writes the
 * book. Preserve the watch, paid shop, earned box, contract, progress ratio
 * and spent turns; never map a low old threshold to a free new victory. */
export function continueNight(old: OldSession): Session {
  const route = old.route ? routes[old.route] : undefined
  const fresh = newSession(old.seed, old.difficulty, old.unlocked, route)
  const levels: Session['levels'] = {}
  for (const key of Object.keys(old.levels) as OldPattern[]) levels[studies[key]] = old.levels[key]
  const { stock, reserved, destroyed } = workshop(old, fresh)
  const normalRules = Number(old.watch === 3 || old.watch === 5)
  const table = enterWatch({
    ...fresh, stock, destroyed, levels, relics: heirlooms(old, fresh), omen: old.rules.length > normalRules,
  }, old.watch)
  const passed = old.phase === 'box' || old.phase === 'shop' || old.phase === 'won'
  const score = passed ? table.target : Math.min(table.target - 1, Math.floor(old.score / old.target * table.target))
  const hits = Math.max(0, 3 - old.hammers)
  const run: Session = {
    ...table, phase: old.phase, score, hits, best: old.best, silver: old.silver, curses: old.curses, opened: old.opened,
    treasures: old.treasures, omen: old.omen, hammers: old.phase === 'play' ? table.hammers - hits : old.hammers,
    swaps: table.swaps - (1 - old.swaps), note: '旧夜续局，原更重理灵牌，已得渡礼照旧。',
  }
  if (old.phase !== 'shop') return run
  const stall = shop(run, '')
  return { ...run, reservedCraft: reserved, offers: stall.offers.slice(0, old.offers.length), spellOffers: stall.spellOffers }
}
