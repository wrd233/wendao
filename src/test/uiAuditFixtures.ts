import { ABYSS_START } from '../data/abyss';
import { ASCENSION_RITE } from '../data/ascension';
import { BLACK_MARKET_PRODUCTS, ODDITY_LIFETIME_MS } from '../data/bazaar';
import { HERBS } from '../data/herbs';
import { MAIN_QUEST } from '../data/mainQuest';
import { lawCodexId } from '../data/laws';
import { TRIALS } from '../data/meridianDao/titles';
import { ALL_MERIDIANS } from '../data/meridians';
import { HIDDEN_PILLS } from '../data/pills';
import { REALMS } from '../data/realms';
import { FIRST_SECT_VEIN } from '../data/sect';
import { TOWER_STAR_CORES, starCoreCodexId } from '../data/starCores';
import { completeAscension, startAscension } from '../engine/ascensionEngine';
import { createBazaarState, makeBazaarSlot } from '../engine/bazaarEngine';
import { buildCaveCell } from '../engine/caveBlueprint';
import { createStarterCaveGrid, recordCaveProof } from '../engine/caveGrid';
import { journeyForTrip } from '../engine/cloneEngine';
import { readGameBackup } from '../engine/historicalSave';
import { learnLaw, recordLawProof } from '../engine/lawEngine';
import { meridianDate, sealMeridianPage, type MeridianPage } from '../engine/meridianDao/archive';
import { STRATEGIES } from '../engine/meridianDao/strategies';
import { replayTrial } from '../engine/meridianDao/trial';
import { canUnlockMeridian } from '../engine/meridianEngine';
import { applyGrowth } from '../engine/natalCraft/growth';
import { rollRelicAffixes, setNatalWeapon } from '../engine/natalCraft/growth/legacyRules';
import { placePocketCore, sealPocketCosmos } from '../engine/pocketCosmosEngine';
import { SCHEMA_VERSION, createInitialState, decodeSave, encodeSave, serializeSave } from '../engine/saveEngine';
import { assignDisciple, foundSect, recruitDisciple } from '../engine/sectEngine';
import { claimStarterStarGift, performStarCall } from '../engine/starGuardians/engine';
import { realmTalentMilestones, towerTalentMilestones } from '../engine/talentEngine';
import type { GameState } from '../types/game';
import { seededRandom } from '../utils/random';

export const AUDIT_SAVE_IDS = [
  '01_early_qi', '02_foundation_cave_gear', '03_jindan_alchemy_market',
  '04_yuanying_refining_meridian', '05_huashen_sect_star_cosmos', '06_endgame_ascension',
] as const;
export type AuditSaveId = typeof AUDIT_SAVE_IDS[number];

function required<T>(value: T | null | undefined, name: string): T {
  if (value == null) throw new Error('巡检档未满足条件 · ' + name);
  return value;
}

function tower(s: GameState, wave: number) {
  s.bestTowerWave = s.towerPeakWave = s.towerRewardWave = s.towerTokenWave = s.lifeManualTowerWave = wave;
  s.imprintedSweepWave = Math.floor(wave / 5) * 5;
  const floors = Array.from({ length: wave }, (_, i) => i + 1);
  s.towerManualFirstClears = floors;
  s.towerInk = { ...s.towerInk, started: true, bouts: wave, seen: [...floors], conquered: [...floors] };
  s.talentPoints = s.talentPointsEarned = realmTalentMilestones(s.realmIndex) + towerTalentMilestones(wave);
}

function arrange(s: GameState) {
  const loop = [
    [0, 0, 'spirit_spring'], [0, 1, 'herb_plot'], [0, 2, 'pill_furnace_node'], [0, 3, 'meditation_mat'],
    [1, 3, 'sword_pool'], [2, 3, 'spirit_spring'], [2, 2, 'herb_plot'], [2, 1, 'pill_furnace_node'],
    [2, 0, 'meditation_mat'], [1, 0, 'sword_pool'],
  ] as const;
  for (const [r,c,id] of loop) s.caveGrid[r][c] = { ...buildCaveCell(r, c, id, s.lastSavedAt), level: 3 };
  Object.assign(s, recordCaveProof(s, s.caveGrid));
}

function sectAndLaws(s: GameState, random: () => number) {
  Object.assign(s, required(foundSect(s, '听泉剑宗'), '立宗'));
  for (let i = 0; i < 3; i++) Object.assign(s, required(recruitDisciple(s, random), '招徒').nextState);
  for (const [i,job] of (['guard','mine','garden'] as const).entries()) {
    s.sect = assignDisciple(s, s.sect.disciples[i].id, job) ?? s.sect;
  }
  s.chiefDiscipleId = s.sect.disciples[0].id;
  Object.assign(s.daoEvidence,{ journeyChoice: true, cloneService: true });
  s.sect.faith = 8200;
  s.sect.controlledVeins = [FIRST_SECT_VEIN];
  s.sectRts.firstClearedVeins = [FIRST_SECT_VEIN];
  Object.assign(s, required(claimStarterStarGift(s), '星灵初礼'));
  Object.assign(s, required(performStarCall(s, 'standard', 10, random), '召唤星灵').nextState);
  s.starCoreShards = 2;
  s.starCoreSockets[0] = 'sword_core';
  if (s.starGuardians) s.starGuardians.firstBattleCleared = true;
  for (let gen = 1; gen <= (s.realmIndex === 10 ? 2 : 1); gen++) {
    const { core, ...patch } = required(sealPocketCosmos(s, undefined, true), '封装洞天');
    Object.assign(s, patch);
    s.caveGrid = required(placePocketCore(s, core.id, 4, 4), '嵌核');
  }
  s.daoEssence = 500;
  for (const id of ['double_pupil', 'sumeru_wheel', 'reverse_venom']) {
    Object.assign(s, required(learnLaw(s, id), '领悟法则'));
    s.discoveredCodex.push(lawCodexId(id));
  }
  Object.assign(s, recordLawProof(s, s.equippedLaws));
}

/** Synthetic inspection states. No live Store, clock, persistent storage or player save. */
export function createUiAuditFixture(id: AuditSaveId, now = Date.now()): GameState {
  const index = AUDIT_SAVE_IDS.indexOf(id);
  if (index < 0) throw new RangeError(id);
  const random = seededRandom(4100 + index);
  const s = createInitialState(now, random);
  s.idleClock = { seed: now >>> 0, farms: 0, furnace: 0, sweepRuns: 0, drops: 0, bountySec: 0, dropSec: 0 };
  s.qi = 100;
  if (!index) return s;
  s.realmIndex = [0,2,4,5,9,10][index];
  const realm = REALMS[s.realmIndex];
  s.unlockedSystems = [...realm.unlocksSystems];
  const volume = [0,2,4,5,8,9][index];
  for (const step of MAIN_QUEST) if (step.realm < volume) s.mainQuest[step.id] = 'claimed';
  s.realmSubStage = index === 5 ? 2 : 1;
  s.spirit = realm.spiritCapBonus;
  s.spiritStones = [0, 4500, 100000, 180000, 920000, 2100000][index];
  s.tribulationFoundation = [0,1,4,7,16,22][index];
  s.daoTiers = { gear_soul: Math.min(index,3), meridian_innate: Math.min(index,3), cave_world: Math.min(index,3),
    ...(index >= 2 && { alchemy_sage: 2, market_tycoon: 3 }),
    ...(index >= 3 && { talent_sovereign: index === 3 ? 1 : 3 }),
    ...(index >= 4 && { sect_court: 2 }) };
  s.everDaoTiers = { ...s.daoTiers };
  s.trackedDaoId = 'gear_soul';
  tower(s, [0,12,32,48,94,100][index]);
  // Seed the already completed prefix, respecting the same parents and layer gates.
  for (const node of ALL_MERIDIANS) {
    s.qi = node.qiCost;
    if (canUnlockMeridian(s, node)) s.unlockedMeridians.push(node.id);
  }
  if (index >= 2) s.bodyTemperExp = 800;
  if (index >= 3) {
    s.greaterMeridianRoute = 'sword';
    s.daoEvidence.usedMeridianRoutes = ['gathering','body','sword'];
  }
  s.qi = Math.floor(realm.qiCap * (index === 5 ? .92 : .65));
  s.longevityChests = { [s.realmIndex]: 2 };
  s.longevityChestProgressSec = 7200;
  s.relicEssence = index * 40;
  const weapon = s.equippedBySlot.weapon!;
  const spare = 'relic_iron_cleaver';
  s.ownedRelics.push(spare);
  s.historicalRelics.push(spare);
  s.relicStars[spare] = 1;
  Object.assign(s, required(setNatalWeapon(s, weapon), '本命兵'));
  s.weaponForgeTier[weapon] = 1;
  s.relicSpiritExp[weapon] = index * 100;
  s.daoEvidence.weaponForms = ['flying_sword','heavy_melee'];
  s.daoEvidence.caveTdStars = index === 1 ? 3 : index === 2 ? 15 : 30;
  s.daoEvidence.caveTdChapters = Math.floor(s.daoEvidence.caveTdStars / 15);
  if (index >= 2) {
    s.relicAffixes[weapon] = rollRelicAffixes(random,true);
    s.daoEvidence.lockedMythic = true;
  }
  for (const [objectId, levels] of [[weapon, index === 1 ? 4 : 12], [spare, 20]] as const) {
    for (let i = 0; i < levels; i++) {
      const result = applyGrowth(s, { kind: 'enhance', objectId });
      if (!result.ok) throw new Error(objectId + ' ' + result.reason);
      Object.assign(s, result.patch);
    }
  }
  s.caveGrid = createStarterCaveGrid(5, now - 240000);
  s.herbs.green_spirit_grass = 18;
  if (index >= 2) {
    s.goldenCoreGrade = 3;
    s.goldenCoreCombatProof = true;
    s.bazaar = createBazaarState(random, s.realmIndex);
    s.bazaar.blueprints.treasure_basin = 1;
    s.bazaar.oddity = { slot: makeBazaarSlot(BLACK_MARKET_PRODUCTS[0],0,false,s.realmIndex), expiresAt: now + ODDITY_LIFETIME_MS };
    s.immortalSeekTokens = 15;
    s.reforgeStones = 8;
    s.ownedStarCores = Object.entries(TOWER_STAR_CORES).filter(([n]) => +n <= s.bestTowerWave).map(([,v]) => v);
    s.discoveredCodex.push(...s.ownedStarCores.map(starCoreCodexId));
    arrange(s);
    for (const herb of HERBS.filter(h => (h.dropWave ?? Infinity) <= s.bestTowerWave)) {
      s.herbs[herb.id] = 60;
      s.discoveredCodex.push(herb.codexId);
    }
    s.spiritFires = ['lotus'];
    s.discoveredSpiritFires = ['lotus'];
    s.spiritFire = 'lotus';
    s.alchemy.autoCraft = false;
    s.alchemyBrewCount = 12;
    s.learnedRecipes = HIDDEN_PILLS.slice(0,2).map(p => p.id);
    Object.assign(s.daoEvidence, { experimentalRecipes: [...s.learnedRecipes], manualBrews: 4, lockedPurchase: true,
      marketPokerWins: 6, marketPokerMaxStake: 4, marketPokerUniqueDecks: 3 });
    s.daoClues.push({ dao: 'alchemy_sage', source: 'combat', verified: true, recipeId: HIDDEN_PILLS[0].id });
    s.daoClues.push({ dao: 'alchemy_sage', source: 'cave', verified: false, recipeId: HIDDEN_PILLS[2].id });
    s.pills = { qi_gathering_pill: 8, battle_fury: 3, battle_life: 2 };
  }
  if (index >= 3) {
    s.clones.slots[0] = { job: 'travel', progressSec: 0, cycles: 1 };
    s.clones.trips = 1;
    s.clones.notices = [{ serial: 1, eventId: journeyForTrip(1).id }];
  }
  if (index >= 4) sectAndLaws(s, random);
  s.discoveredCodex = [...new Set(s.discoveredCodex)];
  if (index >= 2) {
    const plot = s.caveGrid[0][1];
    if (plot.farm) {
      plot.farm.plantedAt = now - 300000;
      plot.farm.progressSec = 300;
    }
    s.caveGrid[2][2].farm = undefined;
    s.caveCare = { autoGather: false, gentleSealUsed: index >= 4, decor: [] };
  }
  s.ascensionMirrorCleared = index === 5;
  return s;
}

export function createUpperRealmFixture(now = Date.now()) {
  const s = createUiAuditFixture('06_endgame_ascension', now);
  const trial = required(startAscension(s), '九霄仙劫');
  const upper = required(completeAscension({ ...s, ascensionTrial: trial },
    { ...trial, strike: ASCENSION_RITE.lightning.length }, createInitialState(now)), '飞升');
  upper.ascensionResult = null;
  tower(upper, ABYSS_START);
  upper.abyssBestWave = ABYSS_START;
  return upper;
}

// The browser binds this separate book to the pre-import backup. Supply the owner
// from openMeridianPage(importedState) for that sandbox. Never write localStorage here.
export function createAuditMeridianBook(s: GameState, owner: MeridianPage['owner']) {
  const date = meridianDate(s);
  const proofs = TRIALS.map(({ id }) => {
    const history = STRATEGIES[id];
    const { route, days, rerouteDay } = required(replayTrial(id, history)?.proof, '六试 ' + id);
    return { ...date, id, history, route, days, rerouteDay };
  });
  return sealMeridianPage({ version: 1, owner, revision: 1, proofs, active: null, name: '蛰龙息',
    named: date, heart: '守神', choices: {}, actNames: {}, actDates: {} });
}

export function encodeAuditSave(s: GameState) {
  const code = encodeSave(serializeSave(s, s.lastSavedAt));
  const decoded = decodeSave(code);
  if (decoded?.schemaVersion !== SCHEMA_VERSION || decoded.realmIndex !== s.realmIndex || !readGameBackup(code)) throw new Error('V22 巡检档往返失败');
  return code;
}
