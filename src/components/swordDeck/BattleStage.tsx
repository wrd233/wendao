import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useInkScene } from '../../audio/useInkScene';
import { plainText } from '../../data/swordDeck/plainText';
import { COMBAT_FORMS } from '../../engine/combat/combatForm';
import { legalActions, playLimit, type Battle, type BattleAction } from '../../engine/swordDeck';
import type { Impact } from '../../engine/swordDeck/battleFilm';
import { energyLimit, projectCard, projectGuard, type CardProjection } from '../../engine/swordDeck/projection';
import { InkGlyph } from '../visuals/InkGlyph';
import { BattleFx, useBattleFx } from './BattleFx';
import { BattleValue, ValueDuration } from './BattleValue';
import { KeywordTip } from './KeywordTip';
import { BattleField } from './BattleField';
import { BattleFolio, type Leaf } from './BattleFolio';
import { BattleHand, readHand, type CardChoice } from './BattleHand';
import { SwordChoice, SwordPressOwner } from './useSwordPress';
import './BattleStage.css';

type Busy = (busy: boolean) => void;
type Lesson = {
  target: number | 'end' | 'read';
  onSelect?: (uid?: number) => void;
  onBusy?: Busy;
};

interface BattleStageProps {
  battle: Battle;
  onAction: (action: BattleAction) => boolean;
  onBusy?: Busy;
  advanced?: boolean;
  title?: string;
  carried?: string[];
  onExit?: () => void;
  onTutorial?: () => void;
  tutorial?: Lesson;
}

function spoken(hit?: Impact) {
  if (!hit) return '';
  return [hit.hero.length && '我方，' + hit.hero.join('，'), hit.foe.length && '对手，' + hit.foe.join('，')]
    .filter(Boolean).join('。');
}

function cue(b: Battle, ready: boolean) {
  if (b.result !== 'playing') return b.result === 'won' ? '胜负已分' : '收剑再来';
  if (!ready) return '手牌已无招可出，收剑结束本合';
  if (b.plays + 1 === playLimit(b)) return '再出一张牌，就会自动收剑';
  if (b.plays >= 10) return '出牌已达十张，再出会受伤';
  const proof = b.proof;
  if (proof?.phase === 2 && b.enemy.hp === 1 && (!proof.hit || proof.count < proof.gap))
    return !proof.hit ? '还缺亲手一击' : '还需破定或弹反 ' + (proof.gap - proof.count) + ' 次';
  if (b.lamps === 5) return '剑势已满，绝招更省力并能追击';
  if (b.hand.some(c => c.id === 'tempered')) return '百炼破劫斩已成，不耗剑气';
  return '';
}

function Cue({ battle: b, selected, chosen, preview, tutorial, inspect, ready }: {
  battle: Battle; selected: boolean; chosen?: CardChoice; preview: CardProjection | null;
  tutorial?: Lesson; inspect: () => void; ready: boolean;
}) {
  const expected = preview?.next;
  const { art, playable } = chosen ?? {};
  const hint = tutorial ? '' : art ? !playable ? '剑气不足，还差 ' + (art.cost - b.energy) + ' 点剑气'
    : preview?.next.result === 'lost' ? '此招过后会落败'
    : preview?.autoEnded ? '出招后自动收剑' : art.name
    : cue(b, ready);
  const detail = !tutorial && art && plainText(art.description);
  return <div className="wj-cue" data-preview={chosen ? chosen.card.uid : undefined}
    data-player-hp={expected?.hp} data-guard={expected?.block} data-energy={expected?.energy}
    data-foe-hp={expected?.enemy.hp} data-posture={expected?.enemy.poise}>
    {hint && <div role="status">
      <strong>{hint}</strong>
      {detail && <span>{detail}</span>}
    </div>}
    {selected && !tutorial && <SwordChoice data-sword-action="card" aria-haspopup="dialog" onClick={inspect}>
      牌意 <span aria-hidden="true">›</span>
    </SwordChoice>}
  </div>;
}

function Arts({ battle: b, legal, inspect, act, advanced }: {
  advanced: boolean;
  battle: Battle; legal: BattleAction[]; inspect: (leaf: Leaf) => void; act: (action: BattleAction) => void;
}) {
  const available = (type: BattleAction['type']) => legal.some(a => a.type === type);
  const potions = b.potions.filter(Boolean).length;
  const unlocked = advanced && !!(b.secondary || b.soulReady || b.domainReady);
  if (!potions && !unlocked) return null;
  return <div className="wj-arts" data-sword-spot={unlocked ? 'arts' : undefined}>
    {!!potions && <SwordChoice data-sword-action="potions" aria-haspopup="dialog" onClick={() => inspect('potions')}>
      <InkGlyph kind="gourd" tone="jade" />丹药 {potions}
    </SwordChoice>}
    {unlocked && b.secondary && <SwordChoice data-sword-action="switch" disabled={!available('switch')}
      onClick={() => act({ type: 'switch' })}>换{COMBAT_FORMS[b.secondary].name}</SwordChoice>}
    {unlocked && b.soulReady && <SwordChoice data-sword-action="soul" disabled={!available('soul')}
      onClick={() => act({ type: 'soul' })}>器魂出击</SwordChoice>}
    {unlocked && b.domainReady && <SwordChoice data-sword-action="domain" disabled={!available('domain')}
      onClick={() => act({ type: 'domain' })}>补满剑势</SwordChoice>}
  </div>;
}

function Pile({ discard, count, onClick }: { discard?: boolean; count: number; onClick: () => void }) {
  return <SwordChoice className="wj-pile" data-sd-fx={discard ? 'discard' : 'deck'} data-sword-action={discard ? 'discard' : 'deck'}
    aria-haspopup="dialog" onClick={onClick}>
    <svg viewBox="0 0 26 30" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <path d="M4 25h14v-2M1 22h14v-2M7 28h16V7h-3M4 23V4h15v20M1 22V1h15" />
      {discard ? <path d="m10 14 4 4 4-4m-4-4v8" /> : <path d="m10 15 4-4 4 4m-4-4v8" />}
    </svg>
    <span>{discard ? '弃牌' : '牌库'} <b>{count}</b></span>
  </SwordChoice>;
}

/** Settle only once, including when a tutorial or the entire desk closes mid-beat. */
function release(pending: { current: Busy | undefined }) {
  const notify = pending.current;
  pending.current = undefined;
  notify?.(false);
}

export function BattleStage({ battle, onAction, title = '问剑牌局', onExit, onTutorial, carried,
  tutorial, advanced = true, onBusy }: BattleStageProps) {
  const [choice, setChoice] = useState<number>();
  const [hover, setHover] = useState<number>();
  const [leaf, setLeaf] = useState<Leaf>();
  const pending = useRef<Busy>(undefined);
  const fx = useBattleFx(battle, onAction);
  const b = fx.shown;
  // A finger can stay down through the complete reply. A dealt card may even
  // have the same uid; only a fresh gesture may play it. Keep native focus.
  const pressOwner = b.turn === battle.turn && b.seed === battle.seed && battle;
  const closing = pressOwner === false;
  const endOwner = useMemo(() => ({ mode: battle.mode, seed: battle.seed, turn: battle.turn, closing }),
    [battle.mode, battle.seed, battle.turn, closing]);
  const legal = legalActions(battle);
  const displayActions = b === battle ? legal : legalActions(b);
  const validIds = new Set(displayActions.flatMap(a => a.type === 'play' ? [a.uid] : []));
  const hand = readHand(b, validIds);
  const chosen = b === battle ? hand.find(option => option.card.uid === (hover ?? choice)) : undefined;
  const selected = !!chosen && chosen.card.uid === choice;
  const inspectUid = chosen?.playable ? chosen.card.uid : undefined;
  const preview = useMemo(() => inspectUid === undefined ? null : projectCard(b, inspectUid), [b, inspectUid]);
  const unplayed = useMemo(() => battle.result === 'playing' ? projectGuard(battle) : null, [battle]);
  const guard = b === battle ? preview ?? unplayed : null;
  const base = energyLimit(b);
  const canEnd = legal.some(a => a.type === 'end') && (!tutorial || tutorial.target === 'end');
  useInkScene(b.mode === 'tomb' ? 'tomb' : 'blade');
  useLayoutEffect(() => {
    if (!fx.busy) release(pending);
  }, [fx.busy, battle]);
  useLayoutEffect(() => () => release(pending), []);

  function act(action: BattleAction) {
    if (tutorial && (fx.busy || tutorial.target !== (action.type === 'play' ? action.uid : action.type))) return;
    const wasBusy = !!pending.current;
    const forecast = b !== battle ? null : action.type === 'end' ? unplayed
      : action.type === 'play' && action.uid === inspectUid ? preview : null;
    const accepted = fx.play(action, () => {
      if (!pending.current) {
        pending.current = tutorial?.onBusy ?? onBusy;
        pending.current?.(true);
      }
      return onAction(action);
    }, forecast);
    if (!accepted) {
      if (!wasBusy) release(pending);
      return;
    }
    setLeaf(undefined);
    setChoice(undefined);
    setHover(undefined);
    tutorial?.onSelect?.();
  }

  function inspect(page: Leaf) {
    if (tutorial) return;
    fx.flush();
    setLeaf(page);
  }

  function select(uid: number) {
    if (tutorial && (fx.busy || tutorial.target !== uid)) return;
    if (fx.busy) fx.flush();
    if (battle.turn !== b.turn || !battle.hand.some(card => card.uid === uid)) return;
    setHover(undefined);
    setChoice(uid);
    tutorial?.onSelect?.(uid);
  }

  return <section ref={fx.scope} className="wj-stage" aria-label={title} data-sword-battle={battle.mode}
    data-fx-phase={fx.phase} data-fx-power={fx.power} data-fx-fast={fx.fast} data-tutorial={!!tutorial}
    data-turn={battle.turn} data-shown-turn={b.turn} data-open={b.enemy.open} data-lamps={b.lamps} data-energy={battle.energy}
    data-player-hp={battle.hp} data-guard={battle.block} data-foe-hp={battle.enemy.hp} data-posture={battle.enemy.poise}
    onClick={event => {
      if (fx.busy && event.target instanceof Element && !event.target.closest('button,.wj-folio')) fx.flush();
    }}
    onKeyDownCapture={event => {
      if (event.repeat && (event.key === ' ' || event.key === 'Enter')) event.preventDefault();
    }}>
    <ValueDuration.Provider value={fx.power === 'still' ? 0 : fx.fast ? 99 : 220}>
      <div className="wj-board" inert={!!tutorial && fx.busy}>
        <header className="wj-hud">
          {!tutorial && onExit && <SwordChoice className="wj-leave" aria-label="暂离牌局" onClick={onExit}>
            <span aria-hidden="true">‹</span> 暂离
          </SwordChoice>}
          <div className="wj-title"><b>{title}</b><span>第 {b.turn} 合</span></div>
          <div className="wj-tools">
            <SwordChoice className="wj-speed" data-sword-action="speed" aria-pressed={fx.fast}
              aria-label={fx.fast ? '疾剑 2×，切换为常速' : '常速，切换为疾剑 2×'} onClick={fx.toggleFast}>
              <svg width="18" height="16" viewBox="0 0 18 16" fill="currentColor" aria-hidden="true">
                <path d="M1 1 9 8 1 15 4 8Z M8 1 17 8 8 15 12 8Z" />
              </svg>
              {fx.fast ? '疾剑 2×' : '常速'}
            </SwordChoice>
            {onTutorial && <SwordChoice className="wj-rehearse" data-sword="rehearse" onClick={() => {
              fx.flush();
              onTutorial();
            }}>
              <InkGlyph kind="book" tone="gold" />重温演练
            </SwordChoice>}
          </div>
        </header>
        <BattleField battle={b} carried={carried} preview={preview} guard={guard} inspect={inspect} />
        <SwordPressOwner.Provider value={pressOwner}>
          {!tutorial && <Arts battle={b} legal={displayActions} act={act} inspect={inspect} advanced={advanced} />}
        </SwordPressOwner.Provider>
        <Cue battle={b} ready={!!validIds.size} chosen={chosen} selected={selected} preview={preview}
          tutorial={tutorial} inspect={() => inspect('card')} />
        <SwordPressOwner.Provider value={pressOwner}>
          <BattleHand hand={hand} focus={choice} target={tutorial?.target} onInspect={setHover}
            onFocusCard={select} onCast={uid => act({ type: 'play', uid })} />
        </SwordPressOwner.Provider>
        <div className="wj-foot">
          <div className="wj-energy" data-sword-spot="energy">
            <KeywordTip term="剑气" className="wj-orb">
              <strong><BattleValue value={b.energy} pulse /></strong>
              <span>剑气{b.energy <= base && ' / ' + base}
                {preview && <small>出招后余 {preview.immediate.energy}</small>}
              </span>
            </KeywordTip>
          </div>
          <div className="wj-piles" data-sword-spot="piles">
            <Pile count={b.draw.length} onClick={() => inspect('deck')} />
            <Pile discard count={b.discard.length} onClick={() => inspect('discard')} />
          </div>
          <SwordPressOwner.Provider value={endOwner}>
            <SwordChoice className="wj-end" data-sword-action="end" data-sword-guide={tutorial?.target === 'end' || undefined}
              aria-label="收剑，结束本合" disabled={!canEnd} onClick={() => act({ type: 'end' })}
              onClosingTap={fx.foldEnd}>
              <b>收剑</b>
            </SwordChoice>
          </SwordPressOwner.Provider>
        </div>
        {leaf && <BattleFolio battle={battle} carried={carried} leaf={leaf} legal={legal} advanced={advanced}
          choice={hand.find(option => option.card.uid === choice)}
          onClose={() => setLeaf(undefined)} onAction={act} />}
      </div>
    </ValueDuration.Provider>
    <span className="wj-audible" role="status" aria-atomic="true">
      {(fx.phase === 'hit' || fx.phase === 'still') && spoken(fx.film?.cast)}
      {(fx.phase === 'resolve' || fx.phase === 'deal' || fx.phase === 'still') && spoken(fx.film?.reply)}
    </span>
    <BattleFx film={fx.film} phase={fx.phase} />
  </section>;
}
