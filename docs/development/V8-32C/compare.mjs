import { build } from 'esbuild'
import { execFileSync } from 'node:child_process'
import { relative, resolve } from 'node:path'
import assert from 'node:assert/strict'
const base = '874a4e0e5e7afe2f4375a1a663e0158b8817e783'
async function load(frozen) {
  const result = await build({
    stdin: {
      resolveDir: resolve('src'),
      contents: `
      export {createInitialState} from './engine/saveEngine'
      export {makeHordeSetup,makeInkSetup} from './engine/towerFusion'
      export {runInkDuel} from './engine/towerInk'
      export {seededRandom} from './utils/random'
    `,
    },
    bundle: true,
    platform: 'node',
    format: 'esm',
    write: false,
    define: { 'import.meta.env.DEV': 'false', 'import.meta.env.PROD': 'true' },
    plugins: frozen
      ? [
          {
            name: 'frozen',
            setup(b) {
              b.onLoad({ filter: /\/src\/.*\.tsx?$/ }, ({ path }) => {
                const file = relative(process.cwd(), path)
                if (
                  ![
                    'src/engine/towerFusion.ts',
                    'src/engine/towerInk/forms.ts',
                    'src/engine/towerInk/exchange.ts',
                    'src/engine/towerInk/types.ts',
                    'src/types/game.ts',
                    'src/types/market.ts',
                    'src/engine/curatedPickEngine.ts',
                    'src/engine/natalCraft/receipts/shared.ts',
                    'src/engine/natalCraft/receipts/inspect.ts',
                    'src/engine/treasurePreview.ts',
                    'src/store/towerActions.ts',
                  ].includes(file)
                )
                  return
                return {
                  loader: 'ts',
                  contents: execFileSync('git', ['show', base + ':' + file], { encoding: 'utf8' }),
                }
              })
            },
          },
        ]
      : [],
  })
  return import(
    'data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].contents).toString('base64')
  )
}
const old = await load(true),
  now = await load(false)
function setup(api, realmIndex, form, floor, classic = false) {
  const state = { ...api.createInitialState(17, api.seededRandom(17)), realmIndex }
  return (classic ? api.makeInkSetup : api.makeHordeSetup)(state, { form, stance: 'A', auto: true }, floor)
}
function replay(api, config) {
  let log
  const end = api.runInkDuel(config, [], (s) => (log = JSON.stringify(s.log)))
  return { end, log }
}
let count = 0
for (const form of ['sword', 'blade', 'thunder', 'gu', 'star'])
  for (const floor of [1, 3, 4, 5, 13, 24]) {
    for (const [realm, classic] of [
      [0, false],
      [1, false],
      [2, true],
      [2, false],
    ]) {
      if (!classic && realm >= 2 && floor !== 5 && ['sword', 'blade'].includes(form)) continue
      const run = (api) => replay(api, setup(api, realm, form, floor, classic))
      assert.deepEqual(run(now), run(old))
      count++
    }
  }
console.log('Frozen logs and results matched:', count)
for (const [floor, hp] of [
  [1, 3200],
  [2, 1600],
  [3, 3200],
  [4, 1600],
  [8, 1600],
  [9, 3200],
  [11, 800],
  [13, 1600],
  [24, 1600],
]) {
  const config = setup(now, 2, 'sword', floor)
  config.player.hp = 1e6
  config.enemy.hp = hp
  const [a, b] = [1, 2].map((evolutionTier) => {
    const { end } = replay(now, { ...config, evolutionTier })
    assert(end.won)
    return end.ticks
  })
  console.log(floor, hp, a, b, ((1 - b / a) * 100).toFixed(1), ((a / b - 1) * 100).toFixed(1))
}
