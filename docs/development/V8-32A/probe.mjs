import { build } from 'esbuild'
import { resolve } from 'node:path'
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { relative } from 'node:path'
const base = 'ad10f3d38b5b79bb02a1b2dc7410798784b6bf42'
export async function engine(angle = 25) {
  const bundle = await build({
    stdin: {
      resolveDir: resolve('src'),
      contents: `
 export {createInitialState} from './engine/saveEngine'
 export {makeHordeSetup} from './engine/towerFusion'
 export {createArena,stepArena,inkResult} from './engine/towerInk'
 export {seededRandom} from './utils/random'
 `,
    },
    bundle: true,
    platform: 'node',
    format: 'esm',
    write: false,
    define: { 'import.meta.env.DEV': 'false', 'import.meta.env.PROD': 'true' },
    plugins: [
      {
        name: 'angle',
        setup(b) {
          b.onLoad({ filter: /towerInk\/(forms|motion|tide)\.ts$/ }, ({ path }) => ({
            loader: 'ts',
            contents:
              process.env.BASELINE === '1'
                ? execFileSync('git', ['show', base + ':' + relative(process.cwd(), path)], {
                    encoding: 'utf8',
                  })
                : fs
                    .readFileSync(path, 'utf8')
                    .replace('Math_cos(25 * Math_PI', 'Math_cos(' + angle + ' * Math_PI'),
          }))
        },
      },
    ],
  })
  return import(
    'data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64')
  )
}
if (process.argv[1] === import.meta.filename) {
  const { createInitialState, makeHordeSetup, createArena, stepArena } = await engine(
    Number(process.argv[2] ?? 25),
  )
  const rows = []
  for (const seed of [17, 812, 888])
    for (const form of ['sword', 'blade', 'thunder', 'gu', 'star'])
      for (const floor of [1, 2, 3, 4]) {
        const setup = makeHordeSetup(createInitialState(seed), { form, stance: 'A', auto: true }, floor)
        for (const mult of [1, 1.25, 1.5, 2, 3, 5, 10, 30]) {
          const s = createArena({ ...setup, player: { ...setup.player, attack: setup.player.attack * mult } })
          const hp = s.enemies.reduce((n, e) => n + e.hp, 0)
          const trace = [],
            active = []
          let peak = 0,
            close = 0
          while (s.status === 'running') {
            const i = s.log.length
            stepArena(s)
            const live = s.enemies.filter((e) => e.hp > 0 && e.spawnTick <= s.tick)
            peak = Math.max(peak, s.hazards.length)
            close = Math.max(
              close,
              live.filter((e) => e.role === '追' && Math.hypot(e.x - s.player.x, e.y - s.player.y) < 1.6)
                .length,
            )
            if (s.log.length > i) {
              trace.push([s.tick, ...s.log.slice(i).map((h) => h.kind + (h.target || '-'))])
              active.push({
                tick: s.tick,
                ids: live.map((e) => e.id),
                path: s.effects.filter((e) => e.start === s.tick && e.kind === '回'),
                next: s.enemies.find((e) => e.spawnTick > s.tick)?.spawnTick,
              })
            }
          }
          rows.push({
            seed,
            form,
            floor,
            mult,
            hp,
            total: setup.enemy.hp,
            t: s.tick,
            win: s.status === 'win',
            peak,
            close,
            trace,
            active,
          })
        }
      }
  console.log(JSON.stringify(rows))
}
