import { CARDS } from '../../data/swordDeck/cards';
import { CAMP_CHOICES, ROUTES } from '../../data/swordDeck/routes';
import { RELICS } from '../../data/swordDeck/relics';
import { createBattle, stepBattle } from './battle';
import { bounded, collectDeck, freshCard, initialDeck, next, shuffle, swordAuthorities, warmCard } from './pack';
import type { BattleAction, BattleOptions, CampChoice, Card, TombNode, TombRun } from './types';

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
    hp: bounded(options.hp ?? maxHp, 1, maxHp), maxHp, deck: initialDeck(options),
    relics: [...new Set(options.relics)].filter(id => Object.hasOwn(RELICS, id)),
    rewards: [], log: [],
  };
}

export function tombChoices(run: TombRun): TombNode[] {
  if (run.phase !== 'map') return [];
  const from = run.path.at(-1) ?? -1;
  return run.route[run.floor].filter(n => from < 0 || Math.abs(n.lane - from) <= 1);
}

function findRelic(run: TombRun): TombRun {
  const pool = Object.keys(RELICS).filter(id => !run.relics.includes(id));
  if (!pool.length) return withNote({ ...run, hp: Math.min(run.maxHp, run.hp + 8) }, '旧物既全，且回八点气血。');
  const id = pool[fork(run, 1) % pool.length];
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

function offers(run: TombRun) {
  const { form, secondary, playerRank } = run.options;
  const eligible = Object.values(CARDS).filter(c => !['ember', 'tempered', 'flying'].includes(c.id));
  const rng = { rng: fork(run, 3) };
  const own = shuffle(eligible.filter(c => c.form === form), rng);
  const other = secondary && swordAuthorities(playerRank).swap ? secondary : 'common';
  const choice = shuffle(eligible.filter(c => c.form === other && c.form !== form), rng);
  return [own[0].id, own[1].id, choice[0]?.id ?? own[2].id];
}

export function actTomb(run: TombRun, action: BattleAction): TombRun {
  if (run.phase !== 'battle' || !run.battle) return run;
  const battle = stepBattle(run.battle, action);
  if (run.battle === battle) return run;
  const moved = { ...run, hp: battle.hp, battle };
  if (battle.result === 'playing') return moved;
  const deck = collectDeck(battle);
  if (battle.result === 'lost') return { ...moved, deck, phase: 'lost' };
  const floor = run.floor + 1;
  if (floor === run.depth) return { ...moved, deck, floor, phase: 'complete' };
  const node = run.route[run.floor][run.path[run.floor]];
  const carried = { ...moved, floor, deck };
  const rewarded = node.kind === 'elite' || node.kind === 'boss' ? findRelic(carried) : carried;
  return { ...rewarded, phase: 'reward', rewards: offers(rewarded) };
}

function append(deck: Card[], id: string) {
  return [...deck, freshCard(id, 1 + Math.max(0, ...deck.map(c => c.uid)))];
}

export function rewardTomb(run: TombRun, index: number): TombRun {
  if (run.phase !== 'reward' || !Number.isInteger(index) || index < -1 || index >= run.rewards.length) return run;
  const deck = index === -1 ? run.deck : append(run.deck, run.rewards[index]);
  const heal = Math.min(run.maxHp - run.hp, index === -1 ? 8 : 4);
  const name = index === -1 ? '此关不取剑简' : '收入' + CARDS[run.rewards[index]].name;
  return withNote({
    ...run, deck, hp: run.hp + heal, phase: 'map', battle: undefined, rewards: [],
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
      changed = findRelic(run);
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
      changed = { ...run, deck: run.deck.map(c => c.uid === scar.uid ? warmCard(c, short) : c) };
      break;
    }
  }
  return begin(withNote(changed, event.after));
}
