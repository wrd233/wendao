import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { inspect, world } from './ledger.mjs'

function position(board, id) {
  const { x, y } = board.pieces.find(p => p.id === id)
  return { x, y }
}

// No exposed app object, seeded save, dispatchEvent or writes through page.evaluate.
// Desktop uses HTML drag/drop; the touch route uses two physical taps.
export async function exercise(page, out, log, restart) {
  const { width, height } = log.viewport
  const root = () => page.locator('[data-world="' + world + '"]')
  const button = action => page.locator('[data-action="' + action + '"]')
  const read = () => root().evaluate(el => ({ ...el.dataset }))
  const expect = async fields => {
    const ui = await read()
    for (const [k, v] of Object.entries(fields)) {
      assert.equal(ui[k], String(v), '画面 ' + k + ' @ ' + log.actions.at(-1)?.name)
    }
    return ui
  }
  async function ready(required = {}) {
    await page.waitForFunction(({ world, required }) => {
      const ui = document.querySelector('[data-world="' + world + '"]')?.dataset
      return ui?.pointer && ui.pending === 'false' && ['writer', 'observer'].includes(ui.mode)
        && Object.entries(required).every(([k, v]) => ui[k] === String(v))
    }, { world, required })
  }
  async function singleScreen(name) {
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    const size = await page.evaluate(() => {
      const { scrollWidth, scrollHeight } = document.documentElement
      return { width: innerWidth, height: innerHeight, scrollWidth, scrollHeight, x: scrollX, y: scrollY }
    })
    assert.deepEqual(size, { width, height, scrollWidth: width, scrollHeight: height, x: 0, y: 0 }, '外层溢出')
    const panel = await root().locator('[data-local-scroll]').evaluate(el => ({
      extraWidth: el.scrollWidth - el.clientWidth, extraHeight: el.scrollHeight - el.clientHeight,
      top: el.scrollTop,
    }))
    assert.deepEqual(panel, { extraWidth: 0, extraHeight: 0, top: 0 }, name + ' 内页超出单屏')
    return panel
  }
  async function shot(name) {
    const panel = await singleScreen(name)
    const file = width + 'x' + height + '-' + name + '.png'
    const bytes = await page.screenshot({ path: join(out, file), animations: 'disabled', fullPage: false })
    assert.equal(bytes.readUInt32BE(16), width)
    assert.equal(bytes.readUInt32BE(20), height)
    const { version, pointer } = await read()
    log.screens.push({ file, version, pointer, panel, sha256: createHash('sha256').update(bytes).digest('hex') })
  }
  async function hit(name, target = button(name)) {
    await target.scrollIntoViewIfNeeded()
    const detail = await target.evaluate(el => {
      const { left, top, width, height } = el.getBoundingClientRect()
      const center = document.elementFromPoint(left + width / 2, top + height / 2)
      return { width, height, visible: !!center && el.contains(center) }
    })
    log.actions.push({ name, method: log.touch ? 'tap' : 'click', ...detail })
    assert(detail.visible && detail.width >= 44 && detail.height >= 44, '控件不可命中：' + name)
    if (log.touch) await target.tap()
    else await target.click()
  }
  let current
  async function checkpoint(label, write = false) {
    const next = await inspect(page, await read())
    const { proof } = next
    if (current) {
      const before = current.proof
      assert.equal(proof.branch, before.branch)
      if (write) {
        assert.equal(proof.previous, before.pointer, label + ' 指针未连续')
        assert.notEqual(proof.pointer, before.pointer)
        assert.equal(proof.receipts, before.receipts + 1, label + ' 不是恰好一次落档')
        assert.equal(BigInt(proof.version), BigInt(before.version) + 1n)
      } else {
        assert.equal(proof.pointer, before.pointer, label + ' 意外落笔')
        assert.equal(proof.checksum, before.checksum, label + ' 重读数据改变')
      }
    }
    log.checkpoints.push({ label, ...proof })
    current = next
    return next.domain
  }
  async function commit(action) {
    await hit(action)
    await ready({ version: String(BigInt(current.proof.version) + 1n) })
    return checkpoint(action, true)
  }
  async function restore(label, reopen = false) {
    const epoch = BigInt(current.proof.epoch)
    if (reopen) page = await restart()
    else await page.reload()
    await ready()
    await expect({ mode: 'observer', page: 'board' })
    assert(await button('warm').isDisabled() && await button('stone').isDisabled(), '观测页可改水路')
    await checkpoint(label)
    await hit('takeover')
    await ready({ mode: 'writer' })
    await checkpoint(label + '-takeover')
    assert.equal(BigInt(current.proof.epoch), epoch + 1n)
  }
  async function boardAt(board) {
    for (const id of ['field', 'furnace']) {
      const { x, y } = position(board, id)
      const tile = page.locator('[data-piece="' + id + '"]')
      assert((await tile.getAttribute('aria-label')).startsWith('第' + (y + 1) + '行第' + (x + 1) + '列'))
    }
  }
  const shownSeconds = () => root().locator('[aria-label="灵泉分流与首丹预估"] strong').innerText()
  async function swap(confirm) {
    const field = page.locator('[data-piece="field"]')
    const furnace = page.locator('[data-piece="furnace"]')
    if (log.touch) {
      await hit('field', field)
      await hit('furnace', furnace)
    } else {
      log.actions.push({ name: 'field→furnace', method: 'drag' })
      await field.dragTo(furnace)
    }
    await button('move-confirm').waitFor()
    assert.match(await shownSeconds(), /→/)
    await singleScreen('move-preview')
    await checkpoint('move-preview')
    if (confirm) return commit('move-confirm')
    await hit('move-cancel')
    await button('move-confirm').waitFor({ state: 'hidden' })
    return checkpoint('move-cancel')
  }

  await ready()
  await expect({ mode: 'writer', page: 'board', first: 580 })
  const initial = await checkpoint('new')
  assert.equal(current.proof.previous, null, '新资料目录继承了旧状态')
  await boardAt(initial.board)
  assert.equal(await shownSeconds(), '580')
  assert.equal(initial.board.warm, false)
  assert.equal(initial.board.source.supply, 6)
  assert.deepEqual(initial.stock.local, { 南岸: 0, 北岸: 1, 西山: 1 })
  const field = position(initial.board, 'field')
  const furnace = position(initial.board, 'furnace')
  assert.notDeepEqual(field, furnace)
  assert.deepEqual((await swap(false)).board, initial.board)
  const moved = await swap(true)
  assert.deepEqual(position(moved.board, 'field'), furnace)
  assert.deepEqual(position(moved.board, 'furnace'), field)
  await restore('swapped')
  await boardAt(moved.board)
  const reset = await swap(true)
  assert.deepEqual(position(reset.board, 'field'), field)
  assert.deepEqual(position(reset.board, 'furnace'), furnace)
  await boardAt(reset.board)

  log.firstPillSeconds = [580]
  for (const [action, first] of [['warm', 520], ['stone', 580], ['warm', 520]]) {
    const { board } = await commit(action)
    assert.equal(board.warm, action === 'warm')
    assert.deepEqual(board.routes.map(r => [r.use, r.count]), [['steady', 2], ['field', 2], [action, 2]])
    await expect({ first })
    assert.equal(await shownSeconds(), String(first))
    log.firstPillSeconds.push(Number(await shownSeconds()))
  }
  await shot('board')
  await restore('water')
  await expect({ first: 520 })

  await hit('kiln')
  await ready({ page: 'kiln' })
  for (const action of ['fire-wen', 'fire-mo', 'fire-wu']) {
    await hit(action)
    assert.equal(await button(action).getAttribute('aria-pressed'), 'true')
  }
  const slider = page.getByRole('slider')
  await hit('toggle-press')
  assert(await slider.isDisabled())
  await hit('toggle-press')
  if (!log.touch) {
    await slider.press('Home')
    assert.equal(await slider.inputValue(), '60')
    assert.match(await root().innerText(), /普品聚气丹/)
    await slider.press('End')
    for (let n = 0; n < 10; n++) await slider.press('ArrowLeft')
    log.actions.push({ name: '60→90→80%', method: 'keyboard' })
  }
  assert.equal(await slider.inputValue(), '80')
  assert.match(await root().innerText(), /仙品聚气丹/)
  const before = await checkpoint('fire-preview')
  const brewed = await commit('press')
  const { lastBrew } = brewed
  assert.equal(lastBrew.fire, '武')
  assert.equal(lastBrew.press, 80)
  assert.equal(lastBrew.heat, 4)
  assert.equal(lastBrew.duration, 96_000, '古木温炉武火 180×0.8÷1.5 秒')
  assert.equal(brewed.stock.local.南岸, 1)
  assert.equal(lastBrew.grade, '仙')
  assert.equal(brewed.stock.focus, before.stock.focus - 20)
  assert.equal(brewed.stock.pills, before.stock.pills + 1)
  assert.equal(brewed.stock.grass, before.stock.grass - 2)
  log.brew = lastBrew
  await shot('kiln')
  await restore('brew')

  await hit('market')
  await ready({ page: 'market' })
  const town = log.touch ? '北岸' : '西山'
  for (const [action, base] of [['south', 12], ['north', 13], ['west', 15]]) {
    await hit(action)
    assert.equal(await button(action).getAttribute('aria-pressed'), 'true')
    assert((await root().innerText()).includes('常用篮 ' + base + ' 石'))
  }
  if (log.touch) await hit('north')
  await singleScreen('sale-preview')
  await checkpoint('sale-preview')
  const sold = await commit('sell')
  const { lastSale } = sold
  assert.equal(lastSale.town, town)
  assert.equal(lastSale.sold, 1)
  assert.equal(lastSale.gross, 24)
  assert.equal(lastSale.commission, Math.ceil(lastSale.gross / 20))
  assert.equal(lastSale.net, lastSale.gross - lastSale.commission)
  assert.equal(sold.stock.stones, brewed.stock.stones + lastSale.net)
  assert.equal(sold.stock.pills, brewed.stock.pills - 1)
  assert.equal(sold.stock.local[town], 0)
  assert.notEqual(lastSale.subject, lastBrew.subject, '远端寄售不可取走尚在南岸的仙丹')
  const saleAsset = current.assets.find(a => a.subject === lastSale.subject)
  assert.equal(saleAsset.title.owner, 'person:' + town + '医馆')
  log.sale = lastSale
  const booked = await commit('ship')
  assert.equal(booked.shipment.status, '待发')
  assert.equal(booked.shipment.subject, lastBrew.subject)
  assert.equal(booked.stock.local.南岸, 0)
  assert.equal(booked.stock.pills, sold.stock.pills - 1)
  const { depart, arrive, weight, fee } = booked.shipment.voyage
  assert.deepEqual({ depart, arrive, weight, fee }, { depart: 900, arrive: 2700, weight: 2, fee: 6 })
  const sailing = await commit('advance-boat')
  assert.equal(sailing.shipment.status, '在途')
  const inTransit = current.assets.find(a => a.subject === lastBrew.subject)
  assert.equal(inTransit.state, 'in-transit')
  assert.equal(inTransit.title.owner, 'person:山居丹师')
  assert.equal(inTransit.holder, 'person:过江船主')
  await restore('sailing')
  await hit('market')
  await ready({ page: 'market' })
  await singleScreen('before-shock')
  const protectedMarket = await commit('shock')
  const { shock } = protectedMarket
  // shock.csv: 西山 720/25/32, no prior claim versus 16 baskets/hour.
  assert.deepEqual([shock.hours, shock.mint, shock.sink, shock.quota], [12_000, 720, 25, 32])
  assert.deepEqual([Number(shock.unprotected), Number(shock.protected)], [0.008, 99.992])
  assert(Number(shock.basketsPerHour) >= 3)
  assert.deepEqual(protectedMarket.stock, sailing.stock, '市场推演不得改变本局库存')
  log.shock = shock
  await shot('market')
  await restore('browser-restart', true)
  await hit('market')
  await ready({ page: 'market' })
  await expect({ shipping: '在途', shock: true, grade: '仙', first: 520 })
  const landed = await commit('advance-boat')
  assert.equal(landed.shipment.status, '到岸')
  assert(!current.assets.some(a => a.state === 'in-transit'))
  assert.equal(landed.stock.local.北岸, sold.stock.local.北岸 + 1)
  assert.equal(current.assets.find(a => a.subject === lastBrew.subject).holder, 'person:山居丹师')
  assert.equal(landed.stock.pills, sold.stock.pills)
  assert.equal(landed.stock.stones, sold.stock.stones - 6)
  log.freight = { route: ['待发', '在途', '到岸'], depart, arrive, weight, fee }
  await shot('landed')
  await restore('landed')
  await expect({ shipping: '到岸', shock: true, grade: '仙', first: 520 })

  // Keep the primary shipment tied to the actual 武火 batch. After that
  // round-trip, consume real inputs for both other settings, not just previews.
  await hit('kiln')
  await ready({ page: 'kiln' })
  log.temperatures = [lastBrew]
  for (const [button, fire, heat, duration] of [['fire-wen', '文', 2, 120_000], ['fire-mo', '魔', 6, 84_000]]) {
    await hit(button)
    const { stock } = current.domain
    const next = await commit('press')
    const b = next.lastBrew
    assert.deepEqual([b.fire, b.press, b.heat, b.grade, b.duration], [fire, 80, heat, '普', duration])
    assert.equal(next.stock.grass, stock.grass - 2)
    assert.equal(next.stock.focus, stock.focus - 20)
    assert.equal(next.stock.pills, stock.pills + 1)
    log.temperatures.push(b)
  }
  await restore('three-fires')
  await expect({ shipping: '到岸', shock: true, grade: '普', first: 520 })
}
