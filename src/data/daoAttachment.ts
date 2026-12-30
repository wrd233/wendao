import { DAO_IDS, DAO_LADDER, type DaoTargetTier } from './daoLadder';
import { HIDDEN_PILLS } from './pills';
import { RELIC_MAP } from './relicsAndTechniques';
import { MORTAL_TEMPER_GOAL } from './singularities';
import type { GameState, SingularityId } from '../types/game';
import type { DerivedStats } from '../types/modifiers';
import { daoTier, daoTierRelease } from '../engine/daoLadderEngine';
import { evaluateGameCave } from '../engine/caveGrid';
import { effectiveRelics } from '../engine/gearSetEngine';
import { readStarGuardians } from '../engine/starGuardians/engine';

export interface DaoAttachmentSnapshot {
  dao: SingularityId;
  /** 1..7 有效阶位 */
  tier: number;
  /** 1 = 初附(1~2重), 2 = 质变(3~5重), 3 = 尊者法相(6~7重) */
  stage: 1 | 2 | 3;
  /** 越境释放系数 (0.35..1.0) */
  release: number;
  /** 是否已觉醒极境(>=4重)并担任主印 */
  awakened: boolean;
  /** 小游戏/深耕专精额外放大倍率（1.00 ~ 1.40 封顶） */
  masteryScale: number;
  /** 各道战内专属参数 */
  payload: {
    formationPower?: number;
    goldRainScale?: number;
    goldDropBonus?: number;
    swordExecute?: number;
    idlePhantomCount?: number;
    toxinFuel?: number;
    hasSpiritFire?: boolean;
    regenThorns?: number;
    starImpactScale?: number;
    elders?: readonly { name: string; force: number }[];
  };
}

export interface DaoAttachStageText {
  title: string;
  summary: string;
}

export interface DaoAttachMeta {
  id: SingularityId;
  shortName: string;
  accent: string;
  roleTag: string;
  stages: readonly [DaoAttachStageText, DaoAttachStageText, DaoAttachStageText];
}

export const DAO_ATTACH_META: Record<SingularityId, DaoAttachMeta> = {
  cave_world: {
    id: 'cave_world',
    shortName: '阵道',
    accent: '#4fd1c5',
    roleTag: '阵柱拉线 · 全场控杀',
    stages: [
      { title: '随身阵眼', summary: '脚下铺开五行阵盘：站圈内增伤 15%、减伤 12%，移位 3 秒自动跟移重铺。' },
      { title: '五行阵柱', summary: '每 5 秒落 2~3 根实体阵柱挡弹幕，并与你拉出五行杀线持续烧怪减速。' },
      { title: '掌中天降', summary: '放大招把洞府灵海投影半屏 6 秒，每半秒天降 4 道范围剑雨滞敌削定。' },
    ],
  },
  market_tycoon: {
    id: 'market_tycoon',
    shortName: '商道',
    accent: '#e5b95c',
    roleTag: '爆钱叠伤 · 真伤金雨',
    stages: [
      { title: '击杀爆钱', summary: '破定或杀怪掉灵钱，磁吸拾取叠「聚财」（加伤+攻速），赢关多拿灵石。' },
      { title: '万钱金雨', summary: '每 3~4 秒按聚财层数与灵石底蕴砸落无视护甲与抗性的铜钱金雨真伤。' },
      { title: '鎏金千钧', summary: '放大招引爆半数聚财砸全屏金雨真伤，召客卿剑影追斩 8 秒并提升掉宝。' },
    ],
  },
  gear_soul: {
    id: 'gear_soul',
    shortName: '剑道',
    accent: '#f0c975',
    roleTag: '追锋破定 · 残血斩杀',
    stages: [
      { title: '剑气追锋', summary: '主招每第 2 次命中自动补射本命剑气，额外削妖王定力。' },
      { title: '断墨斩杀', summary: '激活残血直接斩杀（小怪至高 18% / 妖王至高 10%），破定爆发真伤并回 10 怒。' },
      { title: '万兵剑域', summary: '放大招唤出库中闲置神兵虚影悬身齐射 6 秒，7 重破定期间额外易伤 15%。' },
    ],
  },
  alchemy_sage: {
    id: 'alchemy_sage',
    shortName: '丹道',
    accent: '#e06c5c',
    roleTag: '丹盾毒焰 · 九转丹雷',
    stages: [
      { title: '丹火护体', summary: '开场多一层 12% 丹火护盾，贴脸敌人持续吃灼烧反伤。' },
      { title: '九转毒爆', summary: '每 5 秒引爆丹毒炸范围毒焰并挂毒，溢出治疗 50% 转临时护盾。' },
      { title: '九转丹雷劫', summary: '每 3 次毒爆或放大招劈落金色丹劫雷，无视毒抗引爆全场残毒。' },
    ],
  },
  meridian_innate: {
    id: 'meridian_innate',
    shortName: '脉道',
    accent: '#6ed4a5',
    roleTag: '三脉换档 · 霸体反震',
    stages: [
      { title: '三脉换档', summary: '高血自动切伐脉加伤 14%，低血自动切铁骨高减伤并每秒强回血。' },
      { title: '震脉反震', summary: '每秒把回血折算为近身震荡真伤，挨打自动反震敌人 35% 定力与反伤。' },
      { title: '霸体归元', summary: '放大招或完美格挡/闪避震碎周围弹幕，瞬回 15% 血盾并获 2 秒 40% 霸体减伤。' },
    ],
  },
  talent_sovereign: {
    id: 'talent_sovereign',
    shortName: '星道',
    accent: '#b48bf2',
    roleTag: '星宿聚怪 · 帝星连轰',
    stages: [
      { title: '星宿落影', summary: '每 8 秒在敌群中心砸落星宿虚影，聚拢小怪并高额削定。' },
      { title: '星技增幅', summary: '战技 Q 伤害与破定最高 +25%，每次暴击缩短星宿落影冷却 0.4 秒。' },
      { title: '独断万古', summary: '放大招连轰 3 颗帝星，立刻为全体护道人回 25 怒并把斗转星移冷却减半。' },
    ],
  },
  sect_court: {
    id: 'sect_court',
    shortName: '宗道',
    accent: '#c79ef5',
    roleTag: '护法随行 · 长老合击',
    stages: [
      { title: '护法随行', summary: '水墨护法门徒随身作战，每 3 秒自动补剑气或为你套 6% 护盾。' },
      { title: '护宗士气', summary: '每杀 5 怪叠 1 层宗门士气（至多 10 层加全伤），护宗合击进化为三向齐射。' },
      { title: '仙庭长老', summary: '每 6 秒或放大招轮番唤出历世祖庭长老入场横扫破定，气势拉满。' },
    ],
  },
};

export function daoAttachStage(tier: number): 1 | 2 | 3 {
  if (tier >= 6) return 3;
  if (tier >= 3) return 2;
  return 1;
}

/** 丹、脉扩到七重后，仍在原四重节点解锁三阶特效 */
export function effectiveAttachStage(dao: SingularityId, tier: number): 1 | 2 | 3 {
  if (dao === 'alchemy_sage' || dao === 'meridian_innate') {
    if (tier >= 4) return 3;
    if (tier >= 3) return 2;
    return 1;
  }
  return daoAttachStage(tier);
}

/** 小游戏/深耕专精额外放大倍率（严格锁在 1.00 ~ 1.40，防击穿平衡红线） */
export function daoMasteryScale(state: GameState, dao: SingularityId): number {
  const e = state.daoEvidence;
  let bonus = 0;
  switch (dao) {
    case 'cave_world':
      bonus = (e.caveTdStars ?? 0) * 0.004
        + ((e.caveTdHeroicClears ?? 0) + (e.caveTdIronClears ?? 0)) * 0.003
        + Math.min(50, e.caveTdBestEndless ?? 0) * 0.002;
      break;
    case 'market_tycoon':
      bonus = (e.marketPokerDeckStamps ?? 0) * 0.004
        + (e.marketPokerChallenges ?? 0) * 0.008
        + Math.max(0, (e.marketPokerBestEndless ?? 0) - 8) * 0.015;
      break;
    case 'gear_soul':
      bonus = state.swordTrials.tombCleared * 0.03
        + state.swordGrimoire.length * 0.04
        + (state.swordTrials.nineThunderRelics.length > 0 ? 0.10 : 0);
      break;
    case 'sect_court':
      bonus = state.sectRts.firstClearedVeins.length * 0.015
        + state.sectRts.clearedRivalSects.length * 0.02
        + state.sectSteles.length * 0.02;
      break;
    case 'talent_sovereign': {
      const sg = readStarGuardians(state);
      bonus = sg.chessCleared * 0.03
        + Object.keys(sg.owned).length * 0.012
        + sg.activeReflections.length * 0.04;
      break;
    }
    case 'alchemy_sage': {
      const hidden = HIDDEN_PILLS.filter(({ id }) => state.learnedRecipes.includes(id)).length;
      bonus = hidden * 0.05 + state.spiritFires.length * 0.03;
      break;
    }
    case 'meridian_innate': {
      const temper = state.bodyTemperExp > 0
        ? Math.min(0.16, Math.sqrt(state.bodyTemperExp / MORTAL_TEMPER_GOAL) * 0.16)
        : 0;
      bonus = state.meridianOverclockLevel * 0.02 + temper;
      break;
    }
  }
  return 1 + Math.min(0.40, Math.max(0, bonus));
}

export function daoMasterySummary(state: GameState, dao: SingularityId): string {
  const pct = Math.round((daoMasteryScale(state, dao) - 1) * 100);
  const e = state.daoEvidence;
  switch (dao) {
    case 'cave_world':
      return `护山大阵 ${e.caveTdStars ?? 0}★ · 铁律/禁阵 ${(e.caveTdHeroicClears ?? 0) + (e.caveTdIronClears ?? 0)} 关 → 附身威能 +${pct}%`;
    case 'market_tycoon':
      return `掌眼乘局 ${e.marketPokerDeckStamps ?? 0} 枚印章 · 特试 ${e.marketPokerChallenges ?? 0} 关 → 附身威能 +${pct}%`;
    case 'gear_soul':
      return `古剑冢 ${state.swordTrials.tombCleared} 关 · 剑意卷 ${state.swordGrimoire.length} 卷 → 附身威能 +${pct}%`;
    case 'sect_court':
      return `亲夺 ${state.sectRts.firstClearedVeins.length} 脉 · 宿敌 ${state.sectRts.clearedRivalSects.length} 宗 → 附身威能 +${pct}%`;
    case 'talent_sovereign': {
      const sg = readStarGuardians(state);
      return `护道 ${Object.keys(sg.owned).length} 位 · 棋局 ${sg.chessCleared} 关 → 附身威能 +${pct}%`;
    }
    case 'alchemy_sage': {
      const hidden = HIDDEN_PILLS.filter(({ id }) => state.learnedRecipes.includes(id)).length;
      return `古方 ${hidden} 张 · 异火 ${state.spiritFires.length} 种 → 附身威能 +${pct}%`;
    }
    case 'meridian_innate':
      return `灵纹 ${state.meridianOverclockLevel} 阶 · 淬体进阶 → 附身威能 +${pct}%`;
  }
}

export function unlockedAttachDaos(state: GameState): SingularityId[] {
  return DAO_IDS.filter((id) => daoTier(state, id) >= 1)
    .sort((a, b) => daoTier(state, b) - daoTier(state, a));
}

/** 解析当前应生效的附身大道（undefined 自动回退主印或最高已入门大道；null 明确表示不附身） */
export function resolveAttachedDao(
  state: GameState,
  explicit?: SingularityId | null,
): SingularityId | null {
  const chosen = explicit !== undefined ? explicit : state.towerInk.attachedDao;
  if (chosen === null) return null;
  if (chosen && DAO_IDS.includes(chosen) && daoTier(state, chosen) >= 1) return chosen;
  const primary = state.activeSingularities.find((id) => daoTier(state, id) >= 1);
  if (primary) return primary;
  const available = unlockedAttachDaos(state);
  return available[0] ?? null;
}

export function buildDaoAttachment(
  state: GameState,
  stats: DerivedStats,
  explicit?: SingularityId | null,
): DaoAttachmentSnapshot | undefined {
  const dao = resolveAttachedDao(state, explicit);
  if (!dao) return undefined;
  const tier = daoTier(state, dao);
  if (tier < 1) return undefined;
  const stage = effectiveAttachStage(dao, tier);
  const clampedTier = Math.min(DAO_LADDER[dao].maxTier, tier) as DaoTargetTier;
  const release = state.legacyV20Privileges?.fullSeals.includes(dao)
    ? 1
    : daoTierRelease(state, dao, clampedTier);
  const awakened = tier >= 4 && state.awakenedSingularities.includes(dao) && state.activeSingularities.includes(dao);
  const masteryScale = daoMasteryScale(state, dao);
  const payload: DaoAttachmentSnapshot['payload'] = {};

  switch (dao) {
    case 'cave_world': {
      const cave = evaluateGameCave(state);
      const starBoost = 1 + Math.min(0.6, (state.daoEvidence.caveTdStars ?? 0) * 0.008);
      payload.formationPower = (1 + cave.formations.length * 0.14 + (cave.hasFiveElementCycle ? 0.35 : 0)) * starBoost;
      break;
    }
    case 'market_tycoon': {
      const baseGold = 0.8 + 2.3 * state.spiritStones / (state.spiritStones + 36_000);
      const sealGold = stats.singularities?.goldRain ?? 0;
      payload.goldRainScale = Math.max(baseGold * (0.55 + 0.12 * tier) * release, sealGold);
      payload.goldDropBonus = 0.15 + 0.10 * stage;
      break;
    }
    case 'gear_soul': {
      const worn = effectiveRelics(state);
      const archetypes = new Set(worn.map((id) => RELIC_MAP[id]?.archetype).filter(Boolean));
      const idleCount = [...new Set(state.ownedRelics)].filter((id) =>
        !worn.includes(id) && !state.phantomRelicIds.includes(id) && !state.starterReplicaIds.includes(id) &&
        archetypes.has(RELIC_MAP[id]?.archetype),
      ).length;
      const baseExec = stage >= 2 ? Math.min(0.18, 0.10 + 0.015 * tier) : 0;
      payload.swordExecute = Math.max(stats.singularities?.swordExecution ?? 0, baseExec * release);
      payload.idlePhantomCount = idleCount;
      break;
    }
    case 'alchemy_sage': {
      payload.toxinFuel = state.pillToxicity + (stats.talentCombat.baneTalent ? 0.8 * state.heartDemon : 0);
      payload.hasSpiritFire = Boolean(state.spiritFire || state.spiritFires.length > 0);
      break;
    }
    case 'meridian_innate': {
      payload.regenThorns = (0.45 + 0.15 * tier) * release;
      break;
    }
    case 'talent_sovereign': {
      payload.starImpactScale = (1 + 0.18 * tier) * release;
      break;
    }
    case 'sect_court': {
      const elders = stats.singularities?.elders?.length
        ? stats.singularities.elders.map((e) => ({ name: e.name, force: e.force }))
        : state.sectSteles.slice(0, 3).map((stele) => ({
            name: stele.name,
            force: 0.75 + 0.15 * stele.art.score,
          }));
      payload.elders = elders.length
        ? elders
        : [{ name: '护宗长老', force: 0.85 + 0.08 * tier }];
      break;
    }
  }

  return { dao, tier, stage, release, awakened, masteryScale, payload };
}
