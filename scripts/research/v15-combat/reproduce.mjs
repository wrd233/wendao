// Node 24, from the repository root. Raw save projections and frame streams
// stay under node_modules. No network, live save or browser is involved.
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync } from 'node:fs'

const lab = 'node_modules/.v15/lab'
const base = 'scripts/research/14g2/'
const here = 'scripts/research/v15-combat/'
const out = here + 'results'
mkdirSync(out, { recursive: true })
const node = (args, env = {}) => execFileSync(process.execPath, args, {
  stdio: 'inherit', env: { ...process.env, V15_TRACE: '0', V15_ANCHORS: '0', HOLD: '0',
    EXPERT: '0', PULLS: '13', SWEEP: 'builds', A0_CASH: '0', ...env },
})
const run = (version, task, env, dir = lab) => node([base + 'run.mjs', version, task, dir], env)
run('v13', 'natural')
run('current', 'benchmark')
for (const file of ['current-quotes.json', 'current-quote-benchmark.json'])
  copyFileSync(lab + '/' + file, out + '/' + file)
for (const version of ['v13', 'g2', 'current']) run(version, 'divergence')
node([here + 'compare.mjs', lab])
run('current', 'pressure', {}, out)
run('current', 'bounds', {}, out)
run('current', 'bounds', { HOLD: '1' }, out)
const trace = { V15_TRACE: '1' }
for (const task of ['frontiers', 'tactics', 'replay', 'fixed']) run('current', task, trace)
for (const v of ['g2', 'current']) run(v, 'frontiers', { ...trace, V15_ANCHORS: '1' })
node([base + 'timing.mjs', lab], trace)
node([here + 'review.mjs', lab])
