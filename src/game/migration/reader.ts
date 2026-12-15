import { parseSave, resumeCultivation } from '../../engine/saveEngine'
import { SWEEP_INTERVAL_SEC } from '../../engine/offlineEngine'
import { DAO_LADDER } from '../../data/daoLadder'
import { DESTINY_MAP, DAO_UPGRADE_MAP } from '../../data/destinies'
import { IMMORTAL_TALENT_MAP } from '../../data/ascension'
import { CAVE_BUILDING_MAP } from '../../data/buildings'
import { footprintAt } from '../../engine/caveFootprint'
import { RELIC_MAP } from '../../data/relicsAndTechniques'
import { HERB_MAP } from '../../data/herbs'
import { FIRE_MODES, PILL_MAP } from '../../data/pills'
import { isGreaterPass } from '../../data/heartDemon'
import { TALENT_MAP } from '../../data/talents'
import { VEIN_MAP } from '../../data/sect'
import { ALL_MERIDIANS } from '../../data/meridians'
import { MAX_ITEM_STARS, MAX_ITEM_REFINE } from '../../data/gacha'
import { EQUIPMENT_SLOTS } from '../../data/gearSets'
import { REFORGE_AFFIXES } from '../../data/gearDepth'
import { CURATED_OPTION_MAP } from '../../engine/curatedPickEngine'
import type { GameState } from '../../types/game'

export function demand(ok: unknown, message: string): asserts ok {
  if (!ok) throw Error(message)
}
export function natural(value: number, name: string) {
  demand(Number.isSafeInteger(value) && value >= 0, name + ' 必须是非负安全整数')
  return value
}
function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export function inspectNumbers(value: unknown, path: string, level = 0) {
  demand(level <= 96, path + ' 结构过深，保留原件供核')
  if (typeof value === 'number') {
    demand(Number.isFinite(value) && Math.abs(value) <= Number.MAX_SAFE_INTEGER, path + ' 数值越界')
  } else if (value && typeof value === 'object') {
    for (const [id, field] of Object.entries(value)) {
      demand(!['__proto__','constructor','prototype'].includes(id), path + '.' + id + ' 含保留键')
      inspectNumbers(field, path + '.' + id, level + 1)
    }
  }
}

// JSON.parse otherwise silently chooses the last spellings of the same key.
// Syntax is validated first, so a quoted token followed by ':' is always a key.
function checkTokens(raw: string) {
  const stack: Set<string>[] = []
  for (const token of raw.matchAll(/"(?:[^"\\]|\\.)*"\s*:?|[{}]|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g)) {
    if (token[0] === '{') stack.push(new Set())
    else if (token[0] === '}') stack.pop()
    else if (token[0].endsWith(':')) {
      const key = JSON.parse(token[0].slice(0,-1))
      const seen = stack.at(-1)!
      demand(!seen.has(key), '重复字段：' + key)
      seen.add(key)
    } else if (token[0][0] !== '"' && Number.isInteger(Number(token[0]))) {
      // An unrepresentable decimal (e.g. 1.00000000000000001) must not
      // silently become a valid paid rank, quantity or version.
      const [amount,exp='0'] = token[0].split(/[eE]/)
      const part = amount.split('.')[1] ?? ''
      const digits = amount.replace(/[-.]/g,'')
      const places = part.length - Number(exp)
      demand(places <= 0 || !/[1-9]/.test(digits.slice(-places)), '数值已舍入到另一整数，无法核账')
    }
  }
}

function examine(state: GameState) {
  const s = state
  for (const key of ['bestTowerWave','abyssBestWave','towerRewardWave','towerTokenWave','towerPeakWave',
    'reincarnationCount','ascensionCount','immortalRank','realmSubStage','goldenCoreGrade','daoFruits',
    'immortalSource','talentPoints','talentPointsEarned','sweepSerial','lifeManualTowerWave','lifeStartCodexCount',
    'lifeStartTreasureDraws','leylineLevel','swordVaultLevel','imprintedSweepWave',
    'calamityLevel','maxCalamityCleared','immortalSeekTokens','starCoreShards','reforgeStones'] as const) natural(s[key], key)
  demand(Number.isFinite(s.sweepProgressSec) && s.sweepProgressSec >= 0 &&
    s.sweepProgressSec < SWEEP_INTERVAL_SEC, '扫塔残时超过一轮')
  demand(s.calamityLevel <= 9 && s.maxCalamityCleared <= 9,'历世劫数越界')
  demand(Array.isArray(s.towerManualFirstClears) && s.towerManualFirstClears.every(v=>natural(v,'旧手胜层') > 0),
    '旧手胜记录不是有效正数')
  demand(s.immortalRank <= 5 && s.goldenCoreGrade <= 9, '仙阶或丹品越界')
  demand(s.realmSubStage <= (isGreaterPass(s.realmIndex) ? 2 : 0), 'realmSubStage 与既有境界不符')
  for (const k of ['qi','spirit','spiritStones','timeDew','relicEssence','daoEssence','bodyTemperExp','sweepRelicPity'] as const) {
    demand(Number.isFinite(s[k]) && s[k] >= 0, k + ' 不能为负或缺失')
  }
  for (const key of ['ownedRelics','equippedRelics','inheritedRelicIds','unlockedTechniques',
    'ownedStarCores','spiritFires','ownedCurios','pendingDestinyChoices','activeSingularities','equippedCurios',
    'equippedTechniques','starterReplicaIds','phantomRelicIds','historicalRelics','historicalTechniques','discoveredCodex',
    'awakenedSingularities','everAwakenedSingularities','unlockedMeridians','unlockedSystems'] as const) {
    demand(Array.isArray(s[key]) && s[key].every(v => typeof v === 'string' && v.trim() && !/\s/.test(v)), key + ' 编号无效')
  }
  demand(s.unlockedMeridians.every(id=>ALL_MERIDIANS.some(m=>m.id === id)), '旧穴位缺号')
  demand(record(s.equippedBySlot) && Object.keys(s.equippedBySlot).length === EQUIPMENT_SLOTS.length &&
    EQUIPMENT_SLOTS.every(slot=>s.equippedBySlot[slot] === null || typeof s.equippedBySlot[slot] === 'string'),
    '旧佩位缺少原五位或增造槽位')
  for (const [key,group] of Object.entries({ herbs: s.herbs, pills: s.pills, daoUpgrades: s.daoUpgrades,
    immortalTalents: s.immortalTalents, relicStars: s.relicStars, relicRefineLevels: s.relicRefineLevels,
    talentRanks: s.talentRanks, weaponForgeTier:s.weaponForgeTier, techniqueStars:s.techniqueStars,
    techniqueRefineLevels:s.techniqueRefineLevels })) {
    demand(record(group), key + ' 缺少分项账')
    for (const [id, n] of Object.entries(group)) {
      natural(n, key + '.' + id)
      if (key === 'weaponForgeTier') demand(n <= 3, id + ' 锻阶越界')
      if (key.endsWith('Stars')) demand(n <= MAX_ITEM_STARS, id + ' 星级越界')
      if (key.endsWith('RefineLevels')) demand(n <= MAX_ITEM_REFINE, id + ' 精炼越界')
      if (key === 'talentRanks' && Object.hasOwn(TALENT_MAP,id)) demand(n <= TALENT_MAP[id].maxRank, id + ' 星印超阶')
      if (key === 'daoUpgrades' && Object.hasOwn(DAO_UPGRADE_MAP, id)) demand(n <= DAO_UPGRADE_MAP[id].maxLevel, id + ' 非法购买等级')
      if (key === 'immortalTalents' && Object.hasOwn(IMMORTAL_TALENT_MAP, id)) demand(n <= IMMORTAL_TALENT_MAP[id].maxRank, id + ' 非法购买等级')
    }
  }
  for (const [id,n] of [...Object.entries(s.relicSpiritExp),...Object.entries(s.techniqueMasteryExp)]) {
    demand(Number.isFinite(n) && n >= 0, id + ' 温养或功法熟练无效')
  }
  demand(Array.isArray(s.starCoreSockets) && s.starCoreSockets.length <= 6 &&
    s.starCoreSockets.every(id=>id === null || typeof id === 'string'), '星核实位无效')
  demand(Array.isArray(s.talentPresets) && s.talentPresets.length <= 3,'星图预设超过三套')
  demand(Array.isArray(s.clones?.slots) && s.clones.slots.every(slot =>
    ['idle','furnace','tower','travel'].includes(slot.job) && Number.isFinite(slot.progressSec)
    && slot.progressSec >= 0 && Number.isSafeInteger(slot.cycles) && slot.cycles >= 0), '分身缺派遣记录或残时')
  demand(Array.isArray(s.bazaar?.slots) && s.bazaar.slots.every(slot =>
    typeof slot.productId === 'string' && Number.isFinite(slot.price) && slot.price >= 0
    && typeof slot.locked === 'boolean' && typeof slot.sold === 'boolean'), '市价锁单或货架缺记录')
  const directions = [null,'sword','poison','formation','thunder','universal']
  demand(directions.includes(s.wishArchetype) && Array.isArray(s.queuedCuratedPicks)
    && s.queuedCuratedPicks.every(d=>directions.includes(d)), '擢选愿望或顺序无效')
  if (s.pendingCuratedPick !== null) {
    const ids = s.pendingCuratedPick?.optionIds
    demand(Array.isArray(ids) && ids.length === 3 && new Set(ids).size === 3 &&
      ids.every(id=>Object.hasOwn(CURATED_OPTION_MAP,id)), '已扣擢选缺少三项有效候选')
  } else demand(s.queuedCuratedPicks.length === 0,'擢选队列缺原首项')
  if (s.pendingRelicRoll !== null) {
    const roll = s.pendingRelicRoll
    demand(typeof roll?.relicId === 'string' && Array.isArray(roll.affixes) && roll.affixes.length === 2 &&
      roll.affixes.every(a=>a && Object.hasOwn(REFORGE_AFFIXES,a.id) && [0,1,2].includes(a.grade)) &&
      (roll.lockIndex === undefined || [0,1].includes(roll.lockIndex)), '洗练旧件、词或锁位失据')
  }
  const choices = s.pendingDestinyChoices
  demand([0,3].includes(choices.length) && new Set(choices).size === choices.length
    && choices.every(k => Object.hasOwn(DESTINY_MAP, k)), 'pendingDestinyChoices 命格候选缺号、重复或未足三席')
  demand(s.activeDestinyId === null || Object.hasOwn(DESTINY_MAP, s.activeDestinyId), 'activeDestinyId 不存在')
  demand([...s.awakenedSingularities,...s.activeSingularities,...s.everAwakenedSingularities]
    .every(id => Object.hasOwn(DAO_LADDER, id)), '极境印无法对应七道')
  demand(record(s.sect) && Array.isArray(s.sect.disciples), 'sect.disciples 缺少实名表')
  for (const ids of [s.sect.controlledVeins,s.sectRts.firstClearedVeins]) {
    demand(Array.isArray(ids) && ids.length === new Set(ids).size && ids.every(id=>Object.hasOwn(VEIN_MAP,id)),
      '宗门实控或旧胜的灵脉缺号、重复')
  }
  demand(Array.isArray(s.reincarnationChronicle),'缺少历世旧账')
  let previousLife = 0
  for (const entry of s.reincarnationChronicle) {
    demand(natural(entry.lifeNumber,'世次') > previousLife &&
      entry.lifeNumber <= s.reincarnationCount + (entry.ending === 'ascension' ? 1 : 0)
      && natural(entry.peakRealmIndex,'已结峰') <= 11 && ['rebirth','ascension'].includes(entry.ending),
      '历世旧账的顺序、结局或最高阶有误')
    previousLife = entry.lifeNumber
  }
  const people = new Set(s.sect.disciples.map(p => natural(p.id, '弟子号')))
  demand(people.size === s.sect.disciples.length, 'sect.disciples 人物重号')
  demand(Object.keys(s.sectTeaching).every(k=>String(Number(k))===k && people.has(Number(k))),
    '授业弟子编号非唯一正写')
  demand(s.chiefDiscipleId === null || people.has(s.chiefDiscipleId), 'chiefDiscipleId 未见此人')
  demand(s.caveGrid.length === 5 || s.caveGrid.length === 6, 'caveGrid 仅支持五方或六方')
  const occupied = new Set<string>()
  s.caveGrid.forEach((row, r) => row.forEach((cell, c) => {
    demand(cell.row === r && cell.col === c, 'caveGrid 坐标错位 ' + r + ':' + c)
    if (cell.boundBuildCashPaid !== undefined) natural(cell.boundBuildCashPaid,'绑定工料')
    demand(cell.pocketCoreId === undefined || cell.buildingId === 'pocket_core', '核落在非核位')
    demand(!cell.farm?.herbId || cell.buildingId === 'herb_plot', '在田作物落在非田位')
    if (!cell.buildingId) return
    demand(Object.hasOwn(CAVE_BUILDING_MAP,cell.buildingId), 'caveGrid 未识别建筑 ' + cell.buildingId)
    for (const at of footprintAt(cell.buildingId,cell)) {
      const id = at.row + ':' + at.col
      demand(s.caveGrid[at.row]?.[at.col] && !occupied.has(id), 'caveGrid 跨格重叠或越界 ' + id)
      occupied.add(id)
    }
    if (cell.farm?.herbId) {
      demand(Object.hasOwn(HERB_MAP,cell.farm.herbId) && cell.farm.progressSec >= 0, '在田作物或残时无效')
    }
  }))
  const batch = s.alchemy.batch
  if (batch) demand(Object.hasOwn(PILL_MAP,batch.recipeId) && Object.hasOwn(FIRE_MODES,batch.fireMode)
    && Number.isFinite(batch.failChance) && batch.failChance >= 0 && batch.failChance <= 1 &&
    typeof batch.corrupted === 'boolean' && Number.isFinite(batch.elapsedSec)
    && batch.elapsedSec >= 0 && batch.elapsedSec <= batch.durationSec && batch.durationSec > 0,
  'alchemy.batch 旧方、炉时或已投记录不全')
  for (const trial of [s.tribulation, s.ascensionTrial, s.refiningTrial]) {
    if (!trial) continue
    demand(Number.isInteger(trial.strike) && trial.strike >= 0 && trial.strike <= 9 &&
      Number.isFinite(trial.strikeTimeLeft) && trial.strikeTimeLeft >= 0 && Number.isFinite(trial.hp) &&
      Number.isSafeInteger(trial.relicCharges) && trial.relicCharges >= 0 && [null,'spirit','law','relic'].includes(trial.guard),
      '在途旧劫缺少击次、残时或护持凭证')
  }
  const bank = s.towerAuto?.bankedLoot
  demand(record(bank) && Object.keys(bank).length === 3, '塔库缺少灵石、器魄或草的分账')
  for (const key of ['spiritStones','relicEssence','herbs'] as const) {
    // The classic automatic payout subtracts floor(n + 1e-9); keep only
    // that rounding tail, never a negative stock item.
    demand(Number.isFinite(bank[key]) && bank[key] >= -1.001e-9, '塔库余量无效：' + key)
  }
  demand(s.towerAuto.progressSec >= 0 && Number.isFinite(s.towerAuto.progressSec), '塔时无效')
}

// V21 rejects even an otherwise sound archive if a revocable sect loan has
// also been equipped or packed. Isolate this *specific* conflict, never repair
// the original and never give that id to either side as spendable inventory.
function conflictingRelics(raw: Record<string, unknown>) {
  const blocked = new Set<string>()
  const held = new Set<string>()
  if (!record(raw.sectTeaching)) return blocked
  for (const item of Object.values(raw.sectTeaching)) {
    if (!record(item) || typeof item.relicId !== 'string') continue
    const id = item.relicId
    if (held.has(id) || !Object.hasOwn(RELIC_MAP, id) || !Array.isArray(raw.ownedRelics)
      || !raw.ownedRelics.includes(id) || [raw.equippedRelics,raw.inheritedRelicIds].some(a => Array.isArray(a) && a.includes(id))
      || (record(raw.equippedBySlot) && Object.values(raw.equippedBySlot).includes(id))) blocked.add(id)
    held.add(id)
  }
  return blocked
}

export function readBoundary(bytes: Uint8Array, t: number) {
  natural(t, '分界时点')
  let text: string
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes) }
  catch { throw Error('原字节不是有效 UTF-8，只供导出') }
  let raw: unknown
  try { raw = JSON.parse(text) } catch { throw Error('JSON 截断或损坏，只供导出') }
  demand(record(raw), '缺少存档对象')
  checkTokens(text)
  inspectNumbers(raw, '$')
  const version = raw.schemaVersion
  demand(version === 20 || version === 21, '未知 schemaVersion：' + String(version) + '，仅可原样导出')
  demand(typeof raw.lastSavedAt === 'number' && natural(raw.lastSavedAt, 'lastSavedAt') <= t, '分界不可早于 lastSavedAt')
  for (const k of ['realmIndex','qi','spirit','spiritStones','bestTowerWave','unlockedMeridians',
    'unlockedSystems','mainQuest','alchemy','caveGrid']) demand(Object.hasOwn(raw,k), '缺少 ' + k)
  if (version === 21) {
    for (const k of ['sectTeaching','ownedRelics','equippedBySlot','equippedRelics','daoUpgrades','immortalTalents',
      'daoFruits','immortalSource','ascensionCount','abyssBestWave','pendingDestinyChoices','reincarnationCount',
      'herbs','pills','timeDew','historicalRelics','talentRanks','towerTokenWave','towerRewardWave','towerPeakWave',
      'towerAuto','unlockedTechniques','equippedTechniques','realmSubStage','reincarnationChronicle','sect',
      'starterReplicaIds','phantomRelicIds','inheritedRelicIds','pocketCores']) demand(Object.hasOwn(raw,k), '权属或结算证据不足：' + k)
  }
  if (version === 20) {
    for (const tiers of [raw.daoTiers,raw.everDaoTiers]) {
      if (tiers === undefined) continue
      demand(record(tiers) && Object.values(tiers).every(n=>typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 4),
        'V20 道阶缺口，无法可靠升级')
    }
  }
  const blocked = conflictingRelics(raw)
  const prepared = structuredClone(raw)
  // An omitted V20 field cannot award fresh starter goods through legacy defaults.
  const empty: Record<string, unknown> = {
    logs: [], caveLeylines:[], ownedRelics: [], equippedRelics: [], herbs: {}, pills: {}, timeDew: 0, mainTechniqueId: null,
    bazaar: { slots:[], rerollCount:0, freeRerolls:0, seeds:{}, scrolls:{}, blueprints:{} },
    historicalRelics: [], historicalTechniques: [], unlockedTechniques: [], equippedTechniques: [],
    discoveredCodex: [], unlockedTalents: [], relicStars: {}, techniqueStars: {}, relicSpiritExp: {},
    equippedBySlot: { weapon: null, armor: null, artifact: null, ornament: null, natal: null },
  }
  for (const [k,v] of Object.entries(empty)) if (!Object.hasOwn(prepared,k)) prepared[k] = v
  if (blocked.size && record(prepared.sectTeaching)) {
    for (const lesson of Object.values(prepared.sectTeaching)) {
      if (record(lesson) && blocked.has(String(lesson.relicId))) delete lesson.relicId
    }
  }
  // The classic reader performs V20→21. Its early return skips V21 checks;
  // run that reader a second time on the private upgraded image.
  const first = parseSave(JSON.stringify(prepared), t)
  demand(first, 'V' + version + ' 校验失败：检查境阶、洞府、丹方、授业、战报与候选引用')
  if (version === 20 && !Object.hasOwn(raw,'towerAuto')) first.towerAuto = { ...first.towerAuto, enabled:false }
  const state = version === 20 ? parseSave(JSON.stringify(first), t) : first
  demand(state, '旧20升级后未通过21校验：极境席、授业或境阶不符')
  examine(state)
  const span = t - raw.lastSavedAt
  demand(Array.isArray(state.logs) && state.logs.every(log=>typeof log?.id === 'string' &&
    typeof log.text === 'string' && Number.isFinite(log.timestamp)), '旧日志结构无效')
  const diagnostics: string[] = []
  const peak = Math.max(state.towerPeakWave,state.towerTokenWave,state.towerRewardWave)
  if (!state.ascensionCount && (state.abyssBestWave > 100 || state.bestTowerWave > 100 || peak > 100 || state.realmIndex === 11)) {
    diagnostics.push('无纪元却有上界记录：当世 ' + state.bestTowerWave + '，旧渊 ' + state.abyssBestWave + '，峰碑令最高 ' + peak + '；隔离供核')
  }
  if (span && blocked.size) diagnostics.push('物权冲突，暂停旧时推进，先核对原件')
  // No clock default: even when no full second elapsed, do not run an extra
  // resume (it may unlock carried evidence). Remainder stays on the new edge.
  const copy = structuredClone(state)
  const originalEntries = new Set(copy.logs)
  const settled = span >= 1000 && !diagnostics.length ? resumeCultivation(copy, t) : copy
  // V21 creates UI-only Date.now()/random log labels for tower awards. Pin
  // newly appended side notes to this boundary; keep source notes verbatim.
  settled.logs = settled.logs.map((entry,i)=>originalEntries.has(entry) ? entry :
    { ...entry, id:'分界:' + t + ':' + i, timestamp:t })
  examine(settled)
  inspectNumbers(settled, '分界')
  return {
    raw, version: version as 20 | 21, state: settled, diagnostics, blocked,
    boundary: {
      savedAt: raw.lastSavedAt, at: t, seed: String(raw.lastSavedAt),
      elapsedSeconds: diagnostics.length ? 0 : Math.floor(span / 1000), trailingMs: span % 1000,
      frozenQi: settled.qi, summary: settled.pendingOfflineSummary, frozenAlgorithm: 'V21' as const,
    },
  }
}
export type Boundary = ReturnType<typeof readBoundary>
