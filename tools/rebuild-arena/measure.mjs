import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const round = value => Math.round(value * 1000) / 1000
export function distribution(values) {
  assert(values.length >= 30 && values.every(n => Number.isFinite(n) && n >= 0), '有效帧样本不足')
  const ordered = [...values].sort((a, b) => a - b)
  const at = p => round(ordered[Math.ceil(ordered.length * p) - 1])
  return {
    samples: values.length, p50: at(.5), p95: at(.95), p99: at(.99), max: at(1),
    over16_7: values.filter(n => round(n) > 16.7).length,
  }
}

export function checkPeak(peak, narrow, quiet = false) {
  const cap = { swords: 112, effects: 40, labels: 32, particles: quiet ? 0 : narrow ? 32 : 96 }
  for (const [key, limit] of Object.entries(cap)) {
    assert(Number.isSafeInteger(peak[key]) && peak[key] >= 0 && peak[key] <= limit,
      key + ' 绘图预算超限或无记录：' + peak[key] + '/' + limit)
  }
}

// No video, screenshots, synthetic clock, DOM writes, or frame-by-frame IPC
// during this window. Sample a separate, unthrottled rAF chain as a control.
// drawMs = JS + Canvas submission time, NOT compositor or panel latency.
export async function measure(page, log, out) {
  const { width } = log.settings.viewport
  const raw = await page.evaluate(() => new Promise(resolve => {
    const root = document.querySelector('[data-arena]')
    let start, begin
    const raf = []
    const sample = now => {
      if (!start) {
        start = root.telemetry()
        begin = performance.now()
      }
      raf.push(now)
      if (now - raf[0] < 8000) return requestAnimationFrame(sample)
      const wallMs = performance.now() - begin
      const end = root.telemetry()
      resolve({
        startTick: start.tick, endTick: end.tick, startState: start.state, endState: end.state,
        wallMs, frames: end.frameCount - start.frameCount, peak: end.peak, dpr: end.dpr,
        drawMs: end.drawMs.slice(start.drawMs.length), intervalMs: end.intervalMs.slice(start.intervalMs.length),
        rafMs: raf.slice(1).map((t, i) => t - raf[i]),
      })
    }
    requestAnimationFrame(sample)
  }))
  const file = width + '-frames.json'
  await writeFile(join(out, file), JSON.stringify(raw) + '\n', { flag: 'wx' })
  assert.equal(raw.startState, 'playing')
  assert.equal(raw.endState, 'playing')
  assert.equal(raw.frames, raw.drawMs.length)
  assert.equal(raw.intervalMs.length, raw.drawMs.length)
  const hz = round((raw.endTick - raw.startTick) * 1000 / raw.wallMs)
  const cpu = distribution(raw.drawMs)
  const cadence = distribution(raw.intervalMs)
  const raf = distribution(raw.rafMs)
  log.benchmark = {
    file, scene: '1000 周天乙 · 神识 · 1× · 无录屏', dpr: raw.dpr,
    elapsedMs: round(raw.wallMs), ticks: raw.endTick - raw.startTick, hz,
    submittedFps: round(raw.frames * 1000 / raw.wallMs),
    drawMs: cpu, drawIntervalMs: cadence, browserRafMs: raf, peak: raw.peak,
  }
  checkPeak(raw.peak, width === 390)
  assert(raw.peak.effects > 0 && raw.peak.labels > 0, '未观察到可计量的战场效果')
  assert(Math.abs(hz - 120) < 4, '实时逻辑偏离 120 Hz：' + hz)
  assert(cpu.p95 <= (width === 390 ? 33.3 : 16.7), 'Canvas 提交 P95 超过对应 Y2 预算')
}
