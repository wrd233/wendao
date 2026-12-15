import { renderToStaticMarkup as render } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { ThunderAction } from '../../../game/heaven'
import { Gate, Returned, Upper } from './Crossing'
import { Trial } from './Trial'
import { heavenWorld } from './runtime'
import { applyAction, newRecord, type HeavenRecord } from './runtimeState'
import type { PageProps } from './useHeaven'

// Render only the presentation over real domain records. G05 transactions,
// reloads and tab ownership are exercised separately in the browser verifier.
function props(record: HeavenRecord): PageProps {
  return {
    view: { ...record, version: '0', writer: true, pointer: 'render', branch: 'main', epoch: '1', receipts: 0 },
    go: () => { throw Error('navigation during render') },
    locked: false,
    run: async () => { throw Error('write during render') },
  }
}
const line: ThunderAction[] = ['引', '承', '承', '引', '消', '引', '引', '引', '引']
const begin = () => applyAction(newRecord(heavenWorld), { type: 'start' })
function arrive() {
  const ready = line.reduce((record, action) => applyAction(record, { type: 'strike', action }), begin())
  return applyAction(ready, { type: 'ascend', inheritance: '空核' })
}

describe('问鼎长生 · 单屏读卷', () => {
  it('预演可行不授证，护持只来自当前卷', () => {
    const seed = newRecord(heavenWorld)
    const before = JSON.stringify(seed)
    const text = render(<Trial {...props(seed)} draft={line} change={() => {}} />)
    expect(text).toContain('九击可过')
    expect(text).not.toContain('data-action="to-gate"')
    expect(JSON.stringify(seed)).toBe(before)
    const aided = newRecord('world:问鼎长生-g15:aided')
    expect(render(<Trial {...props(aided)} draft={null} change={() => {}} />)).toContain('护符 3 张，凝雷盏摄雷')
  })

  it('恢复挂起卷只有续上或退劫，不可直接答下一击', () => {
    const hit = applyAction(begin(), { type: 'strike', action: '引' })
    const paused = applyAction(hit, { type: 'pause' })
    const text = render(<Trial {...props(paused)} draft={null} change={() => {}} />)
    expect(text).toContain('data-action="resume"')
    expect(text).toContain('data-action="abort"')
    expect(text).not.toContain('data-action="guide"')
    expect(text).not.toContain('data-action="start"')
  })

  it('已登临只读原交割与雷劫，首次读后可从上界主动回凡', () => {
    const arrived = arrive()
    const text = render(<Gate {...props(arrived)} />)
    expect(text).toContain('data-action="read-result"')
    expect(text).toContain('666.5')
    expect(text).not.toContain('data-action="confirm-gate"')
    const seen = applyAction(arrived, { type: 'read' })
    expect(render(<Trial {...props(seen)} draft={null} change={() => {}} />)).toContain('九劫旧录')
    expect(render(<Upper {...props(seen)} />)).toContain('data-action="preview-return"')
  })

  it('回凡三页分别呈现新世、旧契与仙录，不提供重复登临或再发奖入口', () => {
    const seen = applyAction(arrive(), { type: 'read' })
    const returned = applyAction(seen, { type: 'return', carryItem: seen.ascension.core.subject })
    const page = props(returned)
    const gate = render(<Returned {...page} page="gate" />)
    expect(gate).toContain('当时 +92 源')
    expect(gate).toContain('道果 +18，携行：二代空核')
    expect(gate).not.toContain('data-action="confirm-gate"')
    expect(render(<Returned {...page} page="thunder" />)).toContain('尚未临劫')
    expect(render(<Returned {...page} page="abyss" />)).toContain('历世仙录')
  })
})
