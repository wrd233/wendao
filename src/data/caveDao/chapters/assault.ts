import type { Layout, MonsterKind, Point, Terrain, TowerKind, Valley, Wave } from '../../../engine/caveDao/defenseTypes.ts'
import { band, tide } from './layout.ts'

export function connect(pads: Point[]) {
  const links: Layout['links'] = []
  pads.forEach((p, a) => pads.forEach((q, b) => {
    if (a < b && Math.hypot(p.x - q.x, p.y - q.y) <= 225) links.push([a, b])
  }))
  return links
}

export const bosses: MonsterKind[] = ['boss_wolf', 'boss_ember', 'boss_frost', 'boss_venom', 'lord']
const limits: [TowerKind, TowerKind][] = [
  ['sword', 'rune'], ['camp', 'array'], ['sword', 'camp'], ['cannon', 'rune'], ['sword', 'array'],
  ['sword', 'rune'], ['array', 'sword'], ['rune', 'camp'], ['rune', 'cannon'], ['sword', 'rune'],
  ['array', 'sword'], ['cannon', 'rune'], ['rune', 'camp'], ['array', 'sword'], ['rune', 'sword'],
  ['array', 'camp'], ['sword', 'cannon'], ['rune', 'sword'], ['rune', 'cannon'], ['sword', 'array'],
  ['sword', 'camp'], ['sword', 'cannon'], ['sword', 'rune'], ['sword', 'array'], ['sword', 'rune'],
]

// Each encounter has a vanguard, a flanking group and a counter to the opening defence.
// Budget heavy enemies by durability, not by count. Stagger the support and the charge.
const orders = ['012', '102', '210', '021', '201', '120', '102', '012', '210']
const weight: Partial<Record<MonsterKind, number>> = {
  chief: 6, banner_demon: 4, mirror_fiend: 5, shaman: 4, summoner: 4, armored_rhino: 3,
  venom_toad: 3, splitter: 2, golem: 2, bulwark: 2, burrower: 2, mite: .7, imp: .7, bone: .7,
}
export function assault(id: number, lanes: number, pack: MonsterKind[]): Wave[] {
  const region = id > 30 ? id - 30 : Math.ceil(id / 5)
  const boss = id > 30 || id % 5 === 0
  const length = boss ? 9 : region === 1 ? 7 : 8
  const horde: MonsterKind = (['imp','wolf','bone','mite','crow'] as const)[region - 1]
  return orders.slice(0, length).map((order, i) => {
    const groups = [...order].slice(0, i < 2 ? 2 : 3).map((slot, j) => {
      const kind = pack[Number(slot)]
      const count = Math.max(1, Math.floor((5 + region + i * 1.15 - j) / (weight[kind] ?? 1)))
      return band((id + i + j) % lanes, kind, count, (j === 0 ? 12 : 9) / count, j * 3)
    })
    if (i > 2) groups.push(band((i + 1) % lanes, horde, 5 + i + region, .52, i % 2 ? 2 : 9))
    if (i === length - 1) groups.unshift(band(0, boss ? bosses[region - 1] : 'chief', boss ? 1 : region, 2))
    return tide(35 - region - Math.floor(i / 2), ...groups)
  })
}

function terrain(map: Layout, chapter: number): Terrain {
  const [first, second] = map.paths
  switch (chapter) {
    case 1: return { kind: 'bamboo', pads: map.id === 1 ? [4] : [0, 3] }
    case 2: case 3: return { kind: chapter === 2 ? 'caldera' : 'frost',
      sites: map.paths.map((road, lane) => road[Math.floor(road.length * (lane % 2 ? .62 : .41))]) }
    case 4: {
      const index = Math.floor(second.length * .61)
      let distance = 0
      for (let i = 1; i <= index; i++) distance += Math.hypot(second[i].x - second[i-1].x, second[i].y - second[i-1].y)
      return { kind: 'marsh', entrance: first[Math.floor(first.length * .32)], exit: second[index], from: 0, to: 1, distance }
    }
    default: return { kind: 'dragon', eye: first[Math.floor(first.length / 2)] }
  }
}

export function variants(map: Layout): Valley {
  const { paths, waves, id, qi } = map
  const chapter = Math.ceil(id / 5)
  const elite: MonsterKind = (['guard','bulwark','frost_wraith','venom_toad','thunder_hawk'] as const)[chapter - 1]
  const heroic = waves.slice(-6).map((wave, i) => tide(21,
    ...wave.groups.map(group => ({ ...group, interval: group.interval * .8, delay: (group.delay ?? 0) * .7 })),
    band(i % paths.length, elite, 3 + i, 1.3, 1),
    band((i + 1) % paths.length, 'chief', i < 3 ? 1 : 2, 4, 7)))
  // One continuous rush. There are no intervening call rewards or rest periods.
  const rush = waves.flatMap((wave, i) => wave.groups.map(group => ({
    ...group, delay: i * 12 + (group.delay ?? 0), interval: group.interval * .84,
  })))
  return { ...map, chapter, terrain: terrain(map, chapter),
    heroic: { waves: heroic, qi: qi + 330 },
    iron: { waves: [tide(waves.length * 12 + 12, ...rush)], allowed: limits[id - 1], qi: qi + 470 } }
}
