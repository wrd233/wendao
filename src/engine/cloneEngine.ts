import { getEffectiveCapsWithDao } from './realmCapEngine';
import { hasSetBonus } from './gearSetEngine';
import { hasConstellation } from './constellationEngine';
import { hasTalent, spiritResonance } from './talentEngine';
import {
  CLONE_JOBS, FRAGMENT_RELIC, FRAGMENTS_PER_RELIC, JOURNEY_EVENTS, JOURNEY_MAP, MAX_JOURNEY_NOTICES,
} from '../data/clones';
import type { AuthorityRequirement, AuctionEvent, JourneyReward } from '../data/clones';
import { destinyBonuses, sectResonance } from '../data/destinies';
import { HERB_MAP, towerHerbs } from '../data/herbs';
import type { GameState } from '../types/game';
import type { CloneJob, CloneReport, CloneState, JourneyDecision, JourneyNotice } from '../types/longLife';
import { effectiveDropRate, effectiveSweepWave } from './mathCurves';
import { lawRules, recordLawProof } from './lawEngine';
import { collectRelics, holdsTrueRelic } from './equipmentCollection';
import { legacyUnsealScale, scaleBonus } from './phantomEngine';
import { collectSpiritFire } from './alchemyEngine';

export function createCloneState(): CloneState {
  return { overflowTrips: 0, memoirs: 0, memoirExchanges: 0, urgentNotice: null, slots: Array.from({ length: 3 }, () => ({ job: 'idle', progressSec: 0, cycles: 0 })), trips: 0, notices: [], fragments: 0 };
}

export function emptyCloneReport(): CloneReport {
  return { towerRuns: 0, trips: 0, stones: 0, herbs: {}, fragments: 0, notices: [], suppressions: 0 };
}

export function cloneCapacity(state: Pick<GameState, 'realmIndex' | 'daoUpgrades'> &
  Parameters<typeof getEffectiveCapsWithDao>[0]): number {
  if (state.realmIndex < 5) return 0;
  if (state.realmIndex >= 6 || state.daoUpgrades.dao_clone_slot > 0) return 3;
  // A sect specialist may open the third existing post in 元婴. Never create a fourth slot.
  return state.grandTowerScale === 600 && getEffectiveCapsWithDao(state).sectSlotLift > 0 ? 3 : 2;
}

export function hasFurnaceClone(state: GameState): boolean {
  return state.clones.slots.slice(0, cloneCapacity(state)).some((slot) => slot.job === 'furnace');
}

export function cloneJobSpeed(state: GameState, job: CloneJob): number {
  const speed = (hasTalent(state, 'spirit_clones') ? 2 : 1) * spiritResonance(state) * (hasTalent(state, 'spirit_echo') ? 2 : 1) * (hasConstellation(state, 'gouchen') ? 1.65 : 1) * (hasTalent(state, 'spirit_apex') ? 1.5 : 1) *
    (hasSetBonus(state, 'shennian', 2) ? 1 + .5 * state.spirit / (state.spirit + 1200) : 1);
  if (job !== 'tower' && job !== 'travel') return job === 'furnace' ? speed : 1;
  const resonance = scaleBonus(sectResonance(state.daoUpgrades.dao_sect_resonance), legacyUnsealScale(state.realmIndex));
  return speed * resonance * (job === 'travel' ? (destinyBonuses(state)?.travelSpeed ?? 1) : 1);
}

export function assignClone(state: GameState, index: number, job: CloneJob): CloneState | null {
  if (!Number.isInteger(index) || index < 0 || index >= cloneCapacity(state) || !Object.hasOwn(CLONE_JOBS, job)) return null;
  const slot = state.clones.slots[index];
  if (slot.job === job || (job === 'furnace' && hasFurnaceClone(state))) return null;
  return {
    ...state.clones,
    slots: state.clones.slots.map((unit, i) => i === index ? { job, progressSec: 0, cycles: 0 } : unit),
  };
}

const tours = JOURNEY_EVENTS.filter((event) => event.kind === 'journey');
const auctions = JOURNEY_EVENTS.filter((event) => event.kind === 'auction');

export function journeyForTrip(serial: number) {
  const auctionsHeld = Math.floor(serial / 3);
  return serial % 3 === 0 ? auctions[(auctionsHeld - 1) % auctions.length] : tours[(serial - auctionsHeld - 1) % tours.length];
}

export function advanceClones(state: GameState, elapsedSec: number, dropMultiplier: number, random = Math.random, travelRate = 1) {
  const report = emptyCloneReport();
  const nextState: Partial<GameState> = {};
  const capacity = cloneCapacity(state);
  if (!capacity || !(elapsedSec > 0) || !Number.isFinite(elapsedSec)) return { report, nextState };

  const wave = state.imprintedSweepWave;
  const forage = towerHerbs(wave, !!state.ascensionCount);
  const addHerb = (id: string) => { report.herbs[id] = (report.herbs[id] ?? 0) + 1; };
  let tokens = 0;
  const seekTokens = hasTalent(state, 'spirit_echo');
  let changed = false;
  const slots = state.clones.slots.map((slot, index) => {
    const interval = CLONE_JOBS[slot.job].seconds;
    if (index >= capacity || !interval || (slot.job === 'tower' && wave <= 0)) return slot;
    changed = true;
    const elapsed = slot.progressSec + elapsedSec * cloneJobSpeed(state, slot.job) * (slot.job === 'travel' ? travelRate : 1);
    const completed = Math.floor((elapsed + 1e-7) / interval);
    if (seekTokens) tokens += Math.floor((slot.cycles + completed) / 6) - Math.floor(slot.cycles / 6);
    if (slot.job === 'travel') {
      report.trips += completed;
    } else {
      report.towerRuns += completed;
      const nextCycle = slot.cycles + completed;
      const effectiveWave = effectiveSweepWave(wave);
      const stonesPerRun = (10 + effectiveWave * 1.9) * effectiveDropRate(dropMultiplier);
      report.stones += Math.floor(nextCycle * stonesPerRun) - Math.floor(slot.cycles * stonesPerRun);
      if (wave >= 12) {
        const fragmentsPerRun = (1 + (effectiveWave - 12) / 30) / 10;
        report.fragments += Math.floor(nextCycle * fragmentsPerRun) - Math.floor(slot.cycles * fragmentsPerRun);
      }
      for (let i = Math.floor(slot.cycles / 4); i < Math.floor(nextCycle / 4) && forage.length; i++) {
        addHerb(forage[(i + index) % forage.length].id);
      }
    }
    return { ...slot, progressSec: Math.max(0, elapsed - completed * interval), cycles: slot.cycles + completed };
  });
  if (!changed) return { report, nextState };

  const notices = [...state.clones.notices];
  let { overflowTrips, urgentNotice } = state.clones;
  const beforeOverflow = overflowTrips;
  const giftEvery = lawRules(state).travelGiftEvery;
  for (let i = 1; i <= report.trips; i++) {
    const serial = state.clones.trips + i;
    report.stones += 65;
    addHerb(serial % 2 === 0 ? 'snowbell' : 'crimson_ginseng');
    if (giftEvery && serial % giftEvery === 0) {
      addHerb('ancient_star_lotus');
      Object.assign(nextState, recordLawProof(state, ['return_journey']));
    }
    if (state.ascensionCount && serial % 4 === 0) addHerb(serial % 8 === 4 ? 'immortal_peach' : 'chaos_tea');
    if (notices.length >= MAX_JOURNEY_NOTICES) {
      overflowTrips++;
      if (overflowTrips % 12 === 0) {
        const event = auctions[(Math.floor(overflowTrips / 12) - 1) % auctions.length];
        urgentNotice = { serial, eventId: event.id };
      }
      continue;
    }
    const event = journeyForTrip(serial);
    if (!state.rescueEvent && !nextState.rescueEvent && event.id === 'robber_pass' && state.bestTowerWave >= 20 && random() < .24) {
      nextState.rescueEvent = { source: 'clones', serial };
    }
    notices.push({ serial, eventId: event.id });
    report.notices.push(nextState.rescueEvent?.source === 'clones' && nextState.rescueEvent.serial === serial
      ? '断潮古渡求援' : event.name);
  }
  nextState.clones = { ...state.clones, slots, overflowTrips, urgentNotice,
    memoirs: state.clones.memoirs + Math.floor(overflowTrips / 3) - Math.floor(beforeOverflow / 3), trips: state.clones.trips + report.trips, notices, fragments: state.clones.fragments + report.fragments };
  if (tokens) nextState.immortalSeekTokens = state.immortalSeekTokens + tokens;
  if (report.stones) nextState.spiritStones = state.spiritStones + report.stones;
  if (Object.keys(report.herbs).length) {
    const herbs = { ...state.herbs };
    const codex = new Set(state.discoveredCodex);
    for (const [id, count] of Object.entries(report.herbs)) {
      herbs[id] = (herbs[id] ?? 0) + count;
      codex.add(HERB_MAP[id].codexId);
    }
    nextState.herbs = herbs;
    nextState.discoveredCodex = [...codex];
  }
  return { report, nextState };
}

export function spiritPressure(state: GameState): number {
  return Math.floor(state.realmIndex * 85 + Math.min(80, state.bestTowerWave) * 5 + Math.sqrt(state.spirit) * 8);
}

export function meetsAuthority(state: GameState, req: AuthorityRequirement): boolean {
  return state.realmIndex >= req.realm && state.spirit >= req.spirit && spiritPressure(state) >= req.pressure;
}

export function rivalBid(event: AuctionEvent, serial: number): number {
  return event.reserve + (1 + serial % 4) * event.increment;
}

function creditReward(state: GameState, reward: JourneyReward, cost: number, codexId: string) {
  const herbs = { ...state.herbs };
  const codex = new Set([...state.discoveredCodex, codexId]);
  for (const [id, count] of Object.entries(reward.herbs ?? {})) {
    herbs[id] = (herbs[id] ?? 0) + count;
    codex.add(HERB_MAP[id].codexId);
  }
  return {
    herbs, ...collectRelics({ ...state, discoveredCodex: [...codex] }, reward.relicId ? [reward.relicId] : []),
    spiritStones: state.spiritStones - cost + (reward.stones ?? 0),
    heartDemon: Math.max(0, state.heartDemon + (reward.heartDemon ?? 0)),
  };
}

export function resolveJourney(state: GameState, serial: JourneyNotice['serial'], decision: JourneyDecision): { nextState: Partial<GameState>; text: string } | null {
  if (!cloneCapacity(state)) return null;
  if (state.rescueEvent?.source === 'clones' && state.rescueEvent.serial === serial) return null;
  const notice = state.clones.notices.find((item) => item.serial === serial) ??
    (state.clones.urgentNotice?.serial === serial ? state.clones.urgentNotice : null);
  if (!notice) return null;
  const event = JOURNEY_MAP[notice.eventId];
  const clones = { ...state.clones, notices: state.clones.notices.filter((item) => item.serial !== serial),
    urgentNotice: state.clones.urgentNotice === notice ? null : state.clones.urgentNotice };
  if ('pass' in decision) return { nextState: { clones }, text: `辞去【${event.name}】。` };

  let reward: JourneyReward;
  let cost: number;
  let action: string;
  if (event.kind === 'journey') {
    const choice = 'choice' in decision ? event.choices.find((item) => item.id === decision.choice) : undefined;
    if (!choice || (choice.authority && !meetsAuthority(state, choice.authority))) return null;
    cost = choice.cost ?? 0;
    reward = choice.reward;
    action = choice.name;
  } else {
    if (event.reward.relicId && holdsTrueRelic(state, event.reward.relicId)) return null;
    if ('pressure' in decision) {
      if (!meetsAuthority(state, event.authority)) return null;
      cost = Math.ceil(event.reserve / 2);
      reward = { ...event.reward, heartDemon: 35 };
      action = '威压半价截拍（心魔 +35）';
    } else {
      if (!('bid' in decision) || !Number.isSafeInteger(decision.bid) || decision.bid < rivalBid(event, serial) + event.increment) return null;
      cost = decision.bid;
      reward = event.reward;
      action = '竞价得宝';
    }
  }
  if (state.spiritStones < cost) return null;
  const fire = event.id === 'moon_ferry' ? collectSpiritFire(state, 'moon') : {};
  return { nextState: { ...creditReward(state, reward, cost, event.codexId), clones, ...fire }, text: `【${event.name}】${action}。` };
}

export function canForgeFragmentRelic(state: GameState): boolean {
  return cloneCapacity(state) > 0 && state.clones.fragments >= FRAGMENTS_PER_RELIC && !holdsTrueRelic(state, FRAGMENT_RELIC);
}

export function forgeFragmentRelic(state: GameState) {
  if (!canForgeFragmentRelic(state)) return null;
  return {
    ...collectRelics(state, [FRAGMENT_RELIC]),
    clones: { ...state.clones, fragments: state.clones.fragments - FRAGMENTS_PER_RELIC },
  };
}

export function memoirExchangeCost(state: GameState) {
  return Math.ceil(4 + .55 * state.clones.memoirExchanges);
}

export function exchangeTravelMemoirs(state: GameState, reward: 'refresh' | 'herbs') {
  const cost = memoirExchangeCost(state);
  if (state.clones.memoirs < cost) return null;
  const clones = { ...state.clones, memoirs: state.clones.memoirs - cost, memoirExchanges: state.clones.memoirExchanges + 1 };
  if (reward === 'refresh') return { clones, bazaar: { ...state.bazaar, freeRerolls: state.bazaar.freeRerolls + 1 } };
  return { clones, herbs: { ...state.herbs, ancient_star_lotus: (state.herbs.ancient_star_lotus ?? 0) + 2 } };
}
