/** Finite build orders, not bans, damage multipliers, or private engine hooks.
 * All purchases, movement and spells go through the same command gate as a tap.
 * Pad numbers are zero based; left and right branches are numbered 0 and 1. */
import { issue } from '../../../src/engine/caveDao/defense.ts'
import { MONSTERS, TOWERS } from '../../../src/data/caveDao/defenseData.ts'

// Each row lists where to post the four opening towers, then the reserves.
// The three arrangements intentionally do not depend on the seed.
const lines = [
  [[0, 1, 3, 4, 8, 5], [4, 3, 1, 0, 5, 8], [3, 4, 0, 1, 8, 5]],
  [[0, 1, 2, 3, 7, 8], [1, 0, 2, 3, 7, 8], [1, 2, 0, 3, 7, 8]],
  [[6, 10, 7, 1, 4, 8], [1, 0, 7, 3, 8, 11], [10, 3, 7, 6, 11, 2]],
  [[7, 4, 0, 5, 3, 10], [5, 4, 1, 0, 2, 3], [4, 2, 1, 10, 9, 6]],
  [[0, 1, 2, 3, 6, 7], [0, 1, 3, 2, 6, 7], [3, 1, 2, 0, 8, 6]],
]
export const styles = ['剑营引雷', '金水逆行', '青藤焚野']
const plans = [
  { towers: ['camp', 'sword', 'cannon', 'rune', 'sword', 'rune'],
    promote: [[2, 0], [3, 0], [0, 0], [1, 1], [4, 0], [5, 1]] },
  { towers: ['rune', 'sword', 'sword', 'camp', 'rune', 'cannon'],
    promote: [[1, 1], [0, 0], [2, 0], [3, 1], [4, 1], [5, 0]] },
  { towers: ['sword', 'rune', 'cannon', 'camp', 'sword', 'rune'],
    promote: [[0, 0], [2, 1], [3, 1], [1, 1], [4, 1], [5, 0]] },
]

function order(stage, style) {
  const pads = lines[stage - 1][style]
  const { towers, promote } = plans[style]
  const todo = towers.map((kind, i) => ({ type: 'build', kind, pad: pads[i] }))
  const purchases = todo.slice(0, 4)
  // Across the lava, plate and wings arrive *together*. Do not spend the
  // opening purse on a ground-only battery at the expense of the upper road.
  if (stage === 3 && style === 0) purchases.unshift(purchases.pop())
  const upgradeOrder = stage === 3 && style === 0
    ? [[1, 0], [2, 0], [0, 0], [3, 0], [4, 1], [5, 0]]
    : promote
  // At the bamboo gate, buy the armoured sentries before the last spell.
  // Several captains now arrive together; keep the bend blocked first.
  const orderForMap = stage === 1 && style === 0
    ? [[2, 0], [0, 0], [3, 0], [1, 1], [4, 0], [5, 1]] : upgradeOrder
  for (const [i, branch] of orderForMap) {
    if (i >= 4) purchases.push(todo[i])
    const pad = pads[i]
    purchases.push({ type: 'upgrade', pad }, { type: 'upgrade', pad }, { type: 'upgrade', pad, branch })
  }
  return purchases
}

const xy = ({ x, y }) => ({ x, y })
const near = (a, b, radius) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 <= radius ** 2
const available = (g, cmd) => {
  const t = g.towers.find(t => t.pad === cmd.pad)
  if (t?.sealed) return false
  const cost = t ? TOWERS[t.kind][t.level + (cmd.branch ?? 0)].cost : TOWERS[cmd.kind][0].cost
  return g.qi >= cost
}

// Separate shuffle: a person choosing random pads must not change enemy rolls.
// Spend the *whole affordable* opening purse; no upgrades, spells or further play.
function blindOrder(g, seed) {
  const pads = g.map.pads.map((_, i) => i)
  const picks = []
  let purse = g.qi
  const draw = n => {
    seed = (Math.imul(seed, 1103515245) + 12345) >>> 0
    return Math.floor(seed * n / 4294967296)
  }
  while (pads.length) {
    const kinds = Object.keys(TOWERS).filter(k => TOWERS[k][0].cost <= purse)
    if (!kinds.length) break
    const kind = kinds[draw(kinds.length)]
    const pad = pads.splice(draw(pads.length), 1)[0]
    picks.push({ type: 'build', kind, pad })
    purse -= TOWERS[kind][0].cost
  }
  return picks
}

export function commander(g, style, early, tape, noBranch = false) {
  const orders = style === 'blind' ? blindOrder(g, g.options.seed)
    : typeof style === 'number' ? order(g.stage, style).filter(c => !noBranch || c.branch === undefined) : []
  let nextMove = 0, flag = null
  const act = command => {
    if (!issue(g, command)) throw Error('指令遭拒：' + JSON.stringify({ tick: g.tick, stage: g.stage, command }))
    tape?.push({ tick: g.tick, command })
  }
  return () => {
    if (style === 'idle' || g.tick % 10) return
    // One decision every half second. Wait for the full cost rather than
    // predicting future bounties, and never attack invisible enemies.
    if (orders.length && available(g, orders[0])) {
      const cmd = orders.shift()
      act(cmd)
      if (cmd.kind === 'camp' && style !== 'blind') flag = cmd.pad
      return
    }
    if (style === 'blind') return
    if (early && g.early && g.nextWave <= 300) return act({ type: 'early' })
    const visible = g.enemies.filter(e => !e.hidden && e.hp > 0)
    if (flag !== null) {
      const camp = g.towers.find(t => t.pad === flag)
      const road = g.map.paths.flat().filter(p => near(camp, p, 165) && !near(camp.rally, p, 26))
      const pad = flag
      flag = null
      if (road.length) return act({ type: 'rally', pad, at: xy(road[Math.floor(road.length / 2)]) })
    }
    if (!visible.length) return
    if (!g.meteorCd) {
      let mark, most = 0
      for (const e of visible) {
        const pressure = visible.reduce((sum, n) => near(n, e, 106)
          ? sum + Math.min(n.hp, 410) + (n.kind === 'lord' ? 700 : 0) : sum, 0)
        if (pressure > most) { mark = e; most = pressure }
      }
      if (most >= 510) return act({ type: 'meteor', at: xy(mark) })
    }
    const threats = visible.filter(e => e.kind !== 'crow' && !e.blockedBy)
      .sort((a, b) => b.progress - a.progress || MONSTERS[b.kind].leak - MONSTERS[a.kind].leak)
    const front = threats[0]
    if (front && front.progress > .18 && !g.cloneCd) return act({ type: 'clone', at: xy(front) })
    if (front && front.progress > .22 && g.tick >= nextMove && !g.hero.respawn && !near(front, g.hero, 85)) {
      nextMove = g.tick + 115
      act({ type: 'hero', at: xy(front) })
    }
  }
}
