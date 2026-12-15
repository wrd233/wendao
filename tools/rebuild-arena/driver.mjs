import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { checkRecording } from './audit-replay.mjs'
import { checkPeak } from './measure.mjs'

export function driver(page, log, out, engine) {
  const { width, height } = log.settings.viewport
  const touch = log.settings.hasTouch
  const root = page.locator('[data-arena]')
  const control = name => root.locator('[data-action="' + name + '"]')
  const stats = () => root.evaluate(el => el.telemetry())
  function note(action) {
    log.actions.push(action)
    log.pending = action
  }
  async function button(name) {
    note(name)
    if (touch) await control(name).tap()
    else await control(name).click()
  }
  async function select(name, value) {
    note(name + ':' + value)
    await control(name).selectOption(String(value))
    assert.equal(await control(name).inputValue(), String(value))
  }
  const waitState = state => page.waitForFunction(expected =>
    document.querySelector('[data-arena]').telemetry().state === expected, state)
  const waitMode = mode => page.waitForFunction(expected =>
    document.querySelector('[data-arena]').telemetry().mode === expected, mode)
  const waitTick = tick => page.waitForFunction(at =>
    document.querySelector('[data-arena]').telemetry().tick >= at, tick)
  async function configure(domain, floor, form, stance) {
    await select('domain', domain)
    if (Number(await control('floor').inputValue()) !== floor) {
      note('floor:' + floor)
      await control('floor').fill(String(floor))
      await control('floor').press('Enter')
    }
    await select('form', form)
    await select('stance', stance)
    await button('restart')
    await waitState('paused')
    const current = await root.evaluate(e => [Number(e.dataset.floor), e.dataset.form, e.dataset.stance])
    assert.deepEqual(current, [floor, form, stance])
    assert.equal((await stats()).tick, 0)
  }

  async function shot(label) {
    note('截图:' + label)
    const file = width + '-' + label + '.png'
    const view = await root.evaluate(el => {
      const field = el.querySelector('canvas[data-action="field"]')
      const area = field.getBoundingClientRect()
      const controls = [...el.querySelectorAll('button[data-action],input[data-action],select[data-action]')]
        .filter(node => node.getClientRects().length && !node.disabled)
        .map(node => {
          const r = node.getBoundingClientRect()
          const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
          return { name: node.dataset.action, hit: node.contains(hit), size: [Math.round(r.width), Math.round(r.height)] }
        })
      return {
        viewport: [innerWidth, innerHeight], documentSize: [document.documentElement.scrollWidth, document.documentElement.scrollHeight],
        canvas: { css: [area.width, area.height], pixels: [field.width, field.height], dpr: devicePixelRatio },
        controls, reduced: el.dataset.reduced === 'true', floor: el.dataset.floor, form: el.dataset.form,
        stance: el.dataset.stance, state: el.dataset.state,
      }
    })
    const { peak, tick, mode } = await stats()
    log.screenshots.push({ file, ...view, tick, mode, peak })
    await page.screenshot({ path: join(out, file), scale: 'css' })
    assert.deepEqual(view.viewport, [width, height])
    assert.deepEqual(view.documentSize, view.viewport, '外层页面溢出')
    assert.deepEqual(view.controls.filter(c => !c.hit), [], label + ' 控件中心被挡')
    assert.deepEqual(view.controls.filter(c => Math.min(...c.size) < 44), [], label + ' 触控目标小于 44px')
    const { css, pixels, dpr } = view.canvas
    assert(css[0] > 0 && css[1] > 0 && Math.abs(css[1] - css[0] * .6) < 2)
    assert.equal(pixels[0], Math.round(css[0] * dpr))
    assert.equal(pixels[1], Math.round(pixels[0] * .6))
    checkPeak(peak, touch, view.reduced)
  }

  async function download(label) {
    note('导出:' + label)
    const file = width + '-' + label + '.json'
    const path = join(out, file)
    const [save] = await Promise.all([page.waitForEvent('download'), button('export')])
    await save.saveAs(path)
    const packet = JSON.parse(await readFile(path, 'utf8'))
    const result = checkRecording(engine, packet)
    assert(result.hits > 0)
    const meters = await root.locator('meter').evaluateAll(nodes => nodes.map(node => node.value))
    const enemyHp = packet.result.enemies.reduce((sum, e) => sum + Math.round(e.hp * 10000), 0) / 10000
    assert.deepEqual(meters, [result.hp, enemyHp], '可见气血与导出结果不一致')
    log.recordings.push({ file, ...result, config: packet.replay.config, events: packet.replay.inputs })
    return packet
  }

  async function place(name, x = .5, y = .5) {
    const box = await control(name).boundingBox()
    assert(box, '不可操作：' + name)
    return [box.x + box.width * x, box.y + box.height * y]
  }
  async function press(name, key) {
    note(touch ? '触屏:' + name : '键盘:' + key)
    if (touch) await page.touchscreen.tap(...await place(name))
    else await page.keyboard.press(key)
  }
  async function move() {
    const target = await place('field', .53, .5)
    note('点地')
    if (touch) await page.touchscreen.tap(...target)
    else await page.mouse.click(...target)
    await waitMode('manual')
    if (touch) {
      note('触屏摇杆:按下→拖动→松开')
      const [x, y] = await place('stick')
      const cdp = await page.context().newCDPSession(page)
      const pinch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
      try {
        await pinch('touchStart', [{ x, y }])
        await pinch('touchMove', [{ x: x + 17, y }])
        await waitTick((await stats()).tick + 10)
        await pinch('touchEnd', [])
      } finally {
        await cdp.detach()
      }
    } else {
      note('键盘:d→ArrowLeft；右键指向')
      for (const key of ['d', 'ArrowLeft']) {
        await page.keyboard.down(key)
        await waitTick((await stats()).tick + 11)
        await page.keyboard.up(key)
      }
      await page.mouse.click(...await place('field', .7, .5), { button: 'right' })
    }
  }
  return { root, control, stats, button, press, place, select, configure, shot, download, move, waitMode, waitState, waitTick }
}
