import * as runtime from '../../src/rebuild/runtime'
import * as storage from '../../src/rebuild/storage'
import * as sample from '../../src/rebuild/runtime/sample'

const el = (id: string) => document.getElementById(id)!
const button = (id: string) => document.querySelector<HTMLButtonElement>('#' + id)!
const labels = { writer: '可写', observer: '旁观', readonly: '只读' }
const reasons: Record<string, string> = {
  'already-claimed': '首奖已领', 'insufficient-stock': '库存不足', stale: '所见版本已过时，请重读',
  'lost-writer': '写权已转移，请重读', forbidden: '没有权限', conflict: '同号内容冲突',
  'source-changed': '物件记录已更新，请重读', readonly: '只读页不能写入',
  'branch-changed': '存档分支已切换，请重读后重新确认',
}

function status(kind: string, message: string) {
  el('result').textContent = message
  el('result').dataset.kind = kind
}

async function display() {
  const id = 'world:demo'
  let session = await runtime.open(id, sample.sample)
  // Only an empty namespace can bootstrap; never convert a diagnostic into a new save.
  if (session.diagnostic === 'not-found') {
    session.close()
    try {
      session = await runtime.create(sample.initial(id), sample.sample)
    } catch (error) {
      // Two tabs can reach first launch together. Reuse the winner, never overwrite.
      session = await runtime.open(id, sample.sample)
      if (session.diagnostic === 'not-found') throw error
    }
  }

  function draw() {
    const view = session.query()
    el('mode').dataset.mode = session.mode
    el('mode').textContent = labels[session.mode]
    const writable = !!view && session.mode === 'writer'
    const world = view?.snapshot.world
    const last = world?.receipts.at(-1)?.command.operation
    const values = {
      version: world?.version.value, receipts: world?.receipts.length.toString(), operation: last,
      stock: world?.assets.find(a => a.subject === 'batch:stock')?.quantity.value,
      reward: world?.assets.find(a => a.subject === 'batch:reward')?.quantity.value,
      world: world?.world, branch: view?.branch, epoch: view?.epoch, pointer: view?.pointer, checksum: view?.checksum,
    }
    for (const [key, value] of Object.entries(values)) el(key).textContent = value ?? '·'
    button('spend').disabled = button('claim').disabled = !writable
    button('retry').disabled = !writable || !last || last === 'op:seed'
    button('readonly').disabled = session.mode === 'readonly'
    button('takeover').disabled = !view || writable || !!session.diagnostic
    button('refresh').disabled = button('export').disabled = false
    if (session.diagnostic) status('error', '只读诊断：' + session.diagnostic)
  }

  function on(id: string, act: () => Promise<void>) {
    button(id).onclick = async () => {
      document.querySelectorAll('button').forEach(b => { b.disabled = true })
      status('pending', '正在核对…')
      try {
        await act()
      } catch (error) {
        status('error', String(error))
      } finally {
        draw()
      }
    }
  }
  for (const action of ['spend', 'claim', 'retry'] as const) {
    on(action, async () => {
      // Capture the branch the player actually saw, not the one active after a delayed submit.
      const { snapshot, branch } = session.query()!
      const command = action === 'retry' ? snapshot.world.receipts.at(-1)!.command : sample.request(snapshot, action)
      const outcome = await session.submit(command, snapshot.sources, branch)
      const reason = outcome.reason ?? ''
      if (outcome.kind === 'rejected') status('rejected', '未生效：' + (reasons[reason] ?? reason))
      else if (outcome.kind === 'replay') {
        status('replay', outcome.receipt?.result.status === 'rejected' ? '取回原拒绝，账面未变。' : '取回原回执，账面未变。')
      } else status('committed', '已落档。可同号重试，或刷新核对。')
    })
  }
  on('refresh', async () => { await session.refresh(); status('read', '已重读本地记录。') })
  on('readonly', async () => { await session.readOnly(); status('read', '此页已停止写入。') })
  on('takeover', async () => {
    await session.takeOver()
    await session.refresh()
    status('read', session.mode === 'writer' ? '已接管写权。' : '未接管，请重读。')
  })
  on('export', async () => {
    const data = new Uint8Array(await session.exportRaw())
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([data], { type: 'application/octet-stream' }))
    link.download = 'g05-demo-raw.bin'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
    status('read', '已请求导出诊断原件。')
  })
  status('read', session.mode === 'writer' ? '已读取合成账本。' : '已恢复存档。要继续写入，请先接管。')
  draw()
}

if (new URLSearchParams(location.search).has('verify')) {
  // The disposable verifier drives these same public modules without seeding a UI world.
  Object.assign(window, { g05: {
    runtime, storage, sample, dbName: storage.dbName, create: runtime.create, open: runtime.open,
    initial: sample.initial, request: sample.request,
  } })
} else {
  display().catch(error => status('error', String(error)))
}
