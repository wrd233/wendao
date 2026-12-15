import { inspect, type Book } from '../assets'
import type { ItemId, Position, Subject } from '../contracts'
import { consumeLot, receiveLot, TREASURE_OWNER } from '../treasures'

// J3 is a separate visit, not a tower victory. There is deliberately no Frontier
// or prize parameter on this API. A note knows a route, never a right to farm.
export const BRANCH_HOOK = 'item:G12-枝钩'
export const COMMON_MOSS = 'batch:G12-普通苔'
const season = '景和元年春'
const lotus: ItemId = `item:G12-寒潭浅岸-${season}-寒莲`

type Stele = Readonly<{
  original: '两深一浅'
  mode: 'untouched' | 'straight' | 'groove'
  inflow: number
  outflow: number
  retained: number
  observations: number
  learned: boolean
  mossSpent: number
}>
type Shore = Readonly<{
  previous: 486
  current: 32
  firstPrizeClaimed: true
  canDispatch: false
  season: typeof season
  phase: 'unknown' | 'shelter' | 'hooked' | 'safe' | 'stems'
  lotus: ItemId | null
  iceObserved: boolean
  lossAt: Position | null // actual broken-hook receipt, not a guessed real-world time
}>
export type Exploration = Readonly<{ stele: Stele; shore: Shore }>
export type ExploreAction = 'copy' | 'groove' | 'water' | 'low-water' | 'note' | 'hook' | 'dodge' | 'pick'

export function createExploration(book: Book): { state: Exploration; book: Book } {
  // A new case is seeded once. G05 reopens the saved state; it must not call
  // this as a reset against an existing book, even after a tool has been lost.
  const tools = receiveLot(book, BRANCH_HOOK, '枝钩', '浅岸取物', 1, '行囊', '旧案随身物')
  return {
    book: receiveLot(tools, COMMON_MOSS, '普通苔', '试石', 2, '行囊', '试石备苔'),
    state: {
      stele: { original: '两深一浅', mode: 'untouched', inflow: 0, outflow: 0,
        retained: 0, observations: 0, learned: false, mossSpent: 0 },
      shore: { previous: 486, current: 32, firstPrizeClaimed: true, canDispatch: false,
        season, phase: 'unknown', lotus: null, iceObserved: false, lossAt: null },
    },
  }
}

function requireInBag(book: Book, id: Subject, name: string) {
  const { owner, holder, use, free, lot } = inspect(book, id, TREASURE_OWNER)
  if (!owner || !holder || !use || !lot || lot.placement.kind !== 'stock' || lot.site !== '行囊' ||
    lot.asset.title.kind !== 'sole' || lot.material.name !== name || !free || free.value === '0') {
    throw new Error(`行囊里没有本人可用的${name}`)
  }
}

// Only the test stone changes. A new cut is not itself a qualifying change
// of water, and a bad observation breaks the run without erasing knowledge.
function flow(stone: Stele, mode: 'straight' | 'groove', inflow: number, observe: boolean): Stele {
  const retained = mode === 'groove' ? Math.min(2, inflow) : 0
  const observations = observe && retained === 2 ? Math.min(2, stone.observations + 1) : 0
  return { ...stone, mode, inflow, outflow: inflow - retained, retained, observations,
    learned: stone.learned || observations === 2 }
}

export function explore(state: Exploration, book: Book, action: ExploreAction): { state: Exploration; book: Book } {
  let { stele, shore } = state
  switch (action) {
    case 'copy':
      requireInBag(book, COMMON_MOSS, '普通苔')
      book = consumeLot(book, COMMON_MOSS, 1, '试石照刻，直泄苔枯')
      stele = { ...flow(stele, 'straight', 4, false), mossSpent: stele.mossSpent + 1 }
      break
    case 'groove':
      if (stele.mode === 'untouched') throw new Error('先照刻，看苔色与接水碗')
      stele = flow(stele, 'groove', 4, false)
      break
    case 'water':
    case 'low-water':
      if (stele.mode !== 'groove') throw new Error('先在试石改刻回槽')
      // Re-read at a real change of flow, not two clicks on the same sample.
      stele = flow(stele, 'groove', action === 'low-water' ? 1 : stele.inflow === 3 ? 5 : 3, true)
      break
    case 'note':
      if (shore.phase === 'unknown') shore = { ...shore, phase: 'shelter' }
      break
    case 'hook':
      if (shore.phase !== 'shelter') throw new Error('先循旧笔记，按水痕辨背风处')
      requireInBag(book, BRANCH_HOOK, '枝钩')
      shore = { ...shore, phase: 'hooked' }
      break
    case 'dodge':
      if (shore.phase !== 'hooked') throw new Error('要先带上枝钩')
      requireInBag(book, BRANCH_HOOK, '枝钩')
      shore = { ...shore, phase: 'safe', iceObserved: true }
      break
    case 'pick': {
      // Check the origin, not just current inventory. Selling or consuming
      // the lotus cannot reset the spot, nor can a stale pre-harvest view.
      if (shore.phase === 'stems') return { state, book }
      if (!book.history.some(m => m.request.subject === lotus && m.request.action.kind === 'receive')) {
        if (shore.phase !== 'safe' && shore.phase !== 'hooked') throw new Error('还未带枝钩到浅岸')
        requireInBag(book, BRANCH_HOOK, '枝钩')
        if (shore.phase === 'hooked') {
          book = consumeLot(book, BRANCH_HOOK, 1, '未避落冰，冰折枝钩')
          shore = { ...shore, phase: 'shelter', iceObserved: true, lossAt: book.history.at(-1)!.request.position }
          break
        }
        book = receiveLot(book, lotus, '寒莲', '浅岸独采', 1, '行囊', `寒潭背风浅岸 · ${season} · 留余茎`)
      }
      shore = { ...shore, phase: 'stems', lotus }
      break
    }
    default: throw new Error('没有这条探幽路')
  }
  return { state: { stele, shore }, book }
}
