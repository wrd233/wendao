import { curioSynthesisUnlocked } from '../../engine/progressionUnlocks';
import { DaoClueRow } from '../modals/DaoClueRow';
import { DaoGate } from '../layout/SingularityEntry';
import { CURIO_RESERVATIONS } from '../../data/bazaar';
import type { CurioId } from '../../data/curios';
import { singularityActive } from '../../data/singularities';
import { SPIRIT_FIRES, type SpiritFireId } from '../../data/alchemyDepth';
import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Compass,
  Coins,
  Gem,
  Gift,
  Lock,
  RefreshCw,
  ScrollText,
  Sparkles,
  Store,
  Sword,
  Target,
  Unlock,
  X,
} from 'lucide-react';
import { inkSynth } from '../../audio/inkSynth';
import {
  bazaarBasePrice, BAZAAR_PRODUCT_MAP, BAZAAR_SLOT_COUNT, ODDITY_SLOT_INDEX,
  TECHNIQUE_SCROLLS_REQUIRED,
  type BazaarProduct,
} from '../../data/bazaar';
import {
  DUPLICATE_SHARDS,
  HEAVEN_EXCHANGE_COST,
  MAX_ITEM_STARS,
  TECHNIQUE_TREASURE_RARITIES,
  TREASURE_POOL,
} from '../../data/gacha';
import { HERB_MAP } from '../../data/herbs';
import { PILL_MAP } from '../../data/pills';
import { RELIC_MAP, TECHNIQUE_MAP } from '../../data/relicsAndTechniques';
import { SCHOOLS } from '../../data/schools';
import { WISH_CHANGE_SPIRIT } from '../../data/talents';
import { ARCHETYPE_LABEL } from '../../data/roguelike';
import { itemStarMultiplier } from '../../engine/attributeEngine';
import { equipmentTraining } from '../../engine/equipmentCollection';
import { bazaarClue, bazaarLockLimit, bazaarRerollCost, lockedBazaarSlots, marketSlot } from '../../engine/bazaarEngine';
import { marketFortune, treasureDrawUnitCost, treasurePityLimits, treasureUpStatus } from '../../engine/gachaEngine';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import type { ArchetypeTag, GameState } from '../../types/game';
import type { BazaarPayment, BazaarSlot, DrawResultItem, TreasureCurrency, TreasureKind } from '../../types/market';
import { formatDuration, formatNumber } from '../../utils/format';
import { TermText } from '../glossary/TermText';
import { SceneFrame, useSceneUi } from '../layout/SceneUi';
import { GachaRevealModal } from '../modals/GachaRevealModal';
import { InkSheet } from '../modals/InkSheet';
import { archetypeTones, herbGlyph, InkGlyph, relicGlyph, type GlyphSpec } from '../visuals/InkGlyph';
import { ItemStars, ItemTile, RANK_NAMES, SheetItem } from '../visuals/ItemTile';

type MarketMode = 'bazaar' | 'gacha';
type UpRarityFilter = 'all' | 'mythic' | 'epic' | 'rare' | 'common';
const UP_KINDS: readonly TreasureKind[] = ['relic', 'technique'];
const UP_LABEL = { relic: '法宝', technique: '功法' } as const;
const UP_RARITY_ORDER = { mythic: 3, epic: 2, rare: 1, common: 0 } as const;
const UP_RARITY_FILTERS: ReadonlyArray<{ id: UpRarityFilter; label: string }> = [
  { id: 'all', label: '全部' },
  { id: 'mythic', label: '天品' },
  { id: 'epic', label: '玄品' },
  { id: 'rare', label: '灵品' },
  { id: 'common', label: '凡品' },
];

interface RevealSession {
  items: DrawResultItem[];
  count: 1 | 10;
  currency: TreasureCurrency;
  source: 'draw' | 'exchange';
}

const WISH_OPTIONS: ReadonlyArray<{ value: ArchetypeTag | null; label: string }> = [
  { value: null, label: '随缘' },
  { value: 'sword', label: ARCHETYPE_LABEL.sword },
  { value: 'poison', label: ARCHETYPE_LABEL.poison },
  { value: 'formation', label: ARCHETYPE_LABEL.formation },
  { value: 'thunder', label: ARCHETYPE_LABEL.thunder },
  { value: 'universal', label: ARCHETYPE_LABEL.universal },
];

const CATEGORY_LABEL: Record<BazaarProduct['category'], string> = {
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

function productGlyph(product: BazaarProduct): GlyphSpec {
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

function productSummary(product: BazaarProduct, slot: BazaarSlot, state: GameState) {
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
      return { tag: '珍藏', desc: product.category === 'curio' ? '可陈列于洞天博古架。' : '可嵌入星盘的虚空星孔。',
        note: '永久收录。', blocked: owned.includes(product.targetId) };
    }
    case 'relic-blank':
      return { tag: '双天品铭', desc: '购入即获法宝。已有者升星，已刻副词条照旧。', note: '首次得到这件器胚时自带两条天品词条。', blocked: false };
    case 'blueprint': {
      const owned = state.bazaar.blueprints[product.targetId] ?? 0;
      return {
        tag: owned > 0 ? `藏 ${owned}` : '奇观',
        desc: '解锁洞府奇观建筑，跨世永存。',
        note: `当前藏 ${owned} 份，购入 +${totalCount}。`,
        blocked: false,
      };
    }
  }
}

function slotOriginPrice(product: BazaarProduct, slot: BazaarSlot, realmIndex: number) {
  const scaled = bazaarBasePrice(product, realmIndex);
  if (slot.discount <= 0 || slot.discount >= 1) return scaled;
  const expected = Math.ceil(scaled * (100 - Math.round(slot.discount * 100)) / 100);
  return expected === slot.price ? scaled : Math.max(slot.price, Math.round(slot.price / (1 - slot.discount)));
}

export function MarketPanel() {
  const state = useGameStore();
  const { sheet, guide, openSheet, closeSheet, navigateTo } = useSceneUi();
  const [mode, setMode] = useState<MarketMode>('bazaar');
  const [currency, setCurrency] = useState<TreasureCurrency>('token');
  const [reveal, setReveal] = useState<RevealSession | null>(null);
  const [boughtPulse, setBoughtPulse] = useState<number | null>(null);
  const [lockPulseIndex, setLockPulseIndex] = useState<number | null>(null);
  const [upRarityFilter, setUpRarityFilter] = useState<UpRarityFilter>('all');
  const [upQuery, setUpQuery] = useState('');

  useEffect(() => {
    if (guide?.anchor === 'market-bazaar' || guide?.anchor === 'market-oddity') setMode('bazaar');
    else if (guide?.anchor === 'market-gacha') setMode('gacha');
  }, [guide]);

  useEffect(() => {
    if (lockPulseIndex === null) return;
    const timer = window.setTimeout(() => setLockPulseIndex(null), 190);
    return () => window.clearTimeout(timer);
  }, [lockPulseIndex]);

  const fortune = marketFortune(state);
  const fortunePct = Math.round(fortune * 100);
  const { bazaar, gacha } = state;
  const upKind = sheet === 'market:up:relic' ? 'relic' : sheet === 'market:up:technique' ? 'technique' : null;
  const upTarget = upKind ? treasureUpStatus(state, upKind) : null;

  const stoneRerollCost = bazaarRerollCost(bazaar, 'stones', state);
  const spiritRerollCost = bazaarRerollCost(bazaar, 'spirit', state);
  const lockLimitReached = lockedBazaarSlots(bazaar) >= bazaarLockLimit(state);
  const clue = bazaarClue(state);
  const activeBox = clue && !clue.purchased;
  const allLocked = bazaar.slots.every((slot) => slot.locked) && (state.realmIndex < 3 || bazaar.oddity?.slot.locked);
  const canRerollStones = !allLocked && state.spiritStones >= stoneRerollCost;
  const canRerollSpirit = !allLocked && state.spirit >= spiritRerollCost;

  const activeSlotIndex = sheet?.startsWith('market:slot:') ? Number(sheet.slice('market:slot:'.length)) : -1;
  const now = Date.now();
  const tycoon = singularityActive(state, 'market_tycoon');
  const activeSlot = activeSlotIndex >= 0 ? marketSlot(bazaar, activeSlotIndex, now, tycoon || !!clue) : undefined;
  const oddity = marketSlot(bazaar, ODDITY_SLOT_INDEX, now, tycoon || !!clue);
  const oddityTime = activeBox ? (clue.verified ? '鉴真半价' : '待印证') : oddity?.sold ? '已入囊' : oddity?.locked ? '已留宝' : tycoon ? '常驻半价' :
    bazaar.oddity ? formatDuration((bazaar.oddity.expiresAt - now) / 1000) : '';
  const shelf = bazaar.slots.map((slot, index) => ({ slot, index }));
  if (oddity) shelf.push({ slot: oddity, index: ODDITY_SLOT_INDEX });
  const activeProduct = activeSlot ? BAZAAR_PRODUCT_MAP[activeSlot.productId] : undefined;
  const activeSummary = activeSlot && activeProduct ? productSummary(activeProduct, activeSlot, state) : null;

  const pity = treasurePityLimits(state);
  const epicLeft = Math.max(1, pity.epic - gacha.pityEpic);
  const mythicLeft = Math.max(1, pity.mythic - gacha.pityMythic);
  const singleCost = treasureDrawUnitCost(state, currency);
  const tenCost = singleCost * 10;
  const walletBalance = currency === 'token' ? state.immortalSeekTokens : state.spiritStones;
  const canSingle = walletBalance >= singleCost;
  const canTen = walletBalance >= tenCost;
  const canExchange = gacha.heavenShards >= HEAVEN_EXCHANGE_COST;

  const exchangePool = useMemo(() => {
    return TREASURE_POOL.filter((entry) => entry.rarity === 'mythic' && (!entry.upperRealm || state.ascensionCount > 0));
  }, [state.ascensionCount]);

  function handleWishChange(nextWish: ArchetypeTag | null) {
    if (state.wishArchetype === nextWish) return;
    if (state.setWishArchetype(nextWish)) inkSynth.playChime(nextWish ? 3 : 1);
  }

  function handleReroll(payWith: BazaarPayment) {
    const ok = state.rerollBazaar(payWith);
    if (!ok) return;
    setBoughtPulse(null);
    inkSynth.playChime(payWith === 'spirit' ? 4 : 2);
  }

  function handleToggleLock(index: number) {
    const slot = marketSlot(bazaar, index);
    if (!slot || (slot.sold && !slot.locked)) return;
    const ok = state.toggleLockBazaarSlot(index);
    if (!ok) return;
    setLockPulseIndex(index);
    inkSynth.playChime(2);
  }

  function handleBuy(index: number) {
    const hadPick = !!state.pendingCuratedPick;
    const ok = state.buyBazaarSlot(index);
    if (!ok) return;
    setBoughtPulse(index);
    inkSynth.playChime(3);
    window.setTimeout(() => inkSynth.playChime(5), 75);
    if (!hadPick && useGameStore.getState().pendingCuratedPick) {
      openSheet('shell:curated');
    } else {
      closeSheet();
    }
  }

  function handleDraw(count: 1 | 10, drawCurrency = currency) {
    const items = state.drawTreasurePool(count, drawCurrency);
    if (!items.length) return;
    setReveal({ items, count, currency: drawCurrency, source: 'draw' });
  }

  function handleExchange(kind: 'relic' | 'technique', itemId: string) {
    const result = state.exchangeHeavenShards(kind, itemId);
    if (!result) return;
    closeSheet();
    setReveal({ items: [result], count: 1, currency: 'token', source: 'exchange' });
  }

  const revealCostPerDraw = reveal ? treasureDrawUnitCost(state, reveal.currency) : 0;
  const revealRepeatCost = reveal ? reveal.count * revealCostPerDraw : 0;
  const revealWallet = reveal ? (reveal.currency === 'token' ? state.immortalSeekTokens : state.spiritStones) : 0;
  const canRevealAgain = !!reveal && reveal.source === 'draw' && revealWallet >= revealRepeatCost;
  const revealRepeatLabel = reveal
    ? `${formatNumber(revealRepeatCost)} ${reveal.currency === 'token' ? '寻仙令' : '灵石'}`
    : '';

  const statusBar = (
    <>
      <span className="ink-tag num-tabular">
        <Gem size={13} aria-hidden="true" />{formatNumber(state.spiritStones)}
      </span>
      <span className="ink-tag ink-tag-gold num-tabular">
        <ScrollText size={13} aria-hidden="true" />寻仙令 {formatNumber(state.immortalSeekTokens)}
      </span>
      {state.pendingCuratedPick && (
        <button
          type="button"
          className="ink-action talent-curated-btn num-tabular"
          onClick={() => openSheet('shell:curated')}
        >
          <Sparkles size={13} aria-hidden="true" />择宝 ×{1 + state.queuedCuratedPicks.length}
        </button>
      )}
    </>
  );

  const toolsBar = mode === 'bazaar' ? (
    <div className="bazaar-dock">
      {bazaar.freeRerolls > 0 && (
        <span className="bazaar-free-badge is-ready">免费 ×{bazaar.freeRerolls}</span>
      )}
      <div className="bazaar-dock-actions">
        <button
          type="button"
          className={`ink-action bazaar-reroll-btn ${bazaar.freeRerolls > 0 ? 'glow-jade-action' : ''}`}
          disabled={!canRerollStones}
          onClick={() => handleReroll('stones')}
        >
          <RefreshCw size={14} aria-hidden="true" />
          <span>灵石刷新</span>
          <small className="num-tabular">{stoneRerollCost === 0 ? '免费' : formatNumber(stoneRerollCost)}</small>
        </button>
        <button
          type="button"
          className="ink-action bazaar-reroll-btn is-spirit"
          disabled={!canRerollSpirit}
          onClick={() => handleReroll('spirit')}
        >
          <Sparkles size={14} aria-hidden="true" />
          <span>神识刷新</span>
          <small className="num-tabular">{spiritRerollCost === 0 ? '免费' : `${formatNumber(spiritRerollCost)}神`}</small>
        </button>
        {curioSynthesisUnlocked(state) ? <button className="ink-action" onClick={() => openSheet('market:reserve')}>缺物预约</button>
          : state.realmIndex >= 4 && <DaoGate id="market_tycoon" tier={2} />}
      </div>
    </div>
  ) : (
    <div className="gacha-dock">
      <button
        type="button"
        className={`ink-action ${canExchange ? 'glow-jade-action' : ''}`}
        onClick={() => openSheet('market:exchange')}
      >
        <Gift size={15} aria-hidden="true" />
        <span>天机碎片兑换</span>
        <small className="num-tabular">{gacha.heavenShards} / {HEAVEN_EXCHANGE_COST}</small>
      </button>
    </div>
  );

  const wishLabel = state.wishArchetype ? ARCHETYPE_LABEL[state.wishArchetype] : '随缘';

  return (
    <SceneFrame variant="market" title="万宝仙坊" status={statusBar} tools={toolsBar}>
      <div className="market-stage" data-mode={mode}>
        <div className="market-topbar">
          <div className="market-mode-switch" role="tablist" aria-label="仙坊切换">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'bazaar'}
              className="market-mode-pill"
              onClick={() => setMode('bazaar')}
            >
              <Store size={14} aria-hidden="true" />
              <span>仙坊货架</span>
              {bazaar.freeRerolls > 0 && <i className="market-pill-dot" aria-label="有免费刷新" />}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'gacha'}
              className="market-mode-pill"
              onClick={() => setMode('gacha')}
            >
              <Sword size={14} aria-hidden="true" />
              <span>问剑寻宝</span>
              {(state.immortalSeekTokens >= 1 || canExchange) && <i className="market-pill-dot is-gold" aria-label="可寻宝" />}
            </button>
          </div>

          <button
            type="button"
            className="wish-trigger-pill"
            data-archetype={state.wishArchetype ?? 'none'}
            onClick={() => openSheet('market:wish')}
            aria-label={`当前道心牵引：${wishLabel}，点击更换`}
          >
            <Compass size={13} aria-hidden="true" />
            <span>道心</span>
            <strong>{wishLabel}</strong>
          </button>
        </div>

        {mode === 'bazaar' ? (
          <div className="bazaar-arena" data-local-scroll aria-label="万宝仙坊货架">
            <div className="bazaar-shelf" data-guide="market-bazaar" data-count={shelf.length}>
              {shelf.map(({ slot, index }) => {
                const product = BAZAAR_PRODUCT_MAP[slot.productId];
                if (!product) return null;
                const info = productSummary(product, slot, state);
                const glyph = productGlyph(product);
                const affordable = state.spiritStones >= slot.price;
                const discountFold = slot.discount > 0 ? Math.round((1 - slot.discount) * 100) / 10 : 0;
                const wishMatched = state.wishArchetype !== null && product.archetype === state.wishArchetype;
                const isOddity = index === ODDITY_SLOT_INDEX;
                const displayName = isOddity && activeBox && !clue.verified ? '蒙尘奇匣' : product.name;
                const isSchoolSlot = index === BAZAAR_SLOT_COUNT && !!state.activeSchoolId;
                const seal = isOddity ? activeBox ? '蒙尘奇匣' : '黑市奇货' :
                  isSchoolSlot && state.activeSchoolId ? `${SCHOOLS[state.activeSchoolId].name.slice(0, 2)}特供` : null;

                return (
                  <article
                    key={slot.locked ? `locked-${index}-${slot.productId}` : `roll-${bazaar.rerollCount}-${index}-${slot.productId}`}
                    className={`bazaar-card ${boughtPulse === index && slot.sold ? 'is-just-bought' : ''} ${isSchoolSlot ? 'is-school-special' : ''} ${isOddity ? 'is-oddity' : ''}`}
                    data-rank={slot.rarity}
                    data-school-slot={isSchoolSlot ? state.activeSchoolId : undefined}
                    data-locked={slot.locked ? 'true' : undefined}
                    data-sold={slot.sold ? 'true' : undefined}
                    data-short={!affordable && !slot.sold ? 'true' : undefined}
                    data-wish={wishMatched ? 'true' : undefined}
                  >
                    {seal && <span className="bazaar-card-seal">{seal}</span>}
                    <button
                      type="button"
                      className={`bazaar-lock-btn ${lockPulseIndex === index ? 'is-stamping' : ''}`}
                      disabled={isOddity && !!clue || !slot.locked && (slot.sold || lockLimitReached)}
                      aria-pressed={slot.locked}
                      aria-label={slot.locked ? `解锁${product.name}` : `锁定${product.name}`}
                      onClick={() => handleToggleLock(index)}
                    >
                      {slot.locked ? <Lock size={13} aria-hidden="true" /> : <Unlock size={13} aria-hidden="true" />}
                    </button>

                    {discountFold > 0 && !slot.sold && (
                      <span className={`bazaar-discount-seal ${seal ? 'is-shifted' : ''}`}>{discountFold}折</span>
                    )}
                    {slot.bonusCopy && !slot.sold && (
                      <span className={`bazaar-bonus-seal ${seal ? 'is-shifted' : ''}`}>双份</span>
                    )}

                    <button
                      type="button"
                      className="bazaar-card-hit"
                      onClick={() => openSheet(`market:slot:${index}`)}
                      aria-label={`${displayName}，${RANK_NAMES[slot.rarity]}，${slot.sold ? '已入囊' : `${slot.price} 灵石`}`}
                    >
                      <div className="bazaar-glyph-wrap">
                        <InkGlyph {...glyph} className="bazaar-glyph" />
                      </div>

                      <div className="bazaar-card-copy">
                        <strong className="bazaar-card-name">{displayName}</strong>
                        <span className="bazaar-card-meta">{isOddity ? `奇货 · ${oddityTime}` : `${CATEGORY_LABEL[product.category]} · ${info.tag}`}</span>
                      </div>

                      <div className={`bazaar-price-bar num-tabular ${!affordable && !slot.sold ? 'is-short' : ''}`}>
                        <Coins size={12} aria-hidden="true" />
                        {slot.discount > 0 && <s className="bazaar-origin-price">{formatNumber(slotOriginPrice(product, slot, state.realmIndex))}</s>}
                        <strong>{formatNumber(slot.price)}</strong>
                      </div>
                    </button>

                    {slot.sold && (
                      <div className="bazaar-sold-overlay" aria-hidden="true">
                        <span className="bazaar-sold-stamp">已入囊</span>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="gacha-arena" data-local-scroll aria-label="问剑寻宝祭坛">
            <div className="gacha-altar">
              <div className="gacha-altar-head">
                <div className="gacha-altar-title">
                  <h3>问剑寻宝 · {formatNumber(gacha.totalDraws)} 抽</h3>
                  <span className="gacha-altar-eyebrow">气运 +{fortunePct}% · 重复秘宝自动升星</span>
                </div>
                <div className="gacha-currency-switch" role="group" aria-label="消耗方式">
                  <button
                    type="button"
                    className="gacha-currency-pill"
                    aria-pressed={currency === 'token'}
                    onClick={() => setCurrency('token')}
                  >
                    <ScrollText size={13} aria-hidden="true" />
                    <span>寻仙令</span>
                    <small className="num-tabular">{formatNumber(state.immortalSeekTokens)}</small>
                  </button>
                  <button
                    type="button"
                    className="gacha-currency-pill"
                    aria-pressed={currency === 'stones'}
                    onClick={() => setCurrency('stones')}
                  >
                    <Coins size={13} aria-hidden="true" />
                    <span>灵石</span>
                    <small className="num-tabular">{formatNumber(state.spiritStones)}</small>
                  </button>
                </div>
              </div>

              <section className="gacha-up-altar" aria-label="天命定轨">
                {UP_KINDS.map((kind) => {
                  const target = treasureUpStatus(state, kind);
                  const relic = target && kind === 'relic' ? RELIC_MAP[target.itemId] : undefined;
                  const tech = target && kind === 'technique' ? TECHNIQUE_MAP[target.itemId] : undefined;
                  const poolCount = kind === 'relic' ? state.historicalRelics.length : state.historicalTechniques.length;
                  const guaranteed = !!target && target.missed >= 1;
                  const glyph: GlyphSpec | null = relic
                    ? relicGlyph(relic)
                    : tech
                      ? { kind: 'book', tone: archetypeTones[tech.archetype] }
                      : null;

                  return (
                    <button
                      key={kind}
                      type="button"
                      className={`gacha-up-slot ${target ? 'is-set' : ''} ${guaranteed ? 'is-guaranteed' : ''}`}
                      data-rank={target?.rarity}
                      onClick={() => {
                        setUpRarityFilter('all');
                        setUpQuery('');
                        openSheet(`market:up:${kind}`);
                      }}
                    >
                      <div className="gacha-up-icon">
                        {glyph ? (
                          <InkGlyph {...glyph} className="gacha-up-glyph" />
                        ) : kind === 'relic' ? (
                          <Sword size={18} aria-hidden="true" />
                        ) : (
                          <BookOpen size={18} aria-hidden="true" />
                        )}
                      </div>
                      <div className="gacha-up-copy">
                        <div className="gacha-up-head">
                          <span className="gacha-up-kind"><Target size={11} aria-hidden="true" />{UP_LABEL[kind]}定轨</span>
                          {target && <span className="gacha-up-rank">{RANK_NAMES[target.rarity]}</span>}
                        </div>
                        <strong className="gacha-up-name">{target ? target.name : `择定前世${UP_LABEL[kind]}`}</strong>
                        {target ? (
                          <div className="gacha-up-progress num-tabular">
                            <span className="gacha-up-pips" aria-hidden="true">
                              <i className="is-lit" />
                              <i className={guaranteed ? 'is-lit' : ''} />
                            </span>
                            {guaranteed ? (
                              <span className="gacha-up-guarantee-pill">下次必中</span>
                            ) : (
                              <small>2 次必中 · 65% 命中</small>
                            )}
                          </div>
                        ) : (
                          <small className="gacha-up-empty num-tabular">前世器谱 {poolCount} 可择</small>
                        )}
                      </div>
                    </button>
                  );
                })}
              </section>

              <div className="gacha-pity-grid">
                <div className={`gacha-pity-card is-epic ${epicLeft === 1 ? 'is-imminent' : ''}`}>
                  <div className="gacha-pity-label num-tabular">
                    <span>玄品保底 · 余 <strong>{epicLeft}</strong> 抽</span>
                    <small>{gacha.pityEpic}/{pity.epic}</small>
                  </div>
                  <div className="ink-meter" role="progressbar" aria-label="玄品保底"
                    aria-valuenow={gacha.pityEpic} aria-valuemax={pity.epic}>
                    <div className="ink-meter-violet" style={{ width: `${(gacha.pityEpic / pity.epic) * 100}%` }} />
                  </div>
                </div>

                <div className={`gacha-pity-card is-mythic ${mythicLeft <= 3 ? 'is-imminent' : ''}`}>
                  <div className="gacha-pity-label num-tabular">
                    <span>天品保底 · 余 <strong>{mythicLeft}</strong> 抽</span>
                    <small>{gacha.pityMythic}/{pity.mythic}</small>
                  </div>
                  <div className="ink-meter" role="progressbar" aria-label="天品保底"
                    aria-valuenow={gacha.pityMythic} aria-valuemax={pity.mythic}>
                    <div className="gacha-meter-gold" style={{ width: `${(gacha.pityMythic / pity.mythic) * 100}%` }} />
                  </div>
                </div>
              </div>

              <div className="gacha-draw-actions">
                <button
                  type="button"
                  className="ink-action gacha-draw-btn"
                  disabled={!canSingle}
                  onClick={() => handleDraw(1)}
                >
                  <Sparkles size={16} aria-hidden="true" />
                  <span className="gacha-btn-text">
                    <strong>单抽问剑</strong>
                    <small className="num-tabular">{formatNumber(singleCost)} {currency === 'token' ? '令' : '灵石'}</small>
                  </span>
                </button>

                <button
                  type="button"
                  className={`ink-primary gacha-draw-btn is-ten ${canTen ? 'glow-gold-ready' : ''}`}
                  disabled={!canTen}
                  onClick={() => handleDraw(10)}
                >
                  <Sword size={18} aria-hidden="true" />
                  <span className="gacha-btn-text">
                    <strong>十连寻宝</strong>
                    <small className="num-tabular">{formatNumber(tenCost)} {currency === 'token' ? '令' : '灵石'} · 必得玄品</small>
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {sheet === 'market:wish' && (
        <InkSheet
          id="market:wish"
          title="道心牵引"
          eyebrow={state.wishArchetype ? `当前：${wishLabel} · 更换需 ${WISH_CHANGE_SPIRIT} 神识` : '择定本世机缘偏向'}
        >
          <p className="up-picker-rule">
            择定道心后，仙坊货架刷新与天机择宝将明显偏向对应流派。首次择定免费，后续更换消耗 {WISH_CHANGE_SPIRIT} 神识（持有 {formatNumber(state.spirit)}）。
          </p>
          <div className="wish-pills wish-sheet-pills" role="group" aria-label="选择道心流派">
            {WISH_OPTIONS.map((option) => {
              const active = state.wishArchetype === option.value;
              return (
                <button
                  key={option.label}
                  type="button"
                  className="ink-action wish-pill"
                  data-archetype={option.value ?? 'none'}
                  aria-pressed={active}
                  disabled={!active && !!state.wishArchetype && state.spirit < WISH_CHANGE_SPIRIT}
                  onClick={() => {
                    handleWishChange(option.value);
                    closeSheet();
                  }}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </InkSheet>
      )}

      {sheet === 'market:reserve' && curioSynthesisUnlocked(state) && (
        <InkSheet id={sheet} title="黑市缺物预约">
          <p>任选一件未藏奇珍，耗用一次灵石刷新，由黑市直接留货。</p>
          <ul className="sheet-list" data-guide="market-reserve">{CURIO_RESERVATIONS.filter(({ targetId }) => !state.ownedCurios.includes(targetId as CurioId)).map(({ targetId, name }) => (
            <li key={targetId}><button className="ink-action" disabled={!!activeBox || !!bazaar.oddity?.slot.locked || lockLimitReached || state.spiritStones < stoneRerollCost}
              onClick={() => { if (state.rerollBazaar('stones', targetId as CurioId)) openSheet(`market:slot:${ODDITY_SLOT_INDEX}`); }}>{name}</button></li>
          ))}</ul>
        </InkSheet>
      )}

      {sheet && activeSlot && activeProduct && activeSummary && (
        <InkSheet
          id={sheet}
          title={activeSlotIndex === ODDITY_SLOT_INDEX && activeBox && !clue.verified ? '蒙尘奇匣' : activeProduct.name}
          eyebrow={activeSlotIndex === ODDITY_SLOT_INDEX ? `黑市奇货 · ${oddityTime}` : `${RANK_NAMES[activeSlot.rarity]} · ${ARCHETYPE_LABEL[activeProduct.archetype]}`}
        >
          <SheetItem glyph={productGlyph(activeProduct)}>
            <p>{activeSlotIndex === ODDITY_SLOT_INDEX && activeBox && !clue.verified ? '匣封蒙尘，需按传闻去处查证。' : activeSummary.desc}</p>
          </SheetItem>
          <dl className="sheet-metrics">
            <div>
              <dt>售价</dt>
              <dd className="num-tabular">
                {formatNumber(activeSlot.price)} 灵石
                {activeSlot.discount > 0 && `（原 ${formatNumber(slotOriginPrice(activeProduct, activeSlot, state.realmIndex))}）`}
              </dd>
            </div>
            <div><dt>持有</dt><dd>{activeSummary.tag}</dd></div>
            {!activeSlot.sold && <div><dt>{state.spiritStones >= activeSlot.price ? '购后余石' : '尚缺灵石'}</dt>
              <dd>{Math.abs(Math.floor(state.spiritStones) - activeSlot.price).toLocaleString('zh-CN')}</dd></div>}
            {activeSlot.bonusCopy && <div><dt>气运</dt><dd>双份</dd></div>}
          </dl>
          {activeSlotIndex === ODDITY_SLOT_INDEX && activeBox ? <ul className="sheet-list"><DaoClueRow clue={clue} /></ul> : <p>{activeSummary.note}</p>}
          <div className="sheet-actions" data-guide={activeSlotIndex === ODDITY_SLOT_INDEX ? 'market-oddity' : undefined}>
            <button
              type="button"
              className="ink-primary"
              disabled={activeSlot.sold || (activeSlotIndex === ODDITY_SLOT_INDEX && activeBox ? !clue.verified : activeSummary.blocked) || state.spiritStones < activeSlot.price}
              onClick={() => handleBuy(activeSlotIndex)}
            >
              {activeSlot.sold ? '已入囊' : state.spiritStones < activeSlot.price ? '灵石不足' : `购入 · ${formatNumber(activeSlot.price)} 灵石`}
            </button>
            {!activeSlot.sold && state.spiritStones < activeSlot.price && state.unlockedSystems.includes('combat') &&
              <button className="ink-action" onClick={() => navigateTo('combat')}>入塔赚灵石</button>}
            {!(activeSlotIndex === ODDITY_SLOT_INDEX && clue) && (!activeSlot.sold || activeSlot.locked) && (
              <button
                type="button"
                className="ink-action"
                disabled={!activeSlot.locked && lockLimitReached}
                onClick={() => handleToggleLock(activeSlotIndex)}
              >
                {activeSlot.locked ? <Unlock size={15} aria-hidden="true" /> : <Lock size={15} aria-hidden="true" />}
                {activeSlot.locked ? '解锁' : activeSlotIndex === ODDITY_SLOT_INDEX ? '锁定留宝' : '锁定'}
              </button>
            )}
          </div>
        </InkSheet>
      )}

      {sheet && upKind && (() => {
        const rawIds = upKind === 'relic' ? state.historicalRelics : state.historicalTechniques;
        const ownedSet = new Set(upKind === 'relic' ? state.ownedRelics : state.unlockedTechniques);
        const query = upQuery.trim();
        const entries = rawIds
          .map((id) => {
            const relic = upKind === 'relic' ? RELIC_MAP[id] : undefined;
            const item = relic ?? TECHNIQUE_MAP[id];
            const rarity = relic?.rarity ?? TECHNIQUE_TREASURE_RARITIES[id] ?? 'common';
            return { id, relic, item, rarity };
          })
          .filter(({ item, rarity }) => {
            if (!item) return false;
            if (upRarityFilter !== 'all' && rarity !== upRarityFilter) return false;
            if (query && !item.name.includes(query)) return false;
            return true;
          })
          .sort((a, b) =>
            Number(b.id === upTarget?.itemId) - Number(a.id === upTarget?.itemId) ||
            UP_RARITY_ORDER[b.rarity] - UP_RARITY_ORDER[a.rarity] ||
            a.item.name.localeCompare(b.item.name, 'zh-Hans-CN'),
          );

        return (
          <InkSheet id={sheet} title={`${UP_LABEL[upKind]} · 天命定轨`} eyebrow={`前世器谱 · 共 ${rawIds.length} 录`} wide>
            <p className="up-picker-rule">
              抽中同品阶时 65% 命中定轨；偏离 1 次后，下次同品阶 <strong>100% 必中</strong>。抽回前世未持有器物即刻召回并承继历史星阶与淬锋。
            </p>

            {upTarget && (
              <div className="up-current-bar">
                <div className="up-current-info">
                  <span className="ink-tag ink-tag-gold">{RANK_NAMES[upTarget.rarity]}</span>
                  <strong>当前定轨：{upTarget.name}</strong>
                  <small>{upTarget.missed ? '下次同阶必中' : '2 次必中'}</small>
                </div>
                <button
                  type="button"
                  className="ink-action"
                  onClick={() => { if (state.setTreasureUp(upKind, null)) closeSheet(); }}
                >
                  <X size={14} aria-hidden="true" />清空定轨
                </button>
              </div>
            )}

            <div className="up-filter-bar">
              <div className="up-rarity-pills" role="group" aria-label="按品阶筛选">
                {UP_RARITY_FILTERS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className="ink-action gear-filter-pill"
                    aria-pressed={upRarityFilter === f.id}
                    onClick={() => setUpRarityFilter(f.id)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <input
                type="search"
                className="ink-select up-search-input"
                value={upQuery}
                placeholder={`搜${UP_LABEL[upKind]}名…`}
                aria-label={`按名称筛选${UP_LABEL[upKind]}`}
                onChange={(event) => setUpQuery(event.target.value)}
              />
            </div>

            {rawIds.length === 0 ? (
              <p className="bag-empty">前世器谱尚空，历练所得{UP_LABEL[upKind]}将永久入谱并可在此定轨。</p>
            ) : entries.length === 0 ? (
              <p className="bag-empty">此筛查下无对应{UP_LABEL[upKind]}。</p>
            ) : (
              <div className="tile-grid">
                {entries.map(({ id, relic, item, rarity }) => {
                  const picked = upTarget?.itemId === id;
                  const training = equipmentTraining(state, upKind, id);
                  const inCurrentLife = ownedSet.has(id);
                  const isPhantom = upKind === 'relic' && state.phantomRelicIds.includes(id);
                  return (
                    <ItemTile
                      key={id}
                      name={item.name}
                      rank={rarity}
                      stars={training.stars}
                      phantom={isPhantom}
                      glyph={relic ? relicGlyph(relic) : { kind: 'book', tone: archetypeTones[item.archetype] }}
                      aria-pressed={picked}
                      badge={picked ? '定轨中' : isPhantom ? '可破影' : !inCurrentLife ? '可召回' : training.refinement > 0 ? `+${training.refinement}` : undefined}
                      onClick={() => { if (state.setTreasureUp(upKind, id)) closeSheet(); }}
                    />
                  );
                })}
              </div>
            )}
          </InkSheet>
        );
      })()}
      {sheet === 'market:exchange' && (
        <InkSheet
          id="market:exchange"
          title="天机碎片兑换"
          eyebrow={`持有 ${formatNumber(gacha.heavenShards)} · 需 ${HEAVEN_EXCHANGE_COST} 枚`}
          wide
        >
          <ul className="sheet-list exchange-list">
            {exchangePool.map((entry) => {
              const isRelic = entry.kind === 'relic';
              const relic = isRelic ? RELIC_MAP[entry.itemId] : undefined;
              const tech = !isRelic ? TECHNIQUE_MAP[entry.itemId] : undefined;
              const name = relic?.name ?? tech?.name ?? entry.itemId;
              const description = relic?.description ?? tech?.description ?? '';
              const owned = isRelic
                ? state.ownedRelics.includes(entry.itemId)
                : state.unlockedTechniques.includes(entry.itemId);
              const stars = owned
                ? (isRelic ? state.relicStars[entry.itemId] : state.techniqueStars[entry.itemId]) ?? 1
                : 0;
              const maxed = stars >= MAX_ITEM_STARS;
              const glyph: GlyphSpec = relic
                ? relicGlyph(relic)
                : { kind: 'book', tone: archetypeTones[entry.archetype] };

              return (
                <li key={`${entry.kind}:${entry.itemId}`} className="exchange-row" data-max={maxed ? 'true' : undefined}>
                  <InkGlyph {...glyph} className="exchange-glyph" />
                  <div className="exchange-copy">
                    <div className="exchange-title">
                      <strong>{name}</strong>
                      <span className="ink-tag">{ARCHETYPE_LABEL[entry.archetype]}</span>
                      {owned ? <ItemStars stars={stars} compact /> : <span className="exchange-new-tag">未录</span>}
                    </div>
                    <p><TermText text={description} /></p>
                  </div>
                  <button
                    type="button"
                    className={canExchange && !maxed ? 'ink-primary' : 'ink-action'}
                    disabled={!canExchange || maxed}
                    onClick={() => handleExchange(entry.kind, entry.itemId)}
                  >
                    {maxed ? '满星' : owned ? `★${stars + 1}` : `兑换`}
                  </button>
                </li>
              );
            })}
          </ul>
        </InkSheet>
      )}

      {reveal && (
        <GachaRevealModal
          items={reveal.items}
          heading={reveal.source === 'exchange' ? '天机换宝' : undefined}
          eyebrow={reveal.source === 'exchange' ? '天机显化' : undefined}
          drawAgainLabel={reveal.count === 10 ? '再抽十连' : '再来一抽'}
          drawAgainCost={revealRepeatLabel}
          canDrawAgain={canRevealAgain}
          onDrawAgain={reveal.source === 'draw' ? () => handleDraw(reveal.count, reveal.currency) : undefined}
          onClose={() => setReveal(null)}
        />
      )}
    </SceneFrame>
  );
}
