import { gateLoot, towerHerbDropUnlocked, convertBlockedLootToStones } from '../engine/resourceDisclosure';
import { grandIdleStonesPerMin } from '../data/grandTower';
import { grandStageHpBudget, toGrandStageRef, type GrandLootBox } from '../data/grandTowerContract';
import {
  type DemonEncounter,
} from '../engine/heartDemonEngine';
import { grandTowerWorldLimit, settleGrandTowerClearPatch } from '../engine/towerAutoEngine';
import { DAO_PRACTICE_XP_EVENTS, grantDaoPracticeExpPatch } from '../engine/daoMasteryEngine';
import { recoverOldDomainPatch } from '../engine/prestigeEngine';
import { planOldDomainSpeedSkip } from '../engine/towerInk/artifactCombat';
import { cashOutChainPatch, rollChainEncounter } from '../engine/towerInk/chainPush';
import { markDailyBeatPatch } from '../engine/worldBossMetaEngine';
import { towerWeaponOffer } from '../engine/curatedPickEngine';
import { rememberAcceptedTower28 } from './hunt27/accepted28';
import { JSON_stringify, Math_floor, Math_imul, Math_max, Math_min, Object_fromEntries, Object_keys } from '../data/natalCraft/builtinRules';
import { K_ascensionCount, K_ascensionTrial, K_battlePillSlots, K_bestTowerWave, K_bossBreakStacks, K_carryCharge, K_carryMomentum, K_conquered, K_daoEssence, K_dropRateMultiplier, K_enemy, K_eventKey, K_filter, K_fingerprint, K_floor, K_includes, K_intentStacks, K_items, K_lastHit, K_length, K_manual, K_mechanisms, K_ownedRelics, K_participants, K_phantomRelicIds, K_poisonBurst, K_refiningTrial, K_reincarnationCount, K_relicLifetime, K_requested, K_saveEpoch, K_saveStatus, K_setup, K_slice, K_source, K_sourceId, K_species, K_spiritStones, K_stance, K_start, K_starterReplicaIds, K_startsWith, K_towerAuto, K_towerInk, K_towerStartWave, K_tribulation, V_alchemy, V_ready } from '../data/natalCraft/compactKeys';
import { FUSION_PROOFS, mainTechniqueCombos, witnessedDaoClue } from '../engine/daoLadderEngine';
import { gearCombosUnlocked, starFusionUnlocked } from '../engine/progressionUnlocks';
import { recordMeridianUse } from '../engine/meridianEngine';
import { recordLawProof } from '../engine/lawEngine';
import { COMBAT_FORMS } from '../engine/combat/combatForm';
import { grantCombatTechniqueMastery } from '../engine/gearDepthEngine';
import { TECHNIQUE_MAP } from '../data/relicsAndTechniques';
import { towerHerbs } from '../data/herbs';
import { PILL_MAP } from '../data/pills';
import { SPECIAL_TOWER_FLOORS, specialTowerFloor } from '../data/roguelike';
import { isBattleActive } from '../engine/combat/battleActivity';
import { validLifetime23 } from '../engine/natalCraft/lifetime/validate';
import { noteAward23, readLifetime } from '../engine/natalCraft/lifetime/core';
import { recordBattleUse, recordBattlePractice } from '../engine/natalCraft/lifetime/battle';
import { readGrowthBattle } from '../engine/natalCraft/growth/battle';
import { eligibleRecoveries27, readRecovery27, recoverBattle27 } from '../engine/battleRewards/recovery27';
import { towerEssence } from '../engine/lawEngine';
import { computeDerivedStats } from '../engine/modifierEngine';
import { readStarGuardians, towerGuardianMilestoneRewards } from '../engine/starGuardians/engine';
import { applyTowerClue, type TowerClue } from '../engine/exploration/pool';
import {
  autoHordeSetup, autoSetup, inkForms, inkMedicine, makeHordeSetup, openInkFloor, type InkCarry, type InkSetup, type InkResult, type TowerPlan,
} from '../engine/towerFusion';
import { runInkDuel, type Intercept26 } from '../engine/towerInk';
import { readLiveRelics } from '../engine/towerInk/lifetime';
import { isTowerPlan, type TowerInk } from '../engine/towerInkState';
import { dispatchSuppression } from '../engine/towerSuppression';
import type { CombatLoot } from '../types/combat';
import type { GameState } from '../types/game';
import { makeLog } from '../utils/gameLog';
import { seededRandom } from '../utils/random';
import type { SaveStatus } from './saveSession';
import type { GameActions } from './useGameStore';

export interface GrandChainStart {
  setup: InkSetup;
  encounter: DemonEncounter;
  idleStart: number;
}

export interface GrandChainStageOutcome {
  stage: number;
  won: boolean;
  newlyCleared: boolean;
  stonesGained: number;
  idleBefore: number;
  idleAfter: number;
  demonGaugeAfter: number;
  unlockedPoolStones: number;
  lockedPoolStones: number;
  newBoxes: GrandLootBox[];
  nextSetup?: InkSetup;
  nextEncounter?: DemonEncounter;
  domainCleared: boolean;
  skippedStages?: number[];
  highestStage?: number;
}

export interface TowerActions {
  setPlan: (plan: TowerPlan) => void;
  beginInk: (plan: TowerPlan, floor: number, entry?: 'chosen' | 'carry' | 'flow') => InkSetup | null;
  launchInk: (setup: InkSetup) => boolean;
  leaveInk: (setup: InkSetup) => void;
  settleInk: (setup: InkSetup, result: InkResult, practicedGear?: string) => boolean;
  beginGrandChain: (plan: TowerPlan, startStage: number) => GrandChainStart | null;
  commitGrandChainStage: (
    stage: number,
    won: boolean,
    meta: { intrusionKilled?: boolean; treasureSlain?: boolean; manual?: boolean; plan: TowerPlan; clearSec?: number },
  ) => GrandChainStageOutcome | null;
  finishGrandChain: (reason: 'voluntary' | 'domain_clear' | 'defeat') => { poolPayout: number } | null;
  sprintInk: (plan: TowerPlan, floor: number) => boolean;
  setTrust: (floor: number, enabled: boolean) => boolean;
  setSuppression: (floor: number | null) => boolean;
  observeClue: (clue: TowerClue) => boolean;
}

type Session = GameState & GameActions & { saveEpoch: number; saveStatus: SaveStatus };
type Witnesses = Pick<GameActions, 'recordDaoCombat'|'attestLaw'|'recordWeaponForm'|'recordPoisonBurst'|'gainTechniqueMastery'>;
type Progress = (state: GameState, floor: number, loot: CombatLoot, manual: boolean) => Partial<GameState>;
type Boss = (state: GameState, floor: number, manual: boolean, doubleBreak: boolean) => Partial<GameState> | undefined;
type Fields28=typeof import('./hunt27/fieldAdmission28');
let fields28:Fields28|undefined;
/** Only an explicit track requests this code; scrolling through ordinary battle receipts creates no download. */
export async function loadFieldRules28(){return fields28??=await import('./hunt27/fieldAdmission28');}
type Issued = {
  trail?:ReturnType<Fields28['issueTrail28']>;
  epoch: number;
  setup: InkSetup;
  original: string;
  medicine: string;
  entry: 'chosen' | 'carry' | 'flow';
  dropRate: number;
  launched: boolean;
  start: GameState;
  participants: string[];
  missing: string[];
};

// Only the actual current Store instance is reserved. A newly imported epoch does not inherit a fight.
let ticketOwner:(()=>Session)|null=null, ticketEpoch=-1;
export const hasIssuedTower23=(s:{saveEpoch:number})=>ticketOwner?.()===s&&s[K_saveEpoch]===ticketEpoch;
function participants(s:GameState) {
  return readGrowthBattle(s[K_relicLifetime]?s:{...s,[K_relicLifetime]:readLifetime(s)}).carriers.map(o=>o.id)
}

function witnessedPrize(before:GameState,patch:Partial<GameState>|undefined,floor:number,batch:string){
  if(!patch?.[K_ownedRelics])return patch
  const ids=patch[K_ownedRelics][K_filter](id=>!before[K_ownedRelics][K_includes](id)||
    before[K_phantomRelicIds][K_includes](id)&&!(patch[K_phantomRelicIds]??before[K_phantomRelicIds])[K_includes](id)||
    before[K_starterReplicaIds][K_includes](id)&&!(patch[K_starterReplicaIds]??before[K_starterReplicaIds])[K_includes](id))
  if(!ids[K_length])return patch
  const origin={[K_source]:'tower' as const,[K_sourceId]:String(floor),
    [K_eventKey]:[before[K_reincarnationCount],before[K_ascensionCount],before[K_towerInk].bouts,floor,batch].join('/')}
  const witnessed=noteAward23(before,patch,ids,origin)[K_relicLifetime]
  if(!witnessed)return patch
  if(!patch[K_relicLifetime])return {...patch,[K_relicLifetime]:witnessed}
  // A may already have supplied a real event key inside its gain. Never replace it, nor resurrect an old copy.
  const items=patch[K_relicLifetime][K_items].map(o=>{
    const actual=witnessed[K_items].find(x=>x.id===o.id&&x[K_species]===o[K_species]&&x[K_source][K_startsWith]('tower:'))
    return actual&&o[K_source]==='unknown'?{...o,[K_source]:actual[K_source]}:o
  })
  return {...patch,[K_relicLifetime]:{...patch[K_relicLifetime],[K_items]: items}}
}

const planOf = ({ form, [K_stance]: stance, auto, attachedDao }: TowerPlan): TowerPlan => ({
  form, [K_stance]: stance, auto, ...(attachedDao !== undefined ? { attachedDao } : {}),
});
const remember = (list: number[], floor: number) => list[K_includes](floor) ? list : [...list, floor];

// Moving through the fog is not consent to take another dose. Empty slots
// for this one encounter, both at preview and launch, without changing the kit.
const outfit = (state: GameState, entry: Issued['entry']): GameState =>
  entry === 'flow' ? { ...state, [K_battlePillSlots]: [null, null] } : state;

/** The same old orb model without a second roll when repainting the reward screen. */
function spoils(state: GameState, setup: InkSetup, dropRate: number): CombatLoot {
  const { [K_floor]: floor, [K_enemy]: enemy } = setup;
  const special = specialTowerFloor(floor);
  const forage = towerHerbs(floor, state[K_ascensionCount] > 0);
  const herbs: Record<string, number> = {};
  const unlocked = towerHerbDropUnlocked(state, floor);
  let converted = 0;
  const draw = seededRandom(Math_imul(floor, 0x9e3779b1) ^ state[K_reincarnationCount]);
  const count = enemy.boss ? 1 : 6;
  for (let i = 0; i < count; i++) {
    if (enemy.boss || draw() < Math_min(.75, .24 * dropRate)) {
      const herb = forage[Math_floor(draw() * forage[K_length])];
      if (herb && !unlocked) converted += convertBlockedLootToStones('herb', 1, floor);
      else if (herb) herbs[herb.id] = (herbs[herb.id] ?? 0) + 1;
    }
  }
  const coins = Math_floor((enemy.boss ? 35 + floor * 9 : 5 + floor * 1.8) * dropRate);
  const stones = count * (coins + (setup.gear?.stoneRain ? 2 + Math_floor(floor / 4) : 0));
  const essence = towerEssence(floor);
  if (!special) return { herbs, [K_spiritStones]: stones + converted, [K_daoEssence]: essence, newCodexIds: [] };
  return {
    herbs, newCodexIds: [], specialFloor: special,
    [K_spiritStones]: converted + Math_floor(stones * SPECIAL_TOWER_FLOORS[special].stonesMultiplier) + (special === 'treasure' ? floor * 18 : 0),
    [K_daoEssence]: (essence || (special === 'twin_kings' ? 1 : 0)) * SPECIAL_TOWER_FLOORS[special].essenceMultiplier,
  };
}

function encounter(state: GameState, setup: InkSetup, result: InkResult, frontier: boolean): TowerInk {
  const tower=state[K_towerInk]
  const { [K_floor]: floor } = setup;
  // The saved fingerprint is read by the untouched offline simulator. A
  // live horde victory unlocks the floor, but cannot attest to that other fight.
  const proof = result.won && setup.auto && !setup.pills[K_length] && !result.tape?.[K_length] &&
    (!setup[K_mechanisms] || setup.living && setup[K_fingerprint]===autoSetup(state,setup,floor)[K_fingerprint]);
  return {
    ...tower, seen: remember(tower.seen, floor),
    [K_conquered]: result.won ? remember(tower[K_conquered], floor) : tower[K_conquered],
    ...(frontier ? { [K_requested]: result.won ? null : floor, trusted: null } : {}),
    proofs: proof ? { ...tower.proofs, [floor]: setup[K_fingerprint] } : tower.proofs,
  };
}

// The same witness rules serve immediate world actions and an isolated tower settlement draft.
// Only the caller decides when to publish or persist the composed patch.
export function combatWitnesses27(get: () => GameState, set: (patch: Partial<GameState>) => void, persistWorld: () => void):
  Witnesses {
  const persistPatch = (patch: Partial<GameState>) => { set(patch); persistWorld(); };
  return {
    recordDaoCombat: (moment) => {
      const state = get();
      const e = state.daoEvidence;
      const activity = moment === 'break' ? witnessedDaoClue(state, 'meridian_innate', 'combat') : {};
      let proof: Partial<Pick<GameState, 'daoEvidence'>> = moment === 'guard' ? recordMeridianUse(state, 'body')
        : moment === 'ultimate' || moment === 'thunder' ? recordMeridianUse(state, 'thunder')
          : moment === 'sword' ? recordMeridianUse(state, 'sword') : {};
      const next = { ...e, ...proof.daoEvidence };
      const star = moment === 'star' && !e.constellationTriggered && state.activeConstellations.length > 0;
      const fusion = moment in FUSION_PROOFS && !e.fusionTriggered && starFusionUnlocked(state) &&
        FUSION_PROOFS[moment as keyof typeof FUSION_PROOFS].some((id) => state.unlockedTalents.includes(id));
      if (star || fusion) proof = { daoEvidence: { ...next, ...(star ? { constellationTriggered: true } : {}), ...(fusion ? { fusionTriggered: true } : {}) } };
      if (!proof.daoEvidence && !activity.daoClues && !activity.daoPity) return;
      persistPatch({ ...proof, ...activity });
    },

    attestLaw: (id) => {
      const patch = recordLawProof(get(), [id]);
      if (!patch.daoEvidence) return;
      persistPatch(patch);
    },

    recordWeaponForm: (form, combo = false) => {
      const state = get();
      const e = state.daoEvidence;
      const forms = e.weaponForms ?? [];
      const main = state.mainTechniqueId;
      const matchingForm = main && TECHNIQUE_MAP[main].archetype === COMBAT_FORMS[form].archetype;
      const link = combo && matchingForm && gearCombosUnlocked(state) ? mainTechniqueCombos(state)[0] : undefined;
      const key = link ? link.id + ':' + main : null;
      const combos = e.combatCombos ?? [];
      const started = !!key && !combos.includes(key);
      if (forms.includes(form) && !started) return undefined;
      set({ daoEvidence: { ...e, weaponForms: [...new Set([...forms, form])],
        combatCombos: key && started ? [...combos, key] : combos } });
      persistWorld();
      return started ? link?.name : undefined;
    },

    recordPoisonBurst: () => {
      const { daoEvidence } = get();
      if ((daoEvidence.poisonBursts ?? 0) < 20) set({ daoEvidence: { ...daoEvidence, poisonBursts: (daoEvidence.poisonBursts ?? 0) + 1 } });
    },

    gainTechniqueMastery: (baseAmount) => {
      const state = get();
      const patch = grantCombatTechniqueMastery(state, baseAmount);
      if (!(patch || state.mainTechniqueId)) return;
      const e = state.daoEvidence;
      const main = state.mainTechniqueId;
      set({ ...patch, ...(main && state.equippedTechniques.includes(main) ? {
        daoEvidence: { ...e, combatMastery: { ...e.combatMastery, [main]: Math.min(1680, (e.combatMastery?.[main] ?? 0) + Math.round(baseAmount * 2)) } },
      } : {}) });
    },

  };
}

export function towerActions(get: () => Session, set: (patch: Partial<GameState>) => void,
  progress: Progress, boss: Boss, persist?: (patch: Partial<GameState>) => boolean): TowerActions {
  // The caller must return the exact issued object. A second tab, imported
  // save, departed battle or forged victory cannot close somebody else's duel.
  let issued: Issued | null = null;
  let relay: { from: InkSetup; epoch: number; carry: InkCarry } | null = null;
  let grandChain: { epoch: number; encounter: DemonEncounter; startStage: number } | null = null;
  const current = () => issued?.epoch === get()[K_saveEpoch] ? issued : null;

  function buildGrandStageSetup(state: GameState, plan: TowerPlan, stage: number, consumePills: boolean) {
    const view = consumePills ? state : { ...state, [K_battlePillSlots]: [null, null] as [string | null, string | null] };
    const stats = computeDerivedStats(view);
    const raw = makeHordeSetup(view, { ...plan, ecology: true }, stage, stats);
    const ref = toGrandStageRef(stage);
    const playerDps = Math.max(1, raw.player.attack * raw.player.speed * (1 + raw.player.crit * (raw.player.critDamage - 1)));
    const targetSec = grandStageHpBudget(ref.slot);
    const predictedZ = Math.min(2.4, Math.max(0.15, raw.enemy.hp / (playerDps * targetSec)));
    const seed = Math_imul(stage, 0x6d2b79f5) ^ Math_imul(state[K_reincarnationCount] + 1, 0x9e3779b1);
    const encounter = rollChainEncounter(state, stage, predictedZ, seed >>> 0);
    const setup: InkSetup = encounter.intrusion
      ? { ...raw, demonIntrusion: { kind: encounter.intrusion, seed: encounter.seed } }
      : raw;
    return { setup, encounter, stats };
  }
  const commit = (patch: Partial<GameState>) => {
    const prior=get();if(prior[K_saveStatus]!==V_ready)return false
    if(persist&&typeof window!=='undefined')return persist(patch);
    set(patch);
    if(get()[K_saveEpoch]!==prior[K_saveEpoch])return false
    get().saveNow();
    if(get()[K_saveEpoch]!==prior[K_saveEpoch])return false
    if(get()[K_saveStatus]===V_ready)return true
    set(Object_fromEntries(Object_keys(patch).map(k=>[k,prior[k as keyof GameState]])))
    return false;
  };

  return {
    setPlan: (plan) => {
      if (!isTowerPlan(plan) || current()) return;
      relay = null;
      commit({ [K_towerInk]: { ...get()[K_towerInk], ...planOf(plan) } });
    },

    beginInk: (plan, floor, entry = 'chosen') => {
      const session = get();
      if (session[K_saveStatus] !== V_ready) return null;
      const state = outfit(session, entry);
      if (current() || isBattleActive() || !isTowerPlan(plan) || !openInkFloor(state, floor) ||
        state[K_tribulation] || state[K_ascensionTrial] || state[K_refiningTrial]) return null;
      const handoff = relay;
      const matched = handoff && handoff.epoch === session[K_saveEpoch] && handoff.from[K_floor] + 1 === floor &&
        handoff.from.form === plan.form && handoff.from[K_stance] === plan[K_stance];
      if (entry === 'flow' && !matched) return null;
      relay = null;
      const stats = computeDerivedStats(state);
      const setup = makeHordeSetup(state, plan, floor, stats, entry === 'flow' && matched ? handoff.carry : undefined);
      const { used, spent } = inkMedicine(state, floor);
      ticketOwner=get;ticketEpoch=session[K_saveEpoch];
      const marketDropBoost = setup.daoAttach?.dao === 'market_tycoon' && setup.daoAttach.stage >= 3 ? 1.5 : 1;
      issued = { trail:entry==='chosen'?fields28?.issueTrail28(session,floor):undefined, [K_setup]: setup,[K_start]:state,[K_participants]:participants(state), epoch: session[K_saveEpoch], entry, dropRate: stats[K_dropRateMultiplier] * marketDropBoost,
        missing:eligibleRecoveries27(state,floor), original: JSON_stringify(setup), medicine: JSON_stringify([used, spent]), launched: false };
      return setup;
    },

    launchInk: (setup) => {
      const ticket = current();
      if (!ticket || ticket[K_setup] !== setup || ticket.launched || ticket.original !== JSON_stringify(setup)) return false;
      const state = get();
      if (state[K_saveStatus] !== V_ready) return false;
      const { pills, spent, used } = inkMedicine(outfit(state, ticket.entry), setup[K_floor]);
      if (!openInkFloor(state, setup[K_floor]) || ticket.medicine !== JSON_stringify([used, spent])) return false;
      const fresh=outfit(state,ticket.entry)
      if(JSON_stringify(participants(fresh))!==JSON_stringify(ticket[K_participants]) ||
        (state[K_relicLifetime]||ticket[K_start][K_relicLifetime]) &&
        makeHordeSetup(fresh,setup,setup[K_floor],undefined,
          setup[K_carryMomentum]!==undefined&&setup[K_carryCharge]!==undefined?
          {[K_carryMomentum]:setup[K_carryMomentum],[K_carryCharge]:setup[K_carryCharge]}:undefined)[K_fingerprint]!==setup[K_fingerprint])return false
      ticket.missing=ticket.missing.filter(id=>readRecovery27(fresh,setup[K_floor],id).status==='recoverable');
      ticket[K_start]=fresh
      ticket.launched = true;
      // A nudge on the stick takes over this journey, not future visits.
      const auto = ticket.entry === 'chosen' ? setup.auto : state[K_towerInk].auto;
      const towerInk = { ...state[K_towerInk], ...planOf(setup), auto, started: true, bouts: state[K_towerInk].bouts + 1 };
      const opened=commit({ [K_towerInk]: towerInk, ...(spent[K_length] ? {
        pills, logs: [makeLog(V_alchemy, '入塔服下' + spent.map((id) => PILL_MAP[id].name).join('、') + '。'), ...state.logs][K_slice](0, 40),
      } : {}) });
      if (opened && current() === ticket) return true;
      // Publishing may have synchronously opened a DIFFERENT fight in another archive.
      if (issued === ticket) {issued = null;ticketOwner=null;}
      return false;
    },

    leaveInk: (setup) => {
      if (issued?.[K_setup] === setup) {issued=null;ticketOwner=null}
      if (relay?.from === setup) relay = null;
    },

    beginGrandChain: (plan, startStage) => {
      const state = get();
      if (state[K_saveStatus] !== V_ready || state.grandTowerScale !== 600) return null;
      if (current() || !isTowerPlan(plan) || !openInkFloor(state, startStage) ||
        startStage > grandTowerWorldLimit(state) ||
        state[K_tribulation] || state[K_ascensionTrial] || state[K_refiningTrial]) return null;
      const { setup, encounter } = buildGrandStageSetup(state, plan, startStage, true);
      const { pills, spent } = inkMedicine(state, startStage);
      const towerInk = { ...state[K_towerInk], ...planOf(plan), started: true, bouts: state[K_towerInk].bouts + 1 };
      const battlePillXp = spent[K_length]
        ? grantDaoPracticeExpPatch(state, 'alchemy_sage', DAO_PRACTICE_XP_EVENTS.alchemy_sage.battlePill * spent[K_length], 'battlePill')
        : {};
      const patch: Partial<GameState> = {
        ...encounter.patch,
        ...battlePillXp,
        [K_towerInk]: towerInk,
        ...(spent[K_length] ? {
          pills,
          logs: [makeLog(V_alchemy, '入塔连闯服下' + spent.map((id) => PILL_MAP[id].name).join('、') + '。'), ...state.logs][K_slice](0, 40),
        } : {}),
      };
      if (!commit(patch)) return null;
      grandChain = { epoch: state[K_saveEpoch], encounter, startStage };
      return { setup, encounter, idleStart: grandIdleStonesPerMin(state[K_bestTowerWave]) };
    },

    commitGrandChainStage: (stage, won, meta) => {
      const state = get();
      if (!grandChain || grandChain.epoch !== state[K_saveEpoch] || state.grandTowerScale !== 600) return null;
      const idleBefore = grandIdleStonesPerMin(state[K_bestTowerWave]);
      const beforeBoxIds = new Set((state.heartDemonPool?.pendingBoxes ?? []).map((b) => b.id));
      const beforeStones = state[K_spiritStones];
      const ref = toGrandStageRef(stage);
      const activeEncounter = grandChain.encounter.stage === stage ? grandChain.encounter : undefined;
      if (!won) {
        return {
          stage,
          won: false,
          newlyCleared: false,
          stonesGained: 0,
          idleBefore,
          idleAfter: idleBefore,
          demonGaugeAfter: state.heartDemonGauge ?? 0,
          unlockedPoolStones: state.heartDemonPool?.unlockedStones ?? 0,
          lockedPoolStones: state.heartDemonPool?.lockedStones ?? 0,
          newBoxes: [],
          domainCleared: false,
        };
      }
      const newlyCleared = stage > state[K_bestTowerWave];
      const baseStageStones = Math_floor(
        grandIdleStonesPerMin(stage) * (ref.isDomainBoss ? 0.9 : ref.isHardWall || ref.isMiniBoss ? 0.45 : 0.22) *
        (meta.treasureSlain ? 2.1 : 1),
      );
      const settled = settleGrandTowerClearPatch(
        state,
        {
          stage,
          encounter: activeEncounter,
          intrusionKilled: meta.intrusionKilled,
        },
        { [K_spiritStones]: state[K_spiritStones] + baseStageStones },
      );
      if (!settled) return null;
      const towerInk: TowerInk = {
        ...(settled[K_towerInk] ?? state[K_towerInk]),
        seen: remember(state[K_towerInk].seen, stage),
        [K_conquered]: remember(state[K_towerInk][K_conquered], stage),
        ...(newlyCleared ? { [K_requested]: null, trusted: null } : {}),
      };
      const draft: GameState = {
        ...state,
        ...settled,
        [K_towerInk]: towerInk,
        ...(newlyCleared ? { [K_towerStartWave]: null } : {}),
      };
      const extraPatch: Partial<GameState> = {};
      if (newlyCleared) {
        const sgNow = readStarGuardians(draft);
        const pulse = towerGuardianMilestoneRewards(state[K_bestTowerWave], draft[K_bestTowerWave]);
        if (pulse && (pulse.tokens > 0 || pulse.factionTickets > 0 || pulse.starJade > 0 || pulse.guMortal > 0)) {
          const paid = gateLoot(draft, { token: pulse.tokens }, stage);
          extraPatch.spiritStones = draft[K_spiritStones] + paid.stones;
          if (paid.token) extraPatch.immortalSeekTokens = draft.immortalSeekTokens + paid.token;
          extraPatch.starGuardians = {
            ...sgNow,
            materials: {
              ...sgNow.materials,
              factionTickets: sgNow.materials.factionTickets + pulse.factionTickets,
              starJade: sgNow.materials.starJade + pulse.starJade,
              guMortal: sgNow.materials.guMortal + pulse.guMortal,
              guImmortal: sgNow.materials.guImmortal + pulse.guImmortal,
              guVenerable: sgNow.materials.guVenerable + pulse.guVenerable,
              sandCyan: sgNow.materials.sandCyan + pulse.sandCyan,
              sandViolet: sgNow.materials.sandViolet + pulse.sandViolet,
            },
          };
        }
      }
      const finalPatch: Partial<GameState> = {
        ...settled,
        [K_towerInk]: towerInk,
        ...(newlyCleared ? { [K_towerStartWave]: null } : {}),
        ...extraPatch,
      };
      // V11：推塔自然增长剑道经验 + 登记今日第三拍「三核推塔」 + 春秋轮回镜旧域缩地连跳 + 二世旧域破境复得
      const afterDraft: GameState = { ...state, ...finalPatch };
      const skip = !ref.isDomainBoss && meta.clearSec !== undefined
        ? planOldDomainSpeedSkip(afterDraft, stage, meta.clearSec)
        : { nextStage: stage + 1, skippedStages: [] as number[] };
      let skipStones = 0;
      let highestReached = afterDraft[K_bestTowerWave];
      if (skip.skippedStages.length > 0) {
        for (const sk of skip.skippedStages) {
          skipStones += Math_floor(grandIdleStonesPerMin(sk) * 0.22);
          highestReached = Math_max(highestReached, sk);
        }
        finalPatch[K_spiritStones] = (finalPatch[K_spiritStones] ?? afterDraft[K_spiritStones]) + skipStones;
        finalPatch[K_bestTowerWave] = highestReached;
      }
      const postSkipState: GameState = { ...afterDraft, ...finalPatch };
      const clearedCount = 1 + skip.skippedStages.length;
      const swordXp = grantDaoPracticeExpPatch(
        postSkipState,
        'gear_soul',
        DAO_PRACTICE_XP_EVENTS.gear_soul.stage * clearedCount,
        'stage',
      );
      const afterSwordState: GameState = { ...postSkipState, ...swordXp };
      const guardianXp = (afterSwordState.starGuardians?.activeSquad.length ?? 0) > 0
        ? grantDaoPracticeExpPatch(
          afterSwordState,
          'talent_sovereign',
          DAO_PRACTICE_XP_EVENTS.talent_sovereign.lead * clearedCount,
          'lead',
        )
        : {};
      const afterDaoState: GameState = { ...afterSwordState, ...guardianXp };
      const dailyBeat = markDailyBeatPatch(afterDaoState, 'core_upgrade_push', Date.now(), clearedCount);
      const recovered = recoverOldDomainPatch({ ...afterDaoState, ...dailyBeat });
      Object.assign(finalPatch, swordXp, guardianXp, dailyBeat, recovered ?? {});

      if (!commit(finalPatch)) return null;
      const after = get();
      const idleAfter = grandIdleStonesPerMin(after[K_bestTowerWave]);
      const newBoxes = (after.heartDemonPool?.pendingBoxes ?? []).filter((b) => !beforeBoxIds.has(b.id));
      const domainCleared = ref.isDomainBoss;
      let nextSetup: InkSetup | undefined;
      let nextEncounter: DemonEncounter | undefined;
      const landingStage = skip.nextStage;
      if (!domainCleared && landingStage <= grandTowerWorldLimit(after) && openInkFloor(after, landingStage)) {
        const nextBuilt = buildGrandStageSetup(after, meta.plan, landingStage, false);
        if (Object_keys(nextBuilt.encounter.patch).length > 0) commit(nextBuilt.encounter.patch);
        grandChain = { epoch: after[K_saveEpoch], encounter: nextBuilt.encounter, startStage: grandChain.startStage };
        nextSetup = nextBuilt.setup;
        nextEncounter = nextBuilt.encounter;
      }
      return {
        stage,
        won: true,
        newlyCleared,
        stonesGained: Math_max(0, after[K_spiritStones] - beforeStones),
        idleBefore,
        idleAfter,
        demonGaugeAfter: after.heartDemonGauge ?? 0,
        unlockedPoolStones: after.heartDemonPool?.unlockedStones ?? 0,
        lockedPoolStones: after.heartDemonPool?.lockedStones ?? 0,
        newBoxes,
        nextSetup,
        nextEncounter,
        domainCleared,
        skippedStages: skip.skippedStages,
        highestStage: Math_max(stage, ...skip.skippedStages),
      };
    },

    finishGrandChain: (reason) => {
      const state = get();
      grandChain = null;
      if (state.grandTowerScale !== 600) return { poolPayout: 0 };
      const beforeStones = state[K_spiritStones];
      const patch = cashOutChainPatch(state, reason);
      if (Object_keys(patch).length > 0 && !commit(patch)) return null;
      return { poolPayout: Math_max(0, get()[K_spiritStones] - beforeStones) };
    },

    settleInk: (setup, result, practicedGear) => {
      const ticket = current();
      if (!ticket?.launched || ticket[K_setup] !== setup) return false;
      let verified: InkResult;
      let technique28:0|1|2=0;
      const firstKills=new Map<string,string>();
      let rescue:Readonly<Intercept26>|undefined;
      try {
        if (ticket.original !== JSON_stringify(setup)) return false;
        verified = runInkDuel(setup,result.tape,setup.living||ticket.trail?arena=>{
          if(ticket.trail)technique28=fields28!.witnessedTechnique28(arena);
          rescue=arena.rescue26;
          // Different physical effects can share an original. Pick its earliest
          // attributable lethal contact, not the party victory or a linked kill.
          const named=new Map<string,readonly [number,number]>();
          for(const {spec,channel} of arena.living??[]){
            const k=channel.firstKill25,old=named.get(spec.objectId);
            if(k&&(!old||k[0]<old[0]))named.set(spec.objectId,k);
          }
          for(const [id,[tick,target]] of named)firstKills.set(id,['tower',setup.floor,tick,target].join(':'));
        }:undefined);
        if (JSON_stringify(verified) !== JSON_stringify(result)) return false;
      } catch {
        return false;
      }
      const state = get();
      const { [K_floor]: floor } = setup;
      const frontier = state[K_bestTowerWave] + 1 === floor;
      const { won, [K_manual]: manual } = verified;
      const towerInk = encounter(state, setup, verified, frontier);
      if (practicedGear && state.ownedRelics.includes(practicedGear)) towerInk.gearPractice = true;
      issued = null;ticketOwner=null;
      if(state[K_saveStatus]!==V_ready||JSON_stringify(participants(state))!==JSON_stringify(ticket[K_participants])||
        (setup.living||state[K_relicLifetime])&&JSON_stringify(readLiveRelics(state))!==JSON_stringify(setup.living))return false
      const king = won && setup[K_enemy].boss ? witnessedPrize(state,boss(state, floor, manual, verified.doubleBreak === true),floor,'boss') : undefined;
      const credited={...state,...king}
      const clear = won && frontier ? witnessedPrize(credited,progress(credited,floor,spoils(state, setup, ticket.dropRate),manual),floor,'frontier') : won ? recoverBattle27(ticket[K_start],credited,floor,ticket.missing) : undefined;
      // An item first present after the payout cannot inherit the preceding fight.
      const use=verified[K_lastHit]||rescue?recordBattleUse(ticket[K_start],{...credited,...clear},ticket[K_participants],won?floor:undefined,firstKills,rescue&&{floor,witness:rescue},!!verified[K_lastHit]):{}

      // All threshold rewards and the frontier move together, before any save or evidence callbacks.
      const combatPatch:Partial<GameState>={ ...king, ...clear,...use, [K_towerInk]: towerInk, ...(won ? { [K_towerStartWave]: null } : {}), ...(manual && setup[K_intentStacks] ? {
        [K_bossBreakStacks]: Math_max(0, state[K_bossBreakStacks] - setup[K_intentStacks]),
      } : {}) }
      // Real Dao evidence, mastery and item practice join the payout before its one durable write.
      // These are the same rules called by the other modes, with a stage-local setter, never a live subscriber.
      const draft={...state,...combatPatch};
      const apply=(patch:Partial<GameState>)=>{Object.assign(draft,patch);Object.assign(combatPatch,patch)};
      if (won && verified.daoGoldBonus && verified.daoGoldBonus > 0) {
        apply({ [K_spiritStones]: draft[K_spiritStones] + verified.daoGoldBonus });
      }
      if (won && floor >= 3 && floor <= 5) {
        const box = towerWeaponOffer(state, draft, floor);
        if (box) apply(box);
      }
      if(ticket.trail){
        const parcel=fields28!.fieldParcel28(ticket.trail,ticket.start,state,draft,setup,verified,technique28);
        if (parcel && !towerHerbDropUnlocked(state, floor)) {
          const plants = Object.entries(parcel.herbs).reduce((n, [id, amount]) => n + amount - (draft.herbs[id] ?? 0), 0);
          apply({ ...(parcel.towerInk && { towerInk: parcel.towerInk }),
            spiritStones: draft.spiritStones + convertBlockedLootToStones('herb', plants, floor) });
        } else if (parcel) apply(parcel);
      }
      const evidence=combatWitnesses27(()=>draft,apply,()=>{});
      if (verified[K_lastHit]) {
        evidence.recordWeaponForm(inkForms[setup.form], verified.combo);
        for (const moment of verified.combatMoments ?? []) evidence.recordDaoCombat(moment);
        if (verified[K_poisonBurst]) evidence.recordPoisonBurst();
        if (frontier && won) {
          evidence.gainTechniqueMastery(6 + Math_min(10, Math_floor(floor / 5)));
          const practice=recordBattlePractice(ticket[K_start],draft,ticket[K_participants]);
          if(practice[K_relicLifetime])apply(practice)
        }
      }
      for (const id of verified.lawWitnesses ?? []) evidence.attestLaw(id);
      // 星道护道人首战实证 + 推塔 5/15 层脉冲请星资粮 + 商道客卿单局结算
      if (won || setup.starSquad?.members.some((m) => m.isGuest)) {
        const sgNow = readStarGuardians(draft);
        const pulse = won && frontier ? towerGuardianMilestoneRewards(state[K_bestTowerWave], draft[K_bestTowerWave]) : null;
        const usedGuardians = won && !!setup.starSquad?.members.length;
        const clearGuest = !!sgNow.merchantGuestId && setup.starSquad?.members.some((m) => m.isGuest);
        const hasPulse = !!pulse && (pulse.tokens > 0 || pulse.factionTickets > 0 || pulse.starJade > 0 ||
          pulse.guMortal > 0 || pulse.guImmortal > 0 || pulse.guVenerable > 0);
        if (hasPulse || (usedGuardians && !sgNow.firstBattleCleared) || clearGuest) {
          const mat = { ...sgNow.materials };
          if (pulse) {
            mat.factionTickets += pulse.factionTickets;
            mat.starJade += pulse.starJade;
            mat.guMortal += pulse.guMortal;
            mat.guImmortal += pulse.guImmortal;
            mat.guVenerable += pulse.guVenerable;
            mat.sandCyan += pulse.sandCyan;
            mat.sandViolet += pulse.sandViolet;
          }
          const paid = gateLoot(draft, { token: pulse?.tokens }, floor);
          apply({
            ...(paid.token && { immortalSeekTokens: draft.immortalSeekTokens + paid.token }),
            ...(paid.stones && { spiritStones: draft.spiritStones + paid.stones }),
            starGuardians: {
              ...sgNow,
              ...(usedGuardians ? { firstBattleCleared: true } : {}),
              ...(clearGuest ? { merchantGuestId: null } : {}),
              materials: mat,
            },
          });
        }
      }
      // Never publish an overfull/undecodable final parcel, including the last mastery witness.
      if(combatPatch[K_relicLifetime]&&!validLifetime23(draft))return false;
      if(!commit(combatPatch))return false;
      // A subscriber may switch life/archive during publication. The prior disk payment stands;
      // its stale scene must not report it in the new world or replace its newly issued relay.
      const live=get();
      if(live[K_saveStatus]!==V_ready||live[K_saveEpoch]!==ticket.epoch||live[K_towerInk]!==combatPatch.towerInk||
        live[K_reincarnationCount]!==state[K_reincarnationCount]||live[K_ascensionCount]!==state[K_ascensionCount])return false;
      rememberAcceptedTower28(state,live,ticket.original,verified);
      const { [K_carryMomentum]: carryMomentum, [K_carryCharge]: carryCharge } = verified;
      // The successor can inherit only this freshly verified, safely stored encounter.
      relay = won && !setup[K_enemy].boss &&
        carryMomentum !== undefined && carryCharge !== undefined
        ? { from: setup, epoch: ticket.epoch, carry: { [K_carryMomentum]: carryMomentum, [K_carryCharge]: carryCharge } }
        : null;
      return true;
    },

    sprintInk: (plan, floor) => {
      const state = get();
      if (current() || isBattleActive() || !isTowerPlan(plan) || !openInkFloor(state, floor) ||
        !state[K_towerInk][K_conquered][K_includes](floor)) return false;
      relay = null;
      const setup = autoHordeSetup(state, plan, floor);
      const result = runInkDuel(setup);
      if (!result.won) return false;
      const frontier = floor > state[K_bestTowerWave];
      const towerInk = encounter(state, setup, result, frontier);
      const patch = frontier ? progress(state, floor, { [K_spiritStones]: 0, herbs: {}, newCodexIds: [] }, false) : {};
      return commit({ ...patch, [K_towerInk]: towerInk });
    },

    setTrust: (floor, enabled) => {
      const state = get();
      const tower = state[K_towerInk];
      if (current() || floor !== state[K_bestTowerWave] + 1 || !openInkFloor(state, floor) ||
          !tower.seen[K_includes](floor) || tower[K_requested] !== floor || enabled === (tower.trusted === floor)) return false;
      return commit({ [K_towerInk]: { ...tower, trusted: enabled ? floor : null },
        ...(enabled ? { [K_towerAuto]: { ...state[K_towerAuto], enabled: true } } : {}) });
    },

    setSuppression: (floor) => {
      const towerInk = dispatchSuppression(get(), floor);
      return towerInk ? commit({ [K_towerInk]: towerInk }) : false;
    },

    // Persist before publishing. A stale tab cannot show a flower it didn't take.
    observeClue: (clue) => get().chronicleAction(s => applyTowerClue(s, clue)),
  };
}
