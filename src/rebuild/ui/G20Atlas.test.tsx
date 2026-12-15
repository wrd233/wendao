import { renderToStaticMarkup as render } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { grandDomain, grandOrder, initialGrand, inspectGrand, migrationTime } from '../app/grand'
import { prepare } from '../runtime/commands'
import { G20Atlas } from './G20Atlas'
import { G20Gear } from './G20Gear'
import { WorkshopPane } from './G20GearWorkshop'

const quiet = () => { throw Error('只读图谱不应发令') }
const actions = { run: quiet, go: quiet, onTrial: quiet, canWrite: false }
const start = () => inspectGrand(initialGrand('lujin', migrationTime))!

describe('G20 · 十四域与千器只读投影', () => {
  it('十四域全收，首域能定位玄鳞、巡王和狼母，远域能寻六峰影', () => {
    const game = start()
    const untouched = structuredClone(game)
    const sheet = render(<G20Atlas {...actions} game={game} />)
    expect(sheet.match(/data-action="atlas-domain-\d+"/g)).toHaveLength(14)
    expect(sheet).toContain('5 · 玄鳞妖蟒')
    expect(sheet).toContain('巡王')
    expect(sheet).toContain('青岚狼母')
    expect(sheet).toContain('不计真赏')
    expect(game).toEqual(untouched)
    // Test only the reader's projection. This never grants a real passage.
    const tower = game.activities.tower
    const high = { ...game, activities: { ...game.activities, tower: { ...tower,
      frontier: { ...tower.frontier, cleared: 999, peak: 999 } } } }
    const summit = render(<G20Atlas {...actions} game={high} />)
    expect(summit).toContain('第 1000 层')
    expect(summit.match(/· 峰影 ·/g)).toHaveLength(6)
    expect(summit).toContain('990 · 峰影 · 三笔')
  })

  it('寒潭第六拍转冰，逐拍预告仅列未来六拍', () => {
    const game = start()
    const tower = game.activities.tower
    const cold = { ...game, activities: { ...game.activities, tower: { ...tower,
      frontier: { ...tower.frontier, cleared: 49, peak: 50 } } } }
    const sheet = render(<G20Atlas {...actions} game={cold} />)
    expect(sheet).toContain('6 拍后转冰')
    expect(sheet).toContain('历世曾至 · 今世未过')
    const beats = [...sheet.matchAll(/<small>\+(\d)<\/small> (.)<\/li>/g)].map(m => m[1] + m[2])
    expect(beats).toEqual(['1常', '2常', '3常', '4常', '5常', '6冰'])
  })

  it('无真器仍可阅五十四器、十二印与十二纹，不显示可提交的假工单', async () => {
    const s = initialGrand('lujin', migrationTime)
    const cmd = grandOrder(s, { kind: 'gift', action: 'loan' }, 'op:G20-图鉴-借剑')
    const handoff = await prepare(s, cmd, { ...s.sources }, grandDomain)
    if ('kind' in handoff) throw Error(handoff.kind)
    handoff.review(s)
    expect(handoff.receipt.result.status).toBe('accepted')
    const game = inspectGrand(handoff.snapshot)!
    const entry = render(<G20Gear {...actions} game={game} />)
    expect(entry.match(/<option/g)).toHaveLength(54)
    for (const room of ['定作', '铭雷'] as const) {
      const options = render(<WorkshopPane {...actions} room={room} focus="" inspect={quiet} game={game} />)
      expect(options).toContain('只读图谱')
      expect(options.match(/<option/g)).toHaveLength(12)
      expect(options).not.toContain('forge-commit')
    }
  })
})
