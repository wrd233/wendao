import { REALMS } from '../data/realms'
import { TRIALS } from '../data/meridianDao/titles'
import { parseSave, SCHEMA_VERSION } from '../engine/saveEngine'
import {
  availableHearts, meridianDate, meridianKey, openMeridianPage, ownsMeridianPage,
  sealMeridianPage, validChoices, validMeridianName, type MeridianPage,
} from '../engine/meridianDao/archive'
import { replayTrial } from '../engine/meridianDao/trial'
import { resumeSnapshot } from '../store/saveSession'
import type { GameState } from '../types/game'
import { isCloudSummary, type CloudSummary } from './protocol'
import { CloudFailure } from './seal'

const row = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)
const fields = (v: unknown, list: string): v is Record<string, unknown> => {
  const keys = list.split(' ')
  return row(v) && Object.keys(v).length === keys.length && keys.every(k => Object.hasOwn(v, k))
}
function reject(): never {
  throw new CloudFailure('卷页或随卷手记有损，未替换原卷。')
}

// The local page reader deliberately binds to its own localStorage. Never
// stage an untrusted import there just to validate it. Replay each turn and
// match the same date, name and choice constraints in a detached reader.
function journal(raw: string, state: GameState, main: string): MeridianPage {
  if (raw.length > 16384) return reject()
  const value: unknown = JSON.parse(raw)
  if (!fields(value, 'version owner revision proofs active name named heart choices actNames actDates check')) return reject()
  const { check, ...p } = value
  const { owner, proofs, active, named, choices, actNames, actDates } = p
  if (p.version !== 1 || !Number.isSafeInteger(p.revision) || typeof p.revision !== 'number' || p.revision < 1 ||
      !fields(owner, 'life start era seed replaced') || typeof owner.replaced !== 'number' ||
      owner.replaced !== (owner.replaced >>> 0) || !Array.isArray(proofs) || proofs.length > TRIALS.length ||
      !row(choices) || !row(actNames) || !row(actDates)) return reject()
  const now = meridianDate(state)
  function date(d: unknown, firstYear: number) {
    if (!row(d) || typeof d.life !== 'number' || !Number.isSafeInteger(d.life) ||
        d.life < 1 || d.life > now.life || typeof d.year !== 'number' || !Number.isSafeInteger(d.year)) return false
    const life = d.life === now.life ? { start: now.start, end: now.year } :
      state.lives?.history.find(h => h.life === d.life)
    return !!life && d.start === life.start && d.year >= Math.max(life.start, firstYear) && d.year <= life.end
  }
  let year = 1
  const years: number[] = []
  const outcomes = []
  for (const [i, entry] of proofs.entries()) {
    if (!fields(entry, 'life start year id route days rerouteDay history') || entry.id !== TRIALS[i].id ||
        !date(entry, year) || typeof entry.year !== 'number') return reject()
    const proof = replayTrial(TRIALS[i].id, entry.history)?.proof
    if (!proof || proof.route !== entry.route || proof.days !== entry.days || proof.rerouteDay !== entry.rerouteDay) return reject()
    outcomes.push(proof)
    year = entry.year
    years.push(year)
  }
  if (active !== null) {
    if (!fields(active, 'id history')) return reject()
    const trial = TRIALS.find(t => t.id === active.id)
    if (!trial || trial.id > proofs.length + 1) return reject()
    const replay = replayTrial(trial.id, active.history)
    if (!replay || (replay.status === 'won' && trial.id > proofs.length)) return reject()
  }
  if (proofs.length ? !validMeridianName(p.name) || !fields(named, 'life start year') || !date(named, years[0]) ||
      !availableHearts({ proofs }).some(h => h === p.heart) :
      p.name !== '' || named !== null || p.heart !== '守神') return reject()
  if ([choices, actNames, actDates].some(records => Object.keys(records).some(k => !['1','2','3'].includes(k)))) return reject()
  for (const act of [1, 2, 3] as const) {
    if (!(act in choices)) {
      if (act in actNames || act in actDates) return reject()
      continue
    }
    if (!validChoices({ proofs: outcomes, choices: {} }, act).some(c => c === choices[act]) ||
        !validMeridianName(actNames[act]) || !fields(actDates[act], 'life start year') ||
        !date(actDates[act], years[2 * act - 2])) return reject()
  }
  // At this point all fields except the primary identity and original seal
  // have been reconstructed. Use the game's own checks for both.
  const page = p as unknown as MeridianPage
  if (!ownsMeridianPage(page.owner, main) || !Number.isSafeInteger(check) || sealMeridianPage(page) !== raw) return reject()
  return page
}

function acceptMain(raw: string) {
  const content: unknown = JSON.parse(raw)
  if (!row(content) || content.schemaVersion !== SCHEMA_VERSION || !Number.isSafeInteger(content.lastSavedAt) ||
      typeof content.lastSavedAt !== 'number' || content.lastSavedAt < 0 ||
      !Number.isSafeInteger(content.reincarnationCount) || !Number.isSafeInteger(content.ascensionCount)) return reject()
  const state = parseSave(raw)
  if (!state || !resumeSnapshot(state)) return reject()
  return state
}

interface Envelope {
  version: 1
  mainSaveRaw: string
  companions: { [meridianKey]?: string }
}

function validated(env: Envelope, state: GameState, deviceLabel: string) {
  const raw = env.companions[meridianKey]
  const page = raw === undefined ? null : journal(raw, state, env.mainSaveRaw)
  const summary: CloudSummary = {
    realmName: REALMS[state.realmIndex].name, lifeNumber: state.reincarnationCount + 1,
    bestWave: Math.max(state.bestTowerWave, state.towerPeakWave), deviceLabel, hasMeridianJournal: !!page,
  }
  if (!isCloudSummary(summary)) return reject()
  return { env, page, summary, updatedAt: state.lastSavedAt }
}

export type Snapshot = ReturnType<typeof validated>

export function packLocal(mainSaveRaw: string, deviceLabel: string): Snapshot {
  try {
    const state = acceptMain(mainSaveRaw)
    const local = openMeridianPage(state)
    if (!local) return reject()
    // Old identities and finished lifetimes are resolved by the existing
    // local reader; do not transfer another character's stale journal.
    const companions = local.page.revision ? { [meridianKey]: sealMeridianPage(local.page) } : {}
    return validated({ version: 1, mainSaveRaw, companions }, state, deviceLabel)
  } catch { return reject() }
}

export function unpackCloud(plain: string, deviceLabel: string): Snapshot {
  try {
    const input: unknown = JSON.parse(plain)
    if (!fields(input, 'version mainSaveRaw companions') || input.version !== 1 ||
        typeof input.mainSaveRaw !== 'string' || !row(input.companions)) return reject()
    const raw = input.companions[meridianKey]
    if (Object.keys(input.companions).some(k => k !== meridianKey) ||
        (raw !== undefined && typeof raw !== 'string')) return reject()
    const companions = raw === undefined ? {} : { [meridianKey]: raw }
    return validated({ version: 1, mainSaveRaw: input.mainSaveRaw, companions }, acceptMain(input.mainSaveRaw), deviceLabel)
  } catch { return reject() }
}

// archive.identity derives this local replacement fence from the previous
// main bytes. Never bring the source device's :beforeReplace into a new life.
export function rebindJournal(page: MeridianPage | null, previousMain: string) {
  if (!page) return null
  let h = 2166136261
  for (let i = 0; i < previousMain.length; i++) h = Math.imul(h ^ previousMain.charCodeAt(i), 16777619)
  return sealMeridianPage({ ...page, owner: { ...page.owner, replaced: h >>> 0 } })
}
