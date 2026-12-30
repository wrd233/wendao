import type { CSSProperties } from 'react';
import { plainText, shortEffect } from '../../data/swordDeck/plainText';
import { useSwordPress } from './useSwordPress';
import { cardInfo, type Battle, type Card, type CardDef } from '../../engine/swordDeck';

export type CardChoice = { card: Card; art: CardDef; playable: boolean };

export function readHand(battle: Battle, playable: Set<number>): CardChoice[] {
  return battle.hand.map(card => ({ card, art: cardInfo(battle, card), playable: playable.has(card.uid) }));
}


// Fine-line watermarks keep each school recognizable without embedding artwork.
const ETCHING: Record<CardDef['form'], string> = {
  common: 'M8 68Q26 58 52 67T93 65M9 74Q44 67 64 78L90 75M20 77Q59 83 78 79M30 55A26 26 0 1 1 74 58M28 62Q20 55 21 38M74 25Q87 45 76 54',
  flying_sword: 'M10 60Q21 20 81 21Q42 30 42 69Q54 34 84 42L67 48Q96 49 71 72Q61 78 25 80M12 72Q26 43 56 35M20 87Q64 86 90 63',
  heavy_melee: 'M6 68L21 43L29 51L46 16L62 48L71 32L91 72M12 71L30 54L38 62L63 36L87 75M17 78Q56 74 80 80M21 85H66',
  thunder_cast: 'M12 46Q10 32 27 32Q20 10 51 18Q64 22 61 37M72 39Q98 29 86 56Q71 50 64 61M60 21L30 59L51 52L38 85L68 46L52 50Z',
  venom_aura: 'M50 78C9 60 25 22 45 52Q38 28 51 19Q61 35 55 53C82 15 93 67 50 78M19 54Q8 85 52 79T83 57M42 86L58 86',
  orbit_array: 'M18 46a33 33 0 1 0 65 6a33 33 0 1 0-65-6M16 74C-18 48 88 22 90 30C111 45 32 79 16 74M12 25L17 22L22 25L17 29ZM80 80L83 74L88 80L83 84Z',
};

export function faceValues(art: CardDef) {
  return [
    art.damage && art.damage + '伤',
    art.poise && '削定' + art.poise,
    art.block && '护盾' + art.block,
  ].filter((n): n is string => typeof n === 'string');
}

function FaceLine({ text }: { text: string }) {
  return <span>{text.split(/(\d+)/).map((part, i) => i % 2 ? <b key={i}>{part}</b> : part)}</span>;
}

type HandEvents = {
  onFocusCard: (uid: number) => void;
  onInspect: (uid?: number) => void;
  onCast: (uid: number) => void;
};

/** Only the painted slip moves. Its original hit box remains in place for a
 * second tap with the same thumb. Merely hovering never arms a cast. */
function Slip({ option, index, count, selected, guided, onFocusCard, onInspect, onCast }: HandEvents & {
  option: CardChoice;
  index: number;
  count: number;
  selected: boolean;
  guided?: boolean;
}) {
  const { card, art, playable } = option;
  const values = faceValues(art);
  const offset = (index - (count - 1) / 2) / Math.max((count - 1) / 2, 2);
  const style: CSSProperties & Record<'--bend' | '--sink', string> = {
    '--bend': (offset * 3) + 'deg', '--sink': (offset * offset * 7) + 'px',
  };
  // In the lesson even a quick first swipe must show the prediction. In a
  // real match one deliberate upward flick remains a single direct cast.
  const cast = () => playable && (!guided || selected) ? onCast(card.uid) : onFocusCard(card.uid);
  const press = useSwordPress(() => selected ? cast() : onFocusCard(card.uid), cast);
  return <button
    type="button" className="wj-slip" style={style}
    data-sword-card={card.uid} data-card-id={card.id} data-name={art.name}
    data-tier={art.tier} data-signature={art.signature} data-kind={art.kind} data-form={art.form} data-cost={art.cost}
    data-letters={art.name.length} data-long={art.name.length >= 5} data-three={values.length === 3}
    data-sword-guide={guided || undefined} disabled={guided === false}
    aria-label={[art.name, art.tier + '品', art.signature, art.kind === 'power' && '心法', card.upgraded && '已淬炼',
      '消耗' + art.cost + '剑气', ...values, plainText(art.description), !playable ? '剑气不足' : selected ? '再点出招' : '点选预演'].filter(Boolean).join('，')}
    aria-pressed={selected} aria-disabled={!playable || guided === false}
    onPointerEnter={e => { if (e.pointerType === 'mouse' && !e.buttons && !e.currentTarget.disabled) onInspect(card.uid); }}
    onPointerLeave={e => { if (e.pointerType === 'mouse') onInspect(); }}
    onFocus={e => { if (e.currentTarget.matches(':focus-visible')) onInspect(card.uid); }}
    onBlur={() => onInspect()}
    {...press}>
    <span className="wj-slip-face" aria-hidden="true">
      <svg className="wj-slip-etch" viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="1.4">
        <path d={ETCHING[art.form]} />
      </svg>
      <span className="wj-slip-cost">{art.cost}</span>
      <span className="wj-slip-name">{art.name}</span>
      <span className="wj-slip-stats">
        {values.length ? values.map(value => <FaceLine key={value} text={value} />) : <FaceLine text={shortEffect(art)} />}
      </span>
    </span>
    {!playable ? <span className="wj-scarce">剑气不足</span> :
      selected && <span className="wj-armed">再点出招</span>}
  </button>;
}

export function BattleHand({ hand, focus, target, ...events }: HandEvents & {
  hand: CardChoice[];
  focus?: number;
  target?: number | 'end' | 'read';
}) {
  return <div className="wj-fan" data-local-scroll>
    <div className="wj-hand" data-sd-fx="hand" role="group" aria-label="手牌" data-count={hand.length}>
      {hand.map((option, index) => <Slip key={option.card.uid} option={option} index={index} count={hand.length}
        selected={focus === option.card.uid} guided={target === undefined ? undefined : target === option.card.uid}
        {...events} />)}
      {!hand.length && <span className="wj-empty">手牌用尽，收剑再抽。</span>}
    </div>
  </div>;
}
