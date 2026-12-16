import { CARDS } from '../../data/swordDeck/cards';
import { RELICS, SPIRITS } from '../../data/swordDeck/relics';
import { COMBAT_FORMS } from '../../engine/combat/combatForm';
import type { Battle, BattleAction, Card } from '../../engine/swordDeck';
import { InkSheet } from '../modals/InkSheet';
import { InkGlyph } from '../visuals/InkGlyph';

export type Leaf = 'intent' | 'deck' | 'potions' | 'form';
export const INTENT_NAMES = { attack: '出剑', defend: '回守', charge: '蓄力', disrupt: '破阵' };
const TITLE = { intent: '看清来剑', deck: '剑匣与行招', potions: '丹药囊', form: '问剑心法' };
const POTIONS: Record<string, [string, string]> = {
  heal: ['回春', '回气血十四'], energy: ['聚气', '添一剑气'], guard: ['固元', '添十点护身'],
  draw: ['醒神', '再抽两枚剑简'], might: ['壮锋', '下一剑伤多五成'],
};

const SWITCH_ART = {
  flying_sword: '唤一柄飞剑', heavy_melee: '蓄势，下一剑伤多五成',
  thunder_cast: '添两重感电，再抽一简', venom_aura: '护三点，每重墨毒再加一点，至多十点',
  orbit_array: '护四点，掌中任一耗气的剑简少用一气',
};

export function intentForce({ intent }: Battle['enemy']) {
  if (intent.kind === 'charge' && !intent.damage) return '伤 0';
  return [intent.damage && '伤 ' + intent.damage, intent.block && '护 ' + intent.block].filter(Boolean).join(' · ') || '收势';
}

function IntentLore({ battle: { enemy, block, elite, mode } }: { battle: Battle }) {
  const { intent } = enemy;
  const guard = intent.kind === 'disrupt' ? Math.floor(block / 2) : block;
  const stopped = enemy.open && intent.kind === 'charge' && !intent.damage;
  return <>
    <p className="wj-leaf-title">{enemy.name}　{INTENT_NAMES[intent.kind]} · {intent.name}　{intentForce(enemy)}</p>
    <p>{stopped ? '剑尖已偏，这一击被截下了。' : intent.description} 此剑由护身挡去 {Math.min(guard, intent.damage)}，余 {Math.max(0, intent.damage - guard)}。</p>
    <p>{enemy.open ? '空门只留这一合，趁此下重手。' :
      '削尽 ' + enemy.poise + ' 点定力，空门便开。破定可断蓄力，这一合返一气、抽一简。'}</p>
    <p>平日剑伤只入七成半，空门可入一倍半。牌上的伤已随剑势变化；对手若有护身，还要先破护身。</p>
    <p>{elite ? '每过三合，对手的剑压再重两分。' : '你每有三合只守不攻，对手的剑压便重两分。'}来剑已算入剑压。</p>
    {mode === 'exam' && !enemy.healed && <p>若收剑后对手气血不足或恰剩四分之一，他会服丹一次。</p>}
    {enemy.fortified && <p>对手已固本，定力暂增。</p>}
    <p>对手 · {COMBAT_FORMS[enemy.form].name}　护身 {enemy.block}　剑势 {enemy.lamps}　剑压 {enemy.pressure}</p>
  </>;
}

function pile(cards: Card[]) {
  // Index the draw pile by the printed slips, never by the hidden draw order.
  const groups = new Map<string, number>();
  for (const card of cards) {
    const label = CARDS[card.id].name + (card.upgraded ? '·炼' : '');
    groups.set(label, (groups.get(label) ?? 0) + 1);
  }
  return [...groups.keys()].sort().map(label => label + ' ×' + groups.get(label)).join('　') || '无';
}

function DeckLore({ battle: b }: { battle: Battle }) {
  const piles: [string, Card[]][] = [['剑匣', b.draw], ['掌中', b.hand], ['尘剑', b.discard], ['散意', b.exhaust]];
  return <>
    <p>剑匣空时，尘剑洗回匣中。散意的剑简本战不再归手。</p>
    {piles.map(([label, cards]) => <p key={label}><b>{label} · {cards.length}</b>　{pile(cards)}</p>)}
    {[...b.spirits.map(id => SPIRITS[id]), ...b.relics.map(id => RELICS[id])].filter(Boolean).map(item =>
      <p key={item.id}><b>{item.name}</b>　{item.description}</p>)}
    {b.log.length > 0 && <div>
      <b>方才几招</b>
      <ol>{b.log.map((line, index) => <li key={index}>{line}</li>)}</ol>
    </div>}
  </>;
}

export function BattleFolio({ leaf, battle: b, legal, onClose, onAction }: {
  leaf: Leaf; battle: Battle; legal: BattleAction[]; onClose: () => void; onAction: (action: BattleAction) => void;
}) {
  return <InkSheet id="gear:sword-deck-lore" title={TITLE[leaf]} eyebrow={'问剑 · 第 ' + b.turn + ' 合'} onClose={onClose}>
    <div className="wj-folio">
      {leaf === 'intent' && <IntentLore battle={b} />}
      {leaf === 'deck' && <DeckLore battle={b} />}
      {leaf === 'potions' && <>
        <p>丹药每格仅可服一次，此战用尽便空。</p>
        {b.potions.map((name, slot) => {
          const [label, effect] = POTIONS[name] ?? ['空囊', ''];
          return <button key={slot} type="button" className="ink-action" data-sword-action={'potion-' + slot}
            disabled={!legal.some(a => a.type === 'potion' && a.slot === slot)}
            onClick={() => onAction({ type: 'potion', slot })}>
            <InkGlyph kind="gourd" tone="jade" />{slot === 0 ? '一' : '二'} · {label}　{effect}
          </button>;
        })}
      </>}
      {leaf === 'form' && <>
        <p className="wj-leaf-title">剑道 {b.playerRank} 阶 · {COMBAT_FORMS[b.form].name}</p>
        <p>简首的数字是剑气。轻点看简，再点出招；向上划亦可直出。收剑后，对手便按来势出招。</p>
        <p>这一合已出 {b.plays} 简。十简之后真气燥热，对手趁势反击。{b.enemy.rank >= 6 ? '此人会在十二简时封剑。' : '出至十四简，自当收剑。'}</p>
        {b.playerRank >= 3 && <p>攻守相接、破定或易兵，皆可点灯。五灯通明，下一张绝招省一气，残影再斩。只守不攻，灯会暗下去。</p>}
        {b.secondary && <p>每合只可易兵一次，点一灯。换{COMBAT_FORMS[b.secondary].name}：{SWITCH_ART[b.secondary]}。</p>}
        {b.soulReady && <p>器魂可助一剑，原伤七，削定五，不算亲手命中。</p>}
        {b.domainReady && <p>万兵归宗：五灯齐明，回一气，再抽一简。此战仅此一次。</p>}
        <p>气血不逾三成，孤勇残灯亮起。每合首剑多削四点定力。</p>
        <p>照影须借悬星方能弹反。至多借三星，一星可借四分来力，仍须护身挡剑。</p>
        <p>对手护身、蓄力或破阵，皆看台上来剑。点它可细读这一招。</p>
      </>}
    </div>
  </InkSheet>;
}
