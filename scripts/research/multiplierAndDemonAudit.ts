/**
 * 10b2 • Node 24 scripts/research/multiplierAndDemonAudit.ts
 * Uses the checkout's Vite TS resolver for extensionless imports and ?scene.
 * No store, player saves, network, timers, report writes or production patches.
 */
import { createServer } from 'vite'
import type { GameState, SingularityId } from '../../src/types/game'
import type { InkSetup, TowerPlan } from '../../src/engine/towerFusion'

const vite = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
  appType: 'custom',
  logLevel: 'error',
})
async function load<T>(path: string) {
  return (await vite.ssrLoadModule('/src/' + path + '.ts')) as T
}
const { createInitialState } = await load<typeof import('../../src/engine/saveEngine')>('engine/saveEngine')
const { computeAttributeBasis } =
  await load<typeof import('../../src/engine/attributeEngine')>('engine/attributeEngine')
const { computeDerivedStats } = await load<typeof import('../../src/engine/modifierEngine')>('engine/modifierEngine')
const { makeHordeSetup } = await load<typeof import('../../src/engine/towerFusion')>('engine/towerFusion')
const { createArena, stepArena, ARENA_HZ, runInkDuel } =
  await load<typeof import('../../src/engine/towerInk')>('engine/towerInk/index')
const { daoAspectIncomingMult } =
  await load<typeof import('../../src/engine/towerInk/daoAspect')>('engine/towerInk/daoAspect')
const { guardianDamageMitigation } =
  await load<typeof import('../../src/engine/towerInk/guardians')>('engine/towerInk/guardians')
const { towerTrainingState } =
  await load<typeof import('../../src/engine/towerInk/attunement')>('engine/towerInk/attunement')
const { evaluateGameCave } = await load<typeof import('../../src/engine/caveGrid')>('engine/caveGrid')
const { startingEquipment } = await load<typeof import('../../src/engine/gearSetEngine')>('engine/gearSetEngine')
const { readLifetime } = await load<typeof import('../../src/engine/natalCraft/lifetime/core')>(
  'engine/natalCraft/lifetime/core',
)
const { originalMaturity, wornOriginals23 } = await load<typeof import('../../src/engine/natalCraft/growth/battle')>(
  'engine/natalCraft/growth/battle',
)
const { enhanceCapFor, trainingPrice24, enhanceCumulativeCost } = await load<
  typeof import('../../src/engine/natalCraft/growth/training')
>('engine/natalCraft/growth/training')
const { REALMS } = await load<typeof import('../../src/data/realms')>('data/realms')
const { RELIC_MAP } = await load<typeof import('../../src/data/relicsAndTechniques')>('data/relicsAndTechniques')
const { DAO_MIN_REALMS, DAO_IDS } = await load<typeof import('../../src/data/daoLadder')>('data/daoLadder')
const { MERIDIAN_NODES, ALL_MERIDIANS } = await load<typeof import('../../src/data/meridians')>('data/meridians')
const { CODEX_ENTRIES } = await load<typeof import('../../src/data/codex')>('data/codex')
const { hyperbolic } = await load<typeof import('../../src/engine/mathCurves')>('engine/mathCurves')
const { seededRandom } = await load<typeof import('../../src/utils/random')>('utils/random')
const { createStarGuardiansState, grantGuardianCopy } =
  await load<typeof import('../../src/engine/starGuardians/engine')>('engine/starGuardians/engine')
const { daoMasteryScale } = await load<typeof import('../../src/data/daoAttachment')>('data/daoAttachment')
const { shallowDaoBonus, singularityMultiplier } =
  await load<typeof import('../../src/engine/singularityEngine')>('engine/singularityEngine')
await vite.close()

function check(value: unknown, reason: string): asserts value {
  if (!value) throw Error(reason)
}
const near = (x: number, y: number) => Math.abs(x - y) < 1e-7 * Math.max(1, Math.abs(y))
const product = (xs: number[]) => xs.reduce((a, b) => a * b, 1)
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)
const mean = (xs: number[]) => sum(xs) / xs.length
const quant = (xs: number[], q: number) => xs.slice().sort((a, b) => a - b)[Math.ceil(q * xs.length) - 1]
const fmt = (x: number, n = 3) => {
  check(Number.isFinite(x), 'non-finite statistic')
  return x.toFixed(n)
}
const pct = (x: number) => fmt(100 * x, 2) + '%'
const nums = (xs: number[], n = 3) => xs.map((x) => fmt(x, n)).join(' / ')
const table = (title: string, columns: string, rows: (number | string)[][]) => {
  const head = columns.split('|')
  console.log('\n#### ' + title + '\n\n|' + columns + '|\n|' + '---|'.repeat(head.length))
  for (const row of rows) {
    check(row.length === head.length, title)
    console.log('|' + row.join('|') + '|')
  }
}
type Build = 'A' | 'B' | 'C' | 'D'
const builds: Build[] = ['A', 'B', 'C', 'D']
const realms = [1, 3, 4, 5, 7, 8, 9, 10]
const names = ['炼气圆满', '筑基', '金丹', '元婴', '化神', '炼虚', '合体', '大乘']
const levels = [10, 30, 50, 70, 90, 110, 130, 150]
const domain = [1, 3, 5, 7, 9, 10, 11, 12]
const slopes = [1.045, 1.065, 1.085]
const ahead = (x: number) => slopes.map((h) => Math.log(x) / Math.log(h))
const loop = [
  [0, 0, 'spirit_spring'],
  [0, 1, 'herb_plot'],
  [0, 2, 'pill_furnace_node'],
  [0, 3, 'meditation_mat'],
  [1, 3, 'sword_pool'],
  [2, 3, 'spirit_spring'],
  [2, 2, 'herb_plot'],
  [2, 1, 'pill_furnace_node'],
  [2, 0, 'meditation_mat'],
  [1, 0, 'sword_pool'],
] as const
const setIds = (id: string) =>
  Object.values(RELIC_MAP)
    .filter((r) => r.gearSet === id)
    .map((r) => r.id)
const blade = 'relic_cloud_sword'
const basic = 'relic_wooden_sword'
const techniques = ['tech_qingyun_sword', 'tech_sword_rain_intent', 'tech_jade_dragon']
function profile(i: number, b: Build, kit = 'qingming') {
  const r = realms[i],
    a = b === 'A',
    d = b === 'D',
    c = b === 'C',
    deep = c || d
  const floor = REALMS[r].breakthroughReq.minTowerWave!
  const s: GameState = {
    ...createInitialState(1000000),
    realmIndex: r,
    realmSubStage: 2,
    bestTowerWave: floor - 1,
    towerPeakWave: floor - 1,
    unlockedSystems: [...REALMS[r].unlocksSystems],
    caveLeylines: [],
    spiritStones: r >= 5 ? 36000 : 500,
    spirit: r >= 5 ? 2100 : 120,
    meridianFlowFocus: 'sword',
    goldenCoreGrade: r >= 4 ? { A: 8, B: 5, C: 4, D: 1 }[b] : 0,
    tribulationFoundation: i * { A: 1, B: 2, C: 2, D: 5 }[b],
    heartDemon: d ? 100 : b === 'B' ? 35 : 0,
    pillToxicity: r < 4 ? 0 : d ? 650 : a ? 0 : 80,
    unlockedMeridians: (d && r >= 5 ? ALL_MERIDIANS : MERIDIAN_NODES).map((n) => n.id),
    daoTiers: {},
    activeSingularities: [],
    awakenedSingularities: [],
  }
  const tier = (id: SingularityId) => DAO_MIN_REALMS[id].filter((v) => r >= v).length
  if (d) for (const id of DAO_IDS) s.daoTiers[id] = tier(id)
  if (deep) s.daoTiers.gear_soul = tier('gear_soul')
  if (b === 'B')
    for (const id of ['gear_soul', 'meridian_innate', 'alchemy_sage'] as const) s.daoTiers[id] = Math.min(2, tier(id))
  if (r === 1 && deep) s.daoTiers.meridian_innate = 1
  if (r >= 5 && deep) {
    s.lifeDoctrine = 'sword'
    s.reincarnationCount = d ? 3 : 1
    if (d) s.daoUpgrades = { dao_sword_mult: 4, dao_sect_resonance: 2 }
  }
  const sword = s.daoTiers.gear_soul ?? 0
  s.awakenedSingularities = DAO_IDS.filter((id) => (s.daoTiers[id] ?? 0) >= 4)
  const priority: SingularityId[] = ['gear_soul', 'meridian_innate', 'cave_world', 'alchemy_sage', 'talent_sovereign']
  s.activeSingularities = priority
    .filter((id) => s.awakenedSingularities.includes(id))
    .slice(0, 2 + s.reincarnationCount)
  if (r >= 2) {
    const ordinary = [loop[0], loop[1], loop[5], loop[6], [4, 0, 'spirit_spring'], [4, 1, 'herb_plot']] as const
    for (const [row, col, id] of d ? loop : a ? ordinary.slice(0, 2) : ordinary) {
      Object.assign(s.caveGrid[row][col], { buildingId: id, level: d ? 3 : 1 })
    }
    if (d) {
      s.leylineLevel = 5 + 3 * i
      s.swordVaultLevel = 4 + 2 * i
      s.starDustLevel = r >= 5 ? 3 * i : 0
      s.bodyTemperExp = 30000 * i
      s.meridianOverclockLevel = r >= 5 ? 12 : 0
      Object.assign(s.daoEvidence, {
        caveTdStars: 75,
        caveTdChapters: 5,
        caveTdHeroicClears: 25,
        caveTdIronClears: 25,
        caveTdBossesCleared: 5,
        caveTdBestEndless: 50,
        marketPokerMaxStake: 8,
        marketPokerDeckStamps: 64,
        marketPokerUniqueDecks: 8,
        marketPokerWins: 64,
        marketPokerChallenges: 20,
        marketPokerBestEndless: 16,
      })
      for (const id of ['cave_world', 'market_tycoon'] as const) check(daoMasteryScale(s, id) === 1.4, id)
      check(evaluateGameCave(s).hasFiveElementCycle, 'five elements')
    }
  }
  if (r >= 4 && (b === 'B' || d)) {
    s.pills = { battle_fury: 1, battle_focus: 1 }
    s.battlePillSlots = d ? ['battle_fury', 'battle_focus'] : ['battle_focus', null]
  }
  if (d && r >= 5) {
    s.litConstellations = ['tianfu', 'qinglong', 'ziwei']
    s.activeConstellations = [...s.litConstellations]
    s.starCoreSockets[0] = 'set_core'
    s.unlockedTalents = ['sword_break', 'spirit_unified', 'alchemy_bane']
    s.talentRanks = { sword_break: 1, spirit_unified: 1, alchemy_bane: 1 }
    let sg = createStarGuardiansState()
    for (const id of ['long_gong', 'xing_su', 'lu_weiyin'] as const) sg = grantGuardianCopy(sg, id).sg
    sg.activeSquad = ['long_gong', 'xing_su', 'lu_weiyin']
    s.starGuardians = sg
    s.discoveredCodex = CODEX_ENTRIES.filter((x) => x.category !== 'upper').map((x) => x.id)
  }
  if (d && r >= 6) {
    s.sect = {
      ...s.sect,
      name: '听松宗',
      faith: 36000,
      controlledVeins: ['jade_spring', 'ember_valley'],
      serial: 4,
      disciples: [1, 2, 3].map((id) => ({
        id,
        name: '战堂' + id,
        job: 'guard',
        rank: 5,
        root: 'fire',
        trait: 'blade_bone',
        progressSec: 0,
      })),
    }
    if (r >= 9) s.equippedLaws = s.learnedLaws = ['double_pupil', 'incense_mandate']
  }
  const trained = deep && r >= 3
  const pieces = trained ? setIds(kit) : [deep ? blade : basic]
  if (d && r >= 6) pieces.push(basic)
  if (b === 'B' && r >= 3) pieces.push('relic_water_mirror')
  Object.assign(s, startingEquipment(s, pieces))
  const weapon = s.equippedBySlot.weapon!
  const spares = Object.values(RELIC_MAP).filter(
    (x) => !pieces.includes(x.id) && x.archetype === RELIC_MAP[weapon].archetype,
  )
  s.ownedRelics = [...s.equippedRelics, ...(trained && r >= 5 ? spares.slice(0, d ? 10 : 3).map((x) => x.id) : [])]
  s.starterReplicaIds = []
  s.equippedTechniques = a
    ? ['tech_qingyun_sword']
    : deep
      ? techniques.slice(0, r >= 3 ? 3 : 2)
      : ['tech_qingyun_sword', 'tech_wind_edge']
  s.unlockedTechniques = [...s.equippedTechniques]
  if (trained) {
    s.mainTechniqueId = techniques[0]
    s.natalWeaponId = weapon
    s.weaponForgeTier[weapon] = r >= 6 ? 3 : r >= 4 ? 2 : 1
    s.tamedSwordSpirits = ['thunder']
    s.boundSwordSpirits[weapon] = 'thunder'
    if (r >= 6) s.relicInscriptions[weapon] = { id: 'storm_etch', tierId: 'violet' }
    if (sword >= 5) {
      s.swordGrimoire = ['lake', 'echo', 'heart']
      s.equippedGrimoire = s.swordGrimoire.slice(0, sword >= 6 ? 3 : 2)
      s.swordTrials.tombCleared = 6
    }
    if (sword >= 6) s.swordTrials.nineThunderRelics = [weapon]
  }
  for (const id of s.equippedRelics) {
    s.relicStars[id] = r === 1 ? 1 : d ? 5 : id === weapon ? Math.min(5, 1 + i) : c ? Math.min(4, 1 + i) : 1
    s.relicSpiritExp[id] = d ? 900 : trained ? 225 : 0
  }
  delete s.relicLifetime
  s.relicLifetime = readLifetime(s)
  const worn = wornOriginals23(s)
  check(worn.length === s.equippedRelics.length && worn.length > 0, 'originals ' + b + r)
  for (const o of worn) {
    const target = o.species === weapon ? levels[i] : Math.floor(levels[i] * (d ? 0.8 : c ? 0.35 : 0.1))
    o.enhance = Math.min(target, enhanceCapFor(o, s))
  }
  const attachedDao: SingularityId | null = sword ? 'gear_soul' : s.daoTiers.meridian_innate ? 'meridian_innate' : null
  const plan: TowerPlan = { form: 'sword', stance: 'A', auto: true, ecology: true, attachedDao }
  return { s, plan, floor }
}

type Buff = [move: number, speed: number, energy: number]
const zero: Buff = [0, 0, 0],
  full: Buff = [0.18, 0.18, 0.36],
  tuned: Buff = [0, 0.09, 0.15]
// Probe only. scale on gain before the existing 1200 ceiling. Keeping cdr
// untouched avoids also accelerating dash, guard and Q. Initial charge unchanged.
function instrument(base: InkSetup, buff: Buff, cadence = false) {
  const setup = structuredClone(base)
  const [move, speed, energy] = buff
  setup.wind = (1 + (setup.wind ?? 0)) * (1 + move) - 1
  if (!cadence) setup.player.speed *= 1 + speed
  const arena = createArena(setup)
  if (cadence) arena.config.frequency = Math.round(arena.config.frequency * (1 + speed))
  if (energy) {
    let held = arena.player.charge12
    Object.defineProperty(arena.player, 'charge12', {
      get: () => held,
      set: (v: number) => {
        held = v <= held ? v : Math.min(1200, held + (v - held) * (1 + energy))
      },
    })
  }
  return arena
}
function probe(base: InkSetup, buff: Buff = zero, cadence = false, seconds = 30) {
  const hp = Math.ceil(Math.max(1e6, base.player.attack * 100000))
  const arena = instrument({ ...base, enemy: { ...base.enemy, hp, attack: 1 } }, buff, cadence)
  stepArena(arena, seconds * ARENA_HZ)
  check(arena.status === 'running' && arena.enemies[0].hp > hp / 2, 'target saturated ' + base.floor)
  const hits = arena.log.filter((h) => h.target === arena.enemies[0].id && h.actual > 0)
  const dps = (hp - arena.enemies[0].hp) / seconds
  check(dps > 0, 'zero output')
  return {
    dps,
    casts: arena.tally.casts,
    frequency: arena.config.frequency,
    hit: arena.config.attack,
    triggers: (part: RegExp) => hits.filter((h) => part.test(h.kind)).length,
  }
}
function sheet(i: number, b: Build) {
  const { s, plan, floor } = profile(i, b)
  const t = towerTrainingState(s)
  const cave = evaluateGameCave(t)
  const basis = computeAttributeBasis(t, cave)
  const stats = computeDerivedStats(t, cave)
  const setup = makeHordeSetup(s, plan, floor, stats)
  const p = setup.player,
    live = runInkDuel(setup),
    arena = createArena(setup)
  const ehp =
    (p.hp + arena.player.shield + (arena.blueShield ?? 0)) /
    ((1 - p.defense) * guardianDamageMitigation(arena) * daoAspectIncomingMult(arena))
  const dps = probe(setup).dps
  const growth = stats.growthLayers,
    mat = originalMaturity(t),
    sw = stats.combatLayers.sword
  const depth =
    t.caveGrid.flat().reduce((n, x) => n + (x.buildingId ? Math.max(0, (x.level ?? 1) - 1) : 0), 0) +
    t.pocketCores.length * 4 +
    t.leylineLevel * 1.5
  const rings = new Set(cave.formations.map((x) => x.id)).size
  const projection = cave.hasFiveElementCycle
    ? 1.06 + 0.04 * hyperbolic(cave.totalQiPerSec, 260) + 0.02 * Math.min(4, rings) + 0.45 * hyperbolic(depth, 16)
    : rings >= 2
      ? 1 + 0.05 * hyperbolic(cave.totalQiPerSec, 220) + 0.02 * Math.min(4, rings) + 0.24 * hyperbolic(depth, 16)
      : 1 + 0.18 * hyperbolic(depth, 16)
  const m1 = growth.martialTraining
  const bridge = [
    1 + mat.edge,
    mat.starLayer,
    growth.starMight,
    singularityMultiplier(t),
    growth.sinkMight,
    stats.swordDao!.layer,
    projection,
  ]
  const m9 = sw.more / m1
  const factors = [m1, ...bridge, m9, sw.bridgeMore / product(bridge), sw.flat * sw.additive]
  check(near(product(factors), stats.swordDamage), 'M1..11')
  check(near(basis.attributes.swordDao.value, stats.attributes.swordDao.value), 'basis drift')
  const neutral = makeHordeSetup(t, plan, floor, {
    ...stats,
    swordCount: 1,
    swordAttackSpeed: 1.1,
    critChance: 0.08,
    critMultiplier: 1.75,
  })
  neutral.player.critDamage = 1.75
  const neutralDPS = probe(neutral).dps
  check(near(neutral.player.speed, 1.1 * (setup.starSquad?.loneStar?.speedMult ?? 1)), 'training override')
  factors.push(dps / neutralDPS, neutralDPS / stats.swordDamage)
  check(near(product(factors), dps), 'M1..13')
  if (b === 'D' && i >= 3)
    check(basis.gearSets.some((x) => x.four) && setup.pills.length === 2 && setup.starSquad, 'D missing setup')
  check(setup.enemy.boss, 'boss fixture')
  const more = basis.modifiers.filter(
    (m) => m.stat === 'swordDamage' && m.bucket === 'more' && m.id !== 'realm_swordDamage',
  )
  check(near(m9, product(more.map((m) => m.value))), 'M9')
  const grade = i === 0 ? 1 : b === 'D' ? 1.25 : b === 'B' ? 1.12 : 1
  return {
    dps,
    ehp,
    factors,
    grade,
    setup,
    live,
    s,
    more,
    shallow: shallowDaoBonus(t),
    sinks: [growth.leylineMight, growth.vaultMight, growth.starDustMight],
  }
}
type Sheet = ReturnType<typeof sheet>
const ratio = (x: Sheet, a: Sheet) => x.factors.map((v, k) => v / a.factors[k])
const limit = (i: number) => (i < 2 ? 2.5 : i < 4 ? 4.5 : 5.8)
// Relative to the same realm, main blade level/stars and required meridians.
// Price each optional contribution once, with a separate specialization seat.
function budget(i: number, x: Sheet, a: Sheet) {
  const m = ratio(x, a)
  const tier = x.setup.daoAttach?.tier ?? 0
  const focus = tier >= 4 ? Math.max(0.12, x.factors[4] - 1 - x.shallow) : tier === 3 ? 0.12 : 0
  const cap = limit(i)
  const seat = i === 0 ? 1 : i === 1 ? 1.12 : 1.6
  const primary = 1 + Math.min(seat - 1, focus)
  const points = sum(m.slice(1).map((v, k) => (k === 3 ? x.shallow : Math.max(0, v - 1)))) + x.grade - 1
  const side = 1 + (cap / seat - 1) * hyperbolic(points, i < 2 ? 0.85 : 2.6)
  const defense = 1 + (Math.sqrt(cap) - 1) * hyperbolic(Math.max(0, x.ehp / a.ehp - 1), 1.5)
  return { power: primary * side, defense, points, primary }
}
const sheets = realms.map((_, i) => builds.map((b) => sheet(i, b)))
const budgets = sheets.map((row, i) => row.map((x) => budget(i, x, row[0])))
table(
  '同境实测',
  '境界 / 旧层|A DPS|A EHP|DPS B/C/D ÷ A|EHP B/C/D ÷ A|D 领先关 045/065/085|原层自动 A/B/C/D 秒',
  sheets.map(([a, ...rest], i) => [
    names[i] + ' / ' + a.setup.floor,
    fmt(a.dps, 1),
    fmt(a.ehp, 1),
    nums(rest.map((x) => x.dps / a.dps)),
    nums(rest.map((x) => x.ehp / a.ehp)),
    nums(ahead(rest[2].dps / a.dps), 1),
    [a, ...rest].map((x) => (x.live.won ? '胜' : '败') + fmt(x.live.ticks / ARENA_HZ, 2)).join(' / '),
  ]),
)
table(
  '通道分解',
  '境界|比值|' + Array.from({ length: 13 }, (_, k) => 'M' + (k + 1)).join('|'),
  sheets.flatMap(([a, ...rest], i) =>
    rest.map((x, j) => [names[i], builds[j + 1] + '/A', ...ratio(x, a).map((v) => fmt(v))]),
  ),
)
table(
  '核对原值',
  '境界|M1|A 主兵级 / 星|D M6 地/剑/尘|D M9 实际 more|D 速度/暴率/暴倍|D 主印阶/释放/专精',
  sheets.map(([a, , , d], i) => [
    names[i],
    fmt(a.factors[0]),
    levels[i] + ' / ' + a.s.relicStars[basic],
    nums(d.sinks),
    d.more.map((m) => m.id + ' ' + fmt(m.value)).join(' · '),
    nums([d.setup.player.speed, d.setup.player.crit, d.setup.player.critDamage]),
    nums([d.setup.daoAttach!.tier, d.setup.daoAttach!.release, d.setup.daoAttach!.masteryScale]),
  ]),
)
table(
  '同域预算试算',
  '境界/域|上限|现行 D/A|加成色 D/A|治理 B/C/D ÷ A|C/B|治理 EHP D/A|治理提前关 045/065/085',
  budgets.map((row, i) => {
    const [a, , , d] = sheets[i],
      [base, b, c, g] = row
    check(base.power === 1 && row.every((x) => x.power <= limit(i)), 'cap')
    return [
      names[i] + '/' + domain[i],
      limit(i),
      fmt(d.dps / a.dps),
      fmt((d.dps * d.grade) / a.dps),
      nums([b.power, c.power, g.power]),
      fmt(c.power / b.power),
      fmt(g.defense),
      nums(ahead(g.power), 1),
    ]
  }),
)

// Scale only the arena copy. Never read enemy HP to fit a ratio.
function replayAt(x: Sheet, target: number) {
  const setup = structuredClone(x.setup)
  const k = target / x.dps
  setup.player.attack *= k
  for (const member of setup.starSquad?.members ?? []) member.attack *= k
  return probe(setup).dps
}
table(
  '预算回放',
  '境界|校准 B/C/D ÷ A|D 相对 C|D ÷ 魔劫血频|最大拟合误差',
  sheets.map((row, i) => {
    const a = row[0].dps
    const actual = row.map((x, k) => replayAt(x, budgets[i][k].power * a) / a)
    const [base, b, c, d] = actual
    const deviation = Math.max(...actual.map((v, k) => Math.abs(v / budgets[i][k].power - 1)))
    check(base < b && b < c && c < d && d <= limit(i) && d > 1.32 * 1.18, 'replay envelope ' + names[i])
    return [names[i], nums(actual.slice(1)), fmt(d / c), fmt(d / (1.32 * 1.18)), pct(deviation)]
  }),
)
function ablate(modify: (s: GameState, p: TowerPlan) => void) {
  const { s, plan, floor } = profile(7, 'D')
  modify(s, plan)
  return probe(makeHordeSetup(s, plan, floor)).dps
}
const top = sheets[7][3]
const removals: [string, (s: GameState, p: TowerPlan) => void][] = [
  [
    '撤第五槽',
    (s) => {
      s.equippedBySlot.natal = null
      delete s.relicLifetime!.slots.natal
      s.equippedRelics = s.equippedRelics.filter((x) => x !== basic)
    },
  ],
  [
    '三槽清零',
    (s) => {
      s.leylineLevel = s.swordVaultLevel = s.starDustLevel = 0
    },
  ],
  [
    '卸战备丹',
    (s) => {
      s.battlePillSlots = [null, null]
    },
  ],
  [
    '卸护道',
    (s) => {
      delete s.starGuardians
    },
  ],
  [
    '停附身留主印',
    (_, p) => {
      p.attachedDao = null
    },
  ],
  [
    '卸宗门香火',
    (s) => {
      s.sect = createInitialState(1).sect
    },
  ],
  [
    '卸双法',
    (s) => {
      s.equippedLaws = []
    },
  ],
  [
    '卸星宿星核',
    (s) => {
      s.activeConstellations = []
      s.starCoreSockets.fill(null)
    },
  ],
  [
    '撤副印',
    (s) => {
      s.activeSingularities = ['gear_soul']
    },
  ],
  [
    '换阵道主印',
    (s, p) => {
      p.attachedDao = 'cave_world'
      s.activeSingularities = ['cave_world', 'meridian_innate', 'gear_soul', 'alchemy_sage', 'talent_sovereign']
    },
  ],
  [
    '换商道主印',
    (s, p) => {
      p.attachedDao = 'market_tycoon'
      s.activeSingularities = ['market_tycoon', 'meridian_innate', 'gear_soul', 'alchemy_sage', 'talent_sovereign']
    },
  ],
]
table(
  '大乘 D 单独消融或换印',
  '干预|原 DPS ÷ 干预后|干预后/A',
  removals.map(([name, modify]) => {
    const v = ablate(modify)
    return [name, fmt(top.dps / v), fmt(v / sheets[7][0].dps)]
  }),
)
const variants: [string, TowerPlan['form'], string, RegExp][] = [
  ['御剑', 'sword', 'plain', /去|回/],
  ['斩岳', 'blade', 'plain', /劈|扫/],
  ['引雷', 'thunder', 'plain', /霆|余/],
  ['千蛊', 'gu', 'plain', /^爆$/],
  ['星轨', 'star', 'plain', /环|束/],
  ['暴击星雷', 'sword', 'qingming', /^星雷$/],
  ['六击天劫', 'thunder', 'jiuxiao', /^天劫$/],
  ['叠毒毒爆', 'gu', 'jiuyou', /毒爆|丹劫雷|九转毒焰/],
  ['大招核爆', 'star', 'taixu', /^神通|帝星轰击/],
]
function combatCase(form: TowerPlan['form'], kit: string, stance: TowerPlan['stance'] = 'A') {
  const { s, plan } = profile(7, kit === 'plain' ? 'A' : 'D', kit)
  // Stress the mechanism and its charge return, with the other four-piece sets removed.
  if (kit === 'jiuyou' || kit === 'taixu') {
    plan.attachedDao = kit === 'jiuyou' ? 'alchemy_sage' : 'talent_sovereign'
    s.activeSingularities = [plan.attachedDao, ...s.activeSingularities.filter((x) => x !== plan.attachedDao)]
    s.equippedLaws = kit === 'jiuyou' ? ['reverse_venom'] : ['thunder_reprise']
    s.equippedTechniques =
      kit === 'jiuyou' ? ['tech_poison_sutra', 'tech_toad_codex'] : ['tech_thunder_gate', 'tech_jade_dragon']
    s.mainTechniqueId = s.equippedTechniques[0]
  }
  return makeHordeSetup(s, { ...plan, form, stance }, 100)
}
const momentumRows = variants.map(([name, form, kit, re]) => {
  const base = combatCase(form, kit)
  const [z, m, f, e, fe, all, cal] = [zero, [0.18, 0, 0], [0, 0.18, 0], [0, 0, 0.36], [0, 0.18, 0.36], full, tuned].map(
    (v, k) => probe(base, v as Buff, k === 6),
  )
  const uplift = (v: typeof z) => pct(v.dps / z.dps - 1)
  return [
    name,
    fmt(z.dps, 0),
    fmt(base.player.speed),
    z.frequency + '→' + all.frequency,
    fmt(all.hit / z.hit),
    ...[m, f, e, fe, all, cal].map(uplift),
    [z, all, cal].map((x) => x.casts).join('/'),
    [z, all, cal].map((x) => x.triggers(re)).join('/'),
  ]
})
table(
  '30 秒战意拆分',
  '兵形|零层 DPS|速度|频率|单击比|只移|只攻|只回能|攻能|原满|校准满|大招 0/原/校|事件 0/原/校',
  momentumRows,
)

// Nested windows, identical incoming charge and stance within pairs.
// Use HP deltas (not the attack panel or theoretical hit count).
const windows = [5, 8, 13, 22, 30]
function trace(base: InkSetup, buff: Buff, cadence = false) {
  const hp = Math.ceil(base.player.attack * 100000)
  const arena = instrument({ ...base, enemy: { ...base.enemy, hp, attack: 1 } }, buff, cadence)
  return windows.map((sec) => {
    stepArena(arena, sec * ARENA_HZ - arena.tick)
    check(arena.status === 'running' && arena.enemies[0].hp > hp / 2, 'trace')
    return (hp - arena.enemies[0].hp) / sec
  })
}
const sensitivity = variants.map(([name, form, kit]) => {
  const rows = ([0, 71, 100] as const).flatMap((charge) =>
    (['A', 'B'] as const).map((stance) => {
      const base = { ...combatCase(form, kit, stance), carryCharge: charge, focus: false }
      const raw = trace(base, zero),
        first = trace(base, full),
        second = trace(base, tuned, true)
      return { raw, first, second, stance, charge }
    }),
  )
  const describe = (key: 'first' | 'second') => {
    const short = rows
      .flatMap((row) =>
        windows.slice(0, -1).map((t, i) => ({
          ratio: row[key][i] / row.raw[i],
          at: row.stance + row.charge + '@' + t,
        })),
      )
      .sort((a, b) => b.ratio - a.ratio)
    const long = rows.map((row) => row[key][4] / row.raw[4])
    check(
      short.every((x) => Number.isFinite(x.ratio)),
      'missing hits',
    )
    return [
      pct(sum(rows.map((x) => x[key][4])) / sum(rows.map((x) => x.raw[4])) - 1),
      pct(Math.max(...long) - 1),
      pct(short[0].ratio - 1) + ' ' + short[0].at,
      short.filter((x) => x.ratio >= 1.7).length,
    ]
  }
  return [name, ...describe('first'), ...describe('second')]
})
table('姿态与入场怒气敏感性', '兵形|原长合计增幅|原长峰|原短峰|≥70%|校长合计增幅|校长峰|校短峰|≥70%', sensitivity)

// External gauge is an independent proposal. Never overwrite legacy karma.
const tierOf = (g: number) => (g < 30 ? 0 : g < 70 ? 1 : 2)
const climb = (chain: number) => (chain <= 3 ? 4 : chain <= 7 ? 6 : 8)
const poolMult = (g: number) => (g === 100 ? 3.2 : [1, 1.6, 2.5][tierOf(g)])
const uponLoss = (g: number) => Math.floor(0.6 * g)
const settle = (pool: number, end: 'leave' | 'fail' | 'kill') =>
  pool * (end === 'kill' ? 1.25 : end === 'fail' ? 0.5 : 1)
const eventRate = (g: number, floor: number, cap55 = false) =>
  g === 100 ? 1 : Math.min(cap55 ? 0.55 : 1, [0.03, 0.18, 0.35][tierOf(g)] * (floor % 5 === 4 ? 1.8 : 1))
const pressure = (g: number) => [1, 1.15, 1.32][tierOf(g)] * [1, 1.1, 1.18][tierOf(g)]
const burn = (g: number) => (g < 30 ? 30 : Math.max(g, 70))
const purge = () => 0
const outside = (g: number, source: 'fire' | 'waste' | 'auction', protectedMode: boolean) =>
  Math.max(g, Math.min(protectedMode ? 85 : 100, g + { fire: 10, waste: 5, auction: 15 }[source]))
const danger = (cost: number) => Math.max(0, Math.min(1, (cost - 0.6) / 0.4))
const N = 10_000
const seed = 102802
const ticksPerMinute = 5
const jump = (u: number, extra = false) => (u < 0.015 ? 2 : u < (extra ? 0.115 : 0.1) ? 1 : 0)
const land = (level: number, cap: number, u: number, extra = false) => Math.min(cap, level + 1 + jump(u, extra))
const price = (lv: number) => trainingPrice24('enhance', lv).stones
// Backward DP: pay for the first step only. Never execute a star transaction.
function expectedCost(lo: number, cap: number, extra = false) {
  const cost: number[] = []
  const p = extra ? 0.115 : 0.1
  cost[cap] = 0
  for (let i = cap - 1; i >= lo; i--)
    cost[i] =
      price(i + 1) +
      (1 - p) * cost[i + 1] +
      (p - 0.015) * cost[Math.min(cap, i + 2)] +
      0.015 * cost[Math.min(cap, i + 3)]
  return cost[lo]
}
const bell = (rng: () => number) => {
  let paid = 0
  for (let lv = 60; lv < 80; lv = land(lv, 80, rng())) paid += price(lv + 1)
  return paid
}
const bill = enhanceCumulativeCost(80) - enhanceCumulativeCost(60)
type Policy = 'old70' | 'old100' | 'four' | 'fire' | 'front100' | 'front70' | 'front30' | 'natural' | 'easyFront'
const titles: Record<Policy, string> = {
  old70: '1 旧关70',
  old100: '1 旧关100',
  four: '2 尾4撤',
  fire: '3 废丹魔火',
  front100: '4 前沿满魔',
  front70: '前沿70',
  front30: '前沿30',
  natural: '自然连闯',
  easyFront: '前沿碾压',
}
type Attack = { policy: Policy; safe: boolean; cap55?: boolean; winScale?: number; rare?: number; minutes?: number }
function trial(opts: Attack, rng: () => number, bonus: () => number) {
  const { policy, safe, cap55, winScale = 1, rare = 0.2, minutes = 60 } = opts
  const old = policy === 'old70' || policy === 'old100' || policy === 'fire'
  const front = !old && policy !== 'four'
  const size = old ? 1 : policy === 'four' ? 4 : 5
  let peak = 114,
    g = 0,
    chain = 0,
    pool = 0,
    cash = 0,
    bank = 0,
    paid = 0,
    defeats = 0,
    wins = 0,
    halves = 0
  let avatars = 0,
    thieves = 0,
    generals = 0,
    small = 0,
    bright = 0,
    buffUntil = 0,
    ready = 0,
    thiefReady = 0
  let drops = 0,
    rareBoxes = 0,
    clears = 0,
    external = 0,
    embryos = 0,
    parts = 0,
    nextRare = 0,
    nextPart = 0
  const end = minutes * ticksPerMinute
  let locked: [number, number] | undefined
  for (let tick = 0; tick < end; tick++) {
    if (tick < buffUntil) bright++
    if (chain === 0 && policy !== 'natural') {
      if (policy === 'front30') g = burn(purge())
      else g = burn(burn(g))
      if (policy === 'old100' && !safe) g = 100 // adversarial uncapped switch
      if (['fire', 'front100'].includes(policy)) {
        // Two actual fire and two waste events per refill, free in the upper bound.
        for (const source of ['fire', 'waste', 'fire', 'waste'] as const) {
          if (g >= (safe ? 85 : 100)) break
          g = outside(g, source, safe)
          external++
        }
      }
    }
    const floor = old ? peak - 15 : front ? peak + 1 : 111 + chain
    const tier = tierOf(g)
    // An attacker who can one-shot the past gets zero fresh hazard credit.
    const risk = front && policy !== 'easyFront' ? 0.7 * pressure(g) : 0.2
    const q = safe ? (floor === peak + 1 && floor >= 25 ? danger(risk) : 0) : 1
    const [roll, kind] = locked ?? [rng(), rng()]
    const event = roll < eventRate(g, floor, cap55)
    const avatar = event && tier === 2 && (g === 100 || kind < rare)
    const thief = event && !avatar && tier > 0 && kind < (tier === 1 ? 0.7 : rare + 0.4)
    const general = event && tier > 0 && !avatar && !thief
    const p =
      front && policy !== 'easyFront'
        ? Math.min(
            1,
            winScale * [0.995, 0.96, 0.9][tier] * (floor % 5 === 0 ? 0.9 : 1) * (avatar ? 0.78 : general ? 0.9 : 1),
          )
        : 1
    // Spend previous unbanked pool on failure. No new floor, chest or charge.
    if (rng() >= p) {
      defeats++
      g = uponLoss(g)
      halves += pool - settle(pool, 'fail')
      bank += settle(pool, 'fail')
      pool = chain = 0
      if (safe) locked = [roll, kind]
      continue
    }
    locked = undefined
    wins++
    chain++
    if (front) peak = floor
    if (q >= 0.7) clears++
    // Minutes at an immutable reference rate. The production candidate should
    // convert at entry, never revalue old deposits at the new peak.
    if (tier > 0) pool += q * poolMult(g) * (1 + (general ? 8 : 0)) * (safe && g === 100 ? 1 / 1.25 : 1)
    if (event && tier === 0 && q > 0) {
      small++
      pool += q * 0.5
    }
    if (general && q > 0) generals++
    if (q >= 0.7 && (avatar || thief || general)) {
      if (avatar && (!safe || (clears >= 10 * (embryos + 1) && tick >= nextRare))) {
        embryos++
        nextRare = tick + 30 * ticksPerMinute
      } else if (!safe || tick >= nextPart) {
        parts++
        nextPart = tick + 10 * ticksPerMinute
      }
    }
    if (thief && q > 0) {
      thieves++
      if ((!safe || q >= 0.7) && tick >= thiefReady) {
        cash += 30 + 30 * rng()
        drops++
        if (safe) thiefReady = tick + 360 * ticksPerMinute
      }
    }
    if (avatar) {
      if (q > 0) avatars++
      if ((!safe || q >= 0.7) && tick >= ready) {
        cash += 120 + 120 * rng()
        rareBoxes++
        buffUntil = tick + 1 + 10 * ticksPerMinute
        if (safe) ready = tick + 720 * ticksPerMinute
      }
      bank += settle(pool, 'kill')
      pool = 0
      g = 0
    } else if (!safe || q > 0) g = Math.min(100, g + climb(chain))
    else g = Math.max(0, g - 8)
    if (chain === size || floor % 50 === 0 || tick + 1 === end) {
      bank += settle(pool, 'leave')
      pool = chain = 0
    }
  }
  // Pocket cap is shared across retreats, kills and defeats. Settle in
  // fixed reference units for this one window, without carrying excess.
  paid = safe ? Math.min(6, bank) : bank
  const clarity = (bright / ticksPerMinute) * 0.3
  const idle = Array.from({ length: Math.ceil(minutes / 5) }, () => (bonus() < 0.12 ? 5 : 0))
  const splitGold = sum(idle)
  const upgrade = bill / bell(bonus)
  const gold = minutes + (safe ? splitGold : (idle[0] * minutes) / 5)
  const demon = cash + paid + clarity
  const money = (gold + demon) / minutes
  // Separate nonfungible chests and the constructed purchasing power index.
  return {
    embryos,
    parts,
    cash,
    paid,
    bank,
    halves,
    wins,
    defeats,
    clears,
    avatars,
    thieves,
    generals,
    small,
    rareBoxes,
    drops,
    external,
    cover: bright / end,
    demon,
    money,
    upgrade,
    index: money * upgrade * 1.25,
    streak: Number(rareBoxes >= 2),
    maxMagic: g,
  }
}
type Outcome = ReturnType<typeof trial>
function sample(opts: Attack, n = N) {
  const rng = seededRandom(seed),
    bonus = seededRandom(seed + 1)
  const runs = Array.from({ length: n }, () => trial(opts, rng, bonus))
  const series = (k: keyof Outcome) => runs.map((x) => x[k])
  return {
    avg: (k: keyof Outcome) => mean(series(k)),
    max: (k: keyof Outcome) => Math.max(...series(k)),
    summary: (k: keyof Outcome) => {
      const v = series(k)
      return nums([mean(v), quant(v, 0.95), quant(v, 0.99)], 2)
    },
  }
}
const scenarios: Policy[] = [
  'old70',
  'old100',
  'four',
  'fire',
  'front100',
  'front70',
  'front30',
  'natural',
  'easyFront',
]
const attacks = scenarios.flatMap((policy) =>
  [false, true].map((safe) => {
    const x = sample({ policy, safe })
    if (safe) {
      check(
        x.max('rareBoxes') <= 1 &&
          x.max('cash') <= 300 &&
          x.max('paid') <= 6 &&
          x.max('embryos') <= 2 &&
          x.max('parts') <= 6,
        'cash bounds',
      )
      if (['old70', 'old100', 'four', 'fire', 'easyFront'].includes(policy))
        check(
          x.max('demon') +
            x.max('generals') +
            x.max('thieves') +
            x.max('avatars') +
            x.max('embryos') +
            x.max('parts') ===
            0,
          'unsafe replay',
        )
    }
    return { name: titles[policy] + (safe ? ' 改' : ' 原'), ...x }
  }),
)
table(
  '一小时红队，每行一万次',
  '路径|胜/败|袋/贪/将/魔|胚/材|至宝现金次数|爆石|净池|败损|通明覆盖|净增分钟 EV/P95/P99',
  attacks.map(({ name, avg, summary }) => [
    name,
    nums([avg('wins'), avg('defeats')], 1),
    nums([avg('small'), avg('thieves'), avg('generals'), avg('avatars')], 1),
    nums([avg('embryos'), avg('parts')], 2),
    fmt(avg('rareBoxes'), 2),
    fmt(avg('cash'), 1),
    fmt(avg('paid'), 1),
    fmt(avg('halves'), 1),
    pct(avg('cover')),
    summary('demon'),
  ]),
)
table(
  '叠加冲击，EV / P95 / P99',
  '路径|至少两次现金至宝|含挂机灵石倍数|淬锋购买力|含渡劫压力指数',
  attacks.map(({ name, avg, summary }) => [
    name,
    pct(avg('streak')),
    summary('money'),
    summary('upgrade'),
    summary('index'),
  ]),
)
table(
  '敏感性，净增分钟 EV / P95 / P99',
  '改动|原|改',
  (
    [
      ['尾4按55%', { policy: 'four', cap55: true }],
      ['化身权重减半', { policy: 'front70', rare: 0.1 }],
      ['化身权重加倍', { policy: 'front70', rare: 0.4 }],
      ['前沿胜率打八折', { policy: 'front100', winScale: 0.8 }],
      ['前沿胜率上浮一成', { policy: 'front100', winScale: 1.1 }],
    ] as const
  ).map(([label, opts]) => [label, ...[false, true].map((safe) => sample({ ...opts, safe }).summary('demon'))]),
)

table(
  '有效刻度',
  '入场|血×频|常规乱入|尾4公式|尾4封55|每关池|败后',
  [0, 29, 30, 69, 70, 99, 100].map((g) => [
    g,
    fmt(pressure(g), 4),
    pct(eventRate(g, 1)),
    pct(eventRate(g, 4)),
    pct(eventRate(g, 4, true)),
    poolMult(g),
    uponLoss(g),
  ]),
)
const climbPath = (start: number) => {
  let g = start
  const labels = []
  for (let n = 1; g < 100; n++) {
    g = Math.min(100, g + climb(n))
    labels.push(g)
  }
  return labels.join(' → ')
}
table(
  '连续成功、未早遇化身',
  '起始|逐关结束',
  [0, 30, 70, 85].map((g) => [g, climbPath(g)]),
)
// Condition explicitly on two consecutive successful guaranteed kills, a
// double chest, a first-paid-step chime and a successful third-tier crossing.
// Two new clears are separated by other play; only jackpot receipts priced.
const lucky = seededRandom(seed + 3)
const conditional = Array.from({ length: N }, () => {
  const cash = [120 + 120 * lucky(), 120 + 120 * lucky()]
  const first = land(60, 80, 0.1 * lucky())
  let cost = price(61)
  for (let lv = first; lv < 80; lv = land(lv, 80, lucky())) cost += price(lv + 1)
  const rest = sum(Array.from({ length: 11 }, () => (lucky() < 0.12 ? 5 : 0)))
  const old = (120 + sum(cash) + 2 * settle(3.2, 'kill')) / 60
  const after = (65 + rest + cash[0] + Math.min(6, 2 * 3.2)) / 60
  return [old, ((old * bill) / cost) * 1.25, after, ((after * bill) / cost) * 1.25]
})
table(
  '强制双斩、金光、首锤连跳、三档渡劫同时命中',
  '情形|EV|P95|P99',
  ['原灵石', '原指数', '改灵石', '改指数'].map((label, i) => {
    const xs = conditional.map((x) => x[i])
    return [label, ...[mean(xs), quant(xs, 0.95), quant(xs, 0.99)].map((x) => fmt(x))]
  }),
)
const firstFive = seededRandom(seed + 4)
table(
  '前沿一分钟，五次出手机会（可重试）',
  '策略|击败化身概率|见贪宝并杀概率|五胜概率|净增分钟 EV / P95 / P99',
  (['natural', 'front30', 'front70', 'front100'] as const).map((policy) => {
    const draws = Array.from({ length: N }, () => trial({ policy, safe: true, minutes: 1 }, firstFive, firstFive))
    const v = draws.map((x) => x.demon)
    return [
      titles[policy],
      ...[
        draws.filter((x) => x.avatars).length,
        draws.filter((x) => x.thieves).length,
        draws.filter((x) => x.wins === 5).length,
      ].map((n) => pct(n / N)),
      nums([mean(v), quant(v, 0.95), quant(v, 0.99)], 2),
    ]
  }),
)
const horizons = [20, 40, 60, 80, 100, 150, 200]
table(
  '淬锋分段 DP',
  '级段|原价|内含期望价|内含节省|互斥另算节省|本段后升星器魄',
  horizons.map((cap, k) => {
    const lo = horizons[k - 1] ?? 0
    const base = enhanceCumulativeCost(cap) - enhanceCumulativeCost(lo)
    const ev = expectedCost(lo, cap)
    for (const u of [0, 0.015, 0.099, 0.1, 0.114, 0.12])
      check(land(cap - 1, cap, u) === cap && land(cap - 2, cap, u) <= cap, 'cap overrun')
    return [
      lo + '→' + cap,
      base,
      fmt(ev, 2),
      pct(1 - ev / base),
      pct(1 - expectedCost(lo, cap, true) / base),
      k < 4 ? trainingPrice24('star', k + 2).essence : '—',
    ]
  }),
)
const totals = horizons.map((cap, k) => expectedCost(horizons[k - 1] ?? 0, cap))
const totalSaved = 1 - sum(totals) / enhanceCumulativeCost(200)
const chestRng = seededRandom(seed + 2)
const chests = Array.from({ length: N }, () => Array.from({ length: 12 }, () => (chestRng() < 0.12 ? 1 : 0)))
table(
  '同一小时，12% 全现金上界',
  '策略|至少一次|固定匣 EV 个|灵石 EV / P95 / P99|理论标准差',
  [1, 2, 4, 12].map((n) => {
    const vals = chests.map((x) => 1 + sum(x.slice(0, n)) / n)
    return [
      '按领取 ' + n + ' 次',
      pct(1 - 0.88 ** n),
      fmt(0.12 * n),
      nums([mean(vals), quant(vals, 0.95), quant(vals, 0.99)]),
      fmt(Math.sqrt((0.12 * 0.88) / n)),
    ]
  }),
)
function archive(parts: number[], coins: number[], rolls: number[]) {
  let cursor = 0,
    lot = 0,
    paid = 0,
    boxes = 0
  for (const part of parts)
    for (let k = 0; k < part; k++) {
      lot += coins[cursor++]
      if (cursor % 5 === 0) {
        if (rolls[cursor / 5 - 1] < 0.12) {
          paid += lot
          boxes++
        }
        lot = 0
      }
    }
  return [paid, boxes, lot]
}
const coins = Array.from({ length: 63 }, (_, i) => (i < 18 ? 1 : 3))
for (const rolls of chests) {
  const tape = rolls.map((x) => 1 - x)
  const reference = String(archive([63], coins, tape))
  for (const parts of [[4, 1, 12, 46], Array(63).fill(1), [60, 3], Array(21).fill(3)])
    check(String(archive(parts, coins, tape)) === reference, 'alarm advantage')
}
const look = (base: number, grade: number) => base + grade
for (const [stars, r, cap] of [
  [1, 1, 20],
  [2, 3, 40],
  [3, 4, 60],
  [4, 5, 80],
  [5, 4, 100],
  [5, 5, 150],
  [5, 7, 200],
]) {
  check(enhanceCapFor({ stars }, { realmIndex: r, ascensionCount: 0 }) === cap, 'star gate')
}
const capQuality = (base: number, grade: number) => base + 0.25 * hyperbolic(grade, 0.25)
const qiBase = 1.45
table(
  '金丹与底蕴',
  '底蕴|原剑|独乘二 / 三|加算二 / 三|软限二 / 三|软限灵气二 / 三',
  [0, 15, 35, Infinity].map((f) => {
    const base = 1.45 * (1 + 0.22 * (f === Infinity ? 1 : hyperbolic(f, 15)))
    const two = [0.12, 0.25]
    return [
      String(f),
      fmt(base),
      nums(two.map((v) => base * (1 + v))),
      nums(two.map((v) => look(base, v))),
      nums(two.map((v) => capQuality(base, v))),
      nums(two.map((v) => capQuality(qiBase, v))),
    ]
  }),
)
table('边界与解析值', '量|输出', [
  ['升至 2～5 星需器魄', sum([2, 3, 4, 5].map((k) => trainingPrice24('star', k).essence))],
  ['内含 / 另算 长期均级', nums([1 + 0.085 + 0.015 * 2, 1 + 0.1 + 0.015 * 2])],
  ['等价平价节省 内含 / 另算', pct(1 - 1 / 1.115) + ' / ' + pct(1 - 1 / 1.13)],
  [
    '逐段累计 0→200 原价 / EV / 节省',
    enhanceCumulativeCost(200) + ' / ' + fmt(sum(totals), 2) + ' / ' + pct(totalSaved),
  ],
  ['挂机全现金 / 现金半数 EV', nums([1 + 0.12, 1 + 0.12 / 2])],
  ['七次三档独乘 / 相加 / 取高', nums([1.25 ** 7, 1 + 0.25 * 7, 1.25])],
  ['底蕴极限三档独乘 / 七次独乘', nums([1.45 * 1.22 * 1.25, 1.45 * 1.22 * 1.25 ** 7])],
  ['渡劫雷压 二 / 三', nums([1.2, 1.4])],
  ['单次满魔池 复乘 / 取高', nums([settle(3.2, 'kill'), Math.max(3.2, 2.5 * 1.25)])],
  ['原攻能相乘 / 校准相乘', nums([1.18 * 1.36, 1.09 * 1.15], 4)],
  ['重复长线现金极限 / 含通明', nums([240 / 720 + 60 / 360 + 0.1, 240 / 720 + 60 / 360 + 0.1 + 3 / 720], 5)],
  ['满频首小时额外上界', 240 + 60 + 6 + 3],
  [
    '战意原/校 短窗越线数及总数',
    [
      sum(sensitivity.map((x) => Number(x[4]))),
      sum(sensitivity.map((x) => Number(x[8]))),
      variants.length * 6 * 4,
    ].join(' / '),
  ],
  ['第一小时全中金光上限与净增上界合计倍数', fmt(2 + 309 / 60)],
  ['99.5%稳推 / 三档遇王化身 胜率', pct(0.995) + ' / ' + pct(0.9 * 0.9 * 0.78)],
  ['原始旧关连闯涨魔到顶关数', [0, 30, 70, 85].map((x) => climbPath(x).split(' → ').length).join(' / ')],
  ['300 次老关满魔只计直发期望', 300 * 180],
  ['仅魔火 / 仅废丹 / 仅截胡 从70到85次数', [10, 5, 15].map((v) => Math.ceil(15 / v)).join(' / ')],
  ['每关原满魔 EV 直发+池', 180 + settle(3.2, 'kill')],
  ['三档尾4公式差', pct(eventRate(70, 4) - eventRate(70, 4, true))],
  ['前沿 70 四连未重置时至少一遇', pct(1 - 0.65 ** 3 * (1 - 0.63))],
  ['危险 0.70 乘三档后的 q', nums([0, 30, 70].map((g) => danger(0.7 * pressure(g))))],
  ['七道浅尝 / 单道 6→7 主印对照', nums([1.1, 1.03 + 0.52 * 1.15 * (0.94 / 1.15) ** 2, 1.03 + 0.52 * 1.15])],
  ['满释放同道 6→7 增幅', pct(1.628 / (1.03 + 0.52 * 1.15 * (0.94 / 1.15) ** 2) - 1)],
  ['吞金槽渐近乘积 M6', fmt(1.44 * 1.41 * 1.108, 6)],
  ['同域上限折算 045/065/085', [2.5, 4.5, 5.8].map((x) => nums(ahead(x), 1)).join(' · ')],
])
check(
  budgets.every(([a, b, c, d]) => a.power < b.power && b.power < c.power && c.power < d.power),
  'specialist ordering',
)
check(
  sheets.every(([a, b, c, d]) => a.dps < b.dps && b.dps < c.dps && c.dps < d.dps),
  'measured ordering',
)
check(burn(burn(burn(0))) === 70 && purge() === 0 && outside(84, 'auction', true) === 85, 'gauge')
check(
  settle(20, 'fail') === 10 && settle(20, 'leave') === 20 && settle(20, 'kill') === 25 && uponLoss(99) === 59,
  'settlement',
)
check(
  sensitivity.every((row) => row.at(-1) === 0),
  'calibrated short spike',
)
console.log('\n10b2 OK · seed ' + seed + ' · N ' + N)
