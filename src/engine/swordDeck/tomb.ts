import { CARDS } from '../../data/swordDeck/cards';
import { CAMP_CHOICES, ROUTES } from '../../data/swordDeck/routes';
import { RELICS } from '../../data/swordDeck/relics';
import { createBattle, stepBattle } from './battle';
import { bounded, collectDeck, freshCard, initialDeck, next, shuffle, swordAuthorities, warmCard } from './pack';
import type { BattleAction, BattleOptions, CampChoice, Card, CardDef, TombNode, TombRun } from './types';

function fork(run: TombRun, channel: number) {
  // The path, seed and channel distinguish deal, draft and relic streams.
  // Waiting on a camp dialogue or reopening a reward cannot reroll a draft.
  let seed = run.options.seed ^ Math.imul(channel, 0x9e3779b1);
  for (const n of run.path) seed = next(seed ^ (n + 2));
  return next(seed);
}

function withNote(run: TombRun, line: string) {
  return { ...run, log: [...run.log.slice(-13), line] };
}

export function createTomb(options: BattleOptions & { depth: 6 | 15 }): TombRun {
  const depth = options.depth;
  const floor = bounded(options.floor ?? 0, 0, depth);
  const maxHp = bounded(options.maxHp ?? 80, 80, 89);
  const route = depth === 6 ? ROUTES.shallow : ROUTES.deep;
  return {
    depth, options: { ...options, mode: 'tomb' }, floor,
    phase: floor === depth ? 'complete' : 'map', route: route.map(row => row.map(n => ({ ...n }))),
    path: Array.from({ length: floor }, () => -1),
    hp: bounded(options.hp ?? maxHp, 1, maxHp), maxHp, deck: initialDeck({ ...options, mode: 'tomb' }),
    relics: [...new Set(options.relics)].filter(id => Object.hasOwn(RELICS, id)),
    rewards: [], relicChoices: [], log: [], byCard: {}, seedTempered: 0, tempered: 0,
  };
}

export function tombChoices(run: TombRun): TombNode[] {
  if (run.phase !== 'map') return [];
  const from = run.path.at(-1) ?? -1;
  return run.route[run.floor].filter(n => from < 0 || Math.abs(n.lane - from) <= 1);
}

function unclaimed(run: TombRun, tier: '普通' | '精英' | '镇冢') {
  const { secondary, form, playerRank } = run.options;
  const canSwap = secondary && secondary !== form && swordAuthorities(playerRank).swap;
  return Object.keys(RELICS).filter(id => RELICS[id].tier === tier && !run.relics.includes(id)
    && (id !== 'rattle' || canSwap));
}

function findRelic(run: TombRun, tier: '普通' | '精英' = '普通', gift?: string): TombRun {
  const pool = unclaimed(run, gift ? RELICS[gift].tier : tier);
  if (!pool.length) return withNote(run, '此处旧物，你已得全。');
  const id = gift && pool.includes(gift) ? gift : pool[fork(run, 1) % pool.length];
  return withNote({ ...run, relics: [...run.relics, id] }, '拾得' + RELICS[id].name + '。');
}

function begin(run: TombRun): TombRun {
  const node = run.route[run.floor][run.path[run.floor]];
  const battle = createBattle({
    ...run.options, seed: fork(run, 2), mode: 'tomb', floor: run.floor,
    enemyRank: node.rank, boss: node.kind === 'boss', elite: node.kind === 'elite' || node.kind === 'boss',
    deck: run.deck, relics: run.relics, hp: run.hp, maxHp: run.maxHp,
  });
  battle.enemy.name = node.name;
  return { ...run, phase: 'battle', battle, campId: undefined, hp: battle.hp };
}

export function enterTomb(run: TombRun, lane: number): TombRun {
  const node = tombChoices(run).find(n => n.lane === lane);
  if (!node) return run;
  const moved = { ...run, path: [...run.path, lane], battle: undefined };
  if (node.kind === 'camp') return { ...moved, phase: 'camp', campId: node.story };
  return begin(node.kind === 'relic' ? findRelic(moved) : moved);
}

const candidates = Object.values(CARDS).filter(c => !c.seal && !c.signature
  && !['ember', 'tempered', 'flying'].includes(c.id));
const tiers: CardDef['tier'][] = ['凡', '灵', '秘'];

/** Choose rank, then a title, without replacement. A larger set of common
 * cards must not silently lower the odds of a secret. Empty tiers have zero
 * weight, including the first lesson's guaranteed offer of one native pact. */
function offers(run: TombRun, kind: TombNode['kind']) {
  const { form, secondary, playerRank } = run.options;
  const weights = kind === 'boss' ? [12, 43, 45] : kind === 'elite' ? [38, 42, 20] : [64, 30, 6];
  const chosen: string[] = [];
  let rng = fork(run, 3);
  const roll = (n: number) => Math.floor((rng = next(rng)) * n / 4294967296);
  function pick(origin: CardDef['form'], lesson = false) {
    const deck = candidates.filter(c => c.form === origin && !chosen.includes(c.id));
    const fresh = deck.filter(c => c.kind !== 'power' || !run.deck.some(x => x.id === c.id));
    const pacts = lesson ? fresh.filter(c => c.kind === 'power') : [];
    const pool = pacts.length ? pacts : fresh;
    const groups = tiers.map((tier, i) => ({ weight: weights[i], cards: pool.filter(c => c.tier === tier) }))
      .filter(group => group.cards.length);
    let cursor = roll(groups.reduce((n, g) => n + g.weight, 0));
    for (const group of groups) {
      if (cursor < group.weight) {
        chosen.push(group.cards[roll(group.cards.length)].id);
        return;
      }
      cursor -= group.weight;
    }
  }
  pick(form);
  pick(form, run.floor === 1 && CARDS[chosen[0]].kind !== 'power');
  pick(secondary && secondary !== form && swordAuthorities(playerRank).swap && run.floor % 3 !== 0 ? secondary : 'common');
  return chosen;
}

export function actTomb(run: TombRun, action: BattleAction): TombRun {
  if (run.phase !== 'battle' || !run.battle) return run;
  const battle = stepBattle(run.battle, action);
  if (run.battle === battle) return run;
  const played = action.type === 'play' ? run.battle.hand.find(c => c.uid === action.uid)?.id : undefined;
  const moved = {
    ...run, hp: battle.hp, battle,
    byCard: played ? { ...run.byCard, [played]: (run.byCard[played] ?? 0) + 1 } : run.byCard,
    seedTempered: run.seedTempered + battle.stats.seedTempered - run.battle.stats.seedTempered,
    tempered: run.tempered + battle.stats.tempered - run.battle.stats.tempered,
  };
  if (battle.result === 'playing') return moved;
  const deck = collectDeck(battle);
  if (battle.result === 'lost') return { ...moved, deck, phase: 'lost' };
  const floor = run.floor + 1;
  if (floor === run.depth) return { ...moved, deck, floor, phase: 'complete' };
  const node = run.route[run.floor][run.path[run.floor]];
  const carried = { ...moved, floor, deck };
  const rewarded = node.kind === 'elite' ? findRelic(carried, '精英') : carried;
  const relicChoices = node.kind === 'boss' ? shuffle(unclaimed(rewarded, '镇冢'), { rng: fork(rewarded, 4) }).slice(0, 2) : [];
  return { ...rewarded, phase: 'reward', rewards: offers(rewarded, node.kind), relicChoices };
}

function append(deck: Card[], id: string) {
  return [...deck, freshCard(id, 1 + Math.max(0, ...deck.map(c => c.uid)))];
}

export function rewardHeal(run: TombRun, index: number, relicIndex = -1) {
  if (run.relics.includes('cloak') || run.relicChoices[relicIndex] === 'cloak') return 0;
  return Math.min(run.maxHp - run.hp, index === -1 ? 8 : 4);
}

export function rewardTomb(run: TombRun, index: number, relicIndex = -1): TombRun {
  if (run.phase !== 'reward' || !Number.isInteger(index) || index < -1 || index >= run.rewards.length) return run;
  if (!Number.isInteger(relicIndex) || relicIndex < -1 || relicIndex >= run.relicChoices.length) return run;
  const chosen = run.relicChoices[relicIndex];
  const relics = chosen ? [...run.relics, chosen] : run.relics;
  const deck = index === -1 ? run.deck : append(run.deck, run.rewards[index]);
  const heal = rewardHeal(run, index, relicIndex);
  const name = (chosen ? '携' + RELICS[chosen].name + '，' : '')
    + (index === -1 ? '此关不取剑简' : '收入' + CARDS[run.rewards[index]].name);
  return withNote({
    ...run, deck, relics, hp: run.hp + heal, phase: 'map', battle: undefined, rewards: [], relicChoices: [],
  }, name + (heal ? `，回${heal}点气血。` : '。'));
}

/** Camp decisions precede the warden. No dialogue, item or route can stand
 * in for the six actual victories that the outside game's ticket expects. */
export function campTomb(run: TombRun, choice: CampChoice, uid?: number): TombRun {
  if (run.phase !== 'camp' || run.campId === undefined) return run;
  const kind = choice === 'trim' ? 'remove' : choice;
  const event = CAMP_CHOICES[run.campId]?.find(c => c.kind === kind);
  if (!event) return run;
  const selected = run.deck.find(c => c.uid === uid);
  let changed: TombRun;
  switch (kind) {
    case 'heal':
      changed = { ...run, hp: Math.min(run.maxHp, run.hp + 22) };
      break;
    case 'relic':
      changed = findRelic(run, '普通', event.gift);
      break;
    case 'learn':
      if (!event.gift || !candidates.some(c => c.id === event.gift)) return run;
      changed = { ...run, deck: append(run.deck, event.gift) };
      break;
    case 'ember':
      changed = { ...run, deck: append(run.deck, 'ember') };
      break;
    case 'remove':
      if (!selected || run.deck.length <= 5) return run;
      changed = { ...run, deck: run.deck.filter(c => c.uid !== uid) };
      break;
    case 'upgrade':
      if (!selected || selected.upgraded || selected.id === 'ember' || !swordAuthorities(run.options.playerRank).lock) return run;
      changed = { ...run, deck: run.deck.map(c => c.uid === uid ? { ...c, upgraded: true } : c) };
      break;
    case 'warm': {
      const scar = uid === undefined ? run.deck.find(c => c.id === 'ember') : selected;
      if (!scar || scar.id !== 'ember') return run;
      const first = run.deck.find(c => c.id === 'ember' || c.id === 'tempered');
      const short = swordAuthorities(run.options.playerRank).temper && scar.uid === first?.uid;
      const blade = warmCard(scar, short);
      const tempered = Number(blade.id === 'tempered');
      changed = {
        ...run, deck: run.deck.map(c => c.uid === scar.uid ? blade : c),
        tempered: run.tempered + tempered,
        seedTempered: run.seedTempered + (scar.seedEmber ? tempered : 0),
      };
      break;
    }
  }
  return begin(withNote(changed, event.after));
}
