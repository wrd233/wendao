// Runs are never stitched from independent winning fights: the public run
// reducer carries health, relics, the edited deck and the fork choices.
import { CARDS } from '../../data/swordDeck/cards';
import { CAMP_CHOICES } from '../../data/swordDeck/routes';
import {
  actTomb, campTomb, createTomb, enterTomb, rewardTomb, tombChoices,
  type BattleAction, type CombatFormId, type TombRun,
} from './index';
import { counter, fight, forms, nativeCore, total, type Counter, type Policy } from './audit';

type Depth = TombRun['depth'];
export type Path = 'valley' | 'ridge';

export function camp(run: TombRun) {
  if (run.campId === undefined) throw Error('营火失去来历');
  const choices = CAMP_CHOICES[run.campId].map(c => c.kind);
  const byHealth = run.hp * 5 < run.maxHp * 4;
  const preferred = ['relic', byHealth ? 'heal' : 'upgrade', 'remove', 'heal', 'upgrade', 'warm', 'ember'] as const;
  for (const kind of preferred) {
    if (!choices.includes(kind)) continue;
    const card = kind === 'upgrade' ? run.deck.find(c => c.id === 'sunder' && !c.upgraded) ?? run.deck.find(c => !c.upgraded)
      : kind === 'remove' ? run.deck.find(c => c.id === 'strike') ?? run.deck.find(c => c.id === 'guard')
        : kind === 'warm' ? run.deck.find(c => c.id === 'ember') : undefined;
    if ((kind === 'upgrade' || kind === 'remove' || kind === 'warm') && !card) continue;
    const next = campTomb(run, kind, card?.uid);
    if (next !== run) return next;
  }
  throw Error('营火所有选项皆失效');
}

function reward(run: TombRun) {
  // Draft up to 16 cards. Prefer efficient native cards to a dilute deck.
  const score = (id: string) => {
    const c = CARDS[id];
    return (c.damage + c.poise + c.block + 3 * (c.draw ?? 0)) / (1 + c.cost);
  };
  let index = -1;
  for (const [i, id] of run.rewards.entries()) {
    if (run.deck.length < 16 && score(id) >= 6 && (index === -1 || score(id) > score(run.rewards[index]))) index = i;
  }
  return rewardTomb(run, index);
}

export function pilgrimage(form: CombatFormId, seed: number, depth: Depth, policy: Policy, rows: Counter[],
  path: Path = 'valley', secondary?: CombatFormId, swap = false) {
  let run = createTomb({
    mode: 'tomb', depth, seed, form, secondary, playerRank: depth === 6 ? 4 : 5, enemyRank: 1, maxHp: 80,
    spirits: ['blood'], potions: ['heal', 'energy'], soul: true, lockId: 'sunder', upgradeId: nativeCore(form),
    proofGap: depth === 6 ? 0 : undefined,
  });
  for (let moves = 0; run.phase !== 'lost' && run.phase !== 'complete'; moves++) {
    if (moves > depth * 4) throw Error('行路未收束');
    const before = run;
    if (run.phase === 'map') {
      const price = { camp: -2, relic: -1, battle: 0, elite: 2, boss: 0 };
      const choices = tombChoices(run).slice().sort((a, b) =>
        price[a.kind] - price[b.kind] || a.rank - b.rank || a.lane - b.lane);
      // Valley seeks camps and lower ranks. Ridge actively chooses elites
      // and higher ranks. Both must respect the same public lane constraints.
      run = enterTomb(run, choices[path === 'valley' ? 0 : choices.length - 1].lane);
    } else if (run.phase === 'camp') run = camp(run);
    else if (run.phase === 'reward') run = reward(run);
    else {
      if (!run.battle) throw Error('无局可战');
      // Independent action transcript: the isolated reducer and the campaign
      // must agree on the terminal result, including losses and the final boss.
      const actions: BattleAction[] = [];
      const result = fight(run.battle, policy, rows[run.floor], actions, swap);
      for (const a of actions) run = actTomb(run, a);
      if ((result.result === 'lost') !== (run.phase === 'lost') ||
          run.floor !== before.floor + Number(result.result === 'won')) throw Error('单战与行路结果相悖');
    }
    if (run === before) throw Error('行动未推进：' + JSON.stringify({ form, seed, depth, policy, run }));
  }
  return run;
}

export function campaigns(seeds: number[], depth: Depth, policy: Policy, path: Path = 'valley') {
  return forms.map(form => {
    const rows = Array.from({ length: depth }, counter);
    let completed = 0;
    for (const seed of seeds) {
      const run = pilgrimage(form, seed, depth, policy, rows, path);
      if (run.phase === 'complete') completed++;
    }
    return { completed, rows, all: total(rows) };
  });
}
