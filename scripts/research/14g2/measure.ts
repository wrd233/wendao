import { cpus, arch, platform, release } from 'node:os'
import { performance } from 'node:perf_hooks'
import { write, assert } from './lab'

export function benchmark(method: string, s, t, run) {
  const result = {
    runtime: process.version,
    cpu: cpus()[0].model,
    arch: arch(),
    os: platform() + release(),
    calls: [],
  }
  const { lab } = globalThis
  const baseline = run(s, t)
  assert(Number.isFinite(baseline))
  const groups = { cold: [], hot: [] }
  for (let i = 0; i < 16; i++) {
    lab.clear()
    for (let j = 0; j <= 20; j++) {
      lab.calls = lab.cold = 0
      const start = performance.now()
      const gain = run(s, t)
      const ms = performance.now() - start
      assert.equal(gain, baseline)
      assert(j ? lab.cold === 0 : lab.cold > 0)
      groups[j ? 'hot' : 'cold'].push({ ms, lookups: lab.calls, simulations: lab.cold })
    }
  }
  for (const [label, samples] of Object.entries(groups)) {
    const values = samples.map((v) => v.ms).sort((a, b) => a - b)
    const row = {
      method,
      label,
      count: values.length,
      median: (values[values.length / 2 - 1] + values[values.length / 2]) / 2,
      p95: values[Math.ceil(values.length * 0.95) - 1],
      mean: values.reduce((a, b) => a + b, 0) / values.length,
      lookups: [...new Set(samples.map((v) => v.lookups))],
      simulations: [...new Set(samples.map((v) => v.simulations))],
    }
    console.log(row)
    result.calls.push({ ...row, samples })
  }
  write(method + '-benchmark.json', result)
}
