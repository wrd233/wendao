import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { cancelMigration, previewMigration } from '../../game/migration'
import { initialGrand, inspectGrand } from '../app/grandCore'
import { legacySample, migrationTime } from '../app/grandMigration'
import { Difference, sourceBoundary } from './Opening'
import { Summit, inscription, plainNews } from './Summit'
import { Waypoints, places } from './controls'
import { Sheet } from './Sheet'
import type { Reading } from './demo'

describe('G17 · a readable single-scroll landing', () => {
  it.each(['fresh', 'lujin'] as const)('renders live %s balances and one suggested direction', start => {
    const game = inspectGrand(initialGrand(start, migrationTime))!
    const html = renderToStaticMarkup(<Summit game={game} go={() => {}} />)
    expect(html.match(/data-primary="true"/g)).toHaveLength(1)
    expect(html).toContain(start === 'fresh' ? '炼气' : '元婴')
    expect(html).toContain(start === 'fresh' ? '吐纳' : '青灵草')
    expect(html).toContain(start === 'fresh' ? '75' : '900')
    for (const label of ['灵气', '神识', '灵石', '洞府', '锁妖塔', '九州行程', '长生录账本']) expect(html).toContain(label)
    if (start === 'lujin') expect(html).toContain('芦津旧约封存 900 石，随身可支 0 石')
    else expect(html).not.toContain('芦津旧约封存')
    expect(inscription(game)).toContain('景和元年')
    expect(inscription({ ...game, time: 3_600_000 })).toContain('2月1日')
    expect(html).not.toContain('op:')
  })

  it('shows the operation and checksum in the ledger only, not the mountain summary', () => {
    const snapshot = initialGrand('lujin', migrationTime)
    const game = inspectGrand(snapshot)!
    const operation = snapshot.world.receipts[0].command.operation
    const reading: Reading = {
      mode: 'writer', pending: false, message: '', diagnostic: null, uncertain: false,
      view: { snapshot, pointer: 'root', epoch: '1', branch: 'branch', previous: null, checksum: 'a'.repeat(64),
        irreversible: null, forkedFrom: null, originalHash: null, originalPointer: null },
      game: game.evening,
    }
    const latest = '一炉已成 · ' + operation
    const home = renderToStaticMarkup(<Summit game={{ ...game, latest }} go={() => {}} />)
    expect(home).toContain('一炉已成')
    expect(home).not.toContain(operation)
    expect(plainNews('一炉已成 · 67fbe232-bea6-4fc6-a22e-f2c3a171eff3')).toBe('一炉已成')
    expect(plainNews('一炉已成 · ' + 'a'.repeat(64))).toBe('一炉已成')
    const ledger = renderToStaticMarkup(<Sheet reading={reading} grand={game} still={false} error=""
      dismiss={() => {}} paper={{ kind: 'receipt' }} />)
    expect(ledger).toContain(operation)
    expect(ledger).toContain('a'.repeat(64))
    expect(ledger.match(/<dialog/g)).toHaveLength(1)
  })

  it('keeps dedicated production, gift, battle, world and personal routes distinct', () => {
    const required = ['home', 'cultivation', 'cave', 'tower', 'fight', 'friend', 'book', 'mirror', 'rebirth', 'sect', 'world', 'chronicle', 'heaven']
    expect(places(false).map(d => d[0]).sort()).toEqual([...required].sort())
    expect(places(true).map(d => d[0]).sort()).toEqual([...required, 'field'].sort())
    const nav = renderToStaticMarkup(<Waypoints page="play" lujin />)
    expect(nav.match(/aria-current="page"/g)).toHaveLength(1)
    expect(nav).toMatch(/data-action="nav-fight"[^>]+aria-current="page"/)
  })

  it('reads a selected V21 at its own boundary and does not mislabel a damaged copy', async () => {
    const bytes = legacySample('v21')
    const preview = await previewMigration(bytes, sourceBoundary(bytes))
    expect(sourceBoundary(bytes)).toBe(migrationTime)
    const html = renderToStaticMarkup(<Difference preview={preview} />)
    expect(html).toContain('7 → 91')
    expect(html).toContain('5 → 35')
    expect(html).toContain('尚未落笔')
    cancelMigration(preview)
    const broken = bytes.slice(0, -2)
    const refused = await previewMigration(broken, sourceBoundary(broken))
    const failure = renderToStaticMarkup(<Difference preview={refused} />)
    expect(failure).toContain('此卷只读')
    expect(failure).not.toContain('尚未落笔')
    expect(refused.originalBytes).toEqual(broken)
  })
})
