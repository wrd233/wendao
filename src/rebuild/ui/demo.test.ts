import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { ms } from '../../game/contracts'
import { beginGift, commandForGift, describeGift, planGift } from '../../game/relationships'
import { eveningWorld, initialEvening, inspectEvening } from '../app'
import { Chapter } from './Chapters'
import { Sheet, type Paper } from './Sheet'
import { destinations, first, group, type Page } from './controls'
import { PageGate, canWrite, phase, type Reading, type Request } from './demo'
import {
  fieldStops, firstReturn, heldSpell, hitLabel, iceMarks, latestDelivery, nextDelay, rematch, seconds, swordLine,
} from './evening'

// A view over the real G10 opening snapshot. Only the host handles IDB;
// this suite verifies its consumer, and the browser suite exercises storage.
const snapshot = initialEvening()
const initial: Reading = {
  mode: 'writer', pending: false, message: '', uncertain: false, diagnostic: null,
  view: { snapshot, epoch: '1', pointer: 'head', branch: 'root', checksum: 'unused',
    previous: null, irreversible: null, forkedFrom: null, originalPointer: null, originalHash: null },
  game: inspectEvening(snapshot),
}
const chapter = (page: Page, reading = initial) => renderToStaticMarkup(createElement(Chapter, {
  frame: first(page), reading, playing: false, seek: vi.fn(),
}))
const sheet = (paper: Paper, reading = initial) => renderToStaticMarkup(createElement(Sheet, {
  paper, reading, dismiss: vi.fn(), still: false, error: '',
}))

describe('one journal over the R2 world', () => {
  it.each(destinations.map(d => d[0]))('offers one main action on %s', page => {
    expect(chapter(page).match(/data-primary="true"/g)).toHaveLength(1)
    expect(group(page)).toBe(page)
  })
  it('has no phantom harvest, victory or delivery on a new save', () => {
    expect(chapter('home')).toContain('聚气丹 0')
    expect(chapter('cave')).toContain('未播种')
    expect(chapter('cave')).not.toContain('data-action="advance-')
    expect(chapter('win')).toBe('')
    expect(latestDelivery(snapshot.world.receipts)).toBeNull()
    expect(snapshot.world.receipts).toHaveLength(4)
  })
  it('inserts the actual next instant once and never revisits a past bookmark', () => {
    expect(fieldStops(ms(400000n), ms(490000n)).map(seconds)).toEqual(['490', '580', '600', '800', '980'])
    expect(fieldStops(ms(800000n), ms(830001n)).map(seconds)).toEqual(['830.001', '980'])
    expect(fieldStops(ms(980000n), ms(980000n))).toEqual([])
    expect(fieldStops(ms(980000n), null)).toEqual([])
    expect(seconds(ms(9007199254740993n))).toBe('9007199254740.993')
  })
  it.each([
    ['loan', '沈砚', '清玄借持', '900'], ['gift', '清玄', '已赠出', '375'], ['carry', '沈砚', '随新身封护', '75'],
  ] as const)('projects the same actual %s rights on all three surfaces', (path, owner, note, stones) => {
    const ledger = beginGift(eveningWorld)
    const gift = describeGift(planGift(ledger, commandForGift(ledger, path, 'op:mirror'))!.next)
    const reading = { ...initial, game: { ...initial.game, gift } }
    expect(swordLine(gift)).toContain('候潮现主为' + owner)
    for (const page of ['home', 'book', 'fight'] as const) expect(chapter(page, reading)).toContain(note)
    expect(chapter('book', reading)).toContain(stones + ' 石')
    expect(chapter('mirror', reading)).not.toContain('data-action="preview"')
    expect(chapter('fight', reading)).toContain('不发真赏')
  })
  it('binds a reset dialog to the original G05 pointer', () => {
    const seen = { ...initial.view, pointer: 'prior' }
    const html = sheet({ kind: 'reset', seen })
    expect(html).toContain('旧预览失效')
    expect(html).toMatch(/<button[^>]*data-action="confirm-reset"[^>]*disabled/)
    expect(html.match(/<dialog/g)).toHaveLength(1)
  })
  it('disables writes without preventing a reader from consulting the record', () => {
    const observer = { ...initial, mode: 'observer' as const }
    expect(chapter('cave', observer)).toMatch(/<button[^>]*data-action="seed"[^>]*disabled/)
    expect(chapter('book', observer)).toMatch(/<button[^>]*data-action="loan"[^>]*disabled/)
    expect(sheet({ kind: 'receipt' }, observer)).toContain(snapshot.world.receipts[0].command.operation)
  })
})

describe('actual trial reports, not fixed replay arrays', () => {
  const { original } = initial.game.combat.reports
  it('retains the two 2.9s events and five genuine returns against ice', () => {
    expect(original.events).toHaveLength(24)
    expect(original.events.filter(h => h.seconds === 2.9).map(h => h.amount)).toEqual([92.16, 288])
    const ice = iceMarks(original)
    expect(ice.map(h => h.seconds)).toEqual([0.9, 2.9, 6.9, 8.9, 12.9])
    expect(ice.every(h => hitLabel(h) === '回剑撞冰' && h.amount === 92.16)).toBe(true)
    expect(original).toMatchObject({ seconds: 14.4, foeHp: 163.2, selfHp: 0 })
  })
  it('does not skip a zero-delay event, nor schedule beyond the terminal hit', () => {
    const at = original.events.findIndex(h => h.seconds === 2.9)
    expect(nextDelay(original, at + 1)).toBe(0)
    expect(nextDelay(original, original.events.length)).toBeNull()
    expect(nextDelay(rematch, 1)).toBe(1300)
  })
  it('explains the changed timing without substituting the gap damage for the final hit', () => {
    expect(rematch.events).toHaveLength(18)
    expect(firstReturn(rematch)).toMatchObject({ seconds: 1.6, amount: 823.68, foeHp: 5416.32, selfHp: 4800 })
    expect(rematch.events.filter(h => h.contact === '露').map(h => h.seconds)).toEqual([1.6, 3.6, 7.6, 9.6])
    expect(rematch.events.at(-1)).toMatchObject({ seconds: 11.6, contact: '常', amount: 624, foeHp: 0, selfHp: 1200 })
    expect(group('play')).toBe('fight')
    expect(group('win')).toBe('fight')
  })
  it('computes the hold comparison without changing the saved fight', () => {
    expect(heldSpell(33).cast).toMatchObject({ seconds: 3.3, contact: '冰' })
    expect(heldSpell(34).cast).toMatchObject({ seconds: 3.4, contact: '露' })
    expect(initial.game.combat.reports.late).toBeNull()
  })
})

describe('the UI never upgrades stale intent or manufactures a successful result', () => {
  const action: Request = { kind: 'gift', action: 'loan' }
  const seen = initial.view
  function host(reading = initial) {
    return { current: () => reading, run: vi.fn(async (_: Request) => true) }
  }
  it.each(['pointer', 'branch', 'epoch'] as const)('rejects a changed %s before dispatch', async key => {
    const desk = host()
    expect(await new PageGate().submit(desk, action, { ...seen, [key]: 'prior' })).toBe('stale')
    expect(desk.run).not.toHaveBeenCalled()
  })
  it.each(['observer', 'readonly'] as const)('blocks ordinary commands in %s mode', async mode => {
    const desk = host({ ...initial, mode })
    expect(await new PageGate().submit(desk, action, seen)).toBe('unavailable')
    expect(desk.run).not.toHaveBeenCalled()
  })
  it('blocks ambiguous writes, while allowing the host to reconcile the original operation', async () => {
    const desk = host({ ...initial, uncertain: true })
    expect(phase(desk.current(), '')).toBe('error')
    const gate = new PageGate()
    expect(await gate.submit(desk, action, seen)).toBe('unavailable')
    expect(await gate.submit(desk, { kind: 'retry' }, seen)).toBe('accepted')
    expect(desk.run).toHaveBeenCalledExactlyOnceWith({ kind: 'retry' })
  })
  it('does not dispatch while the host is refreshing', async () => {
    const desk = host({ ...initial, pending: true })
    expect(phase(desk.current(), '')).toBe('submitting')
    expect(await new PageGate().submit(desk, action, seen)).toBe('busy')
    expect(desk.run).not.toHaveBeenCalled()
  })
  it('never treats a damaged or unreadable save as a blank writable game', () => {
    expect(canWrite({ ...initial, game: null, view: null })).toBe(false)
    expect(canWrite({ ...initial, diagnostic: 'checksum' })).toBe(false)
    expect(phase({ ...initial, diagnostic: 'checksum' }, '')).toBe('error')
  })
  it('locks synchronously and detaches a late response without cancelling a real write', async () => {
    const gate = new PageGate()
    const desk = host()
    let release!: () => void
    desk.run.mockImplementationOnce(() => new Promise(resolve => { release = () => resolve(true) }))
    const firstWrite = gate.submit(desk, action, seen)
    expect(await gate.submit(desk, action, seen)).toBe('busy')
    gate.leave()
    expect(await gate.submit(desk, action, seen)).toBe('busy')
    release()
    expect(await firstWrite).toBe('detached')
    expect(desk.run).toHaveBeenCalledExactlyOnceWith(action)
  })
  it('retains denial and failure as distinct outcomes and releases the gate', async () => {
    const gate = new PageGate()
    const desk = host()
    desk.run.mockResolvedValueOnce(false).mockRejectedValueOnce(new Error('unavailable'))
    expect(await gate.submit(desk, action, seen)).toBe('denied')
    await expect(gate.submit(desk, action, seen)).rejects.toThrow('unavailable')
    expect(await gate.submit(desk, { kind: 'refresh' }, seen)).toBe('accepted')
  })
})
