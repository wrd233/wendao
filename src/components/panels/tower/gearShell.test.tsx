import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi, afterEach } from 'vitest'
import { createInitialState } from '../../../engine/saveEngine'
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
  [1, false, ['锋芒', '形态']],
  [2, false, ['锋芒', '形态', '器传']],
  [4, false, ['锋芒', '形态', '铭纹', '器传']],
  [1, true, ['锋芒', '形态', '铭纹']],
] as const)('境界 %i，旧词条 %s，主导航与检视锚点', (realmIndex, history, tabs) => {
  const s = createInitialState(17)
  if (history)
    s.relicAffixes.relic_wooden_sword = [
      { id: 'keen', grade: 2 },
      { id: 'fury', grade: 1 },
    ]
  useWorldStore.setState({ ...s, realmIndex })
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
      <Stage inspect={noop} climb={noop} />
    </SceneUiContext.Provider>,
  )
  const nav = html.match(/<nav.*?<\/nav>/)?.[0] ?? ''
  expect(nav.replace(/<[^>]+>/g, '')).toBe(tabs.join(''))
  expect(nav.match(/aria-pressed="true"/g)).toHaveLength(1)
  expect(html).toContain('data-guide="gear-inspect"')
  expect(html).toContain('data-relic-grow')
  if (realmIndex === 1 && !history) expect(html).not.toMatch(/旧藏|领取旧星|>精炼</)
})
vi.mock('../../opening', () => ({ useOpening: () => ({}) }))
