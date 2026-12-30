// Test-only experiments. This driver never edits a battle or looks ahead in the draw pile.
import { CARDS } from '../../data/swordDeck/cards';
import { RELICS } from '../../data/swordDeck/relics';
import { decide, nativeCore, type Policy } from './audit';
import { camp } from './auditTomb';
import {
  actTomb, cardInfo, createBattle, createTomb, enterTomb, handLimit, legalActions, playLimit,
  rewardTomb, starterDeck, stepBattle, tombChoices,
  type Battle, type BattleAction, type BattleOptions, type CardDef, type CombatFormId, type TombRun,
} from './index';

type Build = {
  title: string;
  form: CombatFormId;
  power: string;
  picks: [string, string];
  relics: [string, string];
};

// Each rack is an untrimmed starter with three distinct draft picks. No free
// signature, opening seal, upgraded slip or pre-existing buff in the paired test.
export const builds: Build[] = [
  { title: '散意飞剑', form: 'flying_sword', power: 'windPact', picks: ['current', 'backwash'], relics: ['twig', 'pearl'] },
  { title: '破定连环', form: 'flying_sword', power: 'snowPact', picks: ['needle', 'chase'], relics: ['twins', 'sheath'] },
  { title: '蓄势一刀', form: 'heavy_melee', power: 'peakPact', picks: ['abyss', 'oath'], relics: ['cistern', 'inkstone'] },
  { title: '铁壁反震', form: 'heavy_melee', power: 'ironPact', picks: ['pass', 'toll'], relics: ['cloak', 'river'] },
  { title: '九霄感电', form: 'thunder_cast', power: 'cloudPact', picks: ['spark', 'stormfront'], relics: ['kite', 'inversion'] },
  { title: '劫烬自炼', form: 'thunder_cast', power: 'emberPact', picks: ['kindling', 'wildfire'], relics: ['wedge', 'flint'] },
  { title: '蛊毒蔓延', form: 'venom_aura', power: 'poisonPact', picks: ['thorn', 'swarm'], relics: ['jar', 'bell'] },
  { title: '蜕壳血祭', form: 'venom_aura', power: 'shellPact', picks: ['ritual', 'dew'], relics: ['bone', 'salve'] },
  { title: '悬枢留牌', form: 'orbit_array', power: 'moonPact', picks: ['frost', 'zenith'], relics: ['stillCloud', 'silk'] },
  { title: '照影反制', form: 'orbit_array', power: 'lakePact', picks: ['moonlake', 'pole'], relics: ['mirror', 'candle'] },
];

type Arm = 'both' | 'power' | 'relic' | 'neither';
export function loadout(build: Build, seed: number, enemyRank: number, arm: Arm): BattleOptions {
  const { form, picks, power, relics } = build;
  const deck = starterDeck(form);
  // Keep the same number of slots in all four arms, so the shuffle is matched.
  const candidate = arm === 'both' || arm === 'power' ? power : 'ford';
  for (const id of [...picks, candidate]) deck.push({ id, uid: deck.length + 1, warmth: 0, upgraded: false });
  return {
    mode: 'tomb', boss: true, playerRank: 6, hp: 60, maxHp: 80, enemyRank, seed, form, deck,
    potions: ['heal', 'energy'], soul: true, lockId: 'sunder',
    relics: arm === 'both' || arm === 'relic' ? relics.slice() : [],
  };
}

// The same policy (including supports) in all four arms. Read only the
// telegraphed intent, live hand and active effects; never try a future draw.
function preference(b: Battle, c: CardDef) {
  const imminent = b.enemy.intent.damage > b.block;
  const charge = b.enemy.intent.kind === 'charge' && imminent;
  if (c.kind === 'power') {
    if (b.powers.includes(c.id)) return -Infinity;
    return charge || b.hp <= b.enemy.intent.damage - b.block ? 6 : 20;
  }
  if (c.id === 'ember') return b.powers.includes('emberPact') ? 32 : b.flintReady ? 12 : 1;
  if (c.effect === 'shock' && b.enemy.shock >= 3) return 12;
  if (c.effect === 'riposte' && imminent) return b.enemy.open ? 4 : 10;
  if (c.effect === 'blood') return b.hp >= 8 ? 12 : -Infinity;
  if (b.powers.includes('ironPact') && c.block > 0 && !b.enemy.open) return 6;
  if (c.id === 'toll') return b.block > 0 ? 6 : -4;
  if (c.effect === 'focus' && b.energy >= 2 && !b.focused) return 7;
  if (c.effect === 'allIn' && !b.focused && b.hand.some(h => h.id === 'oath')) return -6;
  if (c.effect === 'orbit' && b.stars === 0 && imminent && b.hand.some(h => h.id === 'reflect')) return 6;
  if (c.effect === 'reflect' && imminent && b.stars) return 8;
  if (c.id === 'volley' && b.powers.includes('windPact')) return 6;
  if (c.id === 'swarm' && b.enemy.poison > 2) return 8;
  if ((c.draw || c.effect === 'wind') && b.hand.length >= handLimit(b)) return -1;
  return 0;
}

type Tactic = Policy | 'wall' | 'noEdge';
// A stricter counterfactual. Only shields, pacts and the healing potion;
// the second arm additionally allows attacks powered by existing block.
function bulwark(b: Battle, counter: boolean): BattleAction {
  let best = -1;
  let result: BattleAction = { type: 'end' };
  for (const a of legalActions(b)) {
    if (a.type === 'potion' && b.hp < 40 && b.potions[a.slot] === 'heal') return a;
    if (a.type !== 'play') continue;
    const slip = b.hand.find(c => c.uid === a.uid);
    if (!slip) throw Error('护身简已不在手中');
    const c = cardInfo(b, slip);
    let score = -1;
    if (c.kind === 'power') score = 100;
    if (c.kind === 'guard') score = c.cost < b.energy ? c.block / Math.max(1, c.cost) : 1;
    if (counter && c.effect === 'bulwark' && b.block > 0) score = b.enemy.open || b.energy === c.cost ? 200 : 7;
    if (score > best) { best = score; result = a; }
  }
  return result;
}

function action(b: Battle, policy: Tactic): BattleAction {
  if (policy === 'wall' || policy === 'noEdge') return bulwark(b, policy === 'wall');
  if (policy !== 'guard') return decide(b, policy, preference);
  // Truly passive: a "guard" tag alone is insufficient (e.g. 云鼓 inflicts shock).
  const id = b.hand.find(c => c.id === 'guard' || c.id === 'ford')?.uid;
  return legalActions(b).find(a => a.type === 'play' && a.uid === id) ?? { type: 'end' };
}

function sample() {
  return {
    fights: 0, wins: 0, turns: 0, peakTurn: 0, peakPlay: 0, breaks: 0, interrupts: 0, plays: 0,
    powers: 0, winsWithPower: 0, markers: 0, gained: 0, lost: 0,
  };
}
type Sample = ReturnType<typeof sample>;

// Distinguishing actions, not labels on the deck. Count each fight at most once.
function marker(power: string, b: Battle, next: Battle, a: BattleAction): boolean {
  const slip = a.type === 'play' && b.hand.find(c => c.uid === a.uid);
  switch (power) {
    case 'windPact': return next.stats.scattered > b.stats.scattered && next.block >= b.block + 2;
    case 'snowPact': return !!slip && b.enemy.open && cardInfo(b, slip).cost === 0 && next.enemy.hp < b.enemy.hp;
    case 'peakPact': return b.focused && b.enemy.hp - next.enemy.hp >= 20;
    case 'ironPact': return !!slip && CARDS[slip.id].kind === 'guard' && b.enemy.poise > next.enemy.poise;
    case 'cloudPact': return !!slip && CARDS[slip.id].effect === 'shock' && b.enemy.shock >= 3 && next.enemy.shock < b.enemy.shock;
    case 'emberPact': return !!slip && slip.id === 'tempered';
    case 'poisonPact': return next.enemy.poison >= 9 && next.enemy.poison > b.enemy.poison;
    case 'shellPact': return next.bloodEdge > b.bloodEdge && next.hp < b.hp;
    case 'moonPact': return next.turn > b.turn && next.hand.some(card => !!card.held);
    case 'lakePact': return next.stats.parries > b.stats.parries;
    default: throw Error('未知心法：' + power);
  }
}

function bout(start: Battle, build: Build, policy: Tactic, stats: Sample, transcript?: BattleAction[]) {
  let b = start;
  let inTurn = 0;
  let observed = false;
  for (let step = 0; b.result === 'playing'; step++) {
    const a = action(b, policy);
    transcript?.push(a);
    if (a.type === 'play') inTurn++;
    const next = stepBattle(b, a);
    if (next === b || step >= 1_000 || next.turn > 60 || next.hand.length > handLimit(next) ||
        inTurn > playLimit(b) || next.energy < 0 || next.hp < 0 || next.enemy.hp < 0) {
      throw Error('越限或停滞：' + JSON.stringify({ policy, start, step, b, a, next }));
    }
    observed ||= b.powers.includes(build.power) && marker(build.power, b, next, a);
    stats.peakPlay = Math.max(stats.peakPlay, inTurn);
    if (next.turn !== b.turn) inTurn = 0;
    b = next;
  }
  const won = b.result === 'won';
  const powered = b.powers.includes(build.power);
  stats.fights++;
  stats.wins += Number(won);
  stats.powers += Number(powered);
  stats.winsWithPower += Number(powered && won);
  stats.markers += Number(observed);
  stats.peakTurn = Math.max(stats.peakTurn, b.turn);
  stats.turns += b.turn;
  stats.breaks += b.stats.breaks;
  stats.interrupts += b.stats.interrupts;
  stats.plays += b.stats.plays;
  return won;
}

function paired(build: Build, seeds: number[]) {
  const rows = {
    read: sample(), first: sample(), rush: sample(), guard: sample(), power: sample(), relic: sample(), neither: sample(),
  };
  for (const rank of [5, 6, 7]) {
    for (const seed of seeds) {
      const start = createBattle(loadout(build, seed, rank, 'both'));
      const won = bout(start, build, 'read', rows.read);
      for (const policy of ['first', 'rush', 'guard'] as const) bout(start, build, policy, rows[policy]);
      for (const arm of ['power', 'relic', 'neither'] as const) {
        const other = bout(createBattle(loadout(build, seed, rank, arm)), build, 'read', rows[arm]);
        rows[arm].gained += Number(won && !other);
        rows[arm].lost += Number(!won && other);
      }
    }
  }
  return rows;
}

// A separate, unforced 15-room route checks actual acquisition. No deck,
// relics or power supplied. Only select cards offered by the current room.
function draft(run: TombRun, build: Build) {
  const wants = [build.power, ...build.picks];
  const id = wants.find(w => run.rewards.includes(w) && !run.deck.some(c => c.id === w));
  const choice = run.relicChoices.findIndex(r => build.relics.includes(r));
  return rewardTomb(run, id ? run.rewards.indexOf(id) : -1, choice);
}

function journeys(build: Build, seeds: number[]) {
  const battles = sample();
  let cleared = 0, offered = 0, obtained = 0, active = 0, activeCleared = 0;
  for (const seed of seeds) {
    let run = createTomb({
      mode: 'tomb', depth: 15, form: build.form, seed, playerRank: 6, enemyRank: 1,
      spirits: ['blood'], potions: ['heal', 'energy'], soul: true, lockId: 'sunder', upgradeId: nativeCore(build.form),
    });
    const prior = battles.powers;
    const priorPlays = battles.plays;
    let seen = false;
    for (let moves = 0; run.phase !== 'lost' && run.phase !== 'complete'; moves++) {
      const from = run;
      if (run.phase === 'map') {
        const risk = { camp: -2, relic: -1, battle: 0, elite: 1, boss: 0 };
        const [node] = tombChoices(run).slice().sort((a, b) => risk[a.kind] - risk[b.kind] || a.rank - b.rank || a.lane - b.lane);
        run = enterTomb(run, node.lane);
      } else if (run.phase === 'camp') run = camp(run);
      else if (run.phase === 'reward') {
        seen ||= run.rewards.includes(build.power);
        run = draft(run, build);
      } else {
        if (!run.battle) throw Error('失去战局');
        const trace: BattleAction[] = [];
        const won = bout(run.battle, build, 'read', battles, trace);
        for (const a of trace) run = actTomb(run, a);
        if (run.floor !== from.floor + Number(won) || (run.phase === 'lost') === won) throw Error('同一战重放失配');
      }
      if (run === from || moves >= 60) throw Error('行路未能收束：' + JSON.stringify({ seed, build, from }));
    }
    const carried = Object.values(run.byCard).reduce((count, n) => count + n, 0);
    if (carried !== battles.plays - priorPlays) throw Error('全程用简数与实战不符：' + seed);
    if (run.relics.includes('rattle')) throw Error('无副兵形却拾到易兵古器：' + seed);
    const won = run.phase === 'complete';
    const activated = battles.powers > prior;
    cleared += Number(won);
    offered += Number(seen);
    obtained += Number(run.deck.some(c => c.id === build.power));
    active += Number(activated);
    activeCleared += Number(activated && won);
  }
  return { battles, cleared, offered, obtained, active, activeCleared };
}

export function measureBuilds(seeds: number[]) {
  return builds.map(build => ({ title: build.title, ...paired(build, seeds), route: journeys(build, seeds) }));
}

// A late-game guard build with two more eligible native draft picks. Both
// arms use the same 16-card rack. No soul, attack potion or secondary form.
export function shieldTrial(seeds: number[]) {
  const build = builds.find(b => b.power === 'ironPact');
  if (!build) throw Error('缺少铁壁');
  return [5, 6, 7].map(rank => {
    const wall = sample(), noEdge = sample();
    for (const seed of seeds) {
      const options = loadout(build, seed, rank, 'both');
      if (!options.deck) throw Error('缺少初始剑匣');
      for (const id of ['mountainPress', 'rockPact']) {
        options.deck.push({ id, uid: options.deck.length + 1, upgraded: false, warmth: 0 });
      }
      const start = createBattle({ ...options, soul: false, potions: ['heal'] });
      bout(start, build, 'noEdge', noEdge);
      bout(start, build, 'wall', wall);
    }
    return { rank, wall, noEdge };
  });
}

// One relic at a time on the same rank-seven boss. Leaving the swap-only
// relic in a single-form suit gives a null control as well as a hook test.
export function singleRelics(seeds: number[]) {
  const rows = Object.keys(RELICS).map(id => ({ id, ...sample() }));
  const control = sample();
  for (const build of builds) {
    for (const seed of seeds) {
      const source = loadout(build, seed, 7, 'power');
      const plain = bout(createBattle(source), build, 'read', control);
      for (const r of rows) {
        const won = bout(createBattle({ ...source, relics: [r.id] }), build, 'read', r);
        r.gained += Number(won && !plain);
        r.lost += Number(!won && plain);
      }
    }
  }
  return { control, rows };
}
