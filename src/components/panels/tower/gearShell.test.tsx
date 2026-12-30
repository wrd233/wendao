import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi, afterEach } from 'vitest'
import { createInitialState } from '../../../engine/saveEngine'
import { projectLifetime, readLifetime } from '../../../engine/natalCraft/lifetime/core'
import { SceneUiContext } from '../../layout/SceneUi'
import Stage from '../../relic/Stage'
import { useWorldStore } from '../../../store/worldStore'

// React SSR reads getInitialState. Feed the same fixture to the hook and the original-item API.
vi.mock('../../../store/worldStore', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../store/worldStore')>()
  const store = actual.useWorldStore
  return {
    ...actual,
    useWorldStore: Object.assign((select = (s: unknown) => s) => select(store.getState()), store),
  }
})
const noop = () => {}
const initial = useWorldStore.getState()
afterEach(() => useWorldStore.setState(initial))
it.each([
  [0, 0, '强化 0 / 20', '强化'],
  [1, 14, '强化 14 / 20', '强化'],
  [2, 20, '强化 20 / 20', '升星突破 · 1★ → 2★'],
] as const)('境界 %i，强化 %i 重，极简藏剑阁主钮语义与零剧透守卫', (realmIndex, enhance, progressText, ctaText) => {
  let s = createInitialState(17)
  if (enhance > 0) {
    const b = readLifetime(s)
    b.items[0].enhance = enhance
    s = { ...s, ...projectLifetime(s, b) }
  }
  useWorldStore.setState({ ...s, realmIndex, spiritStones: 5000 })
  const html = renderToStaticMarkup(
    <SceneUiContext.Provider
      value={{
        memory: { current: new Map() },
        guide: null,
        back: null,
        sheet: null,
        tracking: 'off',
        track: noop,
        openSheet: noop,
        closeSheet: noop,
        navigateTo: noop,
        returnToHub: noop,
        followGuide: noop,
        dismissGuide: noop,
      }}
    >
      <Stage inspect={noop} library={noop} />
    </SceneUiContext.Provider>,
  )
  expect(html).toContain('全身装备槽位')
  expect(html).toContain('金丹启')
  expect(html).toContain('元婴启')
  expect(html).toContain('全部法宝图录')
  expect(html).toContain('下一阶')
  expect(html).toContain(progressText)
  expect(html).toContain(ctaText)
  expect(html).toContain('data-relic-grow')
  if (realmIndex === 0 && enhance === 0) {
    expect(html).toContain('data-guide="gear-inspect"')
    expect(html).not.toMatch(/器魄|器灵修为|闲置炼魄|另铸青竹剑|铭纹|器传|入塔试剑|问剑牌局/)
  }
})
vi.mock('../../opening', () => ({ useOpening: () => ({}) }))
