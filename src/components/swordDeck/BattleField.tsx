import { useEffect, useRef, useState } from 'react';
import { inkSynth } from '../../audio/inkSynth';
import { CARDS } from '../../data/swordDeck/cards';
import { EXAMINER_PORTRAITS } from '../../data/swordDeck/examiners';
import { COMBAT_FORMS } from '../../engine/combat/combatForm';
import { swordAuthorities, type Battle } from '../../engine/swordDeck';
import type { CardProjection, GuardProjection } from '../../engine/swordDeck/projection';
import { InkGlyph } from '../visuals/InkGlyph';
import { intentForce, type Leaf } from './BattleFolio';
import { BattleValue, MeterTrack } from './BattleValue';
import { KeywordTip } from './KeywordTip';
import { SwordChoice } from './useSwordPress';

type Inspect = (leaf: Leaf) => void;
type Meter = 'player' | 'enemy' | 'guard' | 'posture';
const labels = { player: '气血', enemy: '气血', guard: '护盾', posture: '定力' };
const units = { player: '血', enemy: '血', guard: '护', posture: '定' };

function Pool({ kind, now, limit, after = now }: {
  kind: Meter; now: number; limit: number; after?: number;
}) {
  const change = after - now;
  const term = kind === 'posture' ? '破定' : kind === 'guard' ? '护盾' : undefined;
  const contents = <span className="wj-level">
    <span>{labels[kind]}{term && <sup aria-hidden="true">﹖</sup>}</span>
    <strong><BattleValue value={now} pulse={kind === 'guard'} />{kind !== 'guard' && <small> / {limit}</small>}</strong>
    {change !== 0 && <b data-delta={change} data-gain={change > 0}>
      {change > 0 ? '+' : ''}{change} {units[kind]}
    </b>}
    <MeterTrack now={now} limit={limit} after={after} />
  </span>;
  return <div data-meter={kind} className="wj-pool">
    {term ? <KeywordTip term={term} className="wj-meter-note">{contents}</KeywordTip> : contents}
  </div>;
}

function Intent({ battle: b, guard, preview, inspect }: {
  battle: Battle; guard: GuardProjection | null; preview: CardProjection | null; inspect: Inspect;
}) {
  const { intent } = b.enemy;
  const kind = intent.kind;
  const stopped = kind === 'charge' && !intent.damage;
  const cue = !guard ? '' : preview?.interrupts ? '这招可打断蓄力'
    : preview?.immediate.enemy.hp === 0 ? '这招可取胜'
    : preview?.immediate.hp === 0 ? '这招会耗尽气血'
    : guard.endResult === 'won' ? '收剑时即可取胜'
    : guard.emberDamage && !guard.endHp && !guard.incoming ? '收剑会被余烬灼倒'
    : stopped ? '趁现在追击'
    : guard.fullyBlocked ? '✓ 可全挡本合来袭'
    : guard.endInterrupts ? '收剑时会打断蓄力'
    : guard.incoming && (preview || (b.block && kind !== 'charge') || kind === 'disrupt') ? '仍需补护 ' + guard.missingShield
    : kind === 'charge' ? '蓄力中' : '';
  return <SwordChoice className="wj-intent" data-sd-fx="intent" data-sword-intent={kind}
    data-safe={stopped || preview?.interrupts || guard?.endResult === 'won' || guard?.fullyBlocked || kind === 'defend' && !intent.damage}
    aria-haspopup="dialog" aria-label={['对手来势：' + intentForce(b.enemy), cue, '查看详情'].filter(Boolean).join('，')}
    onClick={() => inspect('intent')}>
    <InkGlyph kind={kind === 'defend' ? 'sigil' : kind === 'charge' ? 'thunderPillar' : 'sword'}
      tone={stopped ? 'gold' : kind === 'defend' ? 'jade' : 'red'} />
    <span>
      <strong>{intentForce(b.enemy)}</strong>
      {cue && <small data-projected={!preview || !guard?.incoming ? undefined : guard.fullyBlocked ? 'block' : 'short'}>{cue}</small>}
    </span>
  </SwordChoice>;
}

function Seals({ battle: b, inspect, carried }: { battle: Battle; inspect: Inspect; carried?: string[] }) {
  const relic = carried?.at(-1) ?? b.relics.at(-1);
  const power = b.powers.at(-1);
  const showLamps = swordAuthorities(b.playerRank).lamps;
  return <div className="wj-seals">
    <SwordChoice onClick={() => inspect('form')} aria-haspopup="dialog" className="wj-form">
      <InkGlyph kind="sword" tone="jade" />
      <span><strong>{COMBAT_FORMS[b.form].name}</strong>
        {showLamps && <small>剑势 {b.lamps} / 5</small>}
      </span>
    </SwordChoice>
    {(power || relic || !!b.spirits.length) && <SwordChoice onClick={() => inspect('inscriptions')}
      aria-haspopup="dialog" className="wj-inscription" data-sword-power={power} data-sword-relic={relic}>
      {!!b.powers.length && <span>心法 {b.powers.length}</span>}
      {!!b.relics.length && <span>古器 {b.relics.length}</span>}
      {!(power && relic) && !!b.spirits.length && <span>兵魂 {b.spirits.length}</span>}
    </SwordChoice>}
  </div>;
}

function ownSigns(b: Battle) {
  return [
    b.focused && '蓄势', b.parry && '反击 ' + b.parry, b.stars && '悬星 ' + b.stars,
    b.heat && '燥热 ' + b.heat, b.hp * 10 <= b.maxHp * 3 && '孤勇',
  ].filter(Boolean);
}
function foeSigns(b: Battle) {
  const e = b.enemy;
  return [
    b.mode === 'exam' && !e.healed && e.hp > 0 && e.hp * 4 <= e.maxHp && '将服丹',
    e.shock && '感电 ' + e.shock, e.poison && '墨毒 ' + e.poison, e.pressure && '剑压 ' + e.pressure,
  ].filter(Boolean);
}

function Nameplate({ name, signs, inspect, shield, after = shield }: {
  name: string; signs: ReturnType<typeof ownSigns>; inspect: () => void; shield?: number; after?: number;
}) {
  return <div className="wj-name">
    <strong>{name}</strong>
    {shield !== undefined && <span className="wj-foe-ward" data-foe-guard={shield} data-active={!!(shield || after)}>
      <span>护盾 <BattleValue value={shield} pulse /></span>
      <MeterTrack now={shield} after={after} limit={Math.max(14, shield)} />
    </span>}
    {signs.length > 0 && <SwordChoice onClick={inspect} aria-haspopup="dialog" aria-label={signs.join('，')}>
      {signs[0]}{signs.length > 1 && <span> 等{signs.length}项</span>}
    </SwordChoice>}
  </div>;
}

function Posture({ battle: b, preview }: { battle: Battle; preview: CardProjection | null }) {
  const text = preview?.breaks
    ? '即将破定 · ' + (preview.interrupts ? '打断蓄力！' : '破防增伤！')
    : b.enemy.open ? '已破定 · 追击增伤' : '';
  return <span className="wj-posture" data-projected={preview?.breaks ? preview.interrupts ? 'interrupt' : 'break' : undefined}>
    {preview?.breaks && <svg viewBox="0 0 14 18" width="14" height="18" aria-hidden="true">
      <path fill="currentColor" d="M8 0 1 10h5L4 18l9-11H8l3-7Z" />
    </svg>}
    {text}
  </span>;
}

// Audio and singular discoveries accompany the same resolved frame as the
// meters. Ordinary jump text belongs to BattleFx; previews never sound.
function useClash(b: Battle) {
  const last = useRef(b);
  const [notice, setNotice] = useState<string>();
  useEffect(() => {
    const was = last.current;
    last.current = b;
    if (was === b || was.seed !== b.seed || document.hidden) return;
    const dealt = was.enemy.hp - b.enemy.hp;
    const taken = was.hp - b.hp;
    const blocked = b.stats.blocked - was.stats.blocked;
    let line: string | undefined;
    if (b.stats.breaks > was.stats.breaks) inkSynth.playPoiseBreak();
    else if (b.stats.tempered > was.stats.tempered) {
      line = '百炼破劫斩已成';
      inkSynth.playForge();
    } else if (b.powers.length > was.powers.length) {
      line = CARDS[b.powers[b.powers.length - 1]].name + ' · 心法生效';
      inkSynth.play({ kind: 'draw' });
    } else if (b.stats.parries > was.stats.parries) {
      line = '借力反击';
      inkSynth.playParry();
    } else if (b.stats.echoes > was.stats.echoes || (was.enemy.open && dealt > 0)) {
      if (b.stats.echoes > was.stats.echoes) line = '残影再攻';
      inkSynth.playCrit();
    } else if (taken > 0 || blocked > 0) inkSynth.playClash();
    else if (dealt > 0) inkSynth.playSwordSwing();
    else if (b.block > was.block) inkSynth.playParry();
    else if (b.turn !== was.turn || b.stats.plays > was.stats.plays) inkSynth.play({ kind: 'draw' });
    const found = b.stats.scattered > was.stats.scattered && b.relics.includes('twig')
      ? b.hand.find(c => c.uid >= was.nextUid && c.temporary && c.id !== 'flying') : undefined;
    if (found) line = '枯木生枝 · 悟得' + CARDS[found.id].name;
    if (line) setNotice(line);
  }, [b]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(undefined), 1150);
    return () => window.clearTimeout(timer);
  }, [notice]);
  return notice;
}

function Crossing({ battle }: { battle: Battle }) {
  const notice = useClash(battle);
  return <>
    <svg className="wj-moon" viewBox="0 0 120 120" fill="currentColor" aria-hidden="true">
      <path d="M60 4C12 8 -9 64 23 94C8 75 6 43 26 24Q41 10 60 4M80 7C117 22 130 78 90 106Q53 134 18 96C49 123 79 114 94 95Q130 46 80 7" />
      <path d="M18 25Q51 -9 87 14Q47 -3 18 25M72 19Q62 56 44 87Q51 58 72 19M58 78Q56 45 43 35Q44 55 58 78M50 80Q78 54 95 52Q79 73 50 80" />
    </svg>
    {notice && <span className="wj-insight" role="status" data-sword-insight>{notice}</span>}
  </>;
}

export function BattleField({ battle: b, inspect, preview, guard, carried }: {
  battle: Battle; inspect: Inspect; preview: CardProjection | null; guard: GuardProjection | null; carried?: string[];
}) {
  const e = b.enemy;
  const portrait = EXAMINER_PORTRAITS[e.rank - 1] ?? 'ferryman-guest';
  const next = preview?.immediate;
  const blockLost = next ? e.block - next.enemy.block : 0;
  const threat = e.intent.damage * (e.intent.kind === 'disrupt' ? 2 : 1);
  const shieldScale = Math.max(20, threat, b.block);
  return <div className="wj-field">
    <div className="wj-side" data-sword-side="player" data-sword-spot="player">
      <Seals battle={b} inspect={inspect} carried={carried} />
      <div className="wj-portrait" data-sd-fx="hero"><img src="/art/portraits/traveler.webp" alt="" draggable={false} /></div>
      <Nameplate name="我方" signs={ownSigns(b)} inspect={() => inspect('form')} />
      <Pool kind="player" now={b.hp} limit={b.maxHp} after={next?.hp} />
      <Pool kind="guard" now={b.block} limit={shieldScale} after={next?.block} />
      <span className="wj-coverage">
        {!guard ? '' : preview?.autoEnded ? '出招后自动收剑' :
          next?.hp === 0 ? '此招会耗尽气血' :
          next?.enemy.hp === 0 ? '这招可取胜' :
          guard.emberDamage ? '收剑时余烬灼伤 ' + guard.emberDamage :
          preview?.interrupts ? '出招后打断来袭' :
          guard.incoming && (preview || b.block) ? (preview ? '出招后挡 ' : '能挡 ') + guard.blocked + ' / ' + guard.incoming + ' 伤' :
          guard.endResult === 'won' ? '收剑时即可取胜' :
          guard.endInterrupts ? '收剑时打断来袭' : ''}
      </span>
    </div>
    <div className="wj-side" data-sword-side="enemy" data-sword-spot="enemy">
      <Intent battle={b} preview={preview} guard={guard} inspect={inspect} />
      <div className="wj-portrait" data-sd-fx="foe">
        <img data-facing={portrait === 'lu-qingsong' || portrait === 'yunxiu' ? 'mirror' : 'normal'}
          src={'/art/portraits/' + portrait + '.webp'} alt="" draggable={false} />
      </div>
      <Nameplate name={e.name} shield={e.block} after={next?.enemy.block} signs={blockLost ? [(blockLost > 0 ? '−' : '+') + Math.abs(blockLost)] : foeSigns(b)}
        inspect={() => inspect('intent')} />
      <Pool kind="enemy" now={e.hp} limit={e.maxHp} after={next?.enemy.hp} />
      <Pool kind="posture" now={e.poise} limit={e.maxPoise} after={next?.enemy.poise} />
      <Posture battle={b} preview={preview} />
    </div>
    <Crossing battle={b} />
  </div>;
}
