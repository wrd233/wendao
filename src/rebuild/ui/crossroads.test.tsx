import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { cancelMigration, previewMigration } from '../../game/migration'
import {
  arenaChallenge, grandDomain, grandOrder, initialGrand, inspectGrand, legacySample, migrationTime,
} from '../app/grand'
import { confirmed } from '../app/grandMigration'
import { ARENA_LIMIT, arenaResult, createArena, exportReplay, stepArena } from '../arena/engine'
import { prepare } from '../runtime/commands'
import { decodeSave, encodeSave } from '../storage'
import { BattleReceipt, FrostGate, practice } from './BattleCurtain'
import { DomainTower } from './DomainActivitiesTower'
import { Summit } from './Summit'
import { Waypoints, mainRoad, mainRoads, places, type Page } from './controls'

const markup = renderToStaticMarkup
const blank = () => {}
const labels = (html: string) => [...html.matchAll(/data-action="([^"]+)"/g)].map(m => m[1])
const get = (start: 'fresh' | 'lujin') => inspectGrand(initialGrand(start, migrationTime))!

describe('G20 · 七条路仍通向各卷', () => {
  it.each([false, true])('一条主路指示、一个已选章节，芦津=%s', lujin => {
    const pages: Page[] = [...places(lujin).map(([id]) => id), 'play', 'win', 'gear', 'market']
    for (const page of pages) {
      const nav = markup(<Waypoints area="main" page={page} lujin={lujin} />)
      expect(labels(nav)).toEqual(['nav-home', 'nav-cultivation', 'nav-cave', 'nav-tower',
        'nav-book', 'nav-sect', 'nav-chronicle'])
      expect(nav).toContain('aria-label="人间"')
      expect(nav.match(/aria-current=/g)).toHaveLength(1)
      expect(nav.match(/aria-keyshortcuts="Alt[+][1-7]"/g)).toHaveLength(mainRoads.length)
      const selected = nav.match(/data-action="nav-([^"]+)"[^>]*aria-current=/)?.[1]
      expect(selected).toBe(mainRoad(page))
      const both = markup(<Waypoints page={page} lujin={lujin} />)
      expect(both.match(/aria-current="page"/g)).toHaveLength(1)
      expect(new Set(labels(both)).size).toBe(labels(both).length)
    }
  })

  it('原有关键目的地仍可从相关场景一步进入，不必先开行至', () => {
    const lujin = get('lujin')
    const shortcuts = labels(markup(<Summit game={lujin} go={blank} />))
    for (const key of ['nav-field', 'nav-world', 'nav-fight']) expect(shortcuts).toContain(key)
    const tabs = (page: Page) => labels(markup(<Waypoints area="chapter" page={page} lujin />))
    expect(tabs('cultivation')).toEqual(['within-cultivation', 'nav-mirror', 'nav-rebirth', 'nav-heaven'])
    expect(tabs('book')).toEqual(['within-book', 'book-gear', 'book-market'])
    expect(tabs('sect')).toEqual(['within-sect', 'nav-friend', 'nav-world'])
    expect(tabs('field')).toContain('nav-field')
    const tower = labels(markup(<DomainTower game={lujin} canWrite go={blank} enter={blank}
      onTrial={blank} run={async () => false} />))
    for (const id of ['兵匣', '登塔', '镇妖', '探幽', '千层图谱']) expect(tower).toContain('tower-' + id)
    expect(tower).toContain('nav-fight')
    expect(tower).toContain('nav-world')
  })

  it('从大乘开卷直接赴天门，挂起后通过章节直返', async () => {
    const sample = await previewMigration(legacySample('summit'), migrationTime)
    const game = inspectGrand(initialGrand('legacy', migrationTime, confirmed(sample)))!
    cancelMigration(sample)
    expect(game.personal.self.growth.r).toBe(10)
    expect(labels(markup(<Summit game={game} go={blank} />))).toContain('nav-heaven')
    expect(labels(markup(<Waypoints page="heaven" />))).toContain('nav-heaven')
  })
})

describe('G20 · 真战交给卷册，仿影不持笔', () => {
  it('未过前关不启寒潭实战，试锋无签名、无自带倍率', () => {
    const game = get('fresh')
    const frost = markup(<FrostGate game={game} enter={blank} canWrite />)
    expect(frost).toMatch(/data-action="frost-enter"[^>]*disabled/)
    expect(frost).toContain('49 层')
    expect(practice(1000, '星轨', '乙')).toEqual({
      mode: 'trial', config: { floor: 1000, form: '周天', stance: '乙' },
    })
    expect(markup(<BattleReceipt game={game} />)).toBe('')
  })

  it('从一次 G05 真战的编解码结果重读战报，而非相信临时画面', async () => {
    const state = initialGrand('lujin', migrationTime)
    const challenge = arenaChallenge(state, 'tower', 'op:g20-账页')
    const end = stepArena(createArena(challenge.config), ARENA_LIMIT)
    const packet = { replay: exportReplay(end), result: arenaResult(end) }
    const cmd = grandOrder(state, { kind: 'arena', challenge, packet }, challenge.id, migrationTime)
    const accepted = await prepare(state, cmd, { ...state.sources }, grandDomain)
    if ('kind' in accepted) throw Error(accepted.kind)
    accepted.review(state)
    expect(accepted.receipt.result.status).toBe('accepted')
    const game = inspectGrand(await decodeSave(await encodeSave(accepted.snapshot)))!
    const report = markup(<BattleReceipt game={game} />)
    expect(report).toContain('第 1 层首通')
    expect(report).toContain('录像已核')
    expect(report).toContain('功德 1')
    expect(report).toContain('data-id="' + challenge.id + '"')
    expect(report.match(/<li>/g)).toHaveLength(packet.result.log.length)
    expect(labels(report)).toContain('arena-save-record')
    expect(markup(<Summit game={game} go={blank} />)).toContain('已过 1 层')
  })
})
