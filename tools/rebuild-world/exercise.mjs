import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { digest, publication } from './publication.mjs'

// Only page controls drive progress. All page evaluations below measure what
// was rendered. Independent IDB reads never feed data back to the application.
export async function exercise(page, log, output) {
  const { viewport: { width, height }, hasTouch } = log.settings
  const control = name => page.locator('[data-action="' + name + '"]')
  const field = name => page.locator('[data-value="' + name + '"]').innerText()
  const dialog = page.locator('dialog[open]')
  const root = page.locator('[data-world]')
  const table = page.locator('.wd-transfer')

  async function view() {
    await page.locator('[data-world][data-ready="true"][data-busy="false"]').waitFor()
    if (await root.getAttribute('data-volume') === 'migration') {
      await page.locator('.wd-transfer[data-ready="true"][data-busy="false"]').waitFor()
    }
    const result = await page.evaluate(async () => {
      await document.fonts.ready
      await new Promise(resolve => requestAnimationFrame(resolve))
      const { scrollWidth, scrollHeight } = document.documentElement
      const controls = Array.from(document.querySelectorAll('button,select')).filter(el => el.getClientRects().length)
      const undersized = controls.filter(el => {
        const b = el.getBoundingClientRect()
        return b.width < 44 || b.height < 44
      }).map(el => el.dataset.action)
      const wide = Array.from(document.querySelectorAll('[data-local-scroll]'))
        .some(el => el.scrollWidth > el.clientWidth + 1)
      return {
        volume: document.querySelector('[data-world]').dataset.volume,
        version: document.querySelector('[data-world]').dataset.version,
        focus: document.activeElement?.dataset.action ?? null,
        scrollWidth, scrollHeight, undersized, wide,
        fields: Object.fromEntries(Array.from(document.querySelectorAll('[data-value]'),
          el => [el.dataset.value, el.innerText.trim()])),
      }
    })
    assert.deepEqual([result.scrollWidth, result.scrollHeight], [width, height], '外页不可滚动')
    assert.deepEqual(result.undersized, [], '交互目标小于 44 × 44')
    assert.equal(result.wide, false, '局部横向溢出')
    return result
  }
  let prior = await view()
  async function logStep(action, hit = null) {
    const after = await view()
    log.actions.push({ action, hit, before: prior.fields, after })
    prior = after
    delete log.pending
  }
  async function act(name, option) {
    log.pending = name
    const button = control(name)
    await button.waitFor()
    await button.scrollIntoViewIfNeeded()
    const box = await button.evaluate(el => {
      const { x, y, width, height } = el.getBoundingClientRect()
      const center = document.elementFromPoint(x + width / 2, y + height / 2)
      return { x, y, width, height, hit: el.contains(center) }
    })
    assert(box.hit && box.width >= 44 && box.height >= 44, JSON.stringify([name, box]))
    if (option === 'keyboard') {
      await button.focus()
      await button.press('Enter')
    } else if (option !== undefined) await button.selectOption(option)
    else if (hasTouch) await button.tap()
    else await button.click()
    await logStep(option ? name + ':' + option : name, box)
  }
  async function back(name, button) {
    if (button) await act(button)
    else {
      await page.keyboard.press('Escape')
      await dialog.waitFor({ state: 'hidden' })
      await logStep('Escape')
    }
    assert.equal(await dialog.count(), 0)
    assert.equal(prior.focus, name, '应回到原控件：' + name)
  }
  async function refresh(volume) {
    await page.reload()
    await logStep('reload')
    assert.equal(prior.volume, volume)
  }
  async function checkpoint(label = 'travel') {
    const frame = await publication(page, label)
    const surface = label === 'travel' ? root : table
    assert.equal(await surface.getAttribute('data-pointer'), frame?.pointer ?? '')
    if (label === 'migration') assert.equal(await surface.getAttribute('data-original'), frame?.sha256 ?? '')
    log.publications.push({ step: log.actions.length, label, frame })
    return frame
  }
  async function shot(name) {
    const file = width + 'x' + height + '-' + name + '.png'
    await page.screenshot({ path: join(output, file), animations: 'disabled' })
    log.screenshots.push({ step: log.actions.length, file })
  }
  async function download() {
    const [file] = await Promise.all([page.waitForEvent('download'), act('download')])
    const bytes = await readFile(await file.path())
    const sha = digest(bytes)
    assert(file.suggestedFilename().includes(sha.slice(0, 12)))
    return bytes
  }
  async function upload(buffer) {
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), act('choose')])
    await chooser.setFiles({ name: '合成试卷.json', mimeType: 'application/json', buffer })
    await table.locator('[data-action="cancel"]').waitFor()
    await logStep('upload:' + digest(buffer))
  }

  const seed = await checkpoint()
  assert.equal(seed.at, '仙山')
  assert.equal(await field('duration'), '90 秒')
  assert.equal(await field('mail'), '120 秒')
  assert.equal(await page.locator('.wd-map button').count(), 9)
  await shot('01-atlas')
  await act('place', '荒泉')
  assert.equal(await field('duration'), '45 秒')
  await act('province-雍')
  assert.equal(await field('duration'), '390 秒')
  assert.match(await field('itinerary'), /山径/)
  await shot('02-spring')
  await act('season', '秋')
  assert.equal(await field('duration'), '1290 秒')
  await act('season', '春')
  await act('province-中')
  await act('pace', '4')
  assert.equal(await field('duration'), '22.5 秒')
  await act('pace', '1')
  await act('path', 'keyboard')
  assert.equal(prior.focus, 'close')
  assert.match(await dialog.innerText(), /人行 90 秒，驿传 120 秒/)
  await back('path')
  assert.deepEqual(await checkpoint(), seed)
  await act('depart')
  const enRoute = await checkpoint()
  assert.equal(enRoute.at, null)
  assert.equal(enRoute.trip.arrivalMs, 90000)
  assert.equal(enRoute.letter.arrivalMs, 120000)
  assert.equal(await control('province-雍').isDisabled(), true)
  await refresh('map')
  assert.deepEqual(await checkpoint(), enRoute)
  assert.equal(await root.getAttribute('data-writer'), 'false')
  await act('take')
  await act('arrive')
  const there = await checkpoint()
  assert.equal(there.at, '芦津')
  assert.equal(there.nowMs, 90000)
  assert.match(await field('notice'), /尚差 30 秒/)
  await shot('03-arrival')
  await act('wait')
  assert.equal((await checkpoint()).nowMs, 120000)
  assert.match(await field('notice'), /闻.*已送达/)
  await act('province-扬')
  assert.equal(await field('duration'), '1380 秒')
  assert.match(await field('itinerary'), /候船 780 秒/)
  await act('path')
  await shot('04-ferry')
  await back('path', 'close')
  await act('battle')
  for (const [mode, result, rows] of [
    ['alone', '守军已空', [[480, 0, 6, 30, 6], [420, 0, 6, 0, 0]]],
    ['general', '仍有 4 兵', [[480, 300, 2, 30, 10], [420, 0, 6, 0, 4]]],
  ]) {
    await act(mode)
    assert.equal(await field('remaining'), result)
    const cells = await dialog.locator('.wd-matrix > div:not(:first-child) > *').allInnerTexts()
    assert.deepEqual(cells.map(Number), rows.flat())
    assert.deepEqual((await checkpoint()).trial, { general: mode === 'general', remaining: rows[1][4] })
    await shot(mode === 'alone' ? '05-jade' : '06-general')
  }
  await back('battle')
  await act('tab-book')
  await act('year-42')
  assert.equal(await page.locator('[data-entry=stele]').count(), 0)
  assert.match(await field('entries'), /景和五年二月/)
  assert.doesNotMatch(await field('entries'), /四十二|三舟|玉壶/)
  await shot('07-then')
  await act('year-49')
  const entries = await page.locator('[data-entry]').allInnerTexts()
  assert.equal(entries.length, 2)
  assert.match(entries[0], /景和五年二月[\s\S]*候潮赠清玄/)
  assert.match(entries[1], /景和四十二年六月[\s\S]*退潮后亲读碑阴[\s\S]*景和四十九年八月才获知/)
  await shot('08-chronicle')
  await act('column', '万象')
  assert.deepEqual(await page.locator('.wd-shelf span').allInnerTexts(), Array(6).fill('空'))
  await act('column', '未竟')
  assert.match(await field('entries'), /尚无已知实事/)
  await act('column', '此身生平')
  await act('clues')
  for (const i of [3, 0, 2]) {
    await act('clue-' + i)
    assert.doesNotMatch(await field('hypotheses'), /猜测/)
  }
  await act('clue-1')
  assert.match(await field('hypotheses'), /猜测：有人补过[\s\S]*猜测：此书原有两面/)
  await shot('09-clues')
  await back('clues', 'close')
  const book = await checkpoint()
  assert.deepEqual(book.clues, ['深渊星孔', '水印', '旧观守书', '北崖拓片'])
  assert.equal(book.nowMs, 120000)
  await refresh('book')
  assert.deepEqual(await checkpoint(), book)
  assert.match(await control('clues').innerText(), /4 \/ 4/)

  await act('tab-migration')
  const migration = () => checkpoint('migration')
  assert.equal(await migration(), null)
  await act('case-v21')
  const fingerprint = await table.getAttribute('data-preview')
  assert(fingerprint)
  assert.equal(await field('migrationStatus'), '尚未落笔')
  for (const [name, value] of [['fruit', '7 → 91'], ['source', '5 → 35'], ['tower', '22 → 22'], ['abyss', '145 → 45']]) {
    assert.equal(await field(name), value)
  }
  for (const amount of ['36果', '48果', '14源', '16源']) assert((await field('refunds')).includes('+' + amount))
  await shot('10-preview')
  await act('details', 'keyboard')
  assert.match(await dialog.innerText(), /217 个原键/)
  const originalSha = await dialog.locator('code').innerText()
  assert.match(originalSha, /^[a-f0-9]{64}$/)
  await shot('11-breakdown')
  await back('details')
  await act('cancel')
  assert.equal(await migration(), null)
  assert.equal(await field('migrationStatus'), '尚无存卷')
  await act('case-anomaly')
  assert.match(await field('diagnostic'), /120/)
  assert.equal(await control('confirm').count(), 0)
  await shot('12-quarantine')
  await act('case-broken')
  assert(await field('diagnostic'))
  assert.equal(await control('confirm').count(), 0)
  const broken = await download()
  assert.throws(() => JSON.parse(broken.toString()))
  await shot('13-damaged')
  const unknown = Buffer.from('{"schemaVersion":99,"lastSavedAt":1790000000000}')
  await upload(unknown)
  assert.match(await field('diagnostic'), /版本|99/)
  assert.deepEqual(await download(), unknown)
  assert.equal(await migration(), null)
  await act('case-v20')
  assert.match(await table.locator('h2').innerText(), /V20.*试迁/)
  await act('cancel')
  await act('case-v21')
  assert.equal(await table.getAttribute('data-preview'), fingerprint)
  await act('confirm')
  const first = await migration()
  assert.equal(first.sha256, originalSha)
  assert.equal(first.frames, 2)
  assert.equal(first.versionEntered, 21)
  assert.equal(first.claims, 4)
  assert.deepEqual(first.wallet, [91, 35])
  assert.deepEqual(first.levels, [22, 45])
  assert.equal(await field('migrationStatus'), '已入新卷')
  await shot('14-saved')
  await act('verify')
  assert.match(await field('outcome'), /原件校验通过/)
  const bytes = await download()
  assert.equal(digest(bytes), originalSha)
  assert.equal(bytes.length, first.bytes)
  await refresh('migration')
  assert.deepEqual(await migration(), first)
  assert.equal(await table.getAttribute('data-mode'), 'observer')
  await act('verify')
  assert.deepEqual(await download(), bytes)
  await shot('15-reopened')
  await act('migration-take')
  await upload(bytes)
  assert.equal(await table.getAttribute('data-preview'), fingerprint)
  await act('confirm')
  assert.match(await field('outcome'), /未重复退币/)
  assert.deepEqual(await migration(), first)
  await act('case-v20')
  await act('confirm')
  const second = await migration()
  assert.equal(second.versionEntered, 20)
  assert.equal(second.previous, first.pointer)
  assert.equal(second.frames, first.frames + 1)
  assert.notEqual(second.branch, first.branch)
  await shot('16-v20')
  await act('rollback')
  assert.match(await dialog.innerText(), /将回到 V21/)
  await back('rollback', 'keep')
  assert.deepEqual(await migration(), second)
  await act('rollback')
  await shot('17-rollback')
  await act('rollback-confirm')
  const backAgain = await migration()
  assert.notEqual(backAgain.branch, second.branch)
  assert.notEqual(backAgain.branch, first.branch)
  assert.equal(backAgain.previous, second.pointer)
  assert.equal(backAgain.sha256, first.sha256)
  assert.equal(backAgain.frames, second.frames + 1)
  assert.deepEqual(backAgain.wallet, first.wallet)
  await refresh('migration')
  assert.deepEqual(await migration(), backAgain)
  await act('verify')
  assert.deepEqual(await download(), bytes)
  await shot('18-restored')
  assert.deepEqual(await checkpoint(), book, '迁移试卷不得改写行卷')
}
