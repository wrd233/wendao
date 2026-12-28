import { resolveBuildingArt, resolveUnifiedItemArt, UNIFIED_HUD_ICONS } from '../../../data/unifiedArtManifest';
import { SPIRIT_FIRES, type SpiritFireId } from '../../../data/alchemyDepth';
import { bazaarBasePrice, TECHNIQUE_SCROLLS_REQUIRED, type BazaarProduct } from '../../../data/bazaar';
import { DUPLICATE_SHARDS, MAX_ITEM_STARS, TECHNIQUE_TREASURE_RARITIES } from '../../../data/gacha';
import { HERB_MAP } from '../../../data/herbs';
import { PILL_MAP } from '../../../data/pills';
import { RELIC_MAP, TECHNIQUE_MAP } from '../../../data/relicsAndTechniques';
import { itemStarMultiplier } from '../../../engine/attributeEngine';
import { equipmentTraining } from '../../../engine/equipmentCollection';
import type { GameState } from '../../../types/game';
import type { BazaarSlot } from '../../../types/market';
import { formatDuration } from '../../../utils/format';
import { archetypeTones, herbGlyph, relicGlyph, type GlyphSpec } from '../../visuals/InkGlyph';

export const CATEGORY_LABEL: Record<BazaarProduct['category'], string> = {
  seed: '种子',
  pill: '灵丹',
  scroll: '残卷',
  technique: '功法',
  token: '寻仙令',
  codex: '图鉴匣',
  curated: '择宝匣',
  blueprint: '奇观图',
  'spirit-fire': '异火',
  'reforge-stone': '洗练石',
  'relic-blank': '器胚',
  curio: '奇珍',
  'star-core': '星核',
};

export function productArt({ category, targetId }: BazaarProduct, masked = false) {
  if (masked || category === 'codex' || category === 'curated') return UNIFIED_HUD_ICONS.chest_full;
  switch (category) {
    case 'blueprint': return resolveBuildingArt(targetId);
    case 'token': return resolveUnifiedItemArt('resource', 'immortalSeekTokens');
    case 'reforge-stone': return resolveUnifiedItemArt('resource', 'reforgeStones');
    case 'relic-blank': return resolveUnifiedItemArt('relic', targetId);
    case 'scroll': return resolveUnifiedItemArt('technique', targetId);
    default: return resolveUnifiedItemArt(category, targetId);
  }
}

// Gathering still accepts a GlyphSpec for its barter slips.
export function productGlyph(product: BazaarProduct): GlyphSpec {
  switch (product.category) {
    case 'seed': {
      const herb = HERB_MAP[product.targetId];
      return herb ? herbGlyph(herb) : { kind: 'grass', tone: 'jade' };
    }
    case 'pill':
      return { kind: 'bottle', tone: archetypeTones[product.archetype] };
    case 'scroll':
      return { kind: 'scroll', tone: archetypeTones[product.archetype] };
    case 'technique':
      return { kind: 'book', tone: archetypeTones[product.archetype] };
    case 'token':
      return { kind: 'charm', tone: 'gold' };
    case 'codex':
    case 'curated':
      return { kind: 'sigil', tone: archetypeTones[product.archetype] };
    case 'spirit-fire':
      return { kind: 'hearth', tone: 'violet' };
    case 'curio':
    case 'star-core':
    case 'reforge-stone':
      return { kind: 'sigil', tone: 'violet' };
    case 'relic-blank':
      return relicGlyph(RELIC_MAP[product.targetId]);
    case 'blueprint':
      return { kind: 'peak', tone: archetypeTones[product.archetype] };
  }
}

export function productSummary(product: BazaarProduct, slot: BazaarSlot, state: GameState) {
  const totalCount = product.amount * (slot.bonusCopy ? 2 : 1);
  switch (product.category) {
    case 'seed': {
      const herb = HERB_MAP[product.targetId];
      const bagCount = state.bazaar.seeds[product.targetId] ?? 0;
      return {
        tag: `囊 ${bagCount}`,
        desc: herb
          ? `洞府免灵石播种【${herb.name}】（成熟 ${formatDuration(herb.growthSec)}）。`
          : '洞府免灵石播种。',
        note: `获得 ${totalCount} 枚。`,
        blocked: false,
      };
    }
    case 'pill': {
      const pill = PILL_MAP[product.targetId];
      const owned = state.pills[product.targetId] ?? 0;
      return {
        tag: `存 ${owned}`,
        desc: pill?.description ?? '精炼丹药，直接入囊。',
        note: `获得 ${totalCount} 枚。`,
        blocked: false,
      };
    }
    case 'scroll': {
      const tech = TECHNIQUE_MAP[product.targetId];
      const current = state.bazaar.scrolls[product.targetId] ?? 0;
      const after = current + totalCount;
      return {
        tag: `${current}/${TECHNIQUE_SCROLLS_REQUIRED}卷`,
        desc: tech?.description ?? '集齐三卷合成完整功法。',
        note: after >= TECHNIQUE_SCROLLS_REQUIRED ? '购入即合成或升星！' : `集齐 ${TECHNIQUE_SCROLLS_REQUIRED} 卷自动合成。`,
        blocked: false,
      };
    }
    case 'technique': {
      const tech = TECHNIQUE_MAP[product.targetId];
      const has = state.unlockedTechniques.includes(product.targetId);
      const stars = has ? equipmentTraining(state, 'technique', product.targetId).stars : 0;
      const rarity = TECHNIQUE_TREASURE_RARITIES[product.targetId] ?? product.rarity;
      return {
        tag: has ? `★${stars}` : '未录',
        desc: tech?.description ?? '完整剑诀典籍。',
        note: !has
          ? '购入即参悟 1 星。'
          : stars < MAX_ITEM_STARS
            ? `购入升至 ★${stars + 1}（+${Math.round((itemStarMultiplier(stars + 1) - 1) * 100)}%）。`
            : `已满星，转化为天机碎片 +${DUPLICATE_SHARDS[rarity]}。`,
        blocked: false,
      };
    }
    case 'token':
      return {
        tag: `×${totalCount}`,
        desc: '用于问剑寻宝抽取法宝与功法。',
        note: `获得 ${totalCount} 枚寻仙令。`,
        blocked: false,
      };
    case 'codex':
    case 'curated':
      return {
        tag: '三选一',
        desc: '购入即启【天机择宝】，三选一入囊。',
        note: '偏向本世道心牵引。',
        blocked: false,
      };
    case 'spirit-fire': {
      const id = product.targetId as SpiritFireId;
      const owned = state.spiritFires.includes(id);
      return { tag: owned ? '已收服' : '未收服', desc: SPIRIT_FIRES[id].effect, note: '购入后可装入丹炉。', blocked: owned };
    }
    case 'reforge-stone':
      return { tag: `藏 ${state.reforgeStones}`, desc: '在藏剑阁洗练时提高副词条品阶。', note: `获得 ${totalCount} 枚。`, blocked: false };
    case 'curio':
    case 'star-core': {
      const owned: readonly string[] = product.category === 'curio' ? state.ownedCurios : state.ownedStarCores;
      return { tag: owned.includes(product.targetId) ? '已珍藏' : '未收录', desc: product.category === 'curio' ? '可陈列于洞天博古架。' : '可嵌入星盘的虚空星孔。',
        note: '永久收录。', blocked: owned.includes(product.targetId) };
    }
    case 'relic-blank':
      return { tag: '双天品铭', desc: '购入即获法宝。已有者升星，已刻副词条照旧。', note: '首次得到这件器胚时自带两条天品词条。', blocked: false };
    case 'blueprint': {
      const owned = state.bazaar.blueprints[product.targetId] ?? 0;
      return {
        tag: owned > 0 ? `藏 ${owned}` : '未收录',
        desc: '解锁洞府奇观建筑，跨世永存。',
        note: `当前藏 ${owned} 份，购入 +${totalCount}。`,
        blocked: false,
      };
    }
  }
}

export function slotOriginPrice(product: BazaarProduct, slot: BazaarSlot, realmIndex: number) {
  const scaled = bazaarBasePrice(product, realmIndex);
  if (slot.discount <= 0 || slot.discount >= 1) return scaled;
  const expected = Math.ceil(scaled * (100 - Math.round(slot.discount * 100)) / 100);
  return expected === slot.price ? scaled : Math.max(slot.price, Math.round(slot.price / (1 - slot.discount)));
}
