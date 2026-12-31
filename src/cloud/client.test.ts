import { afterEach, describe, expect, it, vi } from 'vitest'
import { createInitialState, parseSave, resumeCultivation, SAVE_KEY, serializeSave } from '../engine/saveEngine'
import { meridianKey, openMeridianPage, sealMeridianPage } from '../engine/meridianDao/archive'
import { readMeridianBook, writeMeridianBook, type MeridianAction } from '../engine/meridianDao/records'
import { exportTiandao } from '../engine/chronicle/tiandaoExport'
import { STRATEGIES } from '../engine/meridianDao/strategies'
import { saveSession } from '../store/saveSession'
import { useWorldStore } from '../store/worldStore'
import {
  cloudErrorMessage, getBinding, previewSeal, restoreLocalBackup, restoreSeal, unbindSeal, uploadSeal,
} from './client'
import { packLocal, unpackCloud } from './envelope'
import { bindingKey, journalBackupKey, recoverCloudRestore, restoreSlots, txKey } from './recovery'
import { cloudHandler, memoryCloudStore } from './server'

const now = 1790000000000
const seal = '青霜 · 寒潭 · 听松 · 白露'
const slots = () => new Map<string, string>()
function open(files: Map<string, string>, stones = 80) {
  const reload = vi.fn()
  vi.stubGlobal('location', { reload })
  vi.stubGlobal('window', {})
  vi.stubGlobal('document', { hidden: false })
  vi.stubGlobal('localStorage', {
    setItem: (k: string, v: string) => { files.set(k, v) },
    getItem: (k: string) => files.get(k) ?? null,
    removeItem: (k: string) => { files.delete(k) },
  })
  vi.spyOn(Date, 'now').mockReturnValue(now)
  if (!files.has(SAVE_KEY)) {
    const s = resumeCultivation(createInitialState(now - stones * 10), now)
    files.set(SAVE_KEY, serializeSave({ ...s, spiritStones: stones }, now))
  }
  const loaded = saveSession.load()
  useWorldStore.setState({ ...loaded.state, saveStatus: loaded.saveStatus, saveEpoch: 0 })
  return reload
}
function enter(name: string) {
  const s = useWorldStore.getState()
  let book = readMeridianBook(s)
  const write = (action: MeridianAction) => {
    const result = writeMeridianBook(s, book, action)
    if (!result.ok) throw Error(result.error)
    book = result.book
  }
  write({ type: 'start', id: 1 })
  for (const move of STRATEGIES[1]) write({ type: 'move', move })
  write({ type: 'rename', name })
  write({ type: 'choose', act: 1, choice: 'lend' })
  write({ type: 'start', id: 2 })
  write({ type: 'move', move: STRATEGIES[2][0] })
  return book
}

function endpoint() {
  const handler = cloudHandler()
  const store = memoryCloudStore()
  const calls: Request[] = []
  const request = async (url: string, init: RequestInit) => {
    const req = new Request(new URL(url, 'https://game.example'), init)
    calls.push(req.clone())
    return handler(req, 'test', () => store)
  }
  vi.stubGlobal('fetch', request)
  return { request, calls }
}

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); saveSession.load() })

describe('道印只带主卷与受护的脉修手记', () => {
  it('保留原文与未竟试炼，错世、损坏页、伪证、额外键和旧版拒收', () => {
    const files = slots()
    open(files)
    const book = enter('问溪')
    const main = files.get(SAVE_KEY)!
    const snap = packLocal(main, '案头卷')
    expect(snap.env).toEqual({ version: 1, mainSaveRaw: main, companions: { [meridianKey]: files.get(meridianKey) } })
    const restored = unpackCloud(JSON.stringify(snap.env), '案头卷')
    expect(restored.page?.active?.history).toEqual(book.active?.history)
    const page = openMeridianPage(useWorldStore.getState())!.page
    for (const broken of [
      '{', files.get(meridianKey)!.replace('问溪', '蛰龙'),
      sealMeridianPage({ ...page, owner: { ...page.owner, seed: 7 } }),
      sealMeridianPage({ ...page, actNames: { 1: 'abc' } }),
      sealMeridianPage({ ...page, named: { life: 1, year: 99, start: 1 } }),
      sealMeridianPage({ ...page, proofs: [{ ...page.proofs[0], history: [] }] }),
      sealMeridianPage({ ...page, active: { id: 6, history: [] } }),
    ]) {
      expect(() => unpackCloud(JSON.stringify({ ...snap.env, companions: { [meridianKey]: broken } }), '案头卷')).toThrow()
    }
    for (const change of [
      ...[19, 20, 21, 23].map(schemaVersion => ({ mainSaveRaw: JSON.stringify({ ...JSON.parse(main), schemaVersion }) })),
      { mainSaveRaw: '{' }, { companions: { [bindingKey]: '偷渡' } }, { extra: 1 },
    ]) expect(() => unpackCloud(JSON.stringify({ ...snap.env, ...change }), '案头卷')).toThrow()
    files.set(meridianKey, '{')
    expect(() => packLocal(main, '案头卷')).toThrow()
  })

  it('跨端先对照后引卷，冲突必须再确认，替换前主卷与原手记均可找回', async () => {
    const { calls } = endpoint()
    const a = slots(), b = slots()
    open(a, 801)
    const book = enter('听松')
    expect((await uploadSeal(seal, 0)).kind).toBe('stored')
    const before = a.get(SAVE_KEY)
    const data = await calls[0].text()
    expect(calls[0].url).toBe('https://game.example/api/cloud-save')
    expect(calls[0].cache).toBe('no-store')
    expect(calls[0].redirect).toBe('error')
    expect(data).not.toMatch(/听松|mainSaveRaw|sealKey|proof|spiritStones|道印/)
    expect(getBinding()).toMatchObject({ seal, rev: 1 })
    const reload = open(b, 17)
    const other = enter('留月')
    const preserved = new Map(b)
    const preview = await previewSeal('青霜-寒潭-听松-白露')
    expect(b).toEqual(preserved)
    expect(preview.remote.summary.hasMeridianJournal).toBe(true)
    expect(getBinding()).toBeNull()
    await expect(restoreSeal({ ...preview })).rejects.toThrow()
    await restoreSeal(preview)
    expect(reload).toHaveBeenCalledTimes(1)
    expect(b.get(SAVE_KEY)).toBe(before)
    expect(b.has(txKey)).toBe(false)
    expect(b.has(journalBackupKey)).toBe(true)
    const backup = saveSession.beforeReplace()!
    expect(parseSave(backup)?.spiritStones).toBe(17)
    open(b)
    expect(readMeridianBook(useWorldStore.getState())).toEqual(book)
    expect(getBinding()).toMatchObject({ seal, rev: 1 })
    open(a)
    useWorldStore.setState({ spiritStones: 932 })
    expect((await uploadSeal(seal)).head.rev).toBe(2)
    open(b)
    const rejected = await uploadSeal(seal)
    expect(rejected).toMatchObject({ kind: 'conflict', head: { rev: 2 } })
    expect(getBinding()?.rev).toBe(1)
    await expect(uploadSeal(seal, 3)).rejects.toThrow()
    expect((await uploadSeal(seal, 2)).head.rev).toBe(3)
    expect(restoreLocalBackup('another')).toBe(false)
    expect(restoreLocalBackup(backup)).toBe(true)
    open(b)
    expect(useWorldStore.getState().spiritStones).toBe(17)
    expect(readMeridianBook(useWorldStore.getState())).toEqual(other)
    expect(getBinding()).toBeNull()
    open(a)
    unbindSeal()
    expect(getBinding()).toBeNull()
    expect((await uploadSeal(seal, 0)).kind).toBe('conflict')
    await expect(uploadSeal(seal, 3)).rejects.toThrow()
  }, 60000)

  it('六试、三折与题名均可跨设备重读，陈年印记改系在接收端的替换前旧卷', async () => {
    endpoint()
    const source = slots()
    open(source)
    const state = useWorldStore.getState()
    let book = enter('松雪回澜')
    const write = (action: MeridianAction) => {
      const result = writeMeridianBook(state, book, action)
      if (!result.ok) throw Error(result.error)
      book = result.book
    }
    for (const id of [2, 3, 4, 5, 6] as const) {
      write({ type: 'start', id })
      for (const move of STRATEGIES[id]) write({ type: 'move', move })
    }
    write({ type: 'choose', act: 2, choice: 'guard' })
    write({ type: 'choose', act: 3, choice: 'stone' })
    write({ type: 'heart', heart: '生息' })
    const expected = exportTiandao(state).meridian
    expect(expected).toHaveLength(4)
    expect(book.proofs).toHaveLength(6)
    const priorFence = openMeridianPage(state)!.page.owner.replaced
    await uploadSeal(seal, 0)
    const other = slots()
    open(other, 271)
    await restoreSeal(await previewSeal(seal))
    open(other)
    const restored = useWorldStore.getState()
    expect(openMeridianPage(restored)!.page.owner.replaced).not.toBe(priorFence)
    expect(readMeridianBook(restored)).toEqual(book)
    expect(exportTiandao(restored).meridian).toEqual(expected)
    expect(other.get(SAVE_KEY)).toBe(source.get(SAVE_KEY))
  }, 30000)

  it('已对照的云卷更新、伪造冲突摘要与本机变化均不能覆卷', async () => {
    const { request } = endpoint()
    const files = slots()
    open(files)
    await uploadSeal(seal, 0)
    const old = new Map(files)
    const preview = await previewSeal(seal)
    await uploadSeal(seal)
    await expect(restoreSeal(preview)).rejects.toThrow()
    open(old)
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      const result = await request(url, init)
      if (result.status !== 409) return result
      const body = await result.json()
      body.summary.realmName = '篡改'
      return Response.json(body, { status: 409 })
    })
    await expect(uploadSeal(seal)).rejects.toThrow()
    await expect(uploadSeal(seal, 2)).rejects.toThrow()
    const second = await previewSeal(seal)
    useWorldStore.setState({ saveEpoch: 2 })
    await expect(restoreSeal(second)).rejects.toThrow()
    expect(saveSession.beforeReplace()).toBeNull()
  }, 60000)

  it('写主卷时空间不足，原手记、保险、道印和主卷保全', async () => {
    endpoint()
    open(slots())
    enter('长河')
    await uploadSeal(seal, 0)
    const b = slots()
    open(b)
    const localBook = enter('清山')
    const view = await previewSeal(seal)
    const write = localStorage.setItem
    let seen = 0
    vi.spyOn(localStorage, 'setItem').mockImplementation((key, value) => {
      if (key === SAVE_KEY && ++seen === 2) throw new Error('quota')
      write(key, value)
    })
    await expect(restoreSeal(view)).rejects.toThrow()
    expect(seen).toBe(2)
    expect(readMeridianBook(useWorldStore.getState())).toEqual(localBook)
    expect(saveSession.beforeReplace()).toBeNull()
    expect(b.has(bindingKey) || b.has(txKey) || b.has(journalBackupKey)).toBe(false)
  }, 30000)

  it('中断恢复只看主卷落笔；已落笔不倒退、未落笔还原先前各页', () => {
    for (const committed of [false, true]) {
      const f = slots()
      open(f)
      const main = f.get(SAVE_KEY)!
      const undo = restoreSlots.map((k, i) => i % 2 === 0 ? '旧' + k : null)
      f.set(txKey, JSON.stringify([main, ...undo]))
      restoreSlots.forEach(k => f.set(k, '新'))
      if (committed) f.set(SAVE_KEY, serializeSave(createInitialState(now + 500), now + 500))
      recoverCloudRestore()
      recoverCloudRestore()
      expect(f.has(txKey)).toBe(false)
      expect(restoreSlots.map(k => f.get(k) ?? null)).toEqual(committed ? restoreSlots.map(() => '新') : undo)
    }
  })

  it('断网、静态站点、过大回复均以本地卷为准，不绑定、不显示技术细节', async () => {
    const files = slots()
    open(files)
    const original = new Map(files)
    for (const response of [
      () => { throw new Error('offline') },
      () => new Response('missing', { status: 404 }),
      () => new Response('unavailable', { status: 503 }),
      () => new Response('x'.repeat(400000), { headers: { 'content-type': 'application/json' } }),
    ]) {
      vi.stubGlobal('fetch', response)
      const message = await previewSeal(seal).then(() => '意外通过', cloudErrorMessage)
      expect(message).toMatch(/山雾未散|此卷太长/)
      expect(files).toEqual(original)
    }
  }, 30000)
})
