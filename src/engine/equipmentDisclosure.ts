import { chestSinks } from '../data/longevity';
import type { GameState, SystemId } from '../types/game';
import type { ItemResourceId } from './itemCatalog';
import { HERBS } from '../data/herbs';
import { evaluateDisclosureNode, isGearSubTabUnlocked } from './disclosureEngine';
import { enhanceCapFor } from './natalCraft/growth/training';

export interface EquipmentDisclosure {
  /** 铸剑炉（炼魄 / 选材另铸 / 自由炼器） */
  showForgeHall: boolean;
  /** 铭纹殿（引雷淬纹 / 词条洗练 / 器灵共鸣） */
  showInscribeHall: boolean;
  /** 器传阁（原物前尘 / 本命立契 / 传家器谱） */
  showAnnalsHall: boolean;
  /** 藏剑阁升星突破提示与功能 */
  showStarBreakthrough: boolean;
  /** 器魄货币显隐（未解锁铸剑炉且数量为 0 时绝对隐藏） */
  showEssenceCurrency: boolean;
  /** 器灵修为显隐（开局隐藏） */
  showSpiritExp: boolean;
  /** 藏剑阁功法入口 */
  showTechniques: boolean;
  /** 藏剑阁战力明细入口 */
  showCombatLedger: boolean;
  /** 游历山门中的「问剑牌局」入口 */
  showSwordDeckInGates: boolean;
}

export interface CurrencyLoopEntry {
  id: ItemResourceId;
  label: string;
  amount: number;
  source: string;
  usage: string;
  oneLiner: string;
  targetSystem: SystemId | 'forge_hall' | 'inscribe_hall' | 'annals_hall';
}

export const CURRENCY_LOOPS: Partial<Record<ItemResourceId, Omit<CurrencyLoopEntry, 'id' | 'amount'>>> = {
  qi: {
    label: '灵气',
    source: '仙山吐纳、洞府聚灵与丹药所得',
    usage: '用于经脉冲穴与境界突破',
    oneLiner: '仙山吐纳、洞府聚灵所得 → 用于经脉冲穴与破境',
    targetSystem: 'meridian',
  },
  spiritStones: {
    label: '灵石',
    source: '推锁妖塔、挂机与洞府产石所得',
    usage: '用于藏剑阁强化兵刃与仙坊采购',
    oneLiner: '推锁妖塔、挂机所得 → 用于藏剑阁强化兵刃与仙坊采购',
    targetSystem: 'gear',
  },
  spirit: {
    label: '神识',
    source: '吐纳与境界突破所得',
    usage: '用于控火压炉、分身代管与铭纹洗练',
    oneLiner: '吐纳与破境所得 → 用于压炉、分身与洗练',
    targetSystem: 'meridian',
  },
  timeDew: {
    label: '岁月凝露',
    source: '灵气满溢与镇妖碑封赏所得',
    usage: '用于仙山时光加速闭关',
    oneLiner: '灵气满溢与塔碑封赏所得 → 用于仙山时光加速',
    targetSystem: 'meridian',
  },
  relicEssence: {
    label: '器魄',
    source: '铸剑炉炼化闲置兵刃、首通妖王所得',
    usage: '用于藏剑阁兵刃升星破限',
    oneLiner: '铸剑炉炼化闲置兵刃、首通妖王所得 → 用于藏剑阁兵刃升星破限',
    targetSystem: 'forge_hall',
  },
  reforgeStones: {
    label: '洗练石',
    source: '万宝仙坊与秘匣所得',
    usage: '用于铭纹殿定向洗练高阶词条',
    oneLiner: '万宝仙坊与秘匣所得 → 用于铭纹殿洗练高阶词条',
    targetSystem: 'inscribe_hall',
  },
  talentPoints: {
    label: '悟道点',
    source: '问道星盘静悟与闯塔所得',
    usage: '用于点亮问道星盘星印',
    oneLiner: '星盘静悟与闯塔所得 → 用于点亮问道星印',
    targetSystem: 'talents',
  },
  immortalSeekTokens: {
    label: '寻仙令',
    source: '首通妖王、论道与岁华匣所得',
    usage: '用于万宝仙坊问剑寻宝',
    oneLiner: '首通妖王与论道所得 → 用于万宝仙坊问剑寻宝',
    targetSystem: 'market',
  },
  daoEssence: {
    label: '道韵',
    source: '高阶闯塔、洞天核与宗门香火所得',
    usage: '用于天道星盘领悟法则',
    oneLiner: '高阶闯塔与洞天核所得 → 用于天道星盘领悟法则',
    targetSystem: 'laws',
  },
  immortalSource: {
    label: '仙源', source: '飞升与混沌深渊所得', usage: '用于仙源天赋',
    oneLiner: '飞升与深渊所得 → 点亮仙源天赋', targetSystem: 'prestige',
  },
  heavenShards: {
    label: '天机碎片',
    source: '满星重复获得法宝或功法所得',
    usage: '用于万宝仙坊定向兑换稀世珍宝',
    oneLiner: '满星重获法宝所得 → 用于万宝仙坊定向兑换',
    targetSystem: 'market',
  },
};

export function equipmentDisclosure(state: GameState): EquipmentDisclosure {
  const grand = state.grandTowerScale === 600;
  const items = state.relicLifetime?.items ?? [];
  const ownedBodies = items.filter((o) => o.owner === 'self' && o.phase === 'body');
  const maxEnhance = ownedBodies.reduce((max, o) => Math.max(max, o.enhance ?? 0), 0);
  const anyAtCap = !grand && ownedBodies.some((o) => (o.enhance ?? 0) >= enhanceCapFor(o, state));
  const anyMultiStar = ownedBodies.some((o) => o.stars > 1) || Object.values(state.relicStars).some((s) => s > 1);
  const hasManySpares = ownedBodies.length >= 4 || state.ownedRelics.length >= 4;
  const hasEssence = (state.relicEssence ?? 0) > 0;

  // 炼气期刚拿到第 2 把武器时只专注换装与淬锋强化，不提前引爆铸剑炉/炼魄/器魄概念。
  const showForgeHall = grand ? isGearSubTabUnlocked(state, 'forge') :
    maxEnhance >= 15 ||
    anyAtCap ||
    state.realmIndex >= 2 ||
    hasEssence ||
    (state.realmIndex >= 2 && hasManySpares) ||
    state.reincarnationCount > 0 ||
    state.ascensionCount > 0;

  const showInscribeHall = grand ? isGearSubTabUnlocked(state, 'inscribe') :
    state.realmIndex >= 3 ||
    state.unlockedSystems.includes('refining') ||
    (state.reforgeStones ?? 0) > 0 ||
    Object.keys(state.relicInscriptions).length > 0 ||
    Object.keys(state.relicAffixes).length > 0 ||
    !!state.pendingRelicRoll ||
    items.some((o) => o.scars.length > 0 || !!o.inscription || !!o.affixes || !!o.swordSpirit);

  const showAnnalsHall = grand ? isGearSubTabUnlocked(state, 'annals') :
    state.realmIndex >= 4 ||
    !!state.natalWeaponId ||
    !!state.relicLifetime?.contract ||
    state.reincarnationCount > 0 ||
    state.ascensionCount > 0 ||
    state.inheritedRelicIds.length > 0 ||
    state.phantomRelicIds.length > 0;

  const showStarBreakthrough = showForgeHall || (!grand && (anyAtCap || anyMultiStar));
  const showEssenceCurrency = showForgeHall || hasEssence;
  const showSpiritExp = showInscribeHall || Object.values(state.relicSpiritExp).some((v) => v > 0);
  const showTechniques = state.unlockedTechniques.length > 0 || state.realmIndex >= 1;
  const showCombatLedger = state.bestTowerWave > 0 || state.realmIndex >= 1 || state.reincarnationCount > 0;
  const showSwordDeckInGates = grand ? evaluateDisclosureNode(state, 'sword_deck_practice').unlocked : state.realmIndex >= 1;

  return {
    showForgeHall,
    showInscribeHall,
    showAnnalsHall,
    showStarBreakthrough,
    showEssenceCurrency,
    showSpiritExp,
    showTechniques,
    showCombatLedger,
    showSwordDeckInGates,
  };
}

const BAG_CURRENCY_ORDER = [
  'qi',
  'spiritStones',
  'spirit',
  'timeDew',
  'relicEssence',
  'reforgeStones',
  'talentPoints',
  'immortalSeekTokens',
  'daoEssence',
  'heavenShards',
  'immortalSource',
] as const;

// Kept alongside hall disclosure so the wallet and all loot paths share one decision.
export function isResourceSinkUnlocked(state: GameState, resource: ItemResourceId | 'herb'): boolean {
  const has = (id: SystemId) => state.unlockedSystems.includes(id);
  switch (resource) {
    case 'herb': return chestSinks(state).herb;
    case 'relicEssence': return equipmentDisclosure(state).showForgeHall || state.bestTowerWave >= 10;
    // 筑基圆满可先囤劫匣洗练石，实际洗练仍由 4-15 的披露节点裁定。
    case 'reforgeStones': return state.realmIndex >= 3 || equipmentDisclosure(state).showInscribeHall;
    case 'heavenShards': case 'immortalSeekTokens': return chestSinks(state).token;
    case 'starCoreShards': case 'starDust': case 'talentPoints': return has('talents') || state.realmIndex >= 5;
    case 'daoEssence': return chestSinks(state).daoEssence;
    case 'immortalSource': return state.ascensionCount > 0;
    case 'fragments': case 'memoirs': return has('clones');
    case 'faith': return has('sect');
    case 'arenaPrestige': return has('arena');
    case 'daoFruits': return has('prestige');
    case 'pillRefinedEssence': return has('alchemy');
    default: return true; // including spirit (breakthrough) and time dew (time warp)
  }
}

export function visibleHerbs(state: GameState) {
  return HERBS.filter(h => (state.herbs[h.id] ?? 0) > 0).map(h => ({ ...h, amount: state.herbs[h.id] }));
}

export function visibleCurrencies(state: GameState): CurrencyLoopEntry[] {
  const out: CurrencyLoopEntry[] = [];
  for (const id of BAG_CURRENCY_ORDER) {
    const amount = id === 'heavenShards' ? state.gacha.heavenShards : state[id];
    if (amount <= 0 || !isResourceSinkUnlocked(state, id)) continue;
    const meta = CURRENCY_LOOPS[id];
    if (meta) out.push({ id, amount, ...meta });
  }
  return out;
}
