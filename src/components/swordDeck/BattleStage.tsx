import { useEffect, useRef, useState } from 'react';
import { inkSynth } from '../../audio/inkSynth';
import { useInkScene } from '../../audio/useInkScene';
import { CARDS } from '../../data/swordDeck/cards';
import { RELICS } from '../../data/swordDeck/relics';
import { EXAMINER_PORTRAITS } from '../../data/swordDeck/examiners';
import { COMBAT_FORMS } from '../../engine/combat/combatForm';
import { legalActions, playLimit, proofText, swordAuthorities, type Battle, type BattleAction } from '../../engine/swordDeck';
import { InkGlyph } from '../visuals/InkGlyph';
import { BattleFolio, INTENT_NAMES, intentForce, type Leaf } from './BattleFolio';
import { BattleHand, faceValues, readHand } from './BattleHand';
import { useSwordPress } from './useSwordPress';
import './BattleStage.css';

interface BattleStageProps {
  battle: Battle;
  onAction: (action: BattleAction) => void;
  title?: string;
  carried?: string[];
  onExit?: () => void;
}

function meter(now: number, limit: number) {
  return { width: Math.max(0, Math.min(100, now * 100 / Math.max(1, limit))) + '%' };
}

function Lamps({ lamps }: { lamps: number }) {
  return <span className="wj-lamps" role="img" aria-label={'剑势，五灯已亮' + lamps + '盏'}>
    {[1, 2, 3, 4, 5].map(i => <i key={i} data-lit={lamps >= i} />)}
  </span>;
}

// The newest impression stays in sight. The rest, including provenance,
// remain one tap away rather than shrinking the hand or covering the foe.
function Chapter({ battle: b, title, inspect, carried }: {
  battle: Battle; title: string; inspect: () => void; carried?: string[];
}) {
  const activePower = useSwordPress(inspect);
  const activeRelic = useSwordPress(inspect);
  const power = b.powers.at(-1);
  // A one-fight loan is appended last by the engine; never let it hide
  // the actual relic just picked up on the road.
  const relic = carried?.at(-1) ?? b.relics.at(-1);
  return <header className="wj-chapter" data-inscribed={!!power || !!relic}>
    <div className="wj-title"><strong>{title}</strong><span>第 {b.turn} 合</span></div>
    {power && <button className="wj-inscription" type="button" data-sword-power={power} aria-haspopup="dialog" {...activePower}>
      <i>{CARDS[power].seal ? '印' : '心'}</i><b>{CARDS[power].name}</b>
      {b.powers.length > 1 && <small>另 {b.powers.length - 1} 道</small>}<span aria-hidden="true">›</span>
    </button>}
    {relic && <button className="wj-inscription" type="button" data-sword-relic={relic} aria-haspopup="dialog" {...activeRelic}>
      <i>{carried && !carried.includes(relic) ? '借' : '器'}</i><b>{RELICS[relic].name}</b>
      {b.relics.length > 1 && <small>另 {b.relics.length - 1} 件</small>}<span aria-hidden="true">›</span>
    </button>}
  </header>;
}

function Opponent({ enemy: e }: { enemy: Battle['enemy'] }) {
  return <div className="wj-foe">
    <div className="wj-foe-name">
      <strong>{e.name}</strong>
      <span>{e.open ? '空门' : e.fortified ? '固本' : '定势'}</span>
    </div>
    <div className="wj-pools">
      <div><span>气血</span><i><em style={meter(e.hp, e.maxHp)} /></i><b>{e.hp} / {e.maxHp}</b></div>
      <div><span>定力</span><i><em style={meter(e.poise, e.maxPoise)} /></i><b>{e.poise} / {e.maxPoise}</b></div>
    </div>
  </div>;
}

function ReadIntent({ enemy, onRead }: { enemy: Battle['enemy']; onRead: () => void }) {
  const timer = useRef<number | undefined>(undefined);
  const cancel = () => window.clearTimeout(timer.current);
  useEffect(() => cancel, []);
  const { kind, name } = enemy.intent;
  const interrupted = enemy.open && kind === 'charge' && !enemy.intent.damage;
  const cue = interrupted ? '蓄力已断' : INTENT_NAMES[kind] + ' · ' + name;
  const force = intentForce(enemy);
  const clue = kind === 'disrupt' ? '护身只抵一半' : kind === 'charge' ? '破定可截下这一剑' : '轻点细看来势';
  return <button type="button" className="wj-intent" data-sword-intent={kind}
    aria-label={'来剑：' + cue + '，' + force + '，细看'} aria-haspopup="dialog"
    onPointerDown={event => {
      cancel();
      if (event.isPrimary && event.button === 0) timer.current = window.setTimeout(onRead, 420);
    }}
    onPointerUp={cancel} onPointerLeave={cancel} onPointerCancel={cancel}
    onContextMenu={event => event.preventDefault()} onClick={onRead}>
    <InkGlyph kind={kind === 'defend' ? 'sigil' : kind === 'charge' ? 'thunderPillar' : 'sword'}
      tone={enemy.open ? 'gold' : kind === 'defend' ? 'jade' : 'red'} />
    <span><strong>{cue}</strong><small>{enemy.open ? '空门只此一合' : clue}</small></span>
    <b>{force}</b><span aria-hidden="true">›</span>
  </button>;
}

// Feedback comes from resolved changes only. Opening a saved position is silent.
function useClash(b: Battle) {
  const last = useRef(b);
  const [stroke, setStroke] = useState<{ id: number; text: string; kind: string; discovery?: string }>();
  useEffect(() => {
    const was = last.current;
    last.current = b;
    if (was === b || was.seed !== b.seed) return;
    const dealt = was.enemy.hp - b.enemy.hp;
    const taken = was.hp - b.hp;
    const turn = b.turn !== was.turn;
    let text = '', kind = 'slash';
    if (b.stats.breaks > was.stats.breaks) {
      text = '破定 · 空门';
      kind = 'break';
      inkSynth.playPoiseBreak();
    } else if (b.stats.tempered > was.stats.tempered) {
      text = '百炼破劫';
      inkSynth.playForge();
    } else if (b.powers.length > was.powers.length) {
      text = CARDS[b.powers[b.powers.length - 1]].name + ' · 入心';
      kind = 'guard';
      inkSynth.play({ kind: 'draw' });
    } else if (b.stats.parries > was.stats.parries) {
      text = '照影 · 还剑';
      inkSynth.playParry();
    } else if (b.stats.echoes > was.stats.echoes || (was.enemy.open && dealt > 0)) {
      text = b.stats.echoes > was.stats.echoes ? '通明 · 残影' : '伤 ' + dealt;
      inkSynth.playCrit();
    } else if (dealt > 0 && !turn) {
      text = '伤 ' + dealt;
      inkSynth.playSwordSwing();
    } else if (taken > 0) {
      text = '受伤 ' + taken;
      kind = 'danger';
      inkSynth.playClash();
    } else if (b.block > was.block) {
      text = '护身 ' + (b.block - was.block);
      kind = 'guard';
      inkSynth.playParry();
    } else {
      text = turn ? '第 ' + b.turn + ' 合' : b.lamps === 5 ? '剑心通明' : '';
      kind = 'guard';
      inkSynth.play({ kind: 'draw' });
    }
    // Identify a discovered move by provenance and the new card's identity.
    // A full hand can send it to 散意, so never announce a draw on overflow.
    const found = b.stats.scattered > was.stats.scattered && b.relics.includes('twig')
      ? b.hand.find(c => c.uid >= was.nextUid && c.temporary && c.id !== 'flying') : undefined;
    const discovery = found ? '枯木生枝 · 偶悟' + CARDS[found.id].name : undefined;
    setStroke(prev => ({ id: (prev?.id ?? 0) + 1, text, kind, discovery }));
  }, [b]);
  return stroke;
}

function condition(b: Battle) {
  const e = b.enemy;
  return [
    b.heat && '燥热 ' + b.heat, b.hp * 10 <= b.maxHp * 3 && '孤勇', b.focused && '蓄势',
    b.stars && '悬星 ' + b.stars, b.parry && '照影 ' + b.parry,
    b.mode === 'exam' && !e.healed && e.hp > 0 && e.hp * 4 <= e.maxHp && '敌将服丹',
    e.block && '敌护 ' + e.block, e.shock && '感电 ' + e.shock,
    e.poison && '墨毒 ' + e.poison, e.pressure && '剑压 ' + e.pressure,
  ].filter(Boolean).join('　');
}

function FaceOff({ battle: b, onRead }: { battle: Battle; onRead: () => void }) {
  const enemy = b.enemy;
  const portrait = EXAMINER_PORTRAITS[enemy.rank - 1] ?? 'ferryman-guest';
  const stroke = useClash(b);
  const state = condition(b);
  return <div className="wj-field">
    <Opponent enemy={enemy} />
    <div className="wj-reflection">
      <div className="wj-moon" aria-hidden="true">
        <svg viewBox="0 0 120 120" fill="currentColor">
          <path d="M60 4C12 8 -9 64 23 94C8 75 6 43 26 24Q41 10 60 4M80 7C117 22 130 78 90 106Q53 134 18 96C49 123 79 114 94 95Q130 46 80 7" />
          <path d="M18 25Q51 -9 87 14Q47 -3 18 25M72 19Q62 56 44 87Q51 58 72 19M58 78Q56 45 43 35Q44 55 58 78M50 80Q78 54 95 52Q79 73 50 80" />
        </svg>
      </div>
      <img className="wj-self" src="/art/portraits/traveler.webp" alt="" draggable={false} />
      <img className="wj-rival" data-facing={portrait === 'lu-qingsong' || portrait === 'yunxiu' ? 'mirror' : 'normal'}
        src={'/art/portraits/' + portrait + '.webp'} alt="" draggable={false} />
      {(stroke?.text || stroke?.discovery) && <span className="wj-flash" key={stroke.id} data-stroke={stroke.kind} aria-hidden="true">
        <i /><b>{stroke.text}{stroke.discovery && <small data-sword-insight>{stroke.discovery}</small>}</b>
      </span>}
    </div>
    {state && <div className="wj-states">{state}</div>}
    <ReadIntent enemy={enemy} onRead={onRead} />
  </div>;
}

function Hint({ battle: b, chosen, ready }: {
  battle: Battle; chosen?: ReturnType<typeof readHand>[number]; ready: boolean;
}) {
  if (chosen) {
    const { art, playable } = chosen;
    const crack = playable && !b.enemy.open && art.poise >= b.enemy.poise;
    const next = !playable ? (art.cost > b.energy ? '还差' + (art.cost - b.energy) + '气' : '此刻不可出')
      : crack ? '再点破定' : '再点出招';
    return <div className="wj-cue" data-preview role="status">
      <b>{[art.tier + ' · ' + art.name, art.kind === 'power' && '心法', art.cost + '气',
        ...faceValues(art)].filter(Boolean).join(' · ')}</b>
      <span>{art.description}<em>{next}</em></span>
    </div>;
  }
  const line = !ready ? '掌中已无可出之招' : b.plays + 1 === playLimit(b) ? '再出一简，便要收剑'
    : b.plays >= 10 ? '十简已过，再出将受反伤'
    : b.enemy.open ? '破定 · 空门　此合出剑正好' : b.lamps === 5 ? '剑心通明 · 出绝招可留残影'
    : b.hand.some(c => c.id === 'tempered') ? '百炼破劫斩 · 此剑不费气' : '轻点读简，再点出招';
  const tip = b.enemy.open ? '返一气 · 抽一简　此合剑伤多五成' : '上滑也可出剑';
  return <div className="wj-cue" role="status">
    <b>{line}</b>
    <span>{proofText(b) || (ready ? tip : '收剑，等下一合')}</span>
  </div>;
}

export function BattleStage({ battle: b, onAction, title = '问剑牌局', onExit, carried }: BattleStageProps) {
  const [choice, setChoice] = useState<number>();
  const [leaf, setLeaf] = useState<Leaf>();
  const legal = legalActions(b);
  const available = (kind: BattleAction['type']) => legal.some(a => a.type === kind);
  const hand = readHand(b, new Set(legal.flatMap(a => a.type === 'play' ? [a.uid] : [])));
  const chosen = hand.find(option => option.card.uid === choice);
  const auth = swordAuthorities(b.playerRank);
  const form = COMBAT_FORMS[b.form].name;
  useInkScene(b.mode === 'tomb' ? 'tomb' : 'blade');

  function act(action: BattleAction) {
    setLeaf(undefined);
    setChoice(undefined);
    onAction(action);
  }
  const end = useSwordPress(() => act({ type: 'end' }));
  const switchForm = useSwordPress(() => act({ type: 'switch' }));
  const soul = useSwordPress(() => act({ type: 'soul' }));
  const domain = useSwordPress(() => act({ type: 'domain' }));
  const potions = useSwordPress(() => setLeaf('potions'));
  const deck = useSwordPress(() => setLeaf('deck'));
  const lore = useSwordPress(() => setLeaf('form'));
  return <section className="wj-stage" aria-label={title} data-sword-battle={b.mode}
    data-turn={b.turn} data-open={b.enemy.open} data-lamps={b.lamps} data-energy={b.energy}>
    <div className="wj-board">
      <div className="wj-hud">
        {onExit && <button type="button" className="wj-leave" aria-label="暂离牌局" onClick={onExit}>
          <span aria-hidden="true">‹</span> 暂离
        </button>}
        <div className="wj-health">
          <span>气血 <b>{b.hp}/{b.maxHp}</b>　护 {b.block}</span>
          <i><em style={meter(b.hp, b.maxHp)} /></i>
        </div>
        <button type="button" className="wj-lights" {...lore} aria-label="剑势与心法" aria-haspopup="dialog">
          {auth.lamps ? <Lamps lamps={b.lamps} /> : <InkGlyph kind="book" tone="gold" />}
          <small>心法</small>
        </button>
      </div>
      <Chapter battle={b} title={title} carried={carried} inspect={() => setLeaf('inscriptions')} />
      <FaceOff battle={b} onRead={() => setLeaf('intent')} />
      <div className="wj-arts">
        <span className="wj-form">{form}</span>
        {!!b.potions.length && <button type="button" data-sword-action="potions" aria-haspopup="dialog" {...potions}>
          <InkGlyph kind="gourd" tone="jade" />丹囊 {b.potions.filter(Boolean).length}
        </button>}
        {b.secondary && <button type="button" data-sword-action="switch" disabled={!available('switch')}
          {...switchForm}>易兵 · {COMBAT_FORMS[b.secondary].name.slice(0, 2)}</button>}
        {b.soulReady && <button type="button" data-sword-action="soul" disabled={!available('soul')}
          {...soul}>器魂</button>}
        {b.domainReady && <button type="button" data-sword-action="domain" disabled={!available('domain')}
          {...domain}>归宗</button>}
      </div>
      <Hint battle={b} chosen={chosen} ready={available('play')} />
      <BattleHand hand={hand} focus={choice} onFocusCard={setChoice} onCast={uid => act({ type: 'play', uid })} />
      <div className="wj-foot">
        <div className="wj-energy"><span>剑气</span><strong>{b.energy}</strong></div>
        <button type="button" className="wj-box" data-sword-action="deck" aria-haspopup="dialog" {...deck}>
          <span>剑匣 <b>{b.draw.length}</b></span><span>尘剑 <b>{b.discard.length}</b></span><span>散意 <b>{b.exhaust.length}</b></span>
        </button>
        <button type="button" className="wj-end" data-sword-action="end" {...end} disabled={!available('end')}>收剑</button>
      </div>
      {leaf && <BattleFolio battle={b} carried={carried} leaf={leaf} legal={legal} onClose={() => setLeaf(undefined)} onAction={act} />}
    </div>
  </section>;
}
