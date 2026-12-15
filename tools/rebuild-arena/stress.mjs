import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'
import { distribution } from './measure.mjs'

// Optional synthetic stress check. Deliberately not a substitute for verify.mjs:
// there is no UI, no input, and no progression in these samples.
const fixture = await build({
  configFile: false, envFile: false, publicDir: false, logLevel: 'warn',
  build: {
    write: false,
    lib: {
      entry: fileURLToPath(new URL('./overload.ts', import.meta.url)),
      name: 'G18PaintAudit', formats: ['iife'],
    },
  },
})
const [{ output: [bundle] }] = fixture
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright')
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME || undefined })
const rows = []
try {
  for (const [width, height] of [[390, 844], [1280, 800]]) {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: width === 390 ? 2 : 1 })
    try {
      const page = await context.newPage()
      await page.addScriptTag({ content: bundle.code })
      for (const quiet of [false, true]) {
        const { budget, samples, intervals } = await page.evaluate(q => window.G18PaintAudit.stress(q), quiet)
        const particles = quiet ? 0 : width === 390 ? 32 : 96
        assert.deepEqual(budget, { swords: 112, effects: 40, labels: 32, particles })
        rows.push({ width, height, quiet, budget, drawMs: distribution(samples), rafMs: distribution(intervals) })
      }
    } finally { await context.close() }
  }
  console.log(JSON.stringify({ synthetic: true, browser: browser.version(), rows, ok: true }, null, 2))
} finally { await browser.close() }
