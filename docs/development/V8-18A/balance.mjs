// Node 24. Read-only. --trace 1 血契豪赌 41 prints every input for one night.
// The independent lanes use no timestamps, shared world, persistent data or unlocked relics.
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { isMainThread, parentPort, workerData, Worker } from 'node:worker_threads'
import { checkCatalogue, cohort, sample } from '../../../src/engine/marketDao/audit.ts'
import { playNight } from '../../../src/engine/marketDao/balance.ts'
import { appraise } from '../../../src/engine/marketDao/score.ts'

function lane([difficulty, count]) {
  const h = createHash('sha256')
  const summary = sample(difficulty, count, night => h.update(JSON.stringify(night) + '\n'))
  return { ...summary, sha256: h.digest('hex') }
}

function worker(args) {
  return new Promise((resolve, reject) => {
    let result
    const thread = new Worker(new URL(import.meta.url), { workerData: args })
    thread.once('message', r => { result = r })
    thread.once('error', reject)
    thread.once('exit', code => code === 0 && result ? resolve(result) : reject(Error('未收到整局结果：' + code)))
  })
}

function difference(a, b, path = '$') {
  if (Object.is(a, b)) return
  if (a && b && typeof a === 'object' && typeof b === 'object' && Array.isArray(a) === Array.isArray(b)) {
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const mismatch = difference(a[key], b[key], path + (Array.isArray(a) ? '[' + key + ']' : '.' + key))
      if (mismatch) return mismatch
    }
    return
  }
  return path + ' 预期 ' + JSON.stringify(a) + '，实得 ' + JSON.stringify(b)
}

async function verify() {
  const expected = JSON.parse(readFileSync(new URL('./balance.json', import.meta.url), 'utf8'))
  const catalogue = checkCatalogue()
  const lanes = await Promise.all(cohort.map(worker))
  const actual = { catalogue, lanes }
  const mismatch = difference(expected, actual)
  if (mismatch) throw Error(mismatch)
  const forged = structuredClone(expected)
  forged.lanes[0].stats[0].wins++
  const hit = difference(forged, actual)
  if (!hit?.startsWith('$.lanes[0].stats[0].wins ')) throw Error('胜局篡改未命中')
  console.log(JSON.stringify({ ...actual, tamperRejected: hit }))
}

function explain([tier, plan, seed]) {
  const { lanes } = JSON.parse(readFileSync(new URL('./balance.json', import.meta.url), 'utf8'))
  const line = lanes.find(l => l.difficulty === Number(tier))
  if (!line || !line.stats.some(r => r.plan === plan) || !Number.isSafeInteger(+seed) || +seed < 1 || +seed > line.lastSeed) {
    throw Error('示例：node docs/development/V8-18A/balance.mjs --trace 1 血契豪赌 41')
  }
  const actions = []
  const night = playNight(+seed, +tier, plan, (s, action) => {
    const score = action.type === 'hammer' ? appraise(s, action.ids) : undefined
    actions.push({ watch: s.watch, silver: s.silver, score: s.score, target: s.target, action, scoreProof: score })
  })
  console.log(JSON.stringify({ night, actions }, null, 2))
}

if (!isMainThread) parentPort.postMessage(lane(workerData))
else if (process.argv[2] === '--trace') explain(process.argv.slice(3))
else if (process.argv.length === 2) await verify()
else throw Error('参数只支持 --trace 场次 门路 种子')
