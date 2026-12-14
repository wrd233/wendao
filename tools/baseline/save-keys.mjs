// 事实来自运行时的初态、序列化和逐键试读；分类、通常归属与风险是 G01 人工判读，非新档映射。
import { ok, strictEqual } from 'node:assert/strict'
import { isDeepStrictEqual as same } from 'node:util'

const groups = [
  ['档头', '档案', '版本与时钟分界', 'schemaVersion lastSavedAt'],
  ['偏好', '本机界面', '不要冒充已完成动作', 'activeTab soundEnabled screenShakeEnabled selectedBuildingId selectedSeedId sceneIntrosSeen tracking trackedDaoId gearFocusPath'],
  ['提示', '本机界面', '弹层不可复原', 'realmCelebration tribulationResult refiningResult ascensionResult pendingOfflineSummary'],
  ['叙事', '玩家进度', '分支与已领不能重抽', 'mainQuest storyChoices storyBossVictories storyMarks sideQuestProgress sideQuestBest'],
  ['修行', '当世角色', '旧门槛与已扣成本', 'realmIndex realmSubStage unlockedSystems goldenCoreGrade tribulationFoundation tribulation qi spirit retreatIntent retreatBonusQi pillToxicity heartDemon bodyTemperExp greaterMeridianRoute unlockedMeridians meridianFlowFocus meridianOverclockLevel'],
  ['货币', '玩家', '缺量或重复结算', 'spiritStones timeDew timeWarpRemainingSec reforgeStones immortalReforge immortalSeekTokens relicEssence'],
  ['收入尾数', '生产路线', '舍入与溢出转化', 'caveStoneCarry dispatchStoneCarry caveStoneOverflow dispatchStoneOverflow'],
  ['洞府', '宅地或核', '实体和复建意图分开', 'caveGrid caveLeylines caveBlueprint pocketCores leylineLevel swordVaultLevel farmMutationRecords'],
  ['丹道', '库存与工序', '已扣草不能再付', 'herbs pills learnedRecipes spiritFires discoveredSpiritFires spiritFire battlePillSlots alchemy alchemyBrewCount pillRefinedEssence combinedFinePills pillRefinedCounts pillTributeCounts'],
  ['七道', '人物与历世', '资格不等于启用', 'daoTiers everDaoTiers daoClues daoPity carriedProofId daoEvidence crossRealmRecords legacyV20Privileges lifeDoctrine awakenedSingularities activeSingularities everAwakenedSingularities'],
  ['法则', '玩家', '已学与装配分开', 'daoEssence learnedLaws equippedLaws'],
  ['星盘', '玩家', '点数与实插核对账', 'starCoreShards starDust starDustLevel starDustProgressSec deductionPoints deductionPointsEarned talentPoints talentPointsEarned starIdleProgressSec starIdlePointsEarned unlockedTalents talentRanks litConstellations activeConstellations ownedStarCores starCoreSockets talentPresets rewardedTalentKeystones talentRespecs deductionTalentExchanges'],
  ['剑道', '人物与剑', '绑定和习得分开', 'swordGrimoire equippedGrimoire tamedSwordSpirits boundSwordSpirits swordBreakerStance swordTrials'],
  ['宗门', '宗门与弟子', '引用须有持有人', 'chiefDiscipleId sectDefenseWins sectInvasion discipleTraining sect sectRts sectTeaching sectSteles sectLegacyPending sectLegacySupplies sectLegacyElders sectCauldronLife hereditaryVeinId sectTournament'],
  ['师门', '人物与门派', '已领与身份分开', 'activeSchoolId schoolRank claimedSchoolTrials earnedSchoolSeals schoolGrandmasterCleared'],
  ['分身', '分身岗位', '在途和余时', 'clones'],
  ['市集', '交易与候选', '价格或候选不能重掷', 'lifeStartTreasureDraws pendingCuratedPick queuedCuratedPicks wishArchetype bazaar gacha marketTurnover pendingRelicRoll rescueEvent'],
  ['长生匣', '玩家', '已开与余时', 'longevityChests longevityChestProgressSec longevityEssenceOpens'],
  ['器物', '在库或弟子持有', '库键不等于可支配', 'ownedRelics equippedBySlot equippedRelics starterReplicaIds phantomRelicIds relicAffixes relicStars relicRefineLevels relicSpiritExp relicInscriptions refiningTrial natalWeaponId weaponForgeTier relicLockedAffix ownedCurios equippedCurios'],
  ['功法', '人物', '装配与学会分开', 'unlockedTechniques equippedTechniques techniqueStars techniqueRefineLevels mainTechniqueId techniqueMasteryExp techniqueBranch techniqueManuals'],
  ['图录', '过去见闻', '不能据此补实物', 'historicalRelics historicalTechniques claimedCodexMilestones discoveredCodex'],
  ['塔域', '当世与历世纪录', '高水位不等于已发奖', 'bossInsightLevels bossBreakStacks bossBreakProgressSec towerManualFirstClears lifeManualTowerWave goldenCoreCombatProof sweepRelicPity sweepProgressSec sweepSerial towerAuto bestTowerWave towerStartWave imprintedSweepWave towerPeakWave towerRewardWave towerTokenWave clearedSpecialFloors'],
  ['论道', '赛季与人物', '本世与累计分开', 'arenaGauntletWins lifeGauntletWins defeatedMasters lifeDefeatedMasters arenaPactClears'],
  ['轮回', '跨世', '保留选择和既有权益', 'reincarnationChronicle reincarnationCount lifeStartCodexCount daoFruits daoUpgrades activeDestinyId pendingDestinyChoices inheritedRelicIds inheritedStarCores inheritedSpiritFire inheritedCurios clearedKarmaRealms calamityLevel maxCalamityCleared trials'],
  ['飞升', '纪元', '不能重复发奖', 'ascensionMirrorCleared immortalRank ascensionCount immortalSource immortalTalents abyssBestWave epochInheritance ascensionTrial'],
  ['日志', '有限旁证', '只取前25条', 'logs'],
]
const metadata = new Map()
for (const [category, owner, risk, fields] of groups) {
  for (const key of fields.split(' ')) {
    ok(!metadata.has(key), '重复归类：' + key)
    metadata.set(key, { category, owner, risk })
  }
}

function eraseOne(codec, wire, key, now, fallback) {
  if (!Object.hasOwn(wire, key)) return '不在线格式'
  const copy = { ...wire }
  delete copy[key]
  const read = codec.parseSave(JSON.stringify(copy), now)
  if (read === null) return '拒绝'
  if (!Object.hasOwn(read, key)) return '无法判断'
  if (!same(read[key], wire[key])) return same(read[key], fallback[key]) ? '变为默认' : '值改变'
  return same(read[key], fallback[key]) ? '默认补齐' : '无法判断'
}

const csvField = v => '"' + String(v).replaceAll('"', '""') + '"'

export function auditKeys(codec, now, samples) {
  const initial = codec.createInitialState(now)
  const wire = JSON.parse(codec.serializeSave(initial, now))
  const reread = codec.parseSave(JSON.stringify(wire), now)
  ok(reread)
  const keys = [...new Set([...Object.keys(initial), ...Object.keys(wire)])].sort()
  const transient = groups.find(([category]) => category === '提示')[3].split(' ')
  // 单靠默认 null 无法看出清空。分别向写入和读取端送非空标记；不将标记当成可玩的档案。
  const marked = Object.fromEntries(transient.map(key => [key, { marker: key }]))
  const logs = Array.from({ length: 31 }, (_, i) => ({ ...initial.logs[0], id: 'log-' + i }))
  const written = JSON.parse(codec.serializeSave({ ...initial, ...marked, logs }, now + 7))
  const parsed = codec.parseSave(JSON.stringify({ ...written, ...marked }), now)
  ok(same(written.logs, logs.slice(0, 25)), '日志须保留前 25 条而不是后 25 条')
  strictEqual(written.lastSavedAt, now + 7)
  strictEqual(parsed.lastSavedAt, now)
  for (const key of transient) {
    strictEqual(written[key], null, key)
    strictEqual(parsed[key], null, key)
  }

  const rows = [['key', 'initial', 'serialized', 'category', 'typicalOwner', 'write', 'read',
    'omitFresh', 'probe', 'omitProbe', 'risk', 'matureMapping']]
  const counts = { fresh: {}, probe: {} }
  for (const key of keys) {
    ok(metadata.has(key), '未经判读的档键：' + key)
    const { category, owner, risk } = metadata.get(key)
    const sample = Object.entries(samples).find(([, data]) => !same(wire[key], data[key]))
    const [label, input] = sample ?? ['fresh', wire]
    const freshResult = eraseOne(codec, wire, key, now, initial)
    const otherResult = eraseOne(codec, input, key, now, initial)
    for (const [group, result] of [[counts.fresh, freshResult], [counts.probe, otherResult]]) {
      group[result] = (group[result] ?? 0) + 1
    }
    const write = transient.includes(key) ? '强制null' : key === 'lastSavedAt' ? '取保存时刻'
      : key === 'logs' ? '截前25' : key === 'schemaVersion' ? '写当前版本'
        : same(initial[key], wire[key]) ? '初值同' : '初值异'
    const read = transient.includes(key) ? '强制null' : key === 'lastSavedAt' ? '不晚于now'
      : same(wire[key], reread[key]) ? '线值同' : '线值异'
    rows.push([key, Number(Object.hasOwn(initial, key)), Number(Object.hasOwn(wire, key)),
      category, owner, write, read, freshResult, label, otherResult, risk, '待核'])
  }
  return {
    inventory: rows.map(row => row.map(csvField).join(',')).join('\n') + '\n',
    summary: {
      initial: Object.keys(initial).length, serialized: Object.keys(wire).length, union: keys.length,
      counts, testedNonDefault: rows.slice(1).filter(row => row[8] !== 'fresh').length,
      transient, logsAfter31: written.logs.length, futureTimestampClamped: parsed.lastSavedAt === now,
    },
  }
}
