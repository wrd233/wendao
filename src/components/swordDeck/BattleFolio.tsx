import { CARDS } from '../../data/swordDeck/cards';
import { plainText } from '../../data/swordDeck/plainText';
import { RELICS, SPIRITS } from '../../data/swordDeck/relics';
import { COMBAT_FORMS } from '../../engine/combat/combatForm';
import { handLimit, playLimit, swordAuthorities, type Battle, type BattleAction, type Card } from '../../engine/swordDeck';
import { projectGuard, projectCard } from '../../engine/swordDeck/projection';
import { InkSheet } from '../modals/InkSheet';
import { InkGlyph } from '../visuals/InkGlyph';
import { type CardChoice, faceValues } from './BattleHand';
import { KeywordText, KeywordTip } from './KeywordTip';
import { SwordChoice } from './useSwordPress';

export type Leaf = 'intent' | 'deck' | 'discard' | 'potions' | 'form' | 'inscriptions' | 'card';
const TITLE = {
  intent: '对手来势', deck: '牌库与手牌', discard: '弃牌与移出的牌',
  potions: '随身丹药', form: '出招要诀', inscriptions: '本战加持', card: '细读牌意',
};
const POTIONS: Record<string, [string, string]> = {
  heal: ['回春', '恢复 14 气血'], energy: ['聚气', '增加 1 剑气'], guard: ['固元', '增加 10 护盾'],
  draw: ['醒神', '再抽 2 张牌'], might: ['壮锋', '下一剑伤害多五成'],
};
const SWITCH_ART = {
  flying_sword: '召来一柄飞剑', heavy_melee: '蓄势，下一剑伤害多五成',
  thunder_cast: '加 2 层感电，再抽 1 张牌', venom_aura: '加 3 护盾，每层墨毒再加 1，共计至多 10',
  orbit_array: '加 4 护盾，随机让一张耗气的手牌少用 1 剑气',
};

export function intentForce({ intent: { kind, damage, block } }: Battle['enemy']) {
  if (kind === 'charge' && !damage) return '蓄力已断';
  if (!damage) return block ? '将举盾 ' + block + ' 护' : '暂不出招';
  const name = kind === 'charge' ? '蓄力重斩' : kind === 'disrupt' ? '穿盾' : '将劈斩';
  return name + ' ' + damage + ' 伤' + (block ? ' 加盾' + block : '');
}

function proofHint({ proof }: Battle) {
  if (!proof) return null;
  if (proof.phase === 1) return proof.hit ? '这一剑已算数，接着把对手气血压到一半。' : '对手气血过半前，须亲自出招击中一次。';
  const rest = proof.gap - proof.count;
  if (!proof.hit) return '还须亲手再击中一次' + (rest > 0 ? '，并破定或弹反 ' + rest + ' 次。' : '。');
  return rest > 0 ? '还需亲自破定或弹反 ' + rest + ' 次。' : '亲手打出最后一剑即可过关。';
}

function IntentLore({ battle: b }: { battle: Battle }) {
  const { enemy, elite, mode } = b;
  const { intent } = enemy;
  const guard = projectGuard(b);
  return <>
    <p className="wj-leaf-title">{enemy.name} · {intent.name}　{intentForce(enemy)}</p>
    {b.proof && <p>{proofHint(b)}</p>}
    <p><KeywordText text={intent.kind === 'charge' && !intent.damage ? '对手的蓄力已被打断，本合可以放心追击。' : intent.description} /></p>
    {intent.kind === 'disrupt' && <p>这次穿盾攻击，2 点护盾才能挡 1 伤。</p>}
    {!!guard.incoming && <p>现在收剑，护盾能挡 {guard.blocked} 伤，来袭会扣 {guard.damageTaken} 气血。
      {!!guard.missingShield && '还差 ' + guard.missingShield + ' 点护盾才能全挡。'}</p>}
    {!!guard.emberDamage && <p>手里的余烬还会灼伤你，扣 {guard.emberDamage} 气血。</p>}
    {guard.endInterrupts && <p>现在收剑，能在对手出招前打断其蓄力。</p>}
    <p>{enemy.open ? '本合趁破防追击。收剑后对手会恢复定力。' :
      '再削 ' + enemy.poise + ' 定力就能'}{!enemy.open && <><KeywordTip term="破定" />，打断蓄力，回 1 剑气并尝试抽 1 张牌。</>}</p>
    <p>平时剑伤按原本的七成半计算，破定后的追击按一倍半。普通攻击不会被打断，对手的护盾仍会抵伤。</p>
    <p>{elite ? '每过 3 合，对手伤害增加 2。' : '累计 3 合只守不攻，对手伤害就会增加 2。'}来势已包含加成。</p>
    {mode === 'exam' && !enemy.healed && <p>若收剑后对手还活着且气血不超过四分之一，他会服丹回血一次。</p>}
    {enemy.fortified && <p>对手刚刚恢复了定力，本合定力更高。</p>}
    <p>对手 · {COMBAT_FORMS[enemy.form].name}　护盾 {enemy.block}　剑压 {enemy.pressure}
      {swordAuthorities(enemy.rank).lamps && <>　<KeywordTip term="剑势"
        description="对手没被破定时，收剑后攒 1 点，防守攒 2 点。满 5 点后，下次攻击的基础伤害多五成。" /> {enemy.lamps} / 5</>}</p>
    {(!!enemy.shock || !!enemy.poison) && <p><KeywordText text={'感电 ' + enemy.shock + ' 层　墨毒 ' + enemy.poison + ' 层'} /></p>}
  </>;
}

// Describe each pile without exposing the hidden order of upcoming draws.
function pile(cards: Card[]) {
  const groups = new Map<string, number>();
  for (const card of cards) {
    const label = CARDS[card.id].name + (card.upgraded ? '·已淬炼' : '');
    groups.set(label, (groups.get(label) ?? 0) + 1);
  }
  if (!groups.size) return '无';
  return [...groups.keys()].sort().map(label =>
    <span className="wj-pile-card" key={label}>{label}{groups.get(label)! > 1 && ' ×' + groups.get(label)}</span>);
}

function InscriptionLore({ battle: b, carried }: { battle: Battle; carried?: string[] }) {
  return <>
    {b.powers.map(id => {
      const c = CARDS[id];
      return <p key={id}><b>{c.name}</b>　{c.seal ? c.seal + '套装' : '心法'} · <KeywordText text={c.description} /></p>;
    })}
    {b.relics.map(id => <p key={id}><b>{RELICS[id].name}</b>　{carried && !carried.includes(id) ? '只借这一战' : '古器'} · <KeywordText text={RELICS[id].description} /></p>)}
    {b.spirits.map(id => SPIRITS[id]).filter(Boolean).map(item =>
      <p key={item.id}><b>{item.name}</b>　兵魂 · <KeywordText text={item.description} /></p>)}
    <p>手里最多留 {handLimit(b)} 张牌。一合最多打出 {playLimit(b)} 张，本合已出 {b.plays} 张。</p>
  </>;
}

function DeckLore({ battle: b, discard }: { battle: Battle; discard: boolean }) {
  const draw: [string, Card[]][] = [['牌库', b.draw], ['手牌', b.hand]];
  const used: [string, Card[]][] = [['弃牌', b.discard], ['本战移出', b.exhaust]];
  const piles = discard ? used.concat(draw) : draw.concat(used);
  return <>
    <p>牌库空时，洗回弃牌。<KeywordTip term="散意" />牌本战移出。</p>
    {piles.map(([label, cards]) => <p key={label}><b>{label} · {cards.length}</b>　{pile(cards)}</p>)}
    {piles.flatMap(([, cards]) => cards).filter(c => CARDS[c.id].signature).map(c =>
      <p key={c.uid}><b>名器 · {CARDS[c.id].signature}</b>　{CARDS[c.id].name} · <KeywordText text={CARDS[c.id].description} /></p>)}
    {b.log.length > 0 && <div>
      <b>方才几招</b>
      <ol>{b.log.map((line, index) => <li key={index}>{plainText(line)}</li>)}</ol>
    </div>}
  </>;
}

function CardLore({ battle: b, choice: { art, card } }: { battle: Battle; choice: CardChoice }) {
  const projection = projectCard(b, card.uid);
  return <>
    <p className="wj-leaf-title">{art.name} · {art.tier}品　消耗 {art.cost} 剑气{card.upgraded && '　已淬炼'}</p>
    {faceValues(art).length > 0 && <p>牌面 · {faceValues(art).join('　')}</p>}
    <p><KeywordText text={art.description} /></p>
    {art.path && <p>招式 · <KeywordText text={art.path} /></p>}
    {art.signature && <p>出自名器「{art.signature}」。</p>}
    {art.kind === 'power' && <p><KeywordTip term="心法" /> · {b.powers.includes(art.id) ? '本战已生效，再出改为抽 1 张。' : '打出后持续整场。'}</p>}
    {art.kind === 'core' && <p>绝招 · 剑势满时省 1 剑气，还会追加一击。</p>}
    {art.retain && <p>本合未出时可以<KeywordTip term="留存" />。</p>}
    {projection ? <>
      <p>现在出招 · 对手扣 {projection.enemyHpLoss} 血、减 {projection.stanceLoss} 定力。你得到 {projection.shieldGain} 护盾。</p>
      <p>出招后还剩 {projection.immediate.energy} 剑气。
        {projection.breaks && <>此招会<KeywordTip term="破定" />{projection.interrupts ? '并打断蓄力。' : '，之后追击更痛。'}</>}
        {projection.autoEnded && '这张打完会自动收剑。'}</p>
    </> : <p>剑气不足，暂不能出招。</p>}
  </>;
}

function FormLore({ battle: b, advanced }: { battle: Battle; advanced: boolean }) {
  return <>
    <p className="wj-leaf-title">剑道 {b.playerRank} 阶 · {COMBAT_FORMS[b.form].name}</p>
    <p>牌顶是消耗的<KeywordTip term="剑气" />。轻点看效果，再点出招；上滑直接出招。收剑后轮到对手。</p>
    {b.mode === 'trial' && <p>{b.trial === 5 && b.turn === 1 ? '这一试先稳住气血，下一合取胜。' : '这一试须在本合收剑前取胜。'}</p>}
    {b.proof && <p>{proofHint(b)}</p>}
    <p>左下显示剩余剑气和本合基础值，回气或积蓄后可超过基础值。</p>
    <p>本合已出 {b.plays} 张，出满 {playLimit(b)} 张自动收剑。{playLimit(b) > 10 && '超过 10 张，自己受伤，对手加盾。'}</p>
    {b.playerRank >= 3 && <p>攻守相接、破定{advanced && b.secondary ? '或换兵器' : ''}会增加<KeywordTip term="剑势" />。攒满 5 点，下一张绝招省 1 剑气，还会追加一击。只守不攻会减 2 点。</p>}
    {advanced && b.secondary && <p>每合只可换兵器一次。换成{COMBAT_FORMS[b.secondary].name}：<KeywordText text={SWITCH_ART[b.secondary]} />。</p>}
    {advanced && b.soulReady && <p>器魂出击：原伤 7，削定 5，不算亲自命中。</p>}
    {advanced && b.domainReady && <p>补满剑势：回 1 剑气，再抽 1 张。本战只可用一次。</p>}
    {b.focused && <p>正在<KeywordTip term="蓄势" />，下一剑伤害多五成。</p>}
    {(!!b.parry || !!b.stars) && <p>当前<KeywordTip term="悬星" /> {b.stars} 颗，收剑时最多可借对手 {b.parry} 点力反击。仍需护盾挡剑。</p>}
    <p>孤勇 · 气血不超过三成时，每合第一剑多削 4 定力。</p>
  </>;
}

export function BattleFolio({ leaf, battle: b, choice, carried, legal, onClose, onAction, advanced }: {
  advanced: boolean; leaf: Leaf; battle: Battle; choice?: CardChoice; carried?: string[]; legal: BattleAction[]; onClose: () => void; onAction: (action: BattleAction) => void;
}) {
  return <InkSheet id="gear:sword-deck-lore" title={TITLE[leaf]} eyebrow={'问剑 · 第 ' + b.turn + ' 合'} onClose={onClose}>
    <div className="wj-folio">
      {leaf === 'intent' && <IntentLore battle={b} />}
      {leaf === 'card' && choice && <CardLore battle={b} choice={choice} />}
      {(leaf === 'deck' || leaf === 'discard') && <DeckLore battle={b} discard={leaf === 'discard'} />}
      {leaf === 'inscriptions' && <InscriptionLore battle={b} carried={carried} />}
      {leaf === 'potions' && <>
        <p>每瓶丹药只能用一次，用完本战不再补充。</p>
        {b.potions.map((name, slot) => {
          const [label, effect] = POTIONS[name] ?? ['空囊', ''];
          return <SwordChoice key={slot} type="button" className="ink-action" data-sword-action={'potion-' + slot}
            disabled={!legal.some(a => a.type === 'potion' && a.slot === slot)}
            onClick={() => onAction({ type: 'potion', slot })}>
            <InkGlyph kind="gourd" tone="jade" />{slot === 0 ? '一' : '二'} · {label}　{effect}
          </SwordChoice>;
        })}
      </>}
      {leaf === 'form' && <FormLore battle={b} advanced={advanced} />}
    </div>
  </InkSheet>;
}
