import { createBattle } from './battle';
import { freshCard } from './pack';
import type { Battle } from './types';

interface PuzzleStart {
  rank: number; hp: number; energy: number; target: number; poise: number;
  hand: string[]; draw: string[];
}

// These are positions, not solutions. Combat has no knowledge of which card
// should be played: every outcome follows from the same cost and posture rules.
const starts: PuzzleStart[] = [
  { rank: 1, hp: 20, energy: 2, target: 35, poise: 11,
    hand: ['guard', 'sunder', 'strike', 'finish'], draw: ['guard'] },
  { rank: 3, hp: 16, energy: 3, target: 24, poise: 18,
    hand: ['finish', 'guard', 'strike', 'guard'], draw: ['guard'] },
  { rank: 6, hp: 14, energy: 1, target: 21, poise: 10,
    hand: ['guard', 'strike', 'ember'], draw: ['guard'] },
  { rank: 5, hp: 21, energy: 3, target: 54, poise: 21,
    hand: ['finish', 'guard', 'cleave', 'strike'], draw: ['guard'] },
  { rank: 3, hp: 26, energy: 1, target: 35, poise: 15,
    hand: ['ford', 'guard'], draw: ['sunder', 'finish', 'strike', 'guard', 'guard'] },
];

/** First-turn allowance, not a cap on refunds. */
export const trialEnergy = (id: number) => starts[id - 1]?.energy;

export function createTrial(id: number): Battle {
  if (!Number.isInteger(id) || id < 1 || id > starts.length) throw new RangeError('此处只设五试。');
  const p = starts[id - 1];
  const b = createBattle({
    seed: 4200 + id, form: 'flying_sword', playerRank: p.rank, mode: 'exam', enemyRank: 1,
    hp: p.hp, secondary: id === 4 ? 'heavy_melee' : undefined,
  });
  b.mode = 'trial';
  b.trial = id;
  b.elite = false;
  b.energy = p.energy;
  b.lamps = id === 2 ? 4 : 0;
  b.hand = p.hand.map((card, i) => freshCard(card, i + 1));
  b.draw = p.draw.map((card, i) => freshCard(card, i + 1 + p.hand.length));
  b.nextUid = b.hand.length + b.draw.length + 1;
  const ember = b.hand.find(c => c.id === 'ember');
  if (ember) {
    ember.warmth = 1;
    b.warmedUid = ember.uid;
  }
  b.enemy.hp = b.enemy.maxHp = p.target;
  b.enemy.poise = b.enemy.basePoise = b.enemy.maxPoise = p.poise;
  b.enemy.name = '隔溪剑影';
  b.enemy.intent = id === 5
    ? { kind: 'attack', name: '摘叶', damage: 33, block: 0, description: '先守住这合，再取对岸一叶。' }
    : { kind: 'charge', name: '一叶将过', damage: 40, block: 0, description: '只在这一合，竹叶尚未漂远。' };
  return b;
}
