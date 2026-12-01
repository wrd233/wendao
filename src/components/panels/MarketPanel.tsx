import { useMemo, useState } from 'react';
import {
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
  Unlock,
} from 'lucide-react';
import { inkSynth } from '../../audio/inkSynth';
import {
  BAZAAR_PRODUCT_MAP, BAZAAR_SLOT_COUNT,
  TECHNIQUE_SCROLLS_REQUIRED,
  type BazaarProduct,
} from '../../data/bazaar';
import {
  DUPLICATE_SHARDS,
  HEAVEN_EXCHANGE_COST,
  MAX_ITEM_STARS,
  TECHNIQUE_TREASURE_RARITIES,
  TREASURE_DRAW_COST,
  TREASURE_POOL,
} from '../../data/gacha';
import { HERB_MAP } from '../../data/herbs';
import { PILL_MAP } from '../../data/pills';
import { RELIC_MAP, TECHNIQUE_MAP } from '../../data/relicsAndTechniques';
import { SCHOOLS } from '../../data/schools';
import { WISH_CHANGE_SPIRIT } from '../../data/talents';
import { ARCHETYPE_LABEL } from '../../data/roguelike';
import { itemStarMultiplier } from '../../engine/attributeEngine';
import { bazaarLockLimit, bazaarRerollCost } from '../../engine/bazaarEngine';
import { marketFortune, treasurePityLimits } from '../../engine/gachaEngine';
import { useGameStore } from '../../store/useGameStore';
import type { ArchetypeTag, GameState } from '../../types/game';
import type { BazaarPayment, BazaarSlot, DrawResultItem, TreasureCurrency } from '../../types/market';
import { formatDuration, formatNumber } from '../../utils/format';
import { TermText } from '../glossary/TermText';
import { SceneFrame, useSceneUi } from '../layout/SceneUi';
import { GachaRevealModal } from '../modals/GachaRevealModal';
import { InkSheet } from '../modals/InkSheet';
import { archetypeTones, herbGlyph, InkGlyph, relicGlyph, type GlyphSpec } from '../visuals/InkGlyph';
import { ItemStars, RANK_NAMES, SheetItem } from '../visuals/ItemTile';

type MarketMode = 'bazaar' | 'gacha';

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
  seed: '灵草种子',
  pill: '仙坊灵丹',
  scroll: '功法残卷',
  technique: '完整功法',
  token: '寻仙秘令',
  codex: '图鉴定向匣',
  curated: '师门定向匣',
  blueprint: '奇观图纸',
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
        tag: `灵囊 ${bagCount}`,
        desc: herb
          ? `在洞府灵田播种【${herb.name}】时免灵石消耗（成熟需 ${formatDuration(herb.growthSec)}）。`
          : '在洞府灵田播种时免灵石消耗。',
        note: `本次购入获得 ${totalCount} 枚种子。`,
        blocked: false,
      };
    }
    case 'pill': {
      const pill = PILL_MAP[product.targetId];
      const owned = state.pills[product.targetId] ?? 0;
      return {
        tag: `库存 ${owned}`,
        desc: pill?.description ?? '仙坊精炼丹药，购入直接入囊。',
        note: `本次购入获得 ${totalCount} 枚丹药。`,
        blocked: false,
      };
    }
    case 'scroll': {
      const tech = TECHNIQUE_MAP[product.targetId];
      const current = state.bazaar.scrolls[product.targetId] ?? 0;
      const after = current + totalCount;
      return {
        tag: `残卷 ${current}/${TECHNIQUE_SCROLLS_REQUIRED}`,
        desc: tech?.description ?? '集齐三卷可合成完整功法。',
        note: after >= TECHNIQUE_SCROLLS_REQUIRED
          ? `购入即集齐 ${TECHNIQUE_SCROLLS_REQUIRED} 卷，立刻参悟或升星【${tech?.name ?? ''}】！`
          : `集齐 ${TECHNIQUE_SCROLLS_REQUIRED} 卷可自动参悟或升星（当前 ${current}/${TECHNIQUE_SCROLLS_REQUIRED}）。`,
        blocked: false,
      };
    }
    case 'technique': {
      const tech = TECHNIQUE_MAP[product.targetId];
      const has = state.unlockedTechniques.includes(product.targetId);
      const stars = has ? (state.techniqueStars[product.targetId] ?? 1) : 0;
      const rarity = TECHNIQUE_TREASURE_RARITIES[product.targetId] ?? product.rarity;
      return {
        tag: has ? `★${stars}` : '未收录',
        desc: tech?.description ?? '仙坊珍藏完整剑诀典籍。',
        note: !has
          ? '购入即收录图鉴并解锁 1 星功法。'
          : stars < MAX_ITEM_STARS
            ? `已收录：购入后升至 ★${stars + 1}（词条效能 +${Math.round((itemStarMultiplier(stars + 1) - 1) * 100)}%）。`
            : `已满五星：购入后将转化为天机碎片 +${DUPLICATE_SHARDS[rarity]}。`,
        blocked: false,
      };
    }
    case 'token':
      return {
        tag: `×${totalCount}`,
        desc: '寻仙令可在问剑寻宝中抽取法宝与功法，累积玄品与天品保底。',
        note: `本次购入直接获得 ${totalCount} 枚寻仙令。`,
        blocked: false,
      };
    case 'codex':
    case 'curated':
      return {
        tag: '三选一',
        desc: '购入后立刻开启【天机择宝 · 三选一】，从三枚定向秘宝中任择其一。',
        note: '候选倾向本世道心牵引或星盘主修旁系。',
        blocked: false,
      };
    case 'blueprint': {
      const owned = state.bazaar.blueprints[product.targetId] ?? 0;
      return {
        tag: owned > 0 ? `已藏 ${owned}` : '珍藏',
        desc: '仙居奇观建制图纸，记入本命秘藏并随历世兵解永久保留。',
        note: `当前藏有 ${owned} 份，本次购入 +${totalCount}。`,
        blocked: false,
      };
    }
  }
}

export function MarketPanel() {
  const state = useGameStore();
  const { sheet, openSheet, closeSheet } = useSceneUi();
  const [mode, setMode] = useState<MarketMode>('bazaar');
  const [currency, setCurrency] = useState<TreasureCurrency>('token');
  const [reveal, setReveal] = useState<RevealSession | null>(null);
  const [boughtPulse, setBoughtPulse] = useState<number | null>(null);

  const fortune = marketFortune(state);
  const fortunePct = Math.round(fortune * 100);
  const { bazaar, gacha } = state;

  const stoneRerollCost = bazaarRerollCost(bazaar, 'stones', state);
  const spiritRerollCost = bazaarRerollCost(bazaar, 'spirit', state);
  const lockLimitReached = bazaar.slots.filter((slot) => slot.locked).length >= bazaarLockLimit(state);
  const allLocked = bazaar.slots.every((slot) => slot.locked);
  const canRerollStones = !allLocked && state.spiritStones >= stoneRerollCost;
  const canRerollSpirit = !allLocked && state.spirit >= spiritRerollCost;

  const activeSlotIndex = sheet?.startsWith('market:slot:') ? Number(sheet.slice('market:slot:'.length)) : -1;
  const activeSlot = activeSlotIndex >= 0 ? bazaar.slots[activeSlotIndex] : undefined;
  const activeProduct = activeSlot ? BAZAAR_PRODUCT_MAP[activeSlot.productId] : undefined;
  const activeSummary = activeSlot && activeProduct ? productSummary(activeProduct, activeSlot, state) : null;

  const pity = treasurePityLimits(state);
  const epicLeft = Math.max(1, pity.epic - gacha.pityEpic);
  const mythicLeft = Math.max(1, pity.mythic - gacha.pityMythic);
  const singleCost = TREASURE_DRAW_COST[currency];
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
    const slot = bazaar.slots[index];
    if (!slot || (slot.sold && !slot.locked)) return;
    const ok = state.toggleLockBazaarSlot(index);
    if (!ok) return;
    inkSynth.playChime(slot.locked ? 1 : 4);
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

  const revealCostPerDraw = reveal ? TREASURE_DRAW_COST[reveal.currency] : 0;
  const revealRepeatCost = reveal ? reveal.count * revealCostPerDraw : 0;
  const revealWallet = reveal ? (reveal.currency === 'token' ? state.immortalSeekTokens : state.spiritStones) : 0;
  const canRevealAgain = !!reveal && reveal.source === 'draw' && revealWallet >= revealRepeatCost;
  const revealRepeatLabel = reveal
    ? `${formatNumber(revealRepeatCost)} ${reveal.currency === 'token' ? '寻仙令' : '灵石'}`
    : '';

  const statusBar = (
    <>
      <span className="ink-tag market-stat-pill">
        <ScrollText size={13} aria-hidden="true" />
        <TermText text="寻仙令" />
        <strong className="num-tabular">{formatNumber(state.immortalSeekTokens)}</strong>
      </span>
      <span className="ink-tag market-stat-pill">
        <Gem size={13} aria-hidden="true" />
        <TermText text="天机碎片" />
        <strong className="num-tabular">{formatNumber(gacha.heavenShards)}</strong>
      </span>
      <span className="ink-tag market-stat-pill is-fortune">
        <Sparkles size={13} aria-hidden="true" />
        <TermText text="气运" />
        <strong className="num-tabular">+{fortunePct}%</strong>
      </span>
      {state.pendingCuratedPick && (
        <button
          type="button"
          className="ink-action glow-gold-ready talent-curated-btn num-tabular"
          onClick={() => openSheet('shell:curated')}
        >
          <Sparkles size={13} aria-hidden="true" />
          天机择宝 ×{1 + state.queuedCuratedPicks.length}
        </button>
      )}
    </>
  );

  const toolsBar = mode === 'bazaar' ? (
    <div className="bazaar-dock">
      <div className="bazaar-dock-meta">
        <span className={`bazaar-free-badge ${bazaar.freeRerolls > 0 ? 'is-ready' : ''}`}>
          {bazaar.freeRerolls > 0 ? `免费刷新 ×${bazaar.freeRerolls}` : `本轮已刷 ${bazaar.rerollCount} 次`}
        </span>
        <span className="bazaar-dock-tip">
          <TermText text={allLocked ? '货位皆已锁定，解锁后可继续刷新万宝仙坊。' : '闭关满 2 小时恢复免费刷新并重置灵石与神识费用。'} />
        </span>
      </div>
      <div className="bazaar-dock-actions">
        <button
          type="button"
          className={`ink-action bazaar-reroll-btn ${bazaar.freeRerolls > 0 ? 'glow-jade-action' : ''}`}
          disabled={!canRerollStones}
          onClick={() => handleReroll('stones')}
        >
          <RefreshCw size={15} aria-hidden="true" />
          <span>灵石刷新</span>
          <small className="num-tabular">{stoneRerollCost === 0 ? '免费' : `${formatNumber(stoneRerollCost)} 灵石`}</small>
        </button>
        <button
          type="button"
          className="ink-primary bazaar-reroll-btn is-spirit"
          disabled={!canRerollSpirit}
          onClick={() => handleReroll('spirit')}
        >
          <Sparkles size={15} aria-hidden="true" />
          <span>神识刷新</span>
          <small className="num-tabular">{spiritRerollCost === 0 ? '免费' : `${formatNumber(spiritRerollCost)} 神识`}</small>
        </button>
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
        <span>天机碎片自选兑换</span>
        <small className="num-tabular">{gacha.heavenShards} / {HEAVEN_EXCHANGE_COST}</small>
      </button>
      <span className="gacha-dock-tip">
        <TermText text="满五星重复秘宝化为天机碎片，集齐 12 枚可自选天品。" />
      </span>
    </div>
  );

  return (
    <SceneFrame variant="market" title="万宝仙坊" status={statusBar} tools={toolsBar}>
      <div className="market-stage" data-mode={mode}>
        <div className="market-topbar">
          <div className="market-mode-switch" role="tablist" aria-label="仙坊双态切换">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'bazaar'}
              className="market-mode-pill"
              onClick={() => setMode('bazaar')}
            >
              <Store size={15} aria-hidden="true" />
              <span>万宝仙坊</span>
              <small>刷新货架</small>
              {bazaar.freeRerolls > 0 && <i className="market-pill-dot" aria-label="有免费刷新" />}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'gacha'}
              className="market-mode-pill"
              onClick={() => setMode('gacha')}
            >
              <Sword size={15} aria-hidden="true" />
              <span>问剑寻宝</span>
              <small>十连抽卡</small>
              {(state.immortalSeekTokens >= 1 || canExchange) && <i className="market-pill-dot is-gold" aria-label="可寻宝或兑换" />}
            </button>
          </div>

          <div className="wish-strip" role="group" aria-label="本世道心牵引">
            <span className="wish-label">
              <Compass size={14} aria-hidden="true" />
              <TermText text="道心牵引" />
            </span>
            <div className="wish-pills">
              {WISH_OPTIONS.map((option) => {
                const active = state.wishArchetype === option.value;
                return (
                  <button
                    key={option.label}
                    type="button"
                    className="wish-pill"
                    data-archetype={option.value ?? 'none'}
                    aria-pressed={active}
                    disabled={!active && !!state.wishArchetype && state.spirit < WISH_CHANGE_SPIRIT}
                    title={state.wishArchetype && !active ? `消耗 ${WISH_CHANGE_SPIRIT} 神识` : undefined}
                    onClick={() => handleWishChange(option.value)}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {mode === 'bazaar' ? (
          <div className="bazaar-arena" data-local-scroll aria-label="万宝仙坊货架">
            <div className="bazaar-shelf" data-school={state.activeSchoolId ?? undefined}>
              {bazaar.slots.map((slot, index) => {
                const product = BAZAAR_PRODUCT_MAP[slot.productId];
                if (!product) return null;
                const info = productSummary(product, slot, state);
                const glyph = productGlyph(product);
                const affordable = state.spiritStones >= slot.price;
                const discountFold = slot.discount > 0 ? Math.round((1 - slot.discount) * 100) / 10 : 0;
                const wishMatched = state.wishArchetype !== null && product.archetype === state.wishArchetype;
                const isSchoolSlot = index === BAZAAR_SLOT_COUNT && !!state.activeSchoolId;
                const schoolPrefix = isSchoolSlot && state.activeSchoolId ? SCHOOLS[state.activeSchoolId].name.slice(0, 2) : null;

                return (
                  <article
                    key={slot.locked ? `locked-${index}-${slot.productId}` : `roll-${bazaar.rerollCount}-${index}-${slot.productId}`}
                    className={`bazaar-card ${boughtPulse === index && slot.sold ? 'is-just-bought' : ''} ${isSchoolSlot ? 'is-school-special' : ''}`}
                    data-rank={slot.rarity}
                    data-school-slot={isSchoolSlot ? state.activeSchoolId : undefined}
                    data-locked={slot.locked ? 'true' : undefined}
                    data-sold={slot.sold ? 'true' : undefined}
                    data-wish={wishMatched ? 'true' : undefined}
                  >
                    {isSchoolSlot && schoolPrefix && (
                      <span className="bazaar-school-seal" aria-label={`${SCHOOLS[state.activeSchoolId!].name}师门特供`}>
                        {schoolPrefix}特供
                      </span>
                    )}
                    <button
                      type="button"
                      className="bazaar-lock-btn"
                      disabled={!slot.locked && (slot.sold || lockLimitReached)}
                      aria-pressed={slot.locked}
                      aria-label={slot.locked ? `解锁${product.name}` : `锁定${product.name}`}
                      title={slot.locked ? '已锁定，刷新保留' : '锁定货品，刷新保留'}
                      onClick={() => handleToggleLock(index)}
                    >
                      {slot.locked ? <Lock size={14} aria-hidden="true" /> : <Unlock size={14} aria-hidden="true" />}
                    </button>

                    {discountFold > 0 && !slot.sold && (
                      <span className={`bazaar-discount-seal ${isSchoolSlot ? 'is-shifted' : ''}`} aria-label={`${discountFold}折优惠`}>
                        {discountFold}折
                      </span>
                    )}
                    {slot.bonusCopy && !slot.sold && (
                      <span className={`bazaar-bonus-seal ${isSchoolSlot ? 'is-shifted' : ''}`} aria-label="气运双份">
                        赠双份
                      </span>
                    )}

                    <button
                      type="button"
                      className="bazaar-card-hit"
                      onClick={() => openSheet(`market:slot:${index}`)}
                      aria-label={`${product.name}，${RANK_NAMES[slot.rarity]}，${slot.sold ? '已入囊' : `${slot.price} 灵石`}`}
                    >
                      <div className="bazaar-card-head">
                        <span className="bazaar-rank-pill">{RANK_NAMES[slot.rarity]}</span>
                        <span className="bazaar-arch-pill">{ARCHETYPE_LABEL[product.archetype]}</span>
                      </div>

                      <div className="bazaar-glyph-wrap">
                        <InkGlyph {...glyph} className="bazaar-glyph" />
                      </div>

                      <div className="bazaar-card-copy">
                        <strong className="bazaar-card-name">{product.name}</strong>
                        <span className="bazaar-card-meta">{index === BAZAAR_SLOT_COUNT ? '师门特供' : CATEGORY_LABEL[product.category]} · {info.tag}</span>
                      </div>

                      <div className={`bazaar-price-bar num-tabular ${!affordable && !slot.sold ? 'is-short' : ''}`}>
                        <Coins size={13} aria-hidden="true" />
                        {slot.discount > 0 && <s className="bazaar-origin-price">{formatNumber(product.price)}</s>}
                        <strong>{formatNumber(slot.price)}</strong>
                        <span>灵石</span>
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
                  <span className="gacha-altar-eyebrow">
                    <TermText text={state.wishArchetype
                      ? `本世道心牵引：${ARCHETYPE_LABEL[state.wishArchetype]}流派权重 +35%`
                      : '道心牵引未择 · 诸般法宝功法随缘感应'} />
                  </span>
                  <h3>问剑寻宝池 · 累计 {formatNumber(gacha.totalDraws)} 抽</h3>
                </div>
                <div className="gacha-counters">
                  <div className="gacha-counter-box">
                    <span><TermText text="寻仙令" /></span>
                    <strong className="num-tabular">{formatNumber(state.immortalSeekTokens)}</strong>
                  </div>
                  <div className="gacha-counter-box is-shard">
                    <span><TermText text="天机碎片" /></span>
                    <strong className="num-tabular">{formatNumber(gacha.heavenShards)} / {HEAVEN_EXCHANGE_COST}</strong>
                  </div>
                </div>
              </div>

              <div className="gacha-pity-grid">
                <div className={`gacha-pity-card is-epic ${epicLeft === 1 ? 'is-imminent' : ''}`}>
                  <div className="gacha-pity-label num-tabular">
                    <span>距玄品保底 <strong>{epicLeft}</strong> 抽</span>
                    <small>{gacha.pityEpic} / {pity.epic}</small>
                  </div>
                  <div className="ink-meter" role="progressbar" aria-label="玄品保底进度"
                    aria-valuenow={gacha.pityEpic} aria-valuemax={pity.epic}>
                    <div className="ink-meter-violet" style={{ width: `${(gacha.pityEpic / pity.epic) * 100}%` }} />
                  </div>
                </div>

                <div className={`gacha-pity-card is-mythic ${mythicLeft <= 3 ? 'is-imminent' : ''}`}>
                  <div className="gacha-pity-label num-tabular">
                    <span>距天品保底 <strong>{mythicLeft}</strong> 抽</span>
                    <small>{gacha.pityMythic} / {pity.mythic}</small>
                  </div>
                  <div className="ink-meter" role="progressbar" aria-label="天品保底进度"
                    aria-valuenow={gacha.pityMythic} aria-valuemax={pity.mythic}>
                    <div className="gacha-meter-gold" style={{ width: `${(gacha.pityMythic / pity.mythic) * 100}%` }} />
                  </div>
                </div>
              </div>

              <div className="gacha-currency-row">
                <div className="gacha-currency-switch" role="group" aria-label="寻宝消耗方式">
                  <button
                    type="button"
                    className="gacha-currency-pill"
                    aria-pressed={currency === 'token'}
                    onClick={() => setCurrency('token')}
                  >
                    <ScrollText size={14} aria-hidden="true" />
                    <span>寻仙令</span>
                    <small className="num-tabular">余 {formatNumber(state.immortalSeekTokens)}</small>
                  </button>
                  <button
                    type="button"
                    className="gacha-currency-pill"
                    aria-pressed={currency === 'stones'}
                    onClick={() => setCurrency('stones')}
                  >
                    <Coins size={14} aria-hidden="true" />
                    <span>灵石</span>
                    <small className="num-tabular">余 {formatNumber(state.spiritStones)}</small>
                  </button>
                </div>
                <p className="gacha-fortune-note">
                  <TermText text={`当前气运加持 +${fortunePct}%，玄品与天品感应概率提升；重复秘宝自动升星。`} />
                </p>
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
                    <small className="num-tabular">{formatNumber(singleCost)} {currency === 'token' ? '寻仙令' : '灵石'}</small>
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
                    <small className="num-tabular">
                      {formatNumber(tenCost)} {currency === 'token' ? '寻仙令' : '灵石'} · 必得玄品以上
                    </small>
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {sheet && activeSlot && activeProduct && activeSummary && (
        <InkSheet
          id={sheet}
          title={activeProduct.name}
          eyebrow={`${RANK_NAMES[activeSlot.rarity]} · ${CATEGORY_LABEL[activeProduct.category]} · ${ARCHETYPE_LABEL[activeProduct.archetype]}`}
        >
          <SheetItem glyph={productGlyph(activeProduct)}>
            <p><TermText text={activeSummary.desc} /></p>
          </SheetItem>
          <dl className="sheet-metrics">
            <div>
              <dt>当前售价</dt>
              <dd className="num-tabular">
                {formatNumber(activeSlot.price)} 灵石
                {activeSlot.discount > 0 && `（原 ${formatNumber(activeProduct.price)}）`}
              </dd>
            </div>
            <div>
              <dt>持有状态</dt>
              <dd>{activeSummary.tag}</dd>
            </div>
            {activeSlot.bonusCopy && (
              <div>
                <dt>气运加赠</dt>
                <dd>双份入囊</dd>
              </div>
            )}
          </dl>
          <p><TermText text={activeSummary.note} /></p>
          <div className="sheet-actions">
            <button
              type="button"
              className="ink-primary"
              disabled={activeSlot.sold || activeSummary.blocked || state.spiritStones < activeSlot.price}
              onClick={() => handleBuy(activeSlotIndex)}
            >
              {activeSlot.sold
                ? '已入囊'
                : activeSummary.blocked
                  ? '图鉴已收录'
                  : state.spiritStones < activeSlot.price
                    ? `灵石不足（需 ${formatNumber(activeSlot.price)}）`
                    : `购入 · ${formatNumber(activeSlot.price)} 灵石`}
            </button>
            {(!activeSlot.sold || activeSlot.locked) && (
              <button
                type="button"
                className="ink-action"
                disabled={!activeSlot.locked && lockLimitReached}
                onClick={() => handleToggleLock(activeSlotIndex)}
              >
                {activeSlot.locked ? <Unlock size={15} aria-hidden="true" /> : <Lock size={15} aria-hidden="true" />}
                {activeSlot.locked ? '解除锁定' : '锁定保留'}
              </button>
            )}
          </div>
        </InkSheet>
      )}

      {sheet === 'market:exchange' && (
        <InkSheet
          id="market:exchange"
          title="天机碎片自选兑换"
          eyebrow={`当前持有 ${formatNumber(gacha.heavenShards)} / 每次需 ${HEAVEN_EXCHANGE_COST} 枚`}
          wide
        >
          <p>
            <TermText text={`消耗 ${HEAVEN_EXCHANGE_COST} 枚天机碎片，可从问剑寻宝池中自选一件未满五星的天品法宝或功法（直接收录或升星）。`} />
          </p>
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
                      <span className="ink-tag">{ARCHETYPE_LABEL[entry.archetype]} · {isRelic ? '法宝' : '功法'}</span>
                      {owned ? <ItemStars stars={stars} compact /> : <span className="exchange-new-tag">未收录</span>}
                    </div>
                    <p><TermText text={description} /></p>
                  </div>
                  <button
                    type="button"
                    className={canExchange && !maxed ? 'ink-primary' : 'ink-action'}
                    disabled={!canExchange || maxed}
                    onClick={() => handleExchange(entry.kind, entry.itemId)}
                  >
                    {maxed ? '五星圆满' : owned ? `升至 ★${stars + 1}` : `兑换 (${HEAVEN_EXCHANGE_COST})`}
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
          heading={reveal.source === 'exchange' ? '天机换宝 · 启封' : undefined}
          eyebrow={reveal.source === 'exchange' ? '天机碎片定向显化' : undefined}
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
