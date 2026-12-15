import assert from 'node:assert/strict'
import { join } from 'node:path'
import { publication } from './publication.mjs'

const forms = ['御剑', '斩岳', '引雷', '千蛊', '星轨']
const moves = [['照水', '迟归'], ['分潮', '听山'], ['响雷', '留云'], ['行雾', '抱丹'], ['绕身', '合曜']]

export async function exercise(page, out, log) {
  const { width, height } = log.viewport
  const phone = width === 390
  const root = page.locator('[data-tower]')
  const dialog = page.getByRole('dialog')
  const control = id => page.locator('[data-action="' + id + '"]')
  const snapshot = () => root.evaluate(el => ({ ...el.dataset }))

  async function expect(expected = {}) {
    await page.waitForFunction(values => {
      const el = document.querySelector('[data-tower]')
      return el && Object.entries(values).every(([key, value]) => el.dataset[key] === String(value))
    }, { ready: true, busy: false, ...expected })
    return snapshot()
  }

  async function act(id, expected = {}, commit = false, key = false) {
    const target = control(id)
    const before = await snapshot()
    const step = { id, from: before.version, kind: key ? 'keyboard' : phone ? 'tap' : 'click' }
    log.actions.push(step)
    await target.waitFor({ state: 'visible' })
    await target.scrollIntoViewIfNeeded()
    await page.waitForFunction(name => {
      const el = document.querySelector('[data-action="' + name + '"]')
      if (!el || el.matches(':disabled')) return false
      const { x, y, width, height } = el.getBoundingClientRect()
      return el.contains(document.elementFromPoint(x + width / 2, y + height / 2))
    }, id)
    step.rect = await target.boundingBox()
    assert(step.rect && step.rect.width >= 44 && step.rect.height >= 44,
      id + ' 目标不足 44×44：' + JSON.stringify(step.rect))
    if (key) await target.press('Enter')
    else if (phone) await target.tap()
    else await target.click()
    const version = commit ? String(BigInt(before.version) + 1n) : before.version
    const after = await expect({ ...expected, version })
    step.to = after.version
    step.tab = after.tab
    return after
  }
  const send = (id, expected) => act(id, expected, true)

  async function shot(label) {
    await page.evaluate(() => document.fonts.ready.then(() => true))
    const frame = await page.evaluate(() => {
      const doc = document.documentElement
      return {
        size: [innerWidth, innerHeight], outside: [doc.scrollWidth - innerWidth, doc.scrollHeight - innerHeight, scrollX, scrollY],
        focus: document.activeElement?.dataset?.action ?? null,
        overflow: [...document.querySelectorAll('button')].filter(b => b.getClientRects().length &&
          (b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1)).map(b => b.dataset.action),
      }
    })
    assert.deepEqual(frame.size, [width, height])
    assert.deepEqual(frame.outside, [0, 0, 0, 0], label + ' 外层溢出')
    assert.deepEqual(frame.overflow, [], label + ' 控件内容溢出')
    const file = width + 'x' + height + '-' + label + '.png'
    await page.screenshot({ path: join(out, file), animations: 'disabled' })
    log.screens.push({ file, ...frame, state: await snapshot() })
  }

  async function check(label) {
    const current = await expect()
    const saved = await publication(page)
    assert.equal(current.version, saved.version)
    assert.equal(current.cleared, String(saved.cleared))
    assert.equal(current.credit, String(saved.credit))
    assert.equal(current.scales, String(saved.collected.镇妖产路.旧鳞 ?? 0))
    assert.equal(current.marrow, String(saved.collected.镇妖产路.寒髓 ?? 0))
    assert.equal(current.lotus, String(saved.collected.浅岸独采.寒莲 ?? 0))
    log.publications.push({ label, ...saved })
    return saved
  }

  async function reload(label, expected) {
    const before = await check(label + '-before')
    await page.reload()
    await expect({ ...expected, readonly: true })
    assert.deepEqual(await check(label + '-after'), before, label + ' 刷新不得改写历史')
    await act('takeover', { readonly: false })
    assert.deepEqual(await check(label + '-writer'), before, label + ' 接管写权不能重领')
  }

  async function challengeWriter() {
    const original = await check('writer-original')
    const peer = await page.context().newPage()
    peer.setDefaultTimeout(15000)
    try {
      await peer.goto(page.url())
      const marker = peer.locator('[data-tower][data-ready="true"]')
      await marker.waitFor({ state: 'visible' })
      assert.equal(await marker.getAttribute('data-readonly'), 'true')
      const button = peer.locator('[data-action="takeover"]')
      const rect = await button.boundingBox()
      assert(rect && rect.width >= 44 && rect.height >= 44)
      if (phone) await button.tap()
      else await button.click()
      log.actions.push({ id: 'takeover', tab: 'peer', kind: phone ? 'tap' : 'click', rect })
      await peer.locator('[data-tower][data-readonly="false"][data-busy="false"]').waitFor()
      await page.bringToFront()
      await act('advance-300', { readonly: true })
      assert.deepEqual(await check('writer-rejected'), original, '失权页面不应再推进一轮')
    } finally { await peer.close() }
    await act('takeover', { readonly: false })
    assert.deepEqual(await check('writer-recovered'), original)
  }

  async function close(opener, esc = false) {
    assert(await dialog.evaluate(el => el.contains(document.activeElement)), '详情层未取得焦点')
    if (esc) await page.keyboard.press('Escape')
    else await act('close')
    await dialog.waitFor({ state: 'hidden' })
    await page.waitForFunction(id => document.activeElement?.dataset.action === id, opener)
    log.focus.push({ opener, via: esc ? 'Escape' : 'close' })
  }

  // Actual taps/clicks only. A projection change is not proof of a publication.
  await expect({ readonly: false, tab: 'kit', form: '御剑', style: '甲', cleared: 0, box: 0 })
  const initial = await check('seed')
  await shot('01-kit')
  for (const [i, form] of forms.entries()) {
    await act('form-' + i, { choice: form })
    for (const [j, pose] of ['甲', '乙'].entries()) {
      await act(j ? 'style-b' : 'style-a', { choice: form, pose })
      await act('trial')
      await dialog.waitFor({ state: 'visible' })
      const text = await dialog.innerText()
      assert.match(text, /试影/)
      assert.match(text, /零耗丹，不发首赏/)
      assert(text.includes(moves[i][j]), '试影应可辨认预选招式：' + moves[i][j])
      log.shadows.push({ form, pose, text })
      if (form === '星轨' && pose === '乙') await shot('02-trial')
      await close('trial')
    }
  }
  await act('form-0', { choice: '御剑' })
  await act('style-b', { pose: '乙' })
  await act('axes', {}, false, true)
  await dialog.waitFor({ state: 'visible' })
  const details = await dialog.innerText()
  for (const label of ['形', '出手频率与关键命中时刻', '数量与触达', '对首领常伤', '群敌首破', '破定', '神通',
    '生命与护层', '回气', '回识', '成丹与田', '扫荡材', '触发与套']) assert(details.includes(label), label)
  await shot('03-compare')
  await close('axes', true)
  assert.deepEqual(await check('shadows'), initial, '试换与十式演练不能写档或增减实物')
  await send('equip', { form: '御剑', style: '乙' })
  await act('tab-frontier', { tab: 'frontier' })
  const beforePills = await check('equipped')
  await act('pills')
  await act('pill-rich')
  await act('pill-dew')
  await shot('03b-prepared')
  await act('prep')
  await dialog.waitFor({ state: 'hidden' })
  assert.deepEqual(await check('prepared'), beforePills, '预选不锁真丹')
  await send('enter', { cleared: 1 })
  const first = await check('first-battle')
  assert.equal(beforePills.pills['batch:G12-rich'], 1)
  assert.equal(first.pills['batch:G12-rich'] ?? 0, 0)
  assert.equal(first.pills['batch:G12-dew'], 1)
  assert.equal(first.pills['batch:G12-blood'], 2)
  await send('push', { cleared: 4, status: 'gate', credit: 0 })
  assert.match(await root.innerText(), /玄鳞妖蟒/)
  await send('wait', { credit: 480, cleared: 4 })
  await shot('04-gate-5')
  await reload('gate', { tab: 'frontier', cleared: 4, status: 'gate', credit: 480, style: '乙' })
  await send('enter', { cleared: 5, credit: 480 })
  await send('push', { cleared: 49, status: 'gate', credit: 0 })
  assert.match(await root.innerText(), /玄冥妖尊/)
  await shot('05-gate-50')
  await send('wait', { credit: 480, cleared: 49 })
  await send('enter', { cleared: 50, status: 'complete', credit: 480 })
  const topped = await check('first-clear')
  assert.deepEqual([topped.collected.塔内首破.旧鳞, topped.collected.塔内首破.寒髓, topped.collected.塔内首破.寻宝令], [1, 3, 10])
  assert(topped.battleTicks > 0)
  await shot('06-complete')

  await act('tab-route', { tab: 'route' })
  await send('route-green')
  await send('advance-300', { scales: 1, marrow: 0 })
  await send('route-cold')
  await send('advance-600', { scales: 1, marrow: 2 })
  const guarded = await check('two-routes')
  assert.deepEqual(guarded.collected.镇妖产路, { 旧鳞: 1, 寒髓: 2 })
  await shot('07-routes')
  await send('route-split')
  await send('advance-600', { scales: 2, marrow: 3 })
  await reload('split', { tab: 'route', scales: 2, marrow: 3, cleared: 50 })
  await shot('08-split')
  await challengeWriter()

  // Growing the box changes the fingerprint. Renew proof with real fights;
  // these may not inflate the original first-clear ledger.
  await act('tab-kit', { tab: 'kit' })
  await act('box')
  await dialog.waitFor({ state: 'visible' })
  await send('upgrade', { box: 1 })
  await shot('09-box')
  await close('box')
  await act('tab-route', { tab: 'route' })
  await send('prove-green')
  await send('prove-cold')
  const renewed = await check('renew')
  assert(renewed.battleTicks > topped.battleTicks)
  assert.deepEqual(renewed.collected.塔内首破, topped.collected.塔内首破)
  assert.deepEqual(renewed.claims, topped.claims)

  await act('tab-explore', { tab: 'explore' })
  await send('stele-copy', { observations: 0, learned: false })
  await send('stele-recut', { observations: 0, learned: false })
  await send('water', { observations: 1, learned: false })
  await reload('first-change', { tab: 'explore', observations: 1, learned: false })
  await send('water', { observations: 2, learned: true })
  await shot('10-stele')
  await send('note', { shore: 'shelter' })
  await send('hook', { shore: 'hooked' })
  await send('dodge', { shore: 'safe' })
  await send('lotus', { shore: 'stems', lotus: 1, cleared: 50 })
  await reload('lotus', { tab: 'explore', learned: true, lotus: 1, shore: 'stems', box: 1, cleared: 50 })
  assert.equal(await control('lotus').and(page.locator(':enabled')).count(), 0, '当季不可复采')
  const final = await check('stems')
  assert.deepEqual([final.shore.previous, final.shore.current, final.shore.firstPrizeClaimed,
    final.shore.canDispatch], [486, 32, true, false])
  assert.deepEqual(final.collected.塔内首破, topped.collected.塔内首破)
  assert.deepEqual(final.collected.镇妖产路, { 旧鳞: 2, 寒髓: 3 })
  assert.deepEqual(final.collected.浅岸独采, { 寒莲: 1 })
  assert.deepEqual(final.claims.filter(x => !topped.claims.includes(x)), ['G12:浅岸:本季'])
  await shot('11-lotus')
  await act('tab-route', { tab: 'route' })
  await act('inventory')
  await dialog.waitFor({ state: 'visible' })
  const bag = await dialog.innerText()
  for (const name of ['旧鳞', '寒髓', '寒莲', '首赏', '镇妖', '浅岸']) assert(bag.includes(name))
  await shot('12-ledger')
  await close('inventory')
}
