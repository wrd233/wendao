#!/usr/bin/env node
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { relative, join } from 'node:path'

const root = 'public/art/unified'

function checkImage(asset, decode) {
  const { src, width, height, category } = asset
  const path = 'public' + src
  const bytes = readFileSync(path)
  assert(bytes.length > 0 && bytes.length < 45000, path + ' byte budget')
  assert.equal(bytes.toString('ascii', 0, 4), 'RIFF', path)
  assert.equal(bytes.readUInt32LE(4), bytes.length - 8, path)
  assert.equal(bytes.toString('ascii', 8, 16), 'WEBPVP8X', path)
  assert(bytes[20] & 16, path + ' has no alpha')
  assert.equal(bytes.readUIntLE(24, 3) + 1, width, path)
  assert.equal(bytes.readUIntLE(27, 3) + 1, height, path)
  if (!decode) return bytes.length
  const pam = execFileSync('dwebp', ['-quiet', '-pam', path, '-o', '-'], { maxBuffer: 2 ** 21 })
  const offset = pam.indexOf('ENDHDR\n') + 7
  const header = pam.toString('ascii', 0, offset)
  assert(header.includes('WIDTH ' + width + '\nHEIGHT ' + height + '\nDEPTH 4\n'), path)
  assert.equal(pam.length - offset, width * height * 4, path)
  let x0 = width, y0 = height, x1 = 0, y1 = 0, painted = 0
  for (let i = 0; i < width * height; i++) {
    const alpha = pam[offset + i * 4 + 3]
    if (alpha === 0) continue
    const x = i % width, y = Math.floor(i / width)
    assert(x && y && x < width - 1 && y < height - 1, path + ' edge bleed')
    if (alpha < 128) continue
    painted++
    x0 = Math.min(x0, x); y0 = Math.min(y0, y)
    x1 = Math.max(x1, x); y1 = Math.max(y1, y)
  }
  const occupancy = Math.max((x1 - x0 + 1) / width, (y1 - y0 + 1) / height)
  assert(occupancy >= .76 && occupancy <= .84, path + ' occupancy ' + occupancy)
  assert(painted > width * height * .04, path + ' almost empty')
  if (category === 'rarity' || category === 'refining')
    assert.equal(pam[offset + (height / 2 * width + width / 2) * 4 + 3], 0, path + ' opaque center')
  return bytes.length
}

export function auditFiles(UNIFIED_ART, decode = false) {
  const assets = Object.values(UNIFIED_ART).flatMap(group => Object.values(group))
  const paths = assets.map(a => {
    assert.equal(a.src, '/art/unified/' + a.category + '/' + a.id + '.webp')
    return a.category + '/' + a.id + '.webp'
  })
  const files = readdirSync(root, { recursive: true, withFileTypes: true })
    .filter(entry => !entry.isDirectory())
    .map(entry => relative(root, join(entry.parentPath, entry.name)).replaceAll('\\', '/'))
  assert.deepEqual(files.sort(), [...paths, 'art-prompts.json'].sort(), 'broken or orphaned files')
  const { sheets, variants } = JSON.parse(readFileSync(root + '/art-prompts.json'))
  const targets = []
  for (const [name, sheet] of Object.entries(sheets)) {
    assert(sheet.prompt?.length && sheet.columns * sheet.rows === sheet.cells.length, name)
    for (const key of sheet.cells) if (key && !key.startsWith('@')) targets.push(key + '.webp')
  }
  for (const group of ['pill', 'seed', 'sword']) {
    assert(variants[group], group)
    for (const key of paths.filter(p => p.startsWith(group + '/'))) {
      if (!targets.includes(key)) targets.push(key)
    }
  }
  assert.deepEqual(targets.sort(), paths.sort(), 'prompt mapping')
  return assets.map(asset => checkImage(asset, decode))
}

if (import.meta.main) {
  const { createServer } = await import('vite')
  const server = await createServer({
    configFile: false, server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  })
  const load = name => server.ssrLoadModule('/src/data/' + name + '.ts')
  const ids = rows => rows.map(row => row.id)
  try {
    const { CAVE_BUILDINGS, POCKET_CORE_BUILDING } = await load('buildings')
    const { RELICS, TECHNIQUES } = await load('natalCraft/catalog/relicsAndTechniques')
    const { UNIFIED_ART, getUnifiedArtStats } = await load('unifiedArtManifest')
    const herbs = ids((await load('herbs')).HERBS)
    const expected = {
      building: [...ids(CAVE_BUILDINGS), POCKET_CORE_BUILDING],
      herb: herbs, seed: herbs, pill: ids((await load('pills')).PILLS),
      relic: ids(RELICS), technique: ids(TECHNIQUES), curio: ids((await load('curios')).CURIOS),
      'star-core': ids((await load('starCores')).STAR_CORES),
      'spirit-fire': Object.keys((await load('alchemyDepth')).SPIRIT_FIRES),
      dao: (await load('daoLadder')).DAO_IDS, realm: ids((await load('realms')).REALMS),
      tower: Object.keys((await load('towerBestiary')).TOWER_BIOMES),
      resource: Object.keys((await load('../engine/itemCatalog')).ITEM_RESOURCES),
      refining: ids((await load('natalCraft/catalog/refining')).REFINING_TIERS),
    }
    for (const [category, keys] of Object.entries(expected))
      assert.deepEqual(Object.keys(UNIFIED_ART[category]).sort(), [...keys].sort(), category)
    const sizes = auditFiles(UNIFIED_ART, true)
    console.log(getUnifiedArtStats(), { bytes: sizes.reduce((a,b) => a+b), largest: Math.max(...sizes) })
  } finally {
    await server.close()
  }
}
