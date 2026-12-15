import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { inspect } from './verify-ledger.mjs'

// This oracle belongs to the test only. The production entry cannot serve it.
const csv = new URL('../../docs/specs/current-design/model/results/thunder-trace.csv', import.meta.url)
const traces = (await readFile(csv, 'utf8')).split(/\r?\n/).map(line => line.split(','))
const choices = { 承: 'bear', 引: 'guide', 消: 'clear' }
const guardians = ['留步', '守中', '辨身', '移身', '换招']

export async function play(page, run, out, restart) {
  const { width, height } = run.viewport
  const aided = run.world.endsWith(':aided')
  const path = traces.filter(row => row[0] === (aided ? '三变三助' : '知变但最低根基'))
  assert.equal(path.length, 9)
  const main = () => page.locator('main[data-g15]')
  const button = id => page.locator('[data-action="' + id + '"]')
  const values = () => main().evaluate(el => ({ ...el.dataset }))
  const ready = (expected = {}) => page.waitForFunction(fields => {
    const ui = document.querySelector('main[data-g15]')?.dataset
    return ui?.pointer && ui.pending === 'false' && ['writer', 'observer'].includes(ui.mode)
      && Object.entries(fields).every(([key, value]) => ui[key] === String(value))
  }, expected)

  async function click(id) {
    const control = button(id)
    await control.scrollIntoViewIfNeeded()
    const metrics = await control.evaluate(el => {
      const rect = el.getBoundingClientRect()
      const center = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)
      return { width: rect.width, height: rect.height, visible: el.contains(center) }
    })
    run.actions.push({ id, method: run.touch ? 'tap' : 'click', ...metrics })
    assert(metrics.visible && metrics.width >= 44 && metrics.height >= 44, '控件不可达或小于 44 像素：' + id)
    if (run.touch) await control.tap()
    else await control.click()
  }

  async function gauges(row) {
    const hp = await main().locator('[data-axis] meter').evaluateAll(bars => bars.map(bar => bar.value))
    assert.deepEqual(hp, row.slice(7, 10).map(Number), '画面耐受不符：第 ' + row[1] + ' 击')
  }

  async function screen(name) {
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    const size = await page.evaluate(() => {
      const html = document.documentElement
      return [innerWidth, innerHeight, html.scrollWidth, html.scrollHeight, scrollX, scrollY]
    })
    assert.deepEqual(size, [width, height, width, height, 0, 0], '页面超出单屏：' + name)
    const file = width + 'x' + height + '-' + name + '.jpg'
    const image = await page.screenshot({
      path: join(out, file), type: 'jpeg', quality: 92, fullPage: false, animations: 'disabled',
    })
    const dimensions = await page.evaluate(async encoded => {
      const bytes = Uint8Array.from(atob(encoded), c => c.charCodeAt(0))
      const decoded = await createImageBitmap(new Blob([bytes], { type: 'image/jpeg' }))
      const size = [decoded.width, decoded.height]
      decoded.close()
      return size
    }, image.toString('base64'))
    assert.deepEqual(dimensions, [width, height])
    run.screens.push({ file, version: current.proof.version, sha256: createHash('sha256').update(image).digest('hex') })
  }

  let current
  async function check(label, write = false) {
    const next = await inspect(page, await values(), run.world)
    const prev = current?.proof
    const { proof } = next
    if (prev) {
      assert.equal(proof.branch, prev.branch)
      if (write) {
        assert.equal(proof.previous, prev.pointer, label + ' 必须承接上一已验帧')
        assert.notEqual(proof.pointer, prev.pointer)
        assert.equal(proof.receipts, prev.receipts + 1, label + ' 必须只产生一张回执')
        assert.deepEqual(next.receipts.slice(0, -1), current.receipts, label + ' 改写旧回执')
        assert.equal(BigInt(proof.version), BigInt(prev.version) + 1n)
        if (['confirm-gate', 'confirm-return'].includes(label)) {
          assert.equal(proof.irreversible, prev.pointer, label + ' 未保留不可逆操作前快照')
        }
      } else {
        assert.equal(proof.pointer, prev.pointer, label + ' 不应落笔')
        assert.equal(proof.checksum, prev.checksum, label + ' 读回或预览改变世界')
      }
    }
    run.frames.push({ label, write, ...proof })
    current = next
    return next.s
  }
  async function commit(id) {
    await click(id)
    await ready({ mode: 'writer', version: String(BigInt(current.proof.version) + 1n) })
    return check(id, true)
  }
  async function restore(label, reopen = false) {
    const epoch = BigInt(current.proof.epoch)
    if (reopen) page = await restart()
    else await page.reload()
    await ready({ mode: 'observer' })
    await check(label)
    await click('takeover')
    await ready({ mode: 'writer' })
    await check(label + '-takeover')
    assert.equal(BigInt(current.proof.epoch), epoch + 1n)
  }
  async function cancel(scene) {
    await click('preview-' + scene)
    const confirm = button('confirm-' + scene)
    await confirm.waitFor()
    await check(scene + '-preview')
    await click('cancel-' + scene)
    await confirm.waitFor({ state: 'hidden' })
    await check(scene + '-cancel')
  }

  await ready({ mode: 'writer', page: 'thunder' })
  const initial = await check('new')
  assert.equal(current.proof.previous, null)
  assert.deepEqual([initial.plane, initial.realm, initial.spirit, initial.source], ['凡间', 'r10.2', aided ? 36_000 : 32_400, 0])
  await click('rehearse')
  await ready({ rehearsal: true, previewStep: 0 })
  for (const row of path) {
    await click(choices[row[5]])
    await ready({ rehearsal: true, previewStep: row[1] })
    await gauges(row)
  }
  await check('nine-previews')
  await click('cancel-rehearsal')
  await ready({ rehearsal: false })
  await check('cancel-rehearsal')

  if (!run.touch && !aided) {
    await commit('start')
    await commit('guide')
    await click('abort')
    const withdrawn = await commit('confirm-abort')
    assert.equal(current.trial.status, 'withdrawn')
    assert.deepEqual([withdrawn.spirit, withdrawn.qi, current.trial.captured], [28_800, initial.qi, 0])
    assert.equal((await commit('rest')).spirit, initial.spirit)
  }
  await commit('start')
  const charmed = ['item:护地符一', 'item:护地符二', 'item:护时符三']
  const find = id => current.assets.find(a => a.subject === id)
  if (aided) {
    for (const id of [...charmed, 'item:凝雷盏']) assert.equal(find(id).reservations.length, 1)
  }
  let spent = 0
  for (const row of path) {
    const step = Number(row[1])
    const s = await commit(choices[row[5]])
    const { trial } = current
    spent += Number(row[6])
    assert.equal(trial.steps.length, step)
    assert.equal(trial.steps.at(-1).action, row[5])
    assert.equal(trial.steps.at(-1).paid, Number(row[6]))
    assert.equal(trial.status, step === 9 ? 'ready' : 'active')
    assert.equal(trial.spent, spent)
    assert.equal(s.spirit, initial.spirit - spent)
    assert.deepEqual(trial.hp, row.slice(7, 10).map(Number), '第 ' + step + ' 击耐受不符')
    assert.equal(trial.remaining, Number(row[10]))
    await gauges(row)
    if (step === 3) {
      await restore('active-reload')
      if (aided) assert(charmed.every(id => !find(id)), '三击实助未耗尽')
      else await screen('thunder')
    }
    if (aided && step < 9) assert.equal(find('batch:凝雷盏-余雷'), undefined, '未过关即发余雷')
    if (step === 5) {
      await commit('pause')
      await restore('paused-reload')
      assert.equal(current.trial.status, 'paused')
      await commit('resume')
      assert.equal(current.trial.status, 'active')
    }
  }
  assert.equal(spent, 32_400)
  assert.equal(current.s.plane, '凡间')
  await click('steps')
  const transcript = page.getByRole('dialog').locator('tbody tr')
  await transcript.last().waitFor()
  const rows = await transcript.evaluateAll(list => list.map(tr => Array.from(tr.cells, td => td.innerText.replaceAll(',', ''))))
  assert.deepEqual(rows, path.map(row => [row[1], ...row.slice(5, 11)]))
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  await check('read-steps')
  if (aided) {
    await restore('vessel-reload')
    assert.equal(current.trial.captured, 49)
    assert.equal(find('batch:凝雷盏-余雷').quantity.value, '49')
    assert.equal(find('item:凝雷盏').reservations.length, 0)
    run.vessel = { consumed: charmed, captured: current.trial.captured, hp: current.trial.hp, remaining: current.trial.remaining }
    await screen('aided')
    return
  }
  await click('to-gate')
  await ready({ page: 'gate' })
  for (const option of ['heir-none', 'heir-core', 'heir-item']) {
    await click(option)
    assert.equal(await button(option).getAttribute('aria-pressed'), 'true')
    assert.match(await main().innerText(), /仙源 \+92/)
    await cancel('gate')
  }
  const chosen = run.touch ? 'item:二代空核' : 'item:归云'
  const held = current.assets.find(a => a.subject === chosen)
  assert.equal(held.title.owner, initial.actor)
  await click(run.touch ? 'heir-core' : 'heir-item')
  await screen('gate')
  await click('preview-gate')
  const arrived = await commit('confirm-gate')
  assert.deepEqual([arrived.plane, arrived.realm, arrived.read, arrived.floor], ['上界', 'r11', false, 0])
  assert.deepEqual([arrived.qi, arrived.spirit, arrived.stones, arrived.source], [42_000_000, 9_500, 30_000, 92])
  assert.equal(arrived.epoch, initial.epoch + 1)
  assert.equal(current.claims['g15:ascend:' + initial.life], current.proof.operation)
  assert.equal(arrived.rebirths, initial.rebirths)
  assert.equal(arrived.life, initial.life)
  const kept = current.assets.find(a => a.subject === chosen)
  assert.notEqual(arrived.actor, initial.actor)
  assert.equal(kept.title.owner, arrived.actor)
  assert.equal(kept.origin, held.origin)
  assert.deepEqual(arrived.archive[0].carried, [chosen])
  assert.equal(arrived.archive[0].frontier, initial.frontier)
  assert.equal(arrived.dao - initial.dao, 6)
  assert.deepEqual(current.assets.filter(a => a.subject.startsWith('item:') && a.title.owner === arrived.actor)
    .map(a => a.subject), [chosen], '一世只能带一份传承')
  assert.equal(arrived.heritage, run.touch ? '空核' : '铭器')
  if (run.touch) {
    assert.deepEqual([arrived.mapped.originalGeneration, arrived.mapped.generation, arrived.mapped.qi,
      arrived.mapped.spirit, arrived.mapped.forge], [2, 1, '62', '666.5', '31'])
  } else assert.equal(arrived.mapped, null)
  run.heir = chosen
  await restore('arrival-reload')
  await button('read-result').waitFor()
  assert.match(await main().innerText(), /太初真仙/)
  assert.match(await main().innerText(), /登临纸/)
  await screen('arrival')
  assert.equal((await commit('read-result')).read, true)
  await ready({ page: 'abyss' })

  run.purchases = [arrived.source]
  for (const [name, balance, level] of [['四象', 70, 1], ['种庭', 52, 1], ['推演', 35, 1], ['推演', 5, 2]]) {
    const paid = await commit('buy-' + name)
    assert.equal(paid.talents[name], level)
    assert.equal(paid.source, balance)
    run.purchases.push(paid.source)
  }
  await restore('talents-reload')
  await ready({ page: 'abyss' })
  if (!run.touch) {
    const first = await commit('one')
    assert.deepEqual([first.floor, first.abyssSource, first.source], [1, 3, 8])
  }
  for (const [i, response] of guardians.entries()) {
    const edge = await commit('advance')
    assert.equal(edge.floor, 15 * (i + 1))
    assert.equal(edge.rank, i)
    assert.equal(edge.abyssSource, [11, 20, 30, 41, 53][i])
    assert.equal(current.claims['g15:abyss:' + edge.floor], current.proof.operation)
    await click('promote')
    await button('respond-' + response).waitFor()
    await check('preview-guardian')
    if (i === 0) {
      const lost = await commit('respond-守中')
      assert.equal(lost.lastDuel.won, false)
      assert.deepEqual([lost.rank, lost.floor, lost.source, lost.guardianSource], [0, 15, edge.source, 0])
      await click('promote')
    }
    const won = await commit('respond-' + response)
    assert.equal(won.lastDuel.won, true)
    assert.equal(won.rank, i + 1)
    assert.equal(current.claims['g15:rank:' + won.rank], current.proof.operation)
    assert.equal(won.guardianSource, [20, 60, 120, 200, 300][i])
    assert.equal(won.source, 5 + edge.abyssSource + won.guardianSource)
  }
  await restore('rank-reload')
  assert.equal(current.s.endless, true)
  assert.equal(current.s.inscriptions, true)
  assert.match(await main().innerText(), /大罗金仙/)
  await screen('abyss')
  await cancel('return')
  await click('preview-return')
  const carry = run.touch ? 0 : 3870 // E3: floor(4800 × 30000 / 37200)
  await click(run.touch ? 'carry-none' : 'carry-max')
  await check('return-carry-preview')
  const returned = await commit('confirm-return')
  assert.deepEqual([returned.life, returned.epoch, returned.plane, returned.realm],
    [initial.life + 1, arrived.epoch, '凡间', 'r0'])
  assert.deepEqual([returned.qi, returned.spirit, returned.stones, returned.combatAttack], [20, 10, 75 + carry, 0])
  assert.deepEqual([returned.rank, returned.peak, returned.source], [5, 75, 358])
  assert.deepEqual(returned.familiar, { r: 10, s: 2 })
  assert.equal(current.claims['g15:return:' + arrived.epoch], current.proof.operation)
  assert.equal(Object.keys(current.claims).filter(k => k.startsWith('g15:ascend:')).length, 1)
  await restore('mortal-browser-restart', true)
  assert.match(await main().innerText(), /炼气初醒/)
  assert.match(await main().innerText(), /大乘圆满/)
  await screen('mortal')
  run.carry = carry
  assert.equal(current.s.archive[1].carriedStones, carry)
  assert.deepEqual(current.s.archive.map(row => row.kind), ['登临', '回凡'])
  assert.equal(current.s.archive[0].heritage, arrived.heritage)
  assert.deepEqual(current.s.archive[0].mapped, arrived.mapped)
  assert.equal(current.s.archive[1].floor, 75)
  assert.equal(current.s.fruitPaid.rank - initial.fruitPaid.rank, 8)
  assert.equal(current.s.talents.推演, 2)
  assert.equal(current.s.source, 358, '刷新不应再发仙源')
  assert.equal(current.s.epoch, arrived.epoch)
  assert.equal(current.s.life, returned.life)
}
