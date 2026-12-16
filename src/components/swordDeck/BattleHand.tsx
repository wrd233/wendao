import { useRef, type CSSProperties, type PointerEvent } from 'react';
import { cardInfo, type Battle, type Card, type CardDef } from '../../engine/swordDeck';

type CardChoice = { card: Card; art: CardDef; playable: boolean };

export function readHand(battle: Battle, playable: Set<number>): CardChoice[] {
  return battle.hand.map(card => ({ card, art: cardInfo(battle, card), playable: playable.has(card.uid) }));
}

const KIND = { attack: '攻', guard: '守', skill: '引', core: '绝', wound: '伤' };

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
    art.damage && '伤' + art.damage,
    art.poise && '削定' + art.poise,
    art.block && '护' + art.block,
  ].filter((n): n is string => typeof n === 'string');
}

function shortEffect({ card, art }: CardChoice) {
  if (art.kind === 'wound') return '温养' + card.warmth;
  if (art.draw) return '抽' + art.draw;
  return art.retain ? '留牌' : '';
}

/** The hit box stays in the fan. Only the illustrated slip rises, so a thumb
 * can repeat the tap at the same place or follow it up onto the raised slip. */
function Slip({ option, index, count, selected, onFocusCard, onCast }: {
  option: CardChoice;
  index: number;
  count: number;
  selected: boolean;
  onFocusCard: (uid: number) => void;
  onCast: (uid: number) => void;
}) {
  const gesture = useRef<{ x: number; y: number; id: number } | null>(null);
  const suppressClick = useRef(false);
  const { card, art, playable } = option;
  const values = faceValues(art);
  const offset = (index - (count - 1) / 2) / Math.max((count - 1) / 2, 2);
  const style: CSSProperties & Record<'--bend' | '--sink', string> = {
    '--bend': (offset * 5) + 'deg', '--sink': (offset * offset * 12) + 'px',
  };
  function clearGesture(button: HTMLButtonElement) {
    gesture.current = null;
    button.style.removeProperty('--flick');
  }
  function release(event: PointerEvent<HTMLButtonElement>) {
    const start = gesture.current;
    if (!start || start.id !== event.pointerId) return;
    const up = start.y - event.clientY;
    const across = Math.abs(start.x - event.clientX);
    clearGesture(event.currentTarget);
    if (up >= 42 && up > across) {
      suppressClick.current = true;
      if (playable) onCast(card.uid);
      else onFocusCard(card.uid);
    } else if (Math.abs(up) > 14 || across > 14) {
      // A sideways browse, downward cancellation or aborted flick isn't a tap.
      suppressClick.current = true;
    }
  }
  return <button
    type="button" className="wj-slip" style={style}
    data-sword-card={card.uid} data-card-id={card.id} data-name={art.name}
    data-kind={art.kind} data-form={art.form} data-cost={art.cost}
    data-long={art.name.length >= 5} data-three={values.length === 3}
    aria-label={[art.name, card.upgraded && '已炼', art.cost + '气', ...values, art.description, !playable ? '此刻不可出' : ''].filter(Boolean).join('，')}
    aria-pressed={selected} aria-disabled={!playable}
    onPointerDown={event => {
      if (!event.isPrimary || event.button !== 0) return;
      suppressClick.current = false;
      gesture.current = { x: event.clientX, y: event.clientY, id: event.pointerId };
      event.currentTarget.setPointerCapture(event.pointerId);
    }}
    onPointerMove={event => {
      const start = gesture.current;
      if (start?.id === event.pointerId) {
        const lift = Math.max(0, Math.min(42, start.y - event.clientY));
        event.currentTarget.style.setProperty('--flick', -lift + 'px');
      }
    }}
    onPointerUp={release}
    onPointerCancel={event => {
      suppressClick.current = true;
      clearGesture(event.currentTarget);
    }}
    onContextMenu={event => event.preventDefault()}
    onClick={event => {
      if (suppressClick.current && event.detail !== 0) {
        suppressClick.current = false;
        return;
      }
      if (selected && playable) onCast(card.uid);
      else onFocusCard(card.uid);
    }}>
    <span className="wj-slip-face" aria-hidden="true">
      <svg className="wj-slip-etch" viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="1.4">
        <path d={ETCHING[art.form]} />
      </svg>
      <span className="wj-slip-cost">{art.cost}</span>
      <span className="wj-slip-kind" data-refined={card.upgraded}>{card.upgraded ? '炼' : KIND[art.kind]}</span>
      <span className="wj-slip-name">{art.name}</span>
      <span className="wj-slip-stats">
        {values.length ? values.map(value => <span key={value}>{value}</span>) : <span>{shortEffect(option)}</span>}
      </span>
      <small className="wj-slip-rider">{art.description}</small>
    </span>
  </button>;
}

export function BattleHand({ hand, focus, onFocusCard, onCast }: {
  hand: CardChoice[];
  focus?: number;
  onFocusCard: (uid: number) => void;
  onCast: (uid: number) => void;
}) {
  return <div className="wj-fan" data-local-scroll>
    <div className="wj-hand" role="group" aria-label="掌中剑简" data-count={hand.length}>
      {hand.map((option, index) => <Slip key={option.card.uid} option={option} index={index} count={hand.length}
        selected={focus === option.card.uid} onFocusCard={onFocusCard} onCast={onCast} />)}
      {!hand.length && <span className="wj-empty">掌中无简，收剑换手。</span>}
    </div>
  </div>;
}
