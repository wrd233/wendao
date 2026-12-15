import { describe, expect, it, vi } from 'vitest'
import { classify, ms, readCommand, readReceipt } from '../../../game/contracts'
import { initial, order, production, readProduction } from '../../../game/production'
import type { Session, View } from '../../runtime'
import { ProductionDesk, seconds, targetTime } from './desk'
import { ProductionScreen, startProduction } from './index'

const arrange = { kind: 'order', action: '确认播种续炉', at: ms(0n) } as const
const retry = { kind: 'retry' } as const

// Transport-only doubles: real G02 admission, G07 plan and receipt. Publication,
// aborted transactions and cross-page restoration use real IDB in verify.mjs.
async function transport() {
  const seed = initial()
  const first: View = {
    epoch: '1', branch: 'branch:one', pointer: 'original', checksum: 'first', snapshot: seed,
    previous: null, irreversible: null, forkedFrom: null, originalPointer: null, originalHash: null,
  }
  const command = order(seed, arrange.action, arrange.at)
  const result = await production.plan(seed, command)
  const receipt = readReceipt({ ...result.proposal, kind: 'receipt' })
  const committed: View = {
    ...first, pointer: 'new', previous: first.pointer, checksum: 'second',
    snapshot: {
      ...seed, domain: result.domain, sources: Object.fromEntries(result.touched.map(key => [key, '1'])),
      world: { ...seed.world, version: receipt.result.after, receipts: [receipt], cursor: result.cursor, assets: result.assets },
    },
  }
  production.validate(committed.snapshot)
  let head = first
  const submit = vi.fn<Session['submit']>(async raw => {
    const admitted = classify(head.snapshot.world, readCommand(raw), true)
    if (admitted.kind === 'replay') return { kind: 'replay', changes: [], receipt: admitted.prior }
    if (admitted.kind === 'rejected') return { kind: 'rejected', changes: [], reason: admitted.reason }
    head = committed
    return { kind: 'committed', changes: receipt.result.changes, receipt }
  })
  const port = {
    mode: 'writer' as const, diagnostic: null, submit,
    query: () => head, refresh: async () => head, takeOver: async () => head,
  }
  return { first, committed, submit, desk: new ProductionDesk(port, first), publish() { head = committed } }
}

describe('G07 可挂载交互与落笔边界', () => {
  it('公开组件与启动函数不会在导入时访问 DOM 或开档', () => {
    expect(ProductionScreen).toBeTypeOf('function')
    expect(startProduction).toBeTypeOf('function')
  })

  it('连点与回车在 React 重绘前已经互斥；处理中仍是旧投影', async () => {
    const { desk, submit, first, committed } = await transport()
    const pending = desk.run(arrange)
    expect(desk.current()).toMatchObject({ status: 'pending', view: first })
    await Promise.all([pending, desk.run(arrange), desk.run(retry), desk.run({ kind: 'read' })])
    expect(submit).toHaveBeenCalledTimes(1)
    expect(desk.current()).toMatchObject({ status: 'committed', view: committed })
    expect(readProduction(desk.current().view.snapshot).state.growing).toBe(true)
  })

  it('中断无回执：保留原画面，重读后仍能用同号、同来源、同分支提交', async () => {
    const { desk, submit, first } = await transport()
    submit.mockRejectedValueOnce(Error('aborted transaction'))
    await desk.run(arrange)
    expect(desk.current()).toMatchObject({ status: 'uncertain', view: first })
    await desk.run(arrange)
    expect(submit).toHaveBeenCalledTimes(1)
    await desk.run({ kind: 'read' })
    expect(desk.current().status).toBe('uncertain')
    await desk.run(retry)
    expect(submit.mock.calls[1]).toEqual(submit.mock.calls[0])
    expect(submit.mock.calls[1][2]).toBe('branch:one')
    expect(desk.current().view.snapshot.world.receipts).toHaveLength(1)
    expect(desk.current().status).toBe('committed')
  })

  it('原子写入后丢回包：旧指针留到原命令重试，重放只取原来一笔', async () => {
    const { desk, submit, publish, first, committed } = await transport()
    submit.mockImplementationOnce(async () => { publish(); throw Error('lost response') })
    await desk.run(arrange)
    expect(desk.current()).toMatchObject({ status: 'uncertain', view: first })
    await desk.run(retry)
    expect(submit.mock.calls[1]).toEqual(submit.mock.calls[0])
    expect(desk.current()).toMatchObject({ status: 'replay', view: committed })
    expect(desk.current().view.snapshot.world.receipts).toHaveLength(1)
  })

  it('被拒绝的请求不把另一笔变更当成自己的，须手动重读', async () => {
    const { desk, submit, publish, first, committed } = await transport()
    submit.mockImplementationOnce(async () => {
      publish()
      return { kind: 'rejected', reason: 'stale', changes: [] }
    })
    await desk.run(arrange)
    expect(desk.current()).toMatchObject({ status: 'rejected', view: first })
    await desk.run({ kind: 'read' })
    expect(desk.current()).toMatchObject({ status: 'open', view: committed })
  })

  it('按毫秒精确换算绝对时刻与步长，不用系统时钟或浮点舍入', () => {
    expect(targetTime('490')).toEqual(ms(490000n))
    expect(targetTime('90', ms(490000n))).toEqual(ms(580000n))
    expect(targetTime('0.001', ms(400000n))).toEqual(ms(400001n))
    expect(seconds('400001')).toBe('400.001')
    for (const bad of ['-1', '1.1111', '1e4', '', 'Infinity']) expect(() => targetTime(bad)).toThrow()
  })
})
