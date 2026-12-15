// No UI state injection. The test driver only reads DOM and committed IndexedDB
// frames. All changes use normal player controls in a private browser context.
import assert from 'node:assert/strict'
import { join } from 'node:path'

const database = 'wendao.rebuild.g05:world:g14-lujin-study-v1'
const ready = '.g14-box[data-pointer][aria-busy="false"]'
const shell = '.g14-box[data-pointer]'
const qa = name => '[data-qa="' + name + '"]'
const button = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' })

async function stored(page) {
  return page.evaluate(async name => {
    const get = request => new Promise((ok, fail) => {
      request.onsuccess = () => ok(request.result)
      request.onerror = () => fail(request.error)
    })
    const db = await get(indexedDB.open(name))
    try {
      const tx = db.transaction(['meta', 'debits', 'records', 'indexes'], 'readonly')
      const head = await get(tx.objectStore('meta').get('head'))
      const [d, r, i] = await Promise.all(['debits', 'records', 'indexes'].map(k => get(tx.objectStore(k).get(head.pointer))))
      const { fund, selected, encounters, requests, friend, decision, lineage } = d.domain
      const records = r.receipts.filter(x => x.command.operation.startsWith('op:g14:'))
      const last = records.at(-1)
      return {
        pointer: head.pointer, branch: head.branch, checksum: head.checksum,
        sameHead: head.checksum === i.checksum && head.pointer === i.pointer,
        revision: r.version.value, selected, encounters, requests, speaker: friend.speaker,
        decision: decision?.choice, master: lineage.master, year: lineage.year, events: lineage.history,
        spent: fund.spent, orders: fund.orders.length, claims: Object.keys(d.claims),
        amounts: d.assets.map(a => a.quantity.value).sort(), sourceCount: Object.keys(d.sources).length,
        accepted: records.filter(r => r.result.status === 'accepted').length,
        rejected: records.filter(r => r.result.status === 'rejected').length,
        paid: records.filter(r => r.command.input.action === '议款:founder' && r.result.status === 'accepted').length,
        latest: last && { action: last.command.input.action, status: last.result.status,
          reason: last.result.reason, facts: last.result.facts.length, changes: last.result.changes.length },
      }
    } finally { db.close() }
  }, database)
}

async function protect(context, item, origin) {
  context.on('page', page => {
    page.on('pageerror', error => item.errors.push('page: ' + error))
    page.on('console', m => { if (['warning', 'error'].includes(m.type())) item.errors.push(m.type() + ': ' + m.text()) })
    page.on('requestfailed', r => item.errors.push('request failed: ' + r.url() + ' ' + r.failure()?.errorText))
    page.on('response', r => { if (!r.ok()) item.errors.push('HTTP ' + r.status() + ': ' + r.url()) })
  })
  await context.route('**/*', route => {
    if (new URL(route.request().url()).origin === origin) return route.continue()
    item.errors.push('outside origin: ' + route.request().url())
    return route.abort()
  })
  await context.exposeBinding('reportG14Access', (_, value) => { item.storage.push(value) })
  await context.addInitScript(({ name, origin }) => {
    if (location.origin !== origin) return
    // Separate synthetic sentinel per tab. A storage access itself is a failure.
    const key = 'g14-legacy-probe'
    const isolated = window.localStorage
    if (!isolated.getItem(key)) isolated.setItem(key, 'unchanged')
    Object.defineProperty(window, 'checkG14Probe', { value: () => isolated.getItem(key) })
    for (const prop of ['localStorage', 'sessionStorage']) {
      Object.defineProperty(window, prop, { get() {
        void window.reportG14Access(prop)
        throw Error('unexpected ' + prop)
      } })
    }
    const native = IDBFactory.prototype.open
    IDBFactory.prototype.open = function (db, ...rest) {
      void window.reportG14Access(db)
      if (db !== name) throw Error('unexpected database')
      return native.call(this, db, ...rest)
    }
    for (const method of ['databases', 'deleteDatabase']) IDBFactory.prototype[method] = () => {
      void window.reportG14Access(method)
      throw Error('unexpected ' + method)
    }
  }, { name: database, origin })
}

async function geometry(page) {
  return page.evaluate(() => {
    const scope = document.querySelector('dialog[open]') ?? document.querySelector('.g14-box')
    const controls = [...scope.querySelectorAll('button')].filter(el => el.getClientRects().length)
    const small = [], masked = [], outside = []
    const key = b => b.getAttribute('aria-label') || b.innerText
    for (const b of controls) {
      const box = b.getBoundingClientRect()
      if (box.width < 43.99 || box.height < 43.99) small.push(key(b))
      if (box.x < -.5 || box.right > innerWidth + .5) outside.push(key(b))
      const x = box.x + box.width / 2, y = box.y + box.height / 2
      const local = b.closest('[data-local-scroll]')?.getBoundingClientRect()
      if (local && (y < local.top || y > local.bottom)) continue
      if (!b.contains(document.elementFromPoint(x, y))) masked.push(key(b))
    }
    const overflow = [...document.querySelectorAll('[data-local-scroll]')].map(x => x.scrollWidth - x.clientWidth)
    const d = document.documentElement
    return { small, masked, outside, overflow, outer: [d.scrollWidth - innerWidth, d.scrollHeight - innerHeight],
      focus: document.activeElement.getAttribute('aria-label') || document.activeElement.tagName, controls: controls.length }
  })
}

export async function verifyContext({ browser, url, evidence, item }) {
  const { width, height } = item.viewport
  const mobile = width < 600
  const context = await browser.newContext({
    viewport: item.viewport, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 1,
    reducedMotion: mobile ? 'reduce' : 'no-preference', locale: 'zh-CN', serviceWorkers: 'block',
  })
  context.setDefaultTimeout(7000)
  await protect(context, item, new URL(url).origin)
  const page = await context.newPage()
  const prefix = width + 'x' + height + '-'
  const settle = async (target = page) => target.locator(ready).waitFor()
  const text = async (name, pattern) => {
    const content = await page.locator(qa(name)).innerText()
    assert.match(content, pattern, name + ': ' + content)
  }
  const state = target => target.locator(shell).evaluate(box => ({
    pointer: box.dataset.pointer, role: box.dataset.role, version: box.dataset.revision,
    tab: location.hash || '#dao', detail: box.querySelector('dialog[open] h2')?.innerText ?? null,
  }))
  const checkpoint = async (label, target = page) => {
    await settle(target)
    const record = await stored(target)
    const view = await state(target)
    assert.equal(record.pointer, view.pointer, label)
    assert.equal(record.revision, view.version, label)
    assert.equal(record.branch, 'main')
    assert(record.sameHead)
    assert.equal(await target.evaluate(() => window.checkG14Probe()), 'unchanged')
    item.marks.push({ label, record })
    return record
  }
  const shot = async (label, target = page) => {
    await settle(target)
    const file = prefix + label + '.png'
    await target.screenshot({ path: join(evidence, file), animations: 'disabled' })
    const info = await geometry(target)
    item.screens.push({ file, ...info })
    assert.deepEqual(info.outer, [0, 0], file)
    assert(info.overflow.every(n => n === 0), file)
    assert.deepEqual([...info.small, ...info.masked, ...info.outside], [], file)
    assert(info.controls > 0)
    assert.doesNotMatch(await target.locator('body').innerText(), /好感|评分|分数|undefined|NaN|\[object Object\]/)
  }
  const act = async (name, operation = 'read', target = page) => {
    await settle(target)
    const before = await state(target)
    const b = button(target, name)
    await b.scrollIntoViewIfNeeded()
    const hit = await b.evaluate(el => {
      const a = el.getBoundingClientRect()
      return { width: a.width, height: a.height, center: el.contains(document.elementFromPoint(a.x + a.width / 2,
        a.y + a.height / 2)), disabled: el.getAttribute('aria-disabled') }
    })
    assert(hit.center && hit.width >= 43.99 && hit.height >= 43.99, String(name) + ': ' + JSON.stringify(hit))
    assert.notEqual(hit.disabled, 'true')
    if (operation === 'key') { await b.focus(); await target.keyboard.press('Enter') }
    else if (mobile) await b.tap()
    else await b.click()
    if (['save', 'deny'].includes(operation)) {
      await target.waitForFunction(([selector, pointer]) => {
        const el = document.querySelector(selector)
        return !!el && el.dataset.pointer !== pointer
      }, [ready, before.pointer])
    } else if (operation === 'take') await target.locator(ready + '[data-role="writer"]').waitFor()
    else if (operation === 'fenced') await target.locator(ready + '[data-role="observer"]').waitFor()
    await settle(target)
    const after = await state(target)
    item.actions.push({ name: String(name), operation, hit, before, after })
    assert.equal(+after.version, +before.version + Number(operation === 'save'), String(name))
    if (!['save', 'deny'].includes(operation)) assert.equal(after.pointer, before.pointer)
  }
  const modal = page.getByRole('dialog')
  const close = async () => { await act('合卷'); await modal.waitFor({ state: 'hidden' }) }
  const refresh = async label => {
    const before = await checkpoint('before-' + label)
    await page.reload()
    await settle()
    assert.deepEqual(await checkpoint('after-' + label), before)
    if ((await state(page)).role === 'observer') await act('接管续写', 'take')
    assert.equal((await state(page)).role, 'writer')
  }

  try {
    await page.goto(url)
    await settle()
    assert.deepEqual(await page.evaluate(() => [innerWidth, innerHeight, matchMedia('(prefers-reduced-motion: reduce)').matches]),
      [width, height, mobile])
    assert.equal((await state(page)).role, 'writer')
    assert.equal(await page.getByRole('group', { name: '七道权柄试配' }).getByRole('button').count(), 7)
    await text('budget', /2\s*\/\s*5/)
    await shot('01-dao')
    await act('阵道权柄', 'save')
    await text('budget', /4\s*\/\s*5/)
    await text('pair', /身侧接住回锋/)
    await act('星道权柄', 'deny')
    assert.match(await page.getByRole('alert').innerText(), /至多承 5，此配需 6/)
    assert.equal(await button(page, '星道权柄').getAttribute('aria-pressed'), 'false')
    const denied = await checkpoint('overload')
    assert.deepEqual(denied.selected, ['剑', '阵'])
    assert.equal(denied.latest.status, 'rejected')
    assert.equal(denied.latest.facts + denied.latest.changes, 0)
    await shot('02-overload')
    await act('阵道权柄', 'save')
    await act('星道权柄', 'save')
    await text('pair', /误判失先手/)
    await refresh('dao')
    await text('budget', /4\s*\/\s*5/)
    await act(/翻看《回潮》作品树/, 'key')
    assert(await button(page, '合卷').evaluate(b => b === document.activeElement))
    await text('work', /回锋先护左舷/)
    await act('甲一 · 听潮')
    await text('work', /大雨掩住潮声/)
    await act('甲二 · 三舟')
    await text('work', /原作 沈砚.*改作 清玄/)
    await text('work', /断缆失接/)
    await shot('03-works')
    await page.keyboard.press('Escape')
    await modal.waitFor({ state: 'hidden' })
    assert(await button(page, /翻看《回潮》作品树/).evaluate(b => b === document.activeElement))

    await act(/清玄与故人/)
    await act('南阵当值', 'save')
    await text('decision', /仍守南阵/)
    await act('有人落水', 'save')
    await text('decision', /顾不上师命/)
    await text('decision', /若无师命：离阵救人 · 原约未守/)
    await shot('04-rescue')
    await act('替手到场', 'save')
    await text('decision', /先交印/)
    await text('decision', /原约未破/)
    await shot('05-handover')
    await act(/去旧渡看故人/)
    for (const signal of ['亮出候潮', '亮出候潮', '回锋先护左舷']) {
      await act(signal, 'save')
      await text('recognition', /还没有开口/)
    }
    const waiting = await checkpoint('public-only')
    assert.deepEqual(waiting.encounters, ['sword', 'stroke'])
    assert.equal(waiting.speaker, null)
    await shot('06-public')
    await act('补好舟底暗槽', 'save')
    await text('recognition', /清玄先开口/)
    await shot('07-private')
    await close()
    await refresh('friend')
    await text('decision', /先交印/)
    await act(/去旧渡看故人/)
    await text('recognition', /清玄先开口/)
    await page.mouse.click(3, 3)
    await modal.waitFor({ state: 'hidden' })

    await act(/宗门议事与兴衰/)
    await text('balance', /1000 石.*16 人/)
    await act('公议请款', 'save')
    assert.match(await button(page, '公议请款').innerText(), /保 500 石/)
    await text('balance', /1000 石.*16 人/)
    await act('自治请款', 'save')
    assert.match(await button(page, '自治请款').innerText(), /400 石/)
    await text('balance', /1000 石.*16 人/)
    assert.equal((await checkpoint('two-denials')).spent, 0)
    await shot('08-hearings')
    await act('奉祖请款', 'save')
    await text('balance', /200 石.*3 人/)
    assert.equal(await button(page, '奉祖请款').getAttribute('aria-disabled'), 'true')
    const paid = await checkpoint('founder')
    assert.deepEqual([paid.spent, paid.paid, paid.orders, paid.claims.length], [800, 1, 1, 1])
    assert.deepEqual(paid.amounts, ['200', '800'])
    assert.deepEqual(Object.values(paid.requests).map(x => x.approved).sort(), [false, false, true])
    assert(paid.latest.changes > 0 && paid.latest.facts > 1)
    await shot('09-funded')
    await act('四堂工约')
    assert.match(await modal.innerText(), /采 6 矿/)
    assert.match(await modal.innerText(), /私得 3 件、公得 7 件/)
    await shot('10-halls')
    await close()
    await act(/翻阅十年兴衰/)
    await act('交印给李掌门', 'save')
    await act('再看十年', 'save')
    await text('years', /撤下无人维护的古渡/)
    await act('再看十年', 'save')
    await text('years', /恢复古渡/)
    assert.match(await modal.innerText(), /还不能复掌/)
    await shot('11-before-return')
    await act('议事过半公开承认，复掌', 'save')
    await text('years', /沈砚复掌东峰/)
    await shot('12-return')
    await close()
    await refresh('council')
    await text('balance', /200 石.*3 人/)
    await act(/翻阅十年兴衰/)
    await text('years', /沈砚复掌东峰/)
    await close()

    const other = await context.newPage()
    await other.goto(url + '#council')
    await settle(other)
    assert.equal((await state(other)).role, 'observer')
    assert.equal(await button(other, '奉祖请款').getAttribute('aria-disabled'), 'true')
    const final = await checkpoint('before-takeover', other)
    assert.deepEqual([final.accepted, final.rejected, final.paid, final.year, final.master], [17, 1, 1, 20, '沈砚'])
    await act('接管续写', 'take', other)
    await act(/七道与作品树/)
    await act('剑道权柄', 'fenced')
    assert.match(await page.getByRole('alert').innerText(), /另一页已执笔/)
    assert.deepEqual(await checkpoint('old-page-fenced'), final)
    await shot('13-observer')
    await act('重读')
    assert.deepEqual(await checkpoint('surviving-page', other), final)
    await other.close()
    assert(item.storage.length > 0 && item.storage.every(key => key === database))
    assert.deepEqual(item.errors, [])
  } catch (error) {
    await page.screenshot({ path: join(evidence, prefix + 'failure.png') }).catch(() => undefined)
    console.error('G14 verification failed', width, 'last step', item.actions.at(-1), item.errors,
      await page.locator('body').innerText({ timeout: 600 }).catch(() => ''))
    throw error
  } finally { await context.close() }
}
