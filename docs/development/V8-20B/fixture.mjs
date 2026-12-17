// Each profile starts as an empty production installation, in a new Chromium context.
// Export only from that context. Replace through the actual settings UI, never by JS injection.
import assert from 'node:assert/strict'
import { hash, mainKey, now } from '../V8-13A/browser-profile.mjs'

export const profiles = ['foundation', 'gold', 'veteran', 'heir']
const realms = { foundation: 3, gold: 4, veteran: 8, heir: 4 }
const unlocked = 'meridian combat gear cave market codex alchemy arena talents school clones prestige sect refining'.split(' ')
const dao = ['market_tycoon', 'cave_world', 'alchemy_sage']

function account(blank, profile) {
  assert.deepEqual([blank.schemaVersion, blank.realmIndex, blank.caveGrid.length], [21, 0, 5])
  const s = structuredClone(blank)
  const high = profile === 'veteran', heir = profile === 'heir'
  const realm = realms[profile]
  const systems = unlocked.slice(0, realm === 3 ? 6 : realm === 4 ? 8 : undefined)
  const tiers = high ? Object.fromEntries(dao.map(id => [id, 4])) : {}
  const grass = 'green_spirit_grass'
  Object.assign(s, {
    lastSavedAt: now, logs: [], qi: 19000, spirit: high ? 12000 : 240, spiritStones: high ? 1_000_000 : 750,
    soundEnabled: false, sceneIntrosSeen: systems, unlockedSystems: systems,
    realmIndex: realm, daoTiers: tiers, everDaoTiers: tiers,
    idleClock: {seed: 2020, farms: 0, furnace: 0, sweepRuns: 0, drops: 0, bountySec: 0, dropSec: 0},
    herbs: { ...s.herbs, [grass]: 72, crimson_ginseng: 7, snowbell: 3 },
    caveCare: {autoGather: false, gentleSealUsed: false, decor: []},
  })
  s.towerAuto.enabled = false
  Object.assign(s.alchemy, {selectedRecipeId: 'qi_gathering_pill', fireMode: 'fierce', autoCraft: false, batch: null})
  // Same starter pair as createStarterCaveGrid. The veteran has a real 2x2 footprint
  // and a second-generation core; cells under the footprint aren't fake buildings.
  if (high) s.caveGrid = Array.from({length: 6}, (_, row) =>
    Array.from({length: 6}, (_, col) => ({row, col, buildingId: null})))
  const put = (row, col, buildingId, extra = {}) => Object.assign(s.caveGrid[row][col], {buildingId}, extra)
  put(2, 2, 'herb_plot', {farm: {herbId: grass, plantedAt: now, progressSec: 240}})
  put(2, 3, 'spirit_spring')
  if (high || heir) {
    s.immortalSeekTokens = high ? 20 : 1
    s.gacha.heavenShards = high ? 105 : 1
    s.spiritFires = ['lotus']
    s.discoveredSpiritFires = ['lotus']
    s.pills = {qi_gathering_pill: 15, battle_wind: 3}
    s.learnedRecipes = ['hidden_frost_breath']
    s.bazaar.blueprints.sword_corridor = 1
  }
  if (high) {
    Object.assign(s.bazaar.blueprints, {taiji_pool: 1, thunder_hall: 1})
    s.battlePillSlots = ['battle_wind', null]
    s.awakenedSingularities = [...dao]
    s.everAwakenedSingularities = [...dao]
    s.pocketCores = [1, 2].map(id => ({id, generation: id, qiPerSec: 45 * id, spiritPerSec: id, relicExpPerSec: id}))
    put(1, 0, 'taiji_pool', {level: 1})
    put(3, 3, 'pocket_core', {pocketCoreId: 2, level: 1})
    put(3, 2, 'pill_furnace_node', {level: 2})
    put(3, 1, 'meditation_mat', {level: 1})
    put(3, 0, 'sword_pool', {level: 2})
    put(4, 1, 'spirit_spring', {level: 1})
    put(1, 3, 'wind_bell_pavilion', {level: 2})
    put(2, 4, 'herb_plot', {level: 1, farm: {herbId: grass, plantedAt: now, progressSec: 80}})
  }
  if (heir) {
    // A return visit from the preceding two-hour session, without relying on tier.
    const session = Math.floor((now + 3_600_000) / 7_200_000) - 1
    s.bazaar.ghost = {session, seed: 12345, realm, grudges: [], deals: {0: {inspected: true}}}
    s.bazaar.gathering = {session, exchanged: {}, favor: {herbalist: 1}, invitations: {}, embers: 0}
  }
  return s
}

export async function importProfile(io, origin, profile) {
  const {at, use, page, main, hub, step, phone} = io
  const power = phone ? 'eco' : 'rich'
  const cold = []
  page.on('request', req => {
    const file = new URL(req.url()).pathname.split('/').pop()
    if (/(?:MarketPanel|CavePanel|AlchemyPanel|Gathering|NightMarket|SeekingMarket|craftDisclosure|CraftCueText|CharacterWhisper|scene-(?:market|alchemy|cave))-.+\.(?:js|css)$/.test(file))
      cold.push(file)
  })
  await page.goto(origin)
  await hub()
  await page.waitForFunction(k => !!localStorage.getItem(k), mainKey)
  const s = account(await main(), profile)
  const raw = JSON.stringify(s)
  await use('[aria-label="存档与设置"]')
  await use('[data-save-tab=power]')
  await use('[data-ink-preset=effects]')
  await use('[data-power=' + power + ']')
  await at('html[data-ink-power=' + power + ']').waitFor({state: 'attached'})
  await use('[data-save-tab=local]')
  await at('#save-import').fill(raw)
  await use(page.getByRole('button', {name: '导入并替换当前进度', exact: true}))
  await at('dialog[data-sheet="shell:save"]').waitFor({state: 'detached'})
  await hub()
  const saved = await main()
  for (const key of ['realmIndex', 'daoTiers', 'immortalSeekTokens', 'pocketCores', 'herbs', 'learnedRecipes', 'battlePillSlots', 'spiritFires'])
    assert.deepEqual(saved[key], s[key], key)
  assert.equal(saved.caveGrid.length, s.caveGrid.length)
  assert.deepEqual(saved.bazaar, s.bazaar)
  assert.deepEqual(cold, [], 'Daily panel requested before entering its scene')
  step('ui-import', {
    schema: saved.schemaVersion, realm: saved.realmIndex, tiers: dao.map(id => saved.daoTiers[id] ?? 0),
    grid: saved.caveGrid.length, power, tokens: saved.immortalSeekTokens, priorFavor: saved.bazaar.gathering?.favor.herbalist ?? 0,
    recipe: saved.alchemy.selectedRecipeId, shelf: hash(JSON.stringify(saved.bazaar.slots)),
    profileSha256: hash(raw), cold: [...cold],
  })
}
