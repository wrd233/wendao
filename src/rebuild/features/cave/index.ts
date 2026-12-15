import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { CaveScreen } from './CaveScreen'

export { CaveScreen }
export { caveDomain, caveOf, caveWorld, initialCaveSave, intent, openCave, recoverCave, submitCave } from './adapter'
export type { CaveRecord, Order } from './actions'

export function startCave(host: HTMLElement): () => void {
  const root = createRoot(host)
  root.render(createElement(CaveScreen))
  return () => root.unmount()
}
