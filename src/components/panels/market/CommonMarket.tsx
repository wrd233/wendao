import { Coins, RefreshCw, Sparkles } from 'lucide-react';
import { inkSynth } from '../../../audio/inkSynth';
import { BAZAAR_PRODUCT_MAP, BAZAAR_SLOT_COUNT, CURIO_RESERVATIONS, ODDITY_SLOT_INDEX } from '../../../data/bazaar';
import type { CurioId } from '../../../data/curios';
import { ARCHETYPE_LABEL } from '../../../data/roguelike';
import { SCHOOLS } from '../../../data/schools';
import { singularityActive } from '../../../data/singularities';
import { bazaarClue, bazaarLockLimit, bazaarRerollCost, lockedBazaarSlots, marketSlot } from '../../../engine/bazaarEngine';
import { curioSynthesisUnlocked } from '../../../engine/progressionUnlocks';
import { useWorldStore } from '../../../store/worldStore';
import type { BazaarPayment } from '../../../types/market';
import { formatDuration, formatNumber } from '../../../utils/format';
import { useSceneUi } from '../../layout/SceneUi';
import { DaoGate } from '../../layout/SingularityEntry';
import { DaoClueRow } from '../../modals/DaoClueRow';
import { InkSheet } from '../../modals/InkSheet';
import { InkGlyph } from '../../visuals/InkGlyph';
import { RANK_NAMES, SheetItem } from '../../visuals/ItemTile';
import { CATEGORY_LABEL, productGlyph, productSummary, slotOriginPrice } from './marketProduct';
import { WishSeal } from './WishSeal';

const veiled = { kind: 'sigil', tone: 'violet' } as const;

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

  function reroll(payment: BazaarPayment) {
    if (state.rerollBazaar(payment)) inkSynth.playChime(payment === 'spirit' ? 4 : 2);
  }

  function toggle(index: number) {
    if (state.toggleLockBazaarSlot(index)) inkSynth.playChime(2);
  }

  function buy() {
    if (!state.buyBazaarSlot(activeSlotIndex)) return;
    inkSynth.playChime(3);
    if (!state.pendingCuratedPick && useWorldStore.getState().pendingCuratedPick) openSheet('shell:curated');
    else closeSheet();
  }

  return (
    <div className="hall-common">
      <div className="hall-wood" data-local-scroll>
        <div className="hall-offers">
          <header className="hall-stall">
            <div>
              <h3>檐下新到</h3>
              <p aria-live="polite">{locked} / {limit} 已锁 · 闭关也留货</p>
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
              return (
                <article key={index} className="hall-lot" data-rank={slot.rarity}
                  data-locked={slot.locked} data-sold={slot.sold} data-oddity={isOddity}>
                  <button type="button" className="hall-item" data-market-slot={index}
                    aria-label={`${name}，${RANK_NAMES[slot.rarity]}，${slot.sold ? '已入囊' : slot.price + ' 灵石'}`}
                    onClick={() => openSheet(`market:slot:${index}`)}>
                    <span className="hall-figure"><InkGlyph {...(masked ? veiled : productGlyph(product))} /></span>
                    <span className="hall-label">
                      <strong>{name}</strong>
                      <span className="hall-tags">
                        <span>{seal}</span>
                        {!slot.sold && slot.discount > 0 && <em>{discount}折</em>}
                        {!slot.sold && slot.bonusCopy && <b>双份</b>}
                        {!masked && state.wishArchetype === product.archetype && <b>合意</b>}
                      </span>
                      <small>{isOddity ? oddityTime : info.tag}</small>
                    </span>
                    {slot.sold ? <span className="hall-stamp">已入囊</span> :
                      <span className="hall-price num-tabular" data-short={short}>
                        <Coins size={14} aria-hidden />{formatNumber(slot.price)}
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
            <button type="button" data-market-reroll="stones" className="ink-primary"
              disabled={allLocked || state.spiritStones < stoneRerollCost} onClick={() => reroll('stones')}>
              <RefreshCw size={15} aria-hidden />{stoneRerollCost === 0 ? `免费刷新 ×${bazaar.freeRerolls}` : `灵石刷新 · ${formatNumber(stoneRerollCost)}`}
            </button>
            {spiritRerollCost > 0 && (
              <button type="button" data-market-reroll="spirit" className="ink-action"
                disabled={allLocked || state.spirit < spiritRerollCost} onClick={() => reroll('spirit')}>
                <Sparkles size={15} aria-hidden />神识刷新 · {formatNumber(spiritRerollCost)}
              </button>
            )}
            {curioSynthesisUnlocked(state)
              ? <button className="ink-action" onClick={() => openSheet('market:reserve')}>缺物预约</button>
              : state.realmIndex >= 4 && <DaoGate id="market_tycoon" tier={2} />}
          </footer>
        </div>
      </div>
      {sheet === 'market:reserve' && curioSynthesisUnlocked(state) && (
        <InkSheet id={sheet} title="黑市缺物预约">
          <p>任选一件未藏奇珍，{stoneRerollCost ? `花 ${stoneRerollCost} 灵石` : '用一次免费机会'}刷新常市，黑市为你留货。</p>
          {(activeBox || bazaar.oddity?.slot.locked || lockLimitReached) && <p>
            {activeBox ? '先了却蒙尘奇匣的传闻。' : bazaar.oddity?.slot.locked ? '请先解锁黑市奇货。' : '已锁满，请先解锁一件。'}
          </p>}
          <ul className="sheet-list" data-guide="market-reserve">
            {CURIO_RESERVATIONS.filter(({ targetId }) => !state.ownedCurios.includes(targetId as CurioId)).map(({ targetId, name }) => (
              <li key={targetId}><button className="ink-action" disabled={!!activeBox || !!bazaar.oddity?.slot.locked || lockLimitReached || state.spiritStones < stoneRerollCost}
                onClick={() => { if (state.rerollBazaar('stones', targetId as CurioId)) openSheet(`market:slot:${ODDITY_SLOT_INDEX}`); }}>{name}</button></li>
            ))}
            {CURIO_RESERVATIONS.every(({ targetId }) => state.ownedCurios.includes(targetId as CurioId)) && <li>此间奇珍，已尽在君囊。</li>}
          </ul>
        </InkSheet>
      )}
      {sheet && isSpecial && !activeSlot && (
        <InkSheet id={sheet} title="黑市已散"><p>这件奇货已随船去。下回遇见，可先锁定留宝。</p></InkSheet>
      )}
      {sheet && activeSlot && activeProduct && activeSummary && (
        <InkSheet id={sheet} title={hidden ? '蒙尘奇匣' : activeProduct.name}
          eyebrow={isSpecial ? `黑市奇货 · ${oddityTime}` : `${RANK_NAMES[activeSlot.rarity]} · ${ARCHETYPE_LABEL[activeProduct.archetype]}`}>
          <SheetItem glyph={hidden ? veiled : productGlyph(activeProduct)}>
            <p>{hidden ? '匣封蒙尘，需按传闻去处查证。' : activeSummary.desc}</p>
          </SheetItem>
          <dl className="sheet-metrics">
            <div>
              <dt>售价</dt>
              <dd className="num-tabular">
                {activeSlot.price.toLocaleString('zh-CN')} 灵石
                {activeSlot.discount > 0 && `（原 ${formatNumber(slotOriginPrice(activeProduct, activeSlot, state.realmIndex))}）`}
              </dd>
            </div>
            {!hidden && <div><dt>持有</dt><dd>{activeSummary.tag}</dd></div>}
            {!activeSlot.sold && <div><dt>{state.spiritStones >= activeSlot.price ? '购后余石' : '尚缺灵石'}</dt>
              <dd>{Math.abs(Math.floor(state.spiritStones) - activeSlot.price).toLocaleString('zh-CN')}</dd></div>}
            {activeSlot.bonusCopy && <div><dt>气运</dt><dd>双份</dd></div>}
          </dl>
          {isSpecial && activeBox ? <ul className="sheet-list"><DaoClueRow clue={clue} /></ul> : <p>{activeSummary.note}</p>}
          <div className="sheet-actions" data-guide={isSpecial ? 'market-oddity' : undefined}>
            <button type="button" className="ink-primary" data-market-buy={activeSlotIndex}
              disabled={activeSlot.sold || (isSpecial && activeBox ? !clue.verified : activeSummary.blocked) || state.spiritStones < activeSlot.price}
              onClick={buy}>
              {activeSlot.sold ? '已入囊' : hidden ? '待印证' : activeSummary.blocked && !(isSpecial && activeBox) ? '已珍藏' :
                state.spiritStones < activeSlot.price ? '灵石不足' : `购入 · ${activeSlot.price.toLocaleString('zh-CN')} 灵石`}
            </button>
            {!activeSlot.sold && state.spiritStones < activeSlot.price && state.unlockedSystems.includes('combat') &&
              <button className="ink-action" onClick={() => navigateTo('combat')}>入塔赚灵石</button>}
            {!(isSpecial && clue) && (!activeSlot.sold || activeSlot.locked) && (
              <button type="button" className="ink-action" data-market-lock={activeSlotIndex}
                disabled={!activeSlot.locked && lockLimitReached} onClick={() => toggle(activeSlotIndex)}>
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
