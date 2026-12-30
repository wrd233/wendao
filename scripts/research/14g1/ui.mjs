import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
const [folder, mode = 'paid', width = '390', current = 'priceA'] = process.argv.slice(2)
const which = mode === 'gate' ? 'D7' : '120m'
const browser = await chromium.launch({ headless: true })
const ctx = await browser.newContext({
  viewport: { width: Number(width), height: Number(width) === 390 ? 844 : 800 },
  reducedMotion: 'reduce',
})
const page = await ctx.newPage()
const file = folder + (which === 'D7' ? '/' + current : '/shortV') + '/regular-13-normal-' + which + '.save'
const sample = JSON.parse(readFileSync(file, 'utf8'))
const key = 'wendao_changsheng_save_v1'
const errs = []
page.on('pageerror', (e) => errs.push(e.message))
page.on('console', (msg) => {
  if (msg.type() === 'error') errs.push(msg.text().slice(0, 120))
})
page.setDefaultTimeout(5500)
const text = async () => console.log((await page.locator('body').innerText()).replaceAll('\n', ' ').slice(-200))
const shot = async (name) => {
  await page.waitForTimeout(280)
  await page.screenshot({ path: folder + '/' + name + '-' + width + '.png' })
  await text()
}
await page.addInitScript(
  ({ sample, key, mode }) => {
    if (!localStorage.getItem(key)) {
      sample.lastSavedAt = Date.now() - (mode === 'wake' ? 8 * 3600000 : 0)
      localStorage.setItem(key, JSON.stringify(sample))
    }
  },
  { sample, key, mode },
)
try {
  await page.goto('http://127.0.0.1:5841/', { waitUntil: 'networkidle' })
  await page.waitForTimeout(500)
  const buttons = async () =>
    console.log(
      (
        await page
          .getByRole('button')
          .evaluateAll((xs) => xs.map((x) => x.getAttribute('aria-label') || x.innerText))
      )
        .join(' ')
        .slice(-130),
    )
  const hit = async (re) => page.getByRole('button', { name: re }).first().click()
  const esc = async () => {
    await page.keyboard.press('Escape')
    await page.waitForTimeout(220)
  }
  if (mode === 'paid') {
    await hit(/^器阵$/)
    await hit(/淬锋试算/)
    await page.locator('[data-investment]').waitFor()
    await shot('quote')
    await hit(/^78 级$/)
    await shot('deep')
    await hit(/^70 级$/)
    await esc()
    console.log('focus', await page.evaluate(() => document.activeElement.textContent))
    await hit(/淬锋试算/)
    await hit(/升至 70 级/)
    console.log(
      'receipt',
      await page
        .locator('[data-investment]')
        .innerText()
        .then((x) => x.slice(0, 112)),
    )
    await esc()
    await page.waitForTimeout(550)
    await page.reload({ waitUntil: 'networkidle' })
    await hit(/^器阵$/)
    await page.getByText('+70', { exact: true }).first().waitFor()
  } else if (mode === 'defeat') {
    await hit(/无缝连闯/)
    await page.locator('[data-v9="chain-report"]').waitFor({ timeout: 150000 })
    await shot('defeat')
    await hit(/淬锋试算/)
    await shot('defeat-detail')
    await esc()
    await hit(/留神识冲关|可以破境|冲开|升星破限/)
    await page.waitForTimeout(500)
  } else if (mode === 'wake') {
    await page.getByRole('button', { name: '前往冲关' }).waitFor()
    await shot('home')
    await hit(/^前往冲关$/)
    await page.waitForTimeout(600)
    await page.getByText('破境总览', { exact: false }).first().waitFor()
    await shot('ready')
    await page.reload({ waitUntil: 'networkidle' })
    if (await page.locator('[data-homecoming]').count()) throw Error('duplicate return')
  } else if (mode === 'gate') {
    await hit(/^仙山$/)
    await page.waitForTimeout(300)
    await page
      .getByRole('button', { name: /轮回天门/ })
      .first()
      .press('Enter')
    await page.waitForTimeout(480)
    await page.locator('summary').filter({ hasText: '轮回前后' }).press('Enter')
    await page
      .getByText(/换齐需/)
      .first()
      .scrollIntoViewIfNeeded()
  } else throw Error('paid|gate|wake|defeat')
  await shot(mode)
  await buttons()
} finally {
  console.log('errs', errs)
  await browser.close()
  if (errs.length) throw Error(errs.join('/'))
}
