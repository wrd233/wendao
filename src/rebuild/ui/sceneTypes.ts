import type { Grand, GrandAction, openGrand } from '../app/grand'
import type { Page } from './controls'

export type Desk = Awaited<ReturnType<typeof openGrand>>
export type SeenWorld = ReturnType<Desk['current']>
export type SceneProps = {
  game: Grand
  canWrite: boolean
  run: (action: GrandAction) => Promise<boolean>
  go: (page: Page) => void
}
