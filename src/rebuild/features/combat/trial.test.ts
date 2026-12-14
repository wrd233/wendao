import { describe, expect, it } from 'vitest'
import { validBookmark } from './index'
import { advance, iceTraces, original, recover } from './trial'

describe('寒潭 · 只存读到哪一击', () => {
  it('从原局白痕精确还原，落在同刻的回剑而非下一招神通', () => {
    expect(recover(null)).toEqual(original)
    expect(iceTraces.map(t => t.seconds)).toEqual([0.9, 2.9, 6.9, 8.9, 12.9])
    for (const { step, seconds } of iceTraces) {
      const resumed = recover({ style: '照水', step })
      expect(resumed.events.at(-1)).toMatchObject({ seconds, move: '回', contact: '冰' })
      expect(advance(resumed, 'fast')).toEqual(original)
    }
    const cut = recover({ style: '照水', step: iceTraces[1].step })
    expect(advance(cut, 'next').events.at(-1)).toMatchObject({ seconds: 2.9, move: '神' })
  })

  for (const style of ['照水', '迟归'] as const) {
    it(style + ' · 每个断点续读、逐击、快进的结局相同，反复试影无奖', () => {
      let frame = recover({ style, step: 0 })
      const final = advance(frame, 'fast')
      for (let n = 0; n <= final.events.length; n++) {
        const mark = JSON.parse(JSON.stringify({ style, step: n }))
        expect(validBookmark(mark)).toBe(true)
        expect(recover(mark)).toEqual(frame)
        expect(advance(frame, 'fast')).toEqual(final)
        expect(frame.rewards).toEqual([])
        frame = advance(frame, 'next')
      }
      expect(frame).toEqual(final)
    })
  }

  it('不接纳篡改结果、越界或剑式不符的书签', () => {
    expect(validBookmark(null)).toBe(false)
    for (const mark of [{ style: '照水', step: 25 }, { style: '迟归', step: 19 },
      { style: '照水', step: 1, rewards: [1] }, { style: '照水', step: '1' },
      { style: '迟归', step: 0.5 }, { style: '照水', step: -1 }, { style: '未知', step: 0 }]) {
      expect(validBookmark(mark)).toBe(false)
      expect(() => recover(mark as Parameters<typeof recover>[0])).toThrow('无效的寒潭书签')
    }
  })
})
