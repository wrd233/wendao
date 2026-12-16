import { useMemo, useState } from 'react';
import { useInkScene } from '../../audio/useInkScene';
import { plainText } from '../../data/swordDeck/plainText';
import { COMBAT_FORMS } from '../../engine/combat/combatForm';
import { legalActions, playLimit, type Battle, type BattleAction } from '../../engine/swordDeck';
import { energyLimit, projectCard, projectGuard, type CardProjection } from '../../engine/swordDeck/projection';
import { InkGlyph } from '../visuals/InkGlyph';
import { BattleField } from './BattleField';
import { BattleFolio, type Leaf } from './BattleFolio';
import { BattleHand, readHand, type CardChoice } from './BattleHand';
import { SwordChoice } from './useSwordPress';
import './BattleStage.css';

type Lesson = { target: number | 'end'; hint: string; selectedHint: string };

interface BattleStageProps {
  battle: Battle;
  onAction: (action: BattleAction) => void;
  title?: string;
  carried?: string[];
  onExit?: () => void;
  onTutorial?: () => void;
  tutorial?: Lesson;
}

function proofHint(b: Battle) {
  const p = b.proof;
  if (!p) return '';
  if (p.phase === 1) return p.hit ? '已击中，接着把对手气血打到一半' : '先亲自出招，击中对手一次';
  const remaining = p.gap - p.count;
  if (!p.hit) return '半血后再亲自击中一次' + (remaining > 0 ? '，还要破定或弹反 ' + remaining + ' 次' : '');
  if (remaining > 0) return '还需亲自破定或弹反 ' + remaining + ' 次';
  return '亲自打出最后一剑即可过关';
}

function cue(b: Battle, ready: boolean) {
  if (b.result !== 'playing') return b.result === 'won' ? '胜负已分' : '收剑再来';
  if (!ready) return '手牌已无招可出，收剑结束本合';
  if (b.plays + 1 === playLimit(b)) return '再出一张牌，就会自动收剑';
  if (b.plays >= 10) return '出牌已达十张，再出会受伤';
  if (b.enemy.open) return '已破定！本合追击，伤害更高';
  if (b.lamps === 5) return '剑势已满，绝招更省力并能追击';
  if (b.hand.some(c => c.id === 'tempered')) return '百炼破劫斩已成，不耗剑气';
  return '轻点预演，再点或上滑出招';
}

function Cue({ battle: b, selected, chosen, preview, tutorial, inspect, ready }: {
  battle: Battle; selected: boolean; chosen?: CardChoice; preview: CardProjection | null;
  tutorial?: Lesson; inspect: () => void; ready: boolean;
}) {
  const expected = preview?.next;
  const { art, playable } = chosen ?? {};
  const hint = tutorial ? selected ? tutorial.selectedHint : tutorial.hint
    : art ? !playable ? '剑气不足，还差 ' + (art.cost - b.energy) + ' 点剑气'
    : preview?.next.result === 'lost' ? '此招过后会落败'
    : preview?.autoEnded ? '出招后自动收剑'
    : selected ? '再点这张牌，或上滑出招' : '轻点选中，再点或上滑出招'
    : cue(b, ready);
  const detail = tutorial ? '陆青松 · 第 ' + b.turn + ' 合' : art ? plainText(art.description)
    : proofHint(b) || (b.mode === 'trial' ? b.trial === 5 && b.turn === 1 ? '先稳住气血，下一合取胜' : '此合收剑前须取胜'
    : b.enemy.open ? '收剑后，对手会恢复定力' : '看右侧来势，再挑手牌');
  return <div className="wj-cue" data-preview={chosen ? chosen.card.uid : undefined}
    data-player-hp={expected?.hp} data-guard={expected?.block} data-energy={expected?.energy}
    data-foe-hp={expected?.enemy.hp} data-posture={expected?.enemy.poise}>
    <div role="status">
      <strong>{hint}</strong>
      <span>{detail}</span>
    </div>
    {selected && <SwordChoice data-sword-action="card" aria-haspopup="dialog" onClick={inspect}>
      牌意 <span aria-hidden="true">›</span>
    </SwordChoice>}
  </div>;
}

function Arts({ battle: b, legal, inspect, act }: {
  battle: Battle; legal: BattleAction[]; inspect: (leaf: Leaf) => void; act: (action: BattleAction) => void;
}) {
  const available = (type: BattleAction['type']) => legal.some(a => a.type === type);
  const potions = b.potions.filter(Boolean).length;
  if (!potions && !b.secondary && !b.soulReady && !b.domainReady) return null;
  return <div className="wj-arts">
    {!!potions && <SwordChoice data-sword-action="potions" aria-haspopup="dialog" onClick={() => inspect('potions')}>
      <InkGlyph kind="gourd" tone="jade" />丹药 {potions}
    </SwordChoice>}
    {b.secondary && <SwordChoice data-sword-action="switch" disabled={!available('switch')}
      onClick={() => act({ type: 'switch' })}>换{COMBAT_FORMS[b.secondary].name}</SwordChoice>}
    {b.soulReady && <SwordChoice data-sword-action="soul" disabled={!available('soul')}
      onClick={() => act({ type: 'soul' })}>器魂出击</SwordChoice>}
    {b.domainReady && <SwordChoice data-sword-action="domain" disabled={!available('domain')}
      onClick={() => act({ type: 'domain' })}>补满剑势</SwordChoice>}
  </div>;
}

function Pile({ discard, count, onClick }: { discard?: boolean; count: number; onClick: () => void }) {
  return <SwordChoice className="wj-pile" data-sword-action={discard ? 'discard' : 'deck'}
    aria-haspopup="dialog" onClick={onClick}>
    <svg viewBox="0 0 26 30" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <path d="M4 25h14v-2M1 22h14v-2M7 28h16V7h-3M4 23V4h15v20M1 22V1h15" />
      {discard ? <path d="m10 14 4 4 4-4m-4-4v8" /> : <path d="m10 15 4-4 4 4m-4-4v8" />}
    </svg>
    <span>{discard ? '弃牌' : '牌库'} <b>{count}</b></span>
  </SwordChoice>;
}

export function BattleStage({ battle: b, onAction, title = '问剑牌局', onExit, onTutorial, carried, tutorial }: BattleStageProps) {
  const [choice, setChoice] = useState<number>();
  const [hover, setHover] = useState<number>();
  const [leaf, setLeaf] = useState<Leaf>();
  const legal = legalActions(b);
  const validIds = new Set(legal.flatMap(a => a.type === 'play' ? [a.uid] : []));
  const hand = readHand(b, validIds);
  const chosen = hand.find(option => option.card.uid === (hover ?? choice));
  const selected = !!chosen && chosen.card.uid === choice;
  const inspectUid = chosen?.playable ? chosen.card.uid : undefined;
  const preview = useMemo(() => inspectUid === undefined ? null : projectCard(b, inspectUid), [b, inspectUid]);
  const guard = useMemo(() => preview ?? projectGuard(b), [b, preview]);
  const base = energyLimit(b);
  const canEnd = legal.some(a => a.type === 'end') && (!tutorial || tutorial.target === 'end');
  useInkScene(b.mode === 'tomb' ? 'tomb' : 'blade');

  function act(action: BattleAction) {
    if (tutorial && tutorial.target !== (action.type === 'play' ? action.uid : action.type)) return;
    setLeaf(undefined);
    setChoice(undefined);
    setHover(undefined);
    onAction(action);
  }

  return <section className="wj-stage" aria-label={title} data-sword-battle={b.mode}
    data-turn={b.turn} data-open={b.enemy.open} data-lamps={b.lamps} data-energy={b.energy}
    data-player-hp={b.hp} data-guard={b.block} data-foe-hp={b.enemy.hp} data-posture={b.enemy.poise}>
    <div className="wj-board">
      <header className="wj-hud">
        {onExit && <SwordChoice className="wj-leave" aria-label={tutorial ? '退出演练' : '暂离牌局'} onClick={onExit}>
          <span aria-hidden="true">‹</span> {tutorial ? '退出演练' : '暂离'}
        </SwordChoice>}
        <div className="wj-title">{title}<span>第 {b.turn} 合</span></div>
        {onTutorial && <SwordChoice className="wj-rehearse" data-sword="rehearse" onClick={onTutorial}>
          <InkGlyph kind="book" tone="gold" />重温演练
        </SwordChoice>}
      </header>
      <BattleField battle={b} carried={carried} preview={preview} guard={guard} inspect={setLeaf} />
      {!tutorial && <Arts battle={b} legal={legal} act={act} inspect={setLeaf} />}
      <Cue battle={b} ready={!!validIds.size} chosen={chosen} selected={selected} preview={preview}
        tutorial={tutorial} inspect={() => setLeaf('card')} />
      <BattleHand hand={hand} focus={choice} target={tutorial?.target} onInspect={setHover}
        onFocusCard={uid => { setHover(undefined); setChoice(uid); }} onCast={uid => act({ type: 'play', uid })} />
      <div className="wj-foot">
        <div className="wj-energy">
          <span>剑气 <strong>{b.energy}</strong>{b.energy <= base && ' / ' + base}</span>
          <small>{preview ? '出招后余 ' + preview.immediate.energy : b.energy > base ? '含额外 ' + (b.energy - base) + ' 点' : '本合费用'}</small>
        </div>
        <Pile count={b.draw.length} onClick={() => setLeaf('deck')} />
        <Pile discard count={b.discard.length} onClick={() => setLeaf('discard')} />
        <SwordChoice className="wj-end" data-sword-action="end" data-sword-guide={tutorial?.target === 'end' || undefined}
          disabled={!canEnd} onClick={() => act({ type: 'end' })}>
          <b>收剑</b><small>结束本合</small>
        </SwordChoice>
      </div>
      {leaf && <BattleFolio battle={b} carried={carried} leaf={leaf} legal={legal}
        choice={hand.find(option => option.card.uid === choice)}
        onClose={() => setLeaf(undefined)} onAction={act} />}
    </div>
  </section>;
}
