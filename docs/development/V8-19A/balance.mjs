// Node 24. Default mode only reads; --record updates the evidence after
// validating every cohort. Trace mode runs a single deterministic night.
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { isMainThread, parentPort, workerData, Worker } from 'node:worker_threads'
import { deepStrictEqual } from 'node:assert'
import { cohort, runLane, verify } from '../../../src/engine/marketDao/pokerAudit.ts'
import { playNight, plans } from '../../../src/engine/marketDao/pokerSweep.ts'

const report = new URL('./balance.json', import.meta.url)

function run([difficulty, count]) {
  // Include inputs and beat-by-beat arithmetic, not just the victory flags.
  const digest = createHash('sha256')
  const append = row => digest.update(JSON.stringify(row) + '\n')
  const lane = runLane(difficulty, count, append)
  return { ...lane, sha256: digest.digest('hex') }
}

function worker(lane) {
  return new Promise((resolve, reject) => {
    const thread = new Worker(new URL(import.meta.url), { workerData: lane })
    let result
    thread.once('message', value => { result = value })
    thread.once('error', reject)
    thread.once('exit', code => code === 0 && result ? resolve(result) : reject(Error('未收到完整审计结果：' + code)))
  })
}

function explain([difficulty, plan, seed, ...extra]) {
  if (extra.length || !cohort.some(([d]) => d === +difficulty) || !plans.includes(plan)
    || !Number.isSafeInteger(+seed) || +seed < 0 || +seed > 0xffffffff) {
    throw Error('示例：node docs/development/V8-19A/balance.mjs --trace 1 同花改色 42')
  }
  const actions = []
  const night = playNight(+seed, +difficulty, plan, (s, action, next) => {
    actions.push({
      watch: s.watch, phase: s.phase, score: s.score, target: s.target, silver: s.silver,
      relics: s.relics.map(r => r.name), spells: s.spells.map(r => r.name), hand: s.hand,
      action, proof: action.type === 'hammer' ? next.last : undefined,
    })
  })
  console.log(JSON.stringify({ night, actions }, null, 2))
}

if (!isMainThread) parentPort.postMessage(run(workerData))
else if (process.argv[2] === '--trace') explain(process.argv.slice(3))
else if (process.argv.length === 2 || process.argv.length === 3 && process.argv[2] === '--record') {
  const lanes = await Promise.all(cohort.map(worker))
  const result = verify(lanes)
  if (process.argv[2] === '--record') writeFileSync(report, JSON.stringify(result, null, 2) + '\n')
  deepStrictEqual(result, JSON.parse(readFileSync(report, 'utf8')))
  console.log(JSON.stringify({ ...result.summary, sha256: lanes.map(l => l.sha256) }))
} else throw Error('仅支持无参数校验、--record 更新基线或 --trace 场次 门路 种子')
