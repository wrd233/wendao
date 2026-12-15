import { VEIN_MAP } from '../../data/sect'
import {
  RTS_COMMANDERS, RTS_DOCTRINES, RTS_MAP_IDS, RTS_SECT_SEALS, RTS_WORLD,
  rtsMap, rtsMapName, type RtsMapId, type RtsRivalSectId,
} from '../../data/sectRts'
import { RIVAL_STAGE_BY_ID, VEIN_RTS_OPPONENTS, type RtsRivalStageId } from '../../data/sectRivals'
import { RTS_DRILLS } from '../../data/sectRtsDrills'
import { RTS_LEGENDARY_SOULS, RTS_SIGNATURE_RELICS } from '../../data/sectRtsRelics'
import { WORLD_PLACES } from '../world/map'

// U3/P3 explicitly retain the old maps. Do not freeze the shared source, round
// bridge angles, regenerate a node id, or infer the formation from its label.
type Locked<T> = { readonly [K in keyof T]: Locked<T[K]> }
function snapshot<T>(source: T): Locked<T> {
  const copy = structuredClone(source)
  function lock(value: unknown) {
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
      Object.freeze(value)
      for (const child of Object.values(value)) lock(child)
    }
  }
  lock(copy)
  return copy as Locked<T>
}

export const SECT_RULES = snapshot({
  ...RTS_WORLD, stepMs: 20, doctrines: RTS_DOCTRINES, commanders: RTS_COMMANDERS,
  seals: RTS_SECT_SEALS, signatures: RTS_SIGNATURE_RELICS, souls: RTS_LEGENDARY_SOULS,
})

const rivalSites: Record<RtsRivalSectId, readonly [name: string, response: string]> = {
  chixiao: ['赤霄', '先截快攻，再补前线'],
  houtu: ['厚土', '重山三关，先开一路'],
  qinglan: ['青岚', '错开两翼到时，防合围'],
  guichao: ['归潮', '趁退潮分渡，错开封道'],
  yaowang: ['青木', '切断后方续生'],
  youming: ['幽冥', '看守阵眼，留队接应'],
  taixuan: ['太玄', '先看敌令，再定反制'],
}

function station(id: RtsMapId) {
  const drill = RTS_DRILLS.find(d => d.mapId === id)
  if (drill) {
    // No trial rewards enter the world ledger.
    const { objective, target, advice, daoTier, root, faith, morale, enemyMorale, waves, upgrading } = drill
    return {
      group: '演武' as const, objective, target, advice, daoTier, root, faith, morale,
      enemyMorale, waves, upgrading,
    }
  }
  if (Object.hasOwn(RIVAL_STAGE_BY_ID, id)) {
    const { stage, profile } = RIVAL_STAGE_BY_ID[id as RtsRivalStageId]
    const [enemy, advice] = rivalSites[profile.id]
    const site = WORLD_PLACES.find(p => p.enemy === enemy)
    const phase = (['外门', '内阵', '祖殿'] as const)[profile.stages.indexOf(stage)]
    if (!site || !phase) throw Error('敌门或关次缺失：' + id)
    return {
      group: '敌门' as const, phase, place: site.id, province: site.province,
      rival: profile.id, commander: profile.commander, root: profile.root, trait: profile.trait,
      doctrine: stage.doctrine, daoTier: stage.daoTier, deputyRoot: stage.deputyRoot, advice,
    }
  }
  const site = WORLD_PLACES.find(p => p.vein === id)
  if (!site || !Object.hasOwn(VEIN_RTS_OPPONENTS, id)) throw Error('常图缺灵脉或守方：' + id)
  const [rival, daoTier, third] = VEIN_RTS_OPPONENTS[id as keyof typeof VEIN_RTS_OPPONENTS]
  return {
    group: '常图' as const, place: site.id, province: site.province, defense: VEIN_MAP[id].defense,
    rival, daoTier, third, advice: rivalSites[rival][1],
  }
}

export const SECT_MAPS = snapshot(RTS_MAP_IDS.map(mapId => ({
  mapId, name: rtsMapName(mapId), config: rtsMap(mapId), station: station(mapId),
})))
export type SectMap = typeof SECT_MAPS[number]
export type SectMapId = RtsMapId

export function sectMap(id: RtsMapId): SectMap {
  const entry = SECT_MAPS.find(m => m.mapId === id)
  if (!entry) throw RangeError('无此宗战图：' + id)
  return entry
}

/** Keep real review frames, not three guessed timestamps. A hostile node
 * does not necessarily stop supplies (P3 transit); the caller marks an actual
 * interruption/retreat on the matching frame. Null means no such evidence. */
export function sectReview<T extends Readonly<{ mapId: RtsMapId; tick: number }>>(
  records: readonly { frame: T; supplyCutAt?: string; retreatFrom?: string }[],
) {
  const opening = records[0]?.frame
  if (opening?.tick !== 0) throw Error('缺开营帧')
  const { config } = sectMap(opening.mapId)
  const points = new Set([...config.nodes.map(n => n.id), ...Object.keys(config.waypoints)])
  let lastTick = -1
  let firstCut: T | null = null
  let retreat: T | null = null
  for (const { frame, supplyCutAt, retreatFrom } of records) {
    if (frame.mapId !== opening.mapId || !Number.isSafeInteger(frame.tick) || frame.tick <= lastTick ||
        frame.tick * SECT_RULES.stepMs > config.duration * 1000) throw RangeError('宗战图或帧序不符')
    if (supplyCutAt !== undefined) {
      if (!points.has(supplyCutAt) || !frame.tick || retreat) throw RangeError('供给断点不符')
      firstCut ??= frame
    }
    if (retreatFrom !== undefined) {
      if (!points.has(retreatFrom) || !frame.tick || retreat) throw RangeError('撤退点不符')
      retreat = frame
    }
    lastTick = frame.tick
  }
  return { opening, firstCut, retreat }
}
