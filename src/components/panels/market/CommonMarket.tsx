import { CuratedStarIcon, RefreshWheelIcon, SpiritStoneIcon } from '../../visuals/GameIcons';
import { RedDotBadge } from '../../gameUi';
import { emitJuiceFly } from '../../gameUi/GameJuice';
import { inkSynth } from '../../../audio/inkSynth';
import { BAZAAR_PRODUCT_MAP, BAZAAR_SLOT_COUNT, CURIO_RESERVATIONS, ODDITY_SLOT_INDEX, TECHNIQUE_SCROLLS_REQUIRED, type BazaarProduct } from '../../../data/bazaar';
import type { CurioId } from '../../../data/curios';
import { MAX_ITEM_STARS } from '../../../data/gacha';
import { PILL_MAP } from '../../../data/pills';
import { ARCHETYPE_LABEL } from '../../../data/roguelike';
import { SCHOOLS } from '../../../data/schools';
import { singularityActive } from '../../../data/singularities';
import { bazaarClue, bazaarLockLimit, bazaarRerollCost, lockedBazaarSlots, marketSlot } from '../../../engine/bazaarEngine';
import { equipmentTraining } from '../../../engine/equipmentCollection';
import { curioSynthesisUnlocked } from '../../../engine/progressionUnlocks';
import { useWorldStore } from '../../../store/worldStore';
import type { GameState } from '../../../types/game';
import type { BazaarPayment, BazaarSlot } from '../../../types/market';
import { formatDuration, formatNumber } from '../../../utils/format';
import { useSceneUi } from '../../layout/SceneUi';
import { DaoGate } from '../../layout/SingularityEntry';
import { DaoClueRow } from '../../modals/DaoClueRow';
import { InkSheet } from '../../modals/InkSheet';
import { UNIFIED_RARITY_FRAMES } from '../../../data/unifiedArtManifest';
import { RANK_NAMES } from '../../visuals/ItemTile';
import { CharacterWhisper } from '../crafts/CharacterWhisper';
import { CraftCueText } from '../crafts/CraftCueText';
import { CATEGORY_LABEL, productArt, productSummary, slotOriginPrice } from './marketProduct';
import { WishSeal } from './WishSeal';

function ProductArt({ item, masked }: { item: BazaarProduct; masked?: boolean }) {
  const art = productArt(item, masked);
  return <span className="hall-product-art" style={{ backgroundImage: `url(${UNIFIED_RARITY_FRAMES[item.rarity].src})` }}>
    <img src={art.src} alt="" width={art.width} height={art.height} />
  </span>;
}

// The short verdict is derived from the offer, not a second price or reward table.
// Full provenance and exact holdings are available on the object, away from the till.
function shelfEffect(product: BazaarProduct, slot: BazaarSlot, state: GameState) {
  const count = product.amount * (slot.bonusCopy ? 2 : 1);
  switch (product.category) {
    case 'seed': return count > 1 ? '免费播种 ×' + count : '免费播种';
    case 'pill': {
      const effects = PILL_MAP[product.targetId]?.effects;
      const cue = effects?.spiritGain ? '神识 +' + effects.spiritGain
        : effects?.toxicityDelta ? '丹毒 +' + effects.toxicityDelta : '服用增益';
      return count > 1 ? cue + ' ×' + count : cue;
    }
    case 'token': return '寻宝 ×' + count;
    case 'scroll': {
      const have = state.bazaar.scrolls[product.targetId] ?? 0;
      return have + count >= TECHNIQUE_SCROLLS_REQUIRED ? '即合卷' : '已藏 ' + have + '/' + TECHNIQUE_SCROLLS_REQUIRED;
    }
    case 'technique': return !state.unlockedTechniques.includes(product.targetId) ? '参悟 1 星'
      : equipmentTraining(state, 'technique', product.targetId).stars >= MAX_ITEM_STARS ? '转天机碎片' : '功法升星';
    case 'codex': case 'curated': return '三选一';
    case 'blueprint': return '建奇观';
    case 'spirit-fire': return product.targetId === 'nether' ? '废丹翻倍' : '可引丹劫';
    case 'reforge-stone': return '洗练 ×' + count;
    case 'relic-blank': return '双天品铭';
    case 'curio': return '博古陈列';
    case 'star-core': return '可嵌星盘';
  }
}

function SpiritStoneMark() {
  return <SpiritStoneIcon size={15} className="hall-stone-svg" />;
}

function BrassLock({ closed }: { closed: boolean }) {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={closed ? 'M7 11V8a5 5 0 0 1 10 0v3' : 'M7 11V7a5 5 0 0 1 10 0'} />
      <path d="M5 11H19L21 13V18L18 20H6L3 18V13ZM12 14V17" />
      {closed && <path d="M9 20L12 22L15 20" />}
    </svg>
  );
}

export function CommonMarket() {
  const { sheet, openSheet, closeSheet, navigateTo } = useSceneUi();
  const state = useWorldStore();
  const { bazaar } = state;
  const limit = bazaarLockLimit(state);
  const locked = lockedBazaarSlots(bazaar);
  const lockLimitReached = locked >= limit;
  const allLocked = bazaar.slots.every(slot => slot.locked) && (state.realmIndex < 3 || bazaar.oddity?.slot.locked);
  const stoneRerollCost = bazaarRerollCost(bazaar, 'stones', state);
  const spiritRerollCost = bazaarRerollCost(bazaar, 'spirit', state);
  const clue = bazaarClue(state);
  const activeBox = clue && !clue.purchased;
  const concealed = activeBox && !clue.verified;
  const now = Date.now();
  const tycoon = singularityActive(state, 'market_tycoon');
  const oddity = marketSlot(bazaar, ODDITY_SLOT_INDEX, now, tycoon || !!clue);
  const oddityTime = activeBox ? (clue.verified ? '鉴真半价' : '待印证') : oddity?.sold ? '已入囊' : oddity?.locked ? '已留宝' :
    tycoon ? '常驻半价' : bazaar.oddity ? formatDuration((bazaar.oddity.expiresAt - now) / 1000) : '';
  const shelf = bazaar.slots.map((slot, index) => ({ slot, index }));
  if (oddity) shelf.push({ slot: oddity, index: ODDITY_SLOT_INDEX });

  const activeSlotIndex = sheet?.startsWith('market:slot:') ? Number(sheet.slice('market:slot:'.length)) : -1;
  const isSpecial = activeSlotIndex === ODDITY_SLOT_INDEX;
  const hidden = isSpecial && concealed;
  const activeSlot = isSpecial ? oddity : bazaar.slots[activeSlotIndex];
  const activeProduct = activeSlot ? BAZAAR_PRODUCT_MAP[activeSlot.productId] : undefined;
  const activeSummary = activeSlot && activeProduct ? productSummary(activeProduct, activeSlot, state) : null;

  // A spent or expired offer still needs a keyboard destination for the guide.
  const buyBlocked = !activeSlot || !activeSummary || activeSlot.sold || state.spiritStones < activeSlot.price ||
    (isSpecial && activeBox ? !clue.verified : activeSummary.blocked);
  const showTower = activeSlot && !activeSlot.sold && state.spiritStones < activeSlot.price && state.unlockedSystems.includes('combat');
  const showLock = activeSlot && !(isSpecial && clue) && (!activeSlot.sold || activeSlot.locked);
  const lockBlocked = !activeSlot?.locked && lockLimitReached;
  const reserved = sheet === 'market:reserve'
    ? CURIO_RESERVATIONS.filter(({ targetId }) => !state.ownedCurios.includes(targetId as CurioId)) : [];
  const reserveBlocked = !!activeBox || !!bazaar.oddity?.slot.locked || lockLimitReached || state.spiritStones < stoneRerollCost;

  function reroll(payment: BazaarPayment) {
    if (state.rerollBazaar(payment)) inkSynth.playChime(payment === 'spirit' ? 4 : 2);
  }

  function toggle(index: number) {
    if (state.toggleLockBazaarSlot(index)) inkSynth.playChime(2);
  }

  function buy() {
    if (!state.buyBazaarSlot(activeSlotIndex)) return;
    inkSynth.playChime(3);
    emitJuiceFly({ kind: 'stones', count: 5 });
    if (!state.pendingCuratedPick && useWorldStore.getState().pendingCuratedPick) openSheet('shell:curated');
    else closeSheet();
  }

  return (
    <div className="hall-common">
      <div className="hall-wood" data-local-scroll>
        <div className="hall-offers">
          <header className="market-keeper-banner">
            <div className="market-keeper-avatar" aria-hidden="true">
              <img src="/art/portraits/lantern-keeper.webp" alt="" loading="lazy" />
            </div>
            <div className="market-keeper-copy">
              <strong aria-live="polite">仙坊掌柜 · 已锁货 <CraftCueText kind="number">{locked}/{limit}</CraftCueText></strong>
              <p>{oddity && !oddity.sold ? '今天货架刷出了稀有奇货，钱不够可以先点小锁留住！' : '点商品查看效果与价格，喜欢的可以先点小锁留货。'}</p>
            </div>
            <WishSeal />
          </header>
          <div className="hall-shelf" data-guide="market-bazaar" data-count={shelf.length} aria-label="万宝仙坊货架">
            {shelf.map(({ slot, index }) => {
              const product = BAZAAR_PRODUCT_MAP[slot.productId];
              if (!product) return null;
              const info = productSummary(product, slot, state);
              const isOddity = index === ODDITY_SLOT_INDEX;
              const masked = isOddity && concealed;
              const name = masked ? '蒙尘奇匣' : product.name;
              const school = index === BAZAAR_SLOT_COUNT && state.activeSchoolId;
              const seal = isOddity ? '黑市奇货' : school ? SCHOOLS[school].name.slice(0, 2) + '特供' : CATEGORY_LABEL[product.category];
              const discount = Math.round((1 - slot.discount) * 100) / 10;
              const short = state.spiritStones < slot.price;
              const effect = masked ? '待查证' : info.blocked && !(isOddity && activeBox) ? '已珍藏' : shelfEffect(product, slot, state);
              const details = masked ? '匣封蒙尘，需按传闻去处查证。' :
                [seal, info.tag, slot.bonusCopy ? '双份' : '', state.wishArchetype === product.archetype ? '合意' : '',
                  isOddity ? oddityTime : ''].filter(Boolean).join(' · ') + '\n' + info.desc + info.note;
              return (
                <article key={index} className="hall-lot" data-rank={slot.rarity}
                  data-locked={slot.locked} data-sold={slot.sold} data-oddity={isOddity}>
                  {slot.locked && <span className="hall-locked-seal" aria-hidden="true">已锁</span>}
                  {isOddity && !slot.locked && <span className="hall-oddity-tag" aria-hidden="true">奇货</span>}
                  <CharacterWhisper anchor="item" key={slot.productId} name={name} label={'细看' + name} text={details}
                    className="hall-observe" triggerClassName="hall-figure">
                    <ProductArt item={product} masked={masked} />
                  </CharacterWhisper>
                  <button type="button" className="hall-item" data-market-slot={index} aria-haspopup="dialog"
                    aria-label={name + '，' + RANK_NAMES[slot.rarity] + '，' + (slot.sold ? '已入囊' : slot.price + ' 灵石')}
                    onClick={() => openSheet(`market:slot:${index}`)}>
                    <span className="hall-label">
                      <strong>{name}</strong>
                      <small><CraftCueText kind={effect.startsWith('丹毒') || masked ? 'risk' : 'benefit'}>{effect}</CraftCueText></small>
                    </span>
                    {slot.sold ? <span className="hall-stamp">已售罄</span> :
                      <span className="hall-price num-tabular" data-short={short}>
                        {slot.discount > 0 && <em>{discount}折</em>}
                        <SpiritStoneMark /><CraftCueText kind="number">{formatNumber(slot.price)}</CraftCueText>
                      </span>}
                  </button>
                  {!(isOddity && clue) && (!slot.sold || slot.locked) && (
                    <button type="button" className="hall-lock" data-market-fast-lock={index}
                      disabled={!slot.locked && lockLimitReached} aria-pressed={slot.locked}
                      aria-label={`${slot.locked ? '解锁' : '锁定'}${name}`} onClick={() => toggle(index)}
                      title={slot.locked ? '解锁' : lockLimitReached ? '已锁满，请先解锁一件' : '锁定，闭关也留货'}>
                      <BrassLock closed={slot.locked} />
                    </button>
                  )}
                </article>
              );
            })}
          </div>
          <footer className="hall-dock">
            <button type="button" style={{ position: 'relative' }} data-market-reroll="stones" className={stoneRerollCost === 0 ? 'afk-btn-gem' : 'ink-primary'}
              disabled={allLocked || state.spiritStones < stoneRerollCost} onClick={() => reroll('stones')}>
              <RefreshWheelIcon size={16} />{stoneRerollCost > 0 ? `刷新货架 · ${formatNumber(stoneRerollCost)} 石`
                : bazaar.freeRerolls > 1 ? `免费刷新 ×${bazaar.freeRerolls}` : '免费刷新'}
              <RedDotBadge show={stoneRerollCost === 0 && !allLocked} />
            </button>
            {spiritRerollCost > 0 && (
              <button type="button" data-market-reroll="spirit" className="ink-action"
                disabled={allLocked || state.spirit < spiritRerollCost} onClick={() => reroll('spirit')}>
                <CuratedStarIcon size={16} />神识刷新 · {formatNumber(spiritRerollCost)}
              </button>
            )}
            {curioSynthesisUnlocked(state)
              ? <button className="ink-action" onClick={() => openSheet('market:reserve')}>缺物预约</button>
              : state.realmIndex >= 4 && <DaoGate id="market_tycoon" tier={2} />}
          </footer>
        </div>
      </div>
      {sheet === 'market:reserve' && !curioSynthesisUnlocked(state) && (
        <InkSheet id={sheet} title="黑市缺物预约">
          <div data-guide="market-reserve"><DaoGate id="market_tycoon" tier={2} /></div>
        </InkSheet>
      )}
      {sheet === 'market:reserve' && curioSynthesisUnlocked(state) && (
        <InkSheet id={sheet} title="黑市缺物预约">
          <p>任选一件未藏奇珍，{stoneRerollCost ? `花 ${stoneRerollCost} 灵石` : '用一次免费机会'}刷新常市，黑市为你留货。</p>
          {(activeBox || bazaar.oddity?.slot.locked || lockLimitReached) && <p>
            {activeBox ? '先了却蒙尘奇匣的传闻。' : bazaar.oddity?.slot.locked ? '请先解锁黑市奇货。' : '已锁满，请先解锁一件。'}
          </p>}
          <ul className="sheet-list" data-guide="market-reserve" tabIndex={reserveBlocked || !reserved.length ? -1 : undefined}>
            {reserved.map(({ targetId, name }) => (
              <li key={targetId}><button className="ink-action" disabled={reserveBlocked}
                onClick={() => { if (state.rerollBazaar('stones', targetId as CurioId)) openSheet(`market:slot:${ODDITY_SLOT_INDEX}`); }}>{name}</button></li>
            ))}
            {!reserved.length && <li>此间奇珍，已尽在君囊。</li>}
          </ul>
        </InkSheet>
      )}
      {sheet && isSpecial && !activeSlot && (
        <InkSheet id={sheet} title="黑市已散"><p data-guide="market-oddity" tabIndex={-1}>这件奇货已随船去。下回可先锁定留宝。</p></InkSheet>
      )}
      {sheet && activeSlot && activeProduct && activeSummary && (
        <InkSheet id={sheet} title={hidden ? '蒙尘奇匣' : activeProduct.name}
          eyebrow={isSpecial ? `黑市奇货 · ${oddityTime}` : `${RANK_NAMES[activeSlot.rarity]} · ${ARCHETYPE_LABEL[activeProduct.archetype]}`}>
          <div className="sheet-item hall-product-detail">
            <ProductArt item={activeProduct} masked={hidden} />
            <p>{hidden ? '匣封蒙尘，需按传闻去处查证。' : activeSummary.desc}</p>
          </div>
          <dl className="sheet-metrics">
            <div>
              <dt>售价</dt>
              <dd className="num-tabular">
                <CraftCueText kind="number">{activeSlot.price.toLocaleString('zh-CN')} 灵石</CraftCueText>
                {activeSlot.discount > 0 && `（原 ${formatNumber(slotOriginPrice(activeProduct, activeSlot, state.realmIndex))}）`}
              </dd>
            </div>
            {!hidden && <div><dt>持有</dt><dd>{activeSummary.tag}</dd></div>}
            {!activeSlot.sold && <div><dt>{state.spiritStones >= activeSlot.price ? '购后余石' : '尚缺灵石'}</dt>
              <dd><CraftCueText kind={state.spiritStones >= activeSlot.price ? 'benefit' : 'risk'}>
                {Math.abs(Math.floor(state.spiritStones) - activeSlot.price).toLocaleString('zh-CN')}
              </CraftCueText></dd></div>}
            {activeSlot.bonusCopy && <div><dt>气运</dt><dd>双份</dd></div>}
          </dl>
          {isSpecial && activeBox ? <ul className="sheet-list"><DaoClueRow clue={clue} /></ul> : <p>{activeSummary.note}</p>}
          <div className="sheet-actions" data-guide={isSpecial ? 'market-oddity' : undefined}
            tabIndex={isSpecial && buyBlocked && !showTower && (!showLock || lockBlocked) ? -1 : undefined}>
            <button type="button" className="ink-primary" data-market-buy={activeSlotIndex}
              disabled={buyBlocked} onClick={buy}>
              {activeSlot.sold ? '已入囊' : hidden ? '待印证' : activeSummary.blocked && !(isSpecial && activeBox) ? '已珍藏' :
                state.spiritStones < activeSlot.price ? '灵石不足' : `购入 · ${activeSlot.price.toLocaleString('zh-CN')} 灵石`}
            </button>
            {showTower &&
              <button className="ink-action" onClick={() => navigateTo('combat')}>入塔赚灵石</button>}
            {showLock && (
              <button type="button" className="ink-action" data-market-lock={activeSlotIndex}
                disabled={lockBlocked} onClick={() => toggle(activeSlotIndex)}>
                <BrassLock closed={!activeSlot.locked} />
                {activeSlot.locked ? '解锁' : lockLimitReached ? '已锁满' : isSpecial ? '锁定留宝' : '锁定'}
              </button>
            )}
          </div>
        </InkSheet>
      )}
    </div>
  );
}
