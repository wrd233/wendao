import { towerHerbs } from '../data/herbs';
import { PILL_MAP } from '../data/pills';
import { SPECIAL_TOWER_FLOORS, specialTowerFloor } from '../data/roguelike';
import { isBattleActive } from '../engine/combat/battleActivity';
import { towerEssence } from '../engine/lawEngine';
import { computeDerivedStats } from '../engine/modifierEngine';
import { applyTowerClue, type TowerClue } from '../engine/exploration/pool';
import {
  autoHordeSetup, inkForms, inkMedicine, makeHordeSetup, openInkFloor, type InkCarry, type InkSetup, type InkResult, type TowerPlan,
} from '../engine/towerFusion';
import { runInkDuel } from '../engine/towerInk';
import { isTowerPlan, type TowerInk } from '../engine/towerInkState';
import { dispatchSuppression } from '../engine/towerSuppression';
import type { CombatLoot } from '../types/combat';
import type { GameState } from '../types/game';
import { makeLog } from '../utils/gameLog';
import { seededRandom } from '../utils/random';
import type { SaveStatus } from './saveSession';
import type { GameActions } from './useGameStore';

export interface TowerActions {
  setPlan: (plan: TowerPlan) => void;
  beginInk: (plan: TowerPlan, floor: number, entry?: 'chosen' | 'carry' | 'flow') => InkSetup | null;
  launchInk: (setup: InkSetup) => boolean;
  leaveInk: (setup: InkSetup) => void;
  settleInk: (setup: InkSetup, result: InkResult) => boolean;
  sprintInk: (plan: TowerPlan, floor: number) => boolean;
  setTrust: (floor: number, enabled: boolean) => boolean;
  setSuppression: (floor: number | null) => boolean;
  observeClue: (clue: TowerClue) => boolean;
}

type Session = GameState & GameActions & { saveEpoch: number; saveStatus: SaveStatus };
type Progress = (state: GameState, floor: number, loot: CombatLoot, manual: boolean) => Partial<GameState>;
type Boss = (state: GameState, floor: number, manual: boolean, doubleBreak: boolean) => Partial<GameState> | undefined;
type Issued = {
  epoch: number;
  setup: InkSetup;
  original: string;
  medicine: string;
  entry: 'chosen' | 'carry' | 'flow';
  dropRate: number;
  launched: boolean;
};

const planOf = ({ form, stance, auto }: TowerPlan): TowerPlan => ({ form, stance, auto });
const remember = (list: number[], floor: number) => list.includes(floor) ? list : [...list, floor];

// Moving through the fog is not consent to take another dose. Empty slots
// for this one encounter, both at preview and launch, without changing the kit.
const outfit = (state: GameState, entry: Issued['entry']): GameState =>
  entry === 'flow' ? { ...state, battlePillSlots: [null, null] } : state;

/** The same old orb model without a second roll when repainting the reward screen. */
function spoils(state: GameState, setup: InkSetup, dropRate: number): CombatLoot {
  const { floor, enemy } = setup;
  const special = specialTowerFloor(floor);
  const forage = towerHerbs(floor, state.ascensionCount > 0);
  const herbs: Record<string, number> = {};
  const draw = seededRandom(Math.imul(floor, 0x9e3779b1) ^ state.reincarnationCount);
  const count = enemy.boss ? 1 : 6;
  for (let i = 0; i < count; i++) {
    if (enemy.boss || draw() < Math.min(.75, .24 * dropRate)) {
      const herb = forage[Math.floor(draw() * forage.length)];
      if (herb) herbs[herb.id] = (herbs[herb.id] ?? 0) + 1;
    }
  }
  const coins = Math.floor((enemy.boss ? 35 + floor * 9 : 5 + floor * 1.8) * dropRate);
  const stones = count * (coins + (setup.gear?.stoneRain ? 2 + Math.floor(floor / 4) : 0));
  const essence = towerEssence(floor);
  if (!special) return { herbs, spiritStones: stones, daoEssence: essence, newCodexIds: [] };
  return {
    herbs, newCodexIds: [], specialFloor: special,
    spiritStones: Math.floor(stones * SPECIAL_TOWER_FLOORS[special].stonesMultiplier) + (special === 'treasure' ? floor * 18 : 0),
    daoEssence: (essence || (special === 'twin_kings' ? 1 : 0)) * SPECIAL_TOWER_FLOORS[special].essenceMultiplier,
  };
}

function encounter(tower: TowerInk, setup: InkSetup, result: InkResult, frontier: boolean): TowerInk {
  const { floor } = setup;
  // The saved fingerprint is read by the untouched offline simulator. A
  // live horde victory unlocks the floor, but cannot attest to that other fight.
  const proof = !setup.mechanisms && result.won && setup.auto && !setup.pills.length && !result.tape?.length;
  return {
    ...tower, seen: remember(tower.seen, floor),
    conquered: result.won ? remember(tower.conquered, floor) : tower.conquered,
    ...(frontier ? { requested: result.won ? null : floor, trusted: null } : {}),
    proofs: proof ? { ...tower.proofs, [floor]: setup.fingerprint } : tower.proofs,
  };
}

export function towerActions(get: () => Session, set: (patch: Partial<GameState>) => void,
  progress: Progress, boss: Boss): TowerActions {
  // The caller must return the exact issued object. A second tab, imported
  // save, departed battle or forged victory cannot close somebody else's duel.
  let issued: Issued | null = null;
  let relay: { from: InkSetup; epoch: number; carry: InkCarry } | null = null;
  const current = () => issued?.epoch === get().saveEpoch ? issued : null;
  const commit = (patch: Partial<GameState>) => {
    set(patch);
    get().saveNow();
    return true;
  };

  return {
    setPlan: (plan) => {
      if (!isTowerPlan(plan) || current()) return;
      relay = null;
      commit({ towerInk: { ...get().towerInk, ...planOf(plan) } });
    },

    beginInk: (plan, floor, entry = 'chosen') => {
      const session = get();
      if (session.saveStatus !== 'ready') return null;
      const state = outfit(session, entry);
      if (current() || isBattleActive() || !isTowerPlan(plan) || !openInkFloor(state, floor) ||
        state.tribulation || state.ascensionTrial || state.refiningTrial) return null;
      const handoff = relay;
      const matched = handoff && handoff.epoch === session.saveEpoch && handoff.from.floor + 1 === floor &&
        handoff.from.form === plan.form && handoff.from.stance === plan.stance;
      if (entry === 'flow' && !matched) return null;
      relay = null;
      const stats = computeDerivedStats(state);
      const setup = makeHordeSetup(state, plan, floor, stats, entry === 'flow' && matched ? handoff.carry : undefined);
      const { used, spent } = inkMedicine(state, floor);
      issued = { setup, epoch: session.saveEpoch, entry, dropRate: stats.dropRateMultiplier,
        original: JSON.stringify(setup), medicine: JSON.stringify([used, spent]), launched: false };
      return setup;
    },

    launchInk: (setup) => {
      const ticket = current();
      if (!ticket || ticket.setup !== setup || ticket.launched || ticket.original !== JSON.stringify(setup)) return false;
      const state = get();
      if (state.saveStatus !== 'ready') return false;
      const { pills, spent, used } = inkMedicine(outfit(state, ticket.entry), setup.floor);
      if (!openInkFloor(state, setup.floor) || ticket.medicine !== JSON.stringify([used, spent])) return false;
      ticket.launched = true;
      // A nudge on the stick takes over this journey, not future visits.
      const auto = ticket.entry === 'chosen' ? setup.auto : state.towerInk.auto;
      const towerInk = { ...state.towerInk, ...planOf(setup), auto, started: true, bouts: state.towerInk.bouts + 1 };
      commit({ towerInk, ...(spent.length ? {
        pills, logs: [makeLog('alchemy', '入塔服下' + spent.map((id) => PILL_MAP[id].name).join('、') + '。'), ...state.logs].slice(0, 40),
      } : {}) });
      if (get().saveStatus === 'ready') return true;
      // A competing tab or a full disk stopped the opening. Nothing fought yet.
      issued = null;
      set({ towerInk: state.towerInk, pills: state.pills, logs: state.logs });
      return false;
    },

    leaveInk: (setup) => {
      if (issued?.setup === setup) issued = null;
      if (relay?.from === setup) relay = null;
    },

    settleInk: (setup, result) => {
      const ticket = current();
      if (!ticket?.launched || ticket.setup !== setup) return false;
      let verified: InkResult;
      try {
        if (ticket.original !== JSON.stringify(setup)) return false;
        verified = runInkDuel(setup, result.tape);
        if (JSON.stringify(verified) !== JSON.stringify(result)) return false;
      } catch {
        return false;
      }
      const state = get();
      const { floor } = setup;
      const frontier = state.bestTowerWave + 1 === floor;
      const { won, manual } = verified;
      const towerInk = encounter(state.towerInk, setup, verified, frontier);
      issued = null;
      const king = won && setup.enemy.boss ? boss(state, floor, manual, verified.doubleBreak === true) : undefined;
      const clear = won && frontier ? progress({ ...state, ...king }, floor, spoils(state, setup, ticket.dropRate), manual) : {};
      // All threshold rewards and the frontier move together, before any save or evidence callbacks.
      set({ ...king, ...clear, towerInk, ...(won ? { towerStartWave: null } : {}), ...(manual && setup.intentStacks ? {
        bossBreakStacks: Math.max(0, state.bossBreakStacks - setup.intentStacks),
      } : {}) });
      if (verified.lastHit) {
        get().recordWeaponForm(inkForms[setup.form], verified.combo);
        for (const moment of verified.combatMoments ?? []) get().recordDaoCombat(moment);
        if (verified.poisonBurst) get().recordPoisonBurst();
        if (frontier && won) get().gainTechniqueMastery(6 + Math.min(10, Math.floor(floor / 5)));
      }
      for (const id of verified.lawWitnesses ?? []) get().attestLaw(id);
      get().saveNow();
      const { carryMomentum, carryCharge } = verified;
      // The successor can inherit only this freshly verified, safely stored encounter.
      const after = get();
      relay = won && !setup.enemy.boss && after.saveStatus === 'ready' && after.saveEpoch === ticket.epoch &&
        carryMomentum !== undefined && carryCharge !== undefined
        ? { from: setup, epoch: ticket.epoch, carry: { carryMomentum, carryCharge } }
        : null;
      return true;
    },

    sprintInk: (plan, floor) => {
      const state = get();
      if (current() || isBattleActive() || !isTowerPlan(plan) || !openInkFloor(state, floor) ||
        !state.towerInk.conquered.includes(floor)) return false;
      relay = null;
      const setup = autoHordeSetup(state, plan, floor);
      const result = runInkDuel(setup);
      if (!result.won) return false;
      const frontier = floor > state.bestTowerWave;
      const towerInk = encounter(state.towerInk, setup, result, frontier);
      const patch = frontier ? progress(state, floor, { spiritStones: 0, herbs: {}, newCodexIds: [] }, false) : {};
      return commit({ ...patch, towerInk });
    },

    setTrust: (floor, enabled) => {
      const state = get();
      const tower = state.towerInk;
      if (current() || floor !== state.bestTowerWave + 1 || !openInkFloor(state, floor) ||
          !tower.seen.includes(floor) || tower.requested !== floor || enabled === (tower.trusted === floor)) return false;
      return commit({ towerInk: { ...tower, trusted: enabled ? floor : null },
        ...(enabled ? { towerAuto: { ...state.towerAuto, enabled: true } } : {}) });
    },

    setSuppression: (floor) => {
      const towerInk = dispatchSuppression(get(), floor);
      return towerInk ? commit({ towerInk }) : false;
    },

    // Persist before publishing. A stale tab cannot show a flower it didn't take.
    observeClue: (clue) => get().chronicleAction(s => applyTowerClue(s, clue)),
  };
}
