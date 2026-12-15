// R10 is the only publisher. All game-domain values are detached read models;
// consumers submit an intent, never a wallet, asset, outcome or fresh checkpoint.
import type { MigrationPreview, MigrationReport } from '../../game/migration'
import type { View, Mode } from '../runtime'
import type { GiftPreview } from './index'
import type { Game, Order } from './world'
import type { Personal, PersonalAction } from './personal'
import type { Activities, ActivitiesAction } from './activities'
import type { ClockState } from './clock'
import type { ClockField, FieldAction } from './clockField'
import type { Voyage, VoyageAction } from './voyage'
import type { ArenaLedger, ArenaAction } from './g20-arena'
import type { ForgeState, ForgeAction } from './g20-forge'

export type Start = 'fresh' | 'lujin' | 'legacy'
export type Grand = {
  start: Start
  summit: boolean
  migration: MigrationReport | null
  theme: 'ink' | 'paper'
  time: number
  wall: number
  clock: ClockState
  field: ClockField
  personal: Personal
  activities: Activities
  voyage: Voyage
  arena?: ArenaLedger
  forge?: ForgeState
  evening: Game
  summary: string
  latest: string
}

export type Move = Order | ActivitiesAction | FieldAction | VoyageAction | ArenaAction | ForgeAction
  | { kind: 'personal'; action: PersonalAction }
  | { kind: 'theme'; theme: Grand['theme'] }
  | { kind: 'advance'; ms: number }
  | { kind: 'resume'; wall: number }

export type GrandAction = Move
  | { kind: 'begin'; start: 'fresh' | 'lujin' }
  | { kind: 'legacy'; preview: MigrationPreview }
  | { kind: 'confirm'; preview: GiftPreview }
  | { kind: 'rollback' | 'refresh' | 'retry' | 'takeover' }

export type GrandState = {
  game: Grand | null
  view: View | null
  mode: Mode
  diagnostic: string | null
  pending: boolean
  uncertain: boolean
  message: string
}

export { GrandDesk, openGrand } from './grandSession'
export { grandWorld, initialGrand, grandOrder, grandDomain, inspectGrand, readGrandBook, arenaChallenge } from './grandCore'
export { legacySample, migrationTime } from './grandMigration'
export type { GiftPreview } from './index'

export { arenaStatus, type ArenaChallenge, type ArenaPurpose, type ArenaRecord, type ArenaAction } from './g20-arena'
export type { ForgeState, ForgeAction } from './g20-forge'
