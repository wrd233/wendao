import { carriesUnusedProof } from './daoInheritanceEngine';
import { sectExpeditionUnlocked, sectFoundingUnlocked, sectInfusionUnlocked } from './progressionUnlocks';
import { doctrineCost, singularityActive } from '../data/singularities';
import { grantCurio } from './curioEngine';
import { talentPointGrant } from './talentEngine';
import { hasConstellation } from './constellationEngine';
import { hasTalent, spiritResonance } from './talentEngine';
import { HERB_MAP } from '../data/herbs';
import { SOFT_CAPS } from '../data/balance';
import { destinyBonuses } from '../data/destinies';
import {
  DISCIPLE_JOBS, DISCIPLE_NAMES, DISCIPLE_TRAITS, FAITH_CAP, MAX_DISCIPLE_RANK, MAX_DISCIPLES,
  SECT_CYCLE_SECONDS, SECT_FOUNDING_COST, SPIRIT_ROOTS, VEIN_MAP,
} from '../data/sect';
import { getRealmByIndex } from '../data/realms';
import type { GameState } from '../types/game';
import type { Disciple, DiscipleJob, SectReport, SectState } from '../types/longLife';
import type { DerivedStats } from '../types/modifiers';
import { softcap } from './mathCurves';
import { creditDaoEssence, highFaithEssence } from './lawEngine';

export function createSectState(): SectState {
  return { name: null, disciples: [], serial: 0, faith: 0, controlledVeins: [], expedition: null };
}

export function emptySectReport(): SectReport {
  return { stones: 0, faith: 0, veinFaith: 0, herbs: {}, fragments: 0, securedVeinId: null, contestedVeinId: null };
}

export function sectFoundingCost(state: GameState) {
  return carriesUnusedProof(state, 'sect_court') ? 0 : SECT_FOUNDING_COST;
}

export function foundSect(state: GameState, proposed: string) {
  const name = proposed.trim();
  const cost = sectFoundingCost(state);
  if (!sectFoundingUnlocked(state) || state.sect.name || !name || [...name].length > 16 || state.spiritStones < cost) return null;
  return { sect: { ...state.sect, name }, spiritStones: state.spiritStones - cost,
    ...(cost === 0 ? { daoEvidence: { ...state.daoEvidence, carriedProofSpent: true } } : {}) };
}

export function recruitmentCost(state: GameState) {
  return 1800 + state.sect.disciples.length * 950;
}

export function recruitDisciple(state: GameState, random = Math.random) {
  const cost = recruitmentCost(state);
  if (state.realmIndex < 6 || !state.sect.name || state.sect.disciples.length >= MAX_DISCIPLES || state.spiritStones < cost) return null;
  const roots = Object.keys(SPIRIT_ROOTS);
  const traits = Object.keys(DISCIPLE_TRAITS);
  const id = state.sect.serial + 1;
  const disciple: Disciple = {
    id,
    name: DISCIPLE_NAMES[(id - 1) % DISCIPLE_NAMES.length],
    root: roots[Math.floor(random() * roots.length)],
    trait: traits[Math.floor(random() * traits.length)],
    rank: 1, job: 'mine', progressSec: 0,
  };
  return { disciple, nextState: { sect: { ...state.sect, serial: id, disciples: [...state.sect.disciples, disciple] }, spiritStones: state.spiritStones - cost } };
}

export function assignDisciple(state: GameState, id: number, job: DiscipleJob): SectState | null {
  const disciple = state.sect.disciples.find((item) => item.id === id);
  if (state.realmIndex < 6 || !state.sect.name || !disciple || disciple.job === job || !Object.hasOwn(DISCIPLE_JOBS, job) || state.sect.expedition?.discipleId === id) return null;
  return { ...state.sect, disciples: state.sect.disciples.map((item) => item.id === id ? { ...item, job, progressSec: 0 } : item) };
}

export function infusionCost(state: GameState, disciple: Disciple) {
  return Math.floor(getRealmByIndex(state.realmIndex).qiCap * (.055 + .032 * (disciple.rank - 1)) * (hasTalent(state, 'spirit_infusion') ? .60 : 1) *
    (disciple.rank >= 3 ? doctrineCost(state, 'sect_court') * (1 + .14 * (disciple.rank - 2)) : 1));
}

export function infuseDisciple(state: GameState, id: number) {
  const disciple = state.sect.disciples.find((item) => item.id === id);
  if (state.realmIndex < 6 || !state.sect.name || !disciple || disciple.rank >= Math.min(MAX_DISCIPLE_RANK, state.realmIndex, sectInfusionUnlocked(state) ? MAX_DISCIPLE_RANK : 4)) return null;
  const cost = infusionCost(state, disciple);
  if (state.qi < cost) return null;
  return {
    qi: state.qi - cost,
    sect: { ...state.sect, disciples: state.sect.disciples.map((item) => item.id === id ? { ...item, rank: item.rank + 1 } : item) },
  };
}

export function disciplePower(disciple: Disciple): number {
  const root = SPIRIT_ROOTS[disciple.root as keyof typeof SPIRIT_ROOTS];
  return Math.round(150 * disciple.rank ** 1.46 * root.power * DISCIPLE_TRAITS[disciple.trait].power);
}

export function availableVein(state: GameState, id: string): boolean {
  const vein = VEIN_MAP[id];
  return !!vein && (vein.tier < 3 || sectExpeditionUnlocked(state)) && !state.sect.controlledVeins.includes(id) && vein.prerequisite.every((required) => state.sect.controlledVeins.includes(required));
}

export function startExpedition(state: GameState, id: string, discipleId: number): SectState | null {
  const disciple = state.sect.disciples.find((item) => item.id === discipleId);
  if (state.realmIndex < 6 || !state.sect.name || state.sect.expedition || disciple?.job !== 'guard' || !availableVein(state, id)) return null;
  return { ...state.sect, expedition: { veinId: id, discipleId, remainingSec: VEIN_MAP[id].seconds, contested: false } };
}

export function manifestationPower(state: GameState, stats: DerivedStats) {
  const base = Math.sqrt(stats.swordDamage * stats.swordCount * stats.swordAttackSpeed * 15 + stats.caveLaserDps * 13) * 5;
  return Math.floor(base * (destinyBonuses(state)?.manifestationPower ?? 1));
}

export function manifestationCost(state: GameState) {
  return Math.floor(getRealmByIndex(state.realmIndex).qiCap * .028);
}

export function canManifestAtVein(state: GameState, stats: DerivedStats): boolean {
  const expedition = state.sect.expedition;
  if (state.rescueEvent?.source === 'sect') return false;
  if (state.realmIndex < 6 || !state.sect.name || !expedition?.contested || !availableVein(state, expedition.veinId)) return false;
  const vein = VEIN_MAP[expedition.veinId];
  return manifestationPower(state, stats) >= vein.defense && state.spirit >= vein.spiritMin && state.qi >= manifestationCost(state);
}

export function manifestAtVein(state: GameState, stats: DerivedStats) {
  if (!state.sect.expedition || !canManifestAtVein(state, stats)) return null;
  const vein = VEIN_MAP[state.sect.expedition.veinId];
  return { qi: state.qi - manifestationCost(state), spirit: state.spirit - Math.ceil(vein.spiritMin * .18),
    sect: { ...state.sect, controlledVeins: [...state.sect.controlledVeins, vein.id], expedition: null } };
}

export function sectFormationBasis(state: GameState, more: number) {
  if (state.realmIndex < 6 || !state.sect.name) return { flat: 0, bridge: 0, compression: 1, damage: 0 };
  const guardPower = state.sect.disciples.reduce((sum, disciple) => disciple.job === 'guard' ? sum + disciplePower(disciple) : sum, 0);
  const flat = 180 + guardPower * .42;
  const faithFactor = state.sect.faith / (state.sect.faith + 3200);
  const bridge = faithFactor * (1 + .12 * state.sect.controlledVeins.length);
  const raw = flat * more * bridge;
  const damage = softcap(raw, SOFT_CAPS.sectFormation.threshold, SOFT_CAPS.sectFormation.exponent);
  return { flat, bridge, compression: raw > 0 ? damage / raw : 1, damage };
}

function sectProductionFactors(state: GameState) {
  const resonance = spiritResonance(state) * (hasTalent(state, 'spirit_clones') ? 2 : 1) * (hasConstellation(state, 'gouchen') ? 1.65 : 1);
  const court = singularityActive(state, 'sect_court') ? 2.5 : 1;
  const guardBonus = hasTalent(state, 'spirit_faith') ? 1.65 : 1;
  return { resonance, court, guardBonus, faithMultiplier: resonance * court * guardBonus };
}

function discipleOutput(disciple: GameState['sect']['disciples'][number]) {
  const root = SPIRIT_ROOTS[disciple.root as keyof typeof SPIRIT_ROOTS];
  return 1.38 ** (disciple.rank - 1) * (root.job === disciple.job ? 1.17 : 1) *
    (DISCIPLE_TRAITS[disciple.trait].output[disciple.job] ?? 1);
}

export function sectFaithRate(state: GameState) {
  if (!state.sect.name || state.sect.faith >= FAITH_CAP) return 0;
  const { resonance, faithMultiplier, guardBonus } = sectProductionFactors(state);
  const veins = state.sect.controlledVeins.reduce((total, id) => total + VEIN_MAP[id].faithRate, 0);
  const guards = state.sect.disciples.filter(({ job }) => job === 'guard')
    .reduce((total, disciple) => total + Math.round(discipleOutput(disciple) * 21), 0);
  return veins * faithMultiplier + guards * guardBonus * resonance / SECT_CYCLE_SECONDS;
}

export function advanceSect(state: GameState, elapsedSec: number, random = Math.random) {
  const report = emptySectReport();
  const nextState: Partial<GameState> = {};
  if (state.realmIndex < 6 || !state.sect.name || !(elapsedSec > 0) || !Number.isFinite(elapsedSec)) return { report, nextState };

  let expedition = state.sect.expedition;
  let controlledVeins = state.sect.controlledVeins;
  const { resonance, court, faithMultiplier, guardBonus } = sectProductionFactors(state);
  let captureSec = elapsedSec;
  const produceVein = (id: string, seconds: number) => {
    const vein = VEIN_MAP[id];
    report.stones += seconds * vein.stonesRate * resonance * court;
    report.veinFaith += seconds * vein.faithRate * faithMultiplier;
  };

  for (const id of controlledVeins) produceVein(id, elapsedSec);
  if (expedition && !expedition.contested) {
    const remaining = expedition.remainingSec - elapsedSec;
    if (remaining > 1e-7) {
      expedition = { ...expedition, remainingSec: remaining };
    } else {
      const disciple = state.sect.disciples.find((item) => item.id === expedition?.discipleId);
      const vein = VEIN_MAP[expedition.veinId];
      if (disciple && disciplePower(disciple) >= vein.defense) {
        captureSec = expedition.remainingSec;
        controlledVeins = [...controlledVeins, vein.id];
        produceVein(vein.id, Math.max(0, -remaining));
        expedition = null;
        report.securedVeinId = vein.id;
      } else {
        expedition = { ...expedition, remainingSec: 0, contested: true };
        report.contestedVeinId = vein.id;
        if (!state.rescueEvent && disciple && vein.defense >= 870 && random() < .42) {
          nextState.rescueEvent = { source: 'sect', veinId: vein.id, discipleId: disciple.id };
        }
      }
    }
  }

  if (sectExpeditionUnlocked(state) && !state.sectInvasion && controlledVeins.length > state.sectDefenseWins && controlledVeins.length > 0) {
    nextState.sectInvasion = { veinId: controlledVeins[Math.min(controlledVeins.length - 1, state.sectDefenseWins)], serial: state.sectDefenseWins + 1 };
  }

  const addHerbs = (id: string, count: number) => { report.herbs[id] = (report.herbs[id] ?? 0) + count; };
  let guardFaith = 0;
  const disciples = state.sect.disciples.map((disciple) => {
    const elapsed = disciple.progressSec + elapsedSec * resonance;
    const cycles = Math.floor((elapsed + 1e-7) / SECT_CYCLE_SECONDS);
    if (cycles > 0) {
      const rate = discipleOutput(disciple);
      switch (disciple.job) {
        case 'mine': {
          const before = Math.min(cycles, Math.floor((disciple.progressSec + captureSec * resonance + 1e-7) / SECT_CYCLE_SECONDS));
          report.stones += before * Math.round(rate * (190 + state.sect.controlledVeins.length * 32));
          report.stones += (cycles - before) * Math.round(rate * (190 + controlledVeins.length * 32));
          break;
        }
        case 'garden': addHerbs(disciple.rank >= 4 ? 'thunder_fungus' : 'crimson_ginseng', cycles * Math.max(1, Math.floor(rate * 2))); break;
        case 'expedition':
          report.stones += cycles * Math.round(rate * 95);
          addHerbs('scorpion_grass', cycles * Math.max(1, Math.floor(rate)));
          if (disciple.rank >= 3 && state.imprintedSweepWave >= 12) report.fragments += cycles;
          break;
        case 'guard': guardFaith += cycles * Math.round(rate * 21) * guardBonus; break;
      }
    }
    return { ...disciple, progressSec: Math.max(0, elapsed - cycles * SECT_CYCLE_SECONDS) };
  });
  const capacity = Math.max(0, FAITH_CAP - state.sect.faith);
  const faith = report.veinFaith + guardFaith;
  const essence = highFaithEssence(state, faith) * court + (court > 1 ? Math.max(0, faith - capacity) * .001 : 0);
  report.faith = Math.min(capacity, report.veinFaith + guardFaith);
  report.veinFaith = Math.min(capacity, report.veinFaith);
  nextState.sect = { ...state.sect, disciples, controlledVeins, expedition, faith: state.sect.faith + report.faith };
  if (essence > 0) nextState.daoEssence = creditDaoEssence(state.daoEssence, essence);
  if (report.stones > 0) nextState.spiritStones = state.spiritStones + report.stones;
  if (report.fragments > 0) nextState.clones = { ...state.clones, fragments: state.clones.fragments + report.fragments };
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
  return { nextState, report };
}

export function appointChiefDisciple(state: GameState, id: number | null) {
  if (state.realmIndex < 6 || !state.sect.name ||
      (id !== null && !state.sect.disciples.some((disciple) => disciple.id === id))) return null;
  return { chiefDiscipleId: id };
}

export function chiefDiscipleCombat(state: GameState) {
  const chief = state.sect.disciples.find(({ id }) => id === state.chiefDiscipleId);
  if (!chief || state.realmIndex < 6) return undefined;
  const force = Math.min(2.4, .43 + disciplePower(chief) / 980) * (hasTalent(state, 'spirit_apex') ? 1.25 : 1);
  return {
    name: chief.name, interval: Math.max(2, 5 - chief.rank * .38), force,
    style: chief.root === 'water' || chief.root === 'wood' ? 'ward' as const : chief.root === 'fire' ? 'thunder' as const : 'sword' as const,
  };
}

export function sectInvasionOpponent(state: GameState): import('./combat/duelPatterns').DuelOpponent | null {
  const invasion = state.sectInvasion;
  if (!invasion || !sectExpeditionUnlocked(state) || !state.sect.controlledVeins.includes(invasion.veinId)) return null;
  const vein = VEIN_MAP[invasion.veinId];
  return { id: 'sect_invasion_' + invasion.serial, name: vein.name + '·外宗掌旗使',
    openingLine: '将地脉的印信交出来，还可保全山门。', awakeningLine: '既是山河契，便拿第二面旗来争。',
    maxHp: 2400 + vein.defense * 3, damage: 34 + vein.tier * 18, speed: 120, preferredRange: 220,
    patterns: ['cross_grid', 'turret_summon', 'golden_reflect'], forceAwakening: true };
}

export function recordSectDefense(state: GameState, serial: number): Partial<GameState> | null {
  if (!state.sectInvasion || state.sectInvasion.serial !== serial || !sectInvasionOpponent(state)) return null;
  const rewards = ['vein_globe', 'incense_tablet', 'sect_compass', 'ancestral_focus'] as const;
  return {
    ...grantCurio(state, rewards[Math.min(state.sectDefenseWins, rewards.length - 1)]),
    ...talentPointGrant(state, 1),
    daoEvidence: { ...state.daoEvidence, sectRescueWon: true },
    sectInvasion: null, sectDefenseWins: state.sectDefenseWins + 1,
    spiritStones: state.spiritStones + 1400 * VEIN_MAP[state.sectInvasion.veinId].tier,
  };
}

export function elderCombat(state: GameState) {
  const full = singularityActive(state, 'sect_court');
  if (!full && !sectInfusionUnlocked(state)) return [];
  const styles = ['sword', 'thunder', 'ward'] as const;
  return (full ? state.sect.disciples : state.sect.disciples.filter(({ job }) => job === 'guard').slice(0, 1)).map((disciple) => ({
    name: disciple.name,
    style: styles[disciple.id % styles.length],
    force: (.8 + disciple.rank * .16) * (full ? 1 : .45),
  }));
}
