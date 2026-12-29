import { effectiveDaoTier } from './daoMasteryEngine';
import { DAO_IDS } from '../data/daoLadder';
import {
  ARTIFACT_UPGRADE_CRYSTAL_COST, MAX_ARTIFACT_STARS, REINCARNATION_ARTIFACT_MAP,
  REINCARNATION_ARTIFACTS, REINCARNATION_GATE_SPECS, WORLD_BOSS_MAP, realmCapFor,
  type ReincarnationArtifactId as ArtifactId, type ReincarnationGateStatus,
} from '../data/playerLoopContract';
import type { GameState } from '../types/game';

type Collection = Pick<GameState, 'reincarnationArtifacts'>;
export function artifactValue(state: Collection, id: ArtifactId) {
  const stars = state.reincarnationArtifacts?.owned[id] ?? 0;
  return REINCARNATION_ARTIFACT_MAP[id].starValues[stars - 1] ?? 0;
}

export function evaluateReincarnationGate(state: GameState): ReincarnationGateStatus {
  const spec = REINCARNATION_GATE_SPECS[Math.min(state.reincarnationCount, 3)];
  const boss = WORLD_BOSS_MAP[spec.requiredWorldBossId];
  const slain = !!state.worldBoss?.records[boss.id]?.lifeSlain;
  const tokens = state.worldBoss?.lifeRebirthSeals ?? 0;
  const seals: ReincarnationGateStatus['seals'] = [
    { id: 'realm', label: '破境印', currentText: realmCapFor(state.realmIndex).realmName,
      targetText: realmCapFor(spec.requiredRealmIndex).realmName, met: state.realmIndex >= spec.requiredRealmIndex, jumpSystem: 'meridian' },
    { id: 'tower', label: '登塔印', currentText: String(state.bestTowerWave), targetText: String(spec.requiredTowerStage),
      met: state.bestTowerWave >= spec.requiredTowerStage, jumpSystem: 'combat' },
    { id: 'world_boss', label: '镇世印', currentText: slain ? '本世已斩杀' : '本世未斩杀',
      targetText: boss.name + '真身', met: slain, jumpSystem: 'world_boss' },
    { id: 'rebirth_seals', label: '天命印', currentText: String(tokens), targetText: spec.requiredRebirthSeals + ' 枚轮回信物',
      met: tokens >= spec.requiredRebirthSeals, jumpSystem: 'world_boss' },
  ];
  const metCount = seals.filter(s => s.met).length;
  return { spec, seals, metCount, ready: metCount === seals.length,
    hasPendingArtifactChoice: !!state.reincarnationArtifacts?.pendingChoices.length };
}

export function canReincarnateByGate(state: GameState) {
  const gate = evaluateReincarnationGate(state);
  return gate.ready && !gate.hasPendingArtifactChoice;
}

// 输入为离世前的状态。重复预览已落档的候选不会重抽。
export function rollArtifactChoices(state: GameState, random = Math.random): ArtifactId[] {
  const { owned = {}, pendingChoices = [] } = state.reincarnationArtifacts ?? {};
  if (pendingChoices.length) return [...pendingChoices];
  const index = state.reincarnationCount + 1;
  const available = REINCARNATION_ARTIFACTS.filter(a => a.minRebirthIndex <= index);
  const pool = available.filter(a => !owned[a.id]);
  if (index === 1) return pool.map(a => a.id);
  if (!pool.length) pool.push(...available.filter(a => (owned[a.id] ?? 0) < MAX_ARTIFACT_STARS));
  const choices: ArtifactId[] = [];
  while (choices.length < 3 && pool.length) {
    const i = Math.min(pool.length - 1, Math.floor(random() * pool.length));
    choices.push(pool.splice(i, 1)[0].id);
  }
  return choices;
}

export function pickReincarnationArtifactPatch(state: GameState, id: ArtifactId): Partial<GameState> | null {
  const collection = state.reincarnationArtifacts;
  if (!collection?.pendingChoices.includes(id) || !Object.hasOwn(REINCARNATION_ARTIFACT_MAP, id)) return null;
  const stars = collection.owned[id] ?? 0;
  if (stars >= MAX_ARTIFACT_STARS) return null;
  return { reincarnationArtifacts: { owned: { ...collection.owned, [id]: stars + 1 }, pendingChoices: [] } };
}

export function upgradeReincarnationArtifactPatch(state: GameState, id: ArtifactId): Partial<GameState> | null {
  const a = state.reincarnationArtifacts;
  const stars = a?.owned[id];
  const wallet = state.worldBoss;
  if (!wallet || !a || !stars || stars >= MAX_ARTIFACT_STARS || a.pendingChoices.includes(id)) return null;
  const cost = ARTIFACT_UPGRADE_CRYSTAL_COST[stars];
  if (!cost || wallet.crystals < cost) return null;
  return { worldBoss: { ...wallet, crystals: wallet.crystals - cost },
    reincarnationArtifacts: { ...a, owned: { ...a.owned, [id]: stars + 1 } } };
}

// 各维度分别交给收益端或战前预算消费，避免把收藏、长生录重复乘入同一通道。
export function readArtifactAggregateBonuses(state: Collection & Partial<Pick<GameState, 'daoTiers' | 'daoMastery' | 'realmIndex'>>) {
  const owned = state.reincarnationArtifacts?.owned ?? {};
  const value = (id: ArtifactId) => artifactValue(state, id);
  const full = (id: ArtifactId) => owned[id] === MAX_ARTIFACT_STARS;
  const count = REINCARNATION_ARTIFACTS.filter(a => owned[a.id]).length;
  const bonds = [3, 6, 9].filter(n => n <= count);
  const collectionBonus = bonds.length * .05;
  const teamBonus = collectionBonus + Math.max(0, count - 1) * value('eternal_chronicle');
  const totalTier = DAO_IDS.reduce((n, id) =>
    n + effectiveDaoTier(state, id), 0);
  const mirror = value('spring_autumn_mirror') || 1;
  const bell = value('world_bell');
  const seal = value('star_myriad_seal');
  const bottle = owned.heaven_palm_bottle ?? 0;
  const anvil = owned.kunlun_forge_anvil ?? 0;
  return {
    count, bonds, collectionBonus, teamBonus,
    oldStageDamageMult: value('ten_thousand_swords_box') || 1,
    swordDomain: !!owned.ten_thousand_swords_box, swordRainInterval: full('ten_thousand_swords_box') ? 12 : 0,
    swordRadiusMult: full('ten_thousand_swords_box') ? 2 : 1,
    oldStageStride: full('spring_autumn_mirror') ? 10 : owned.spring_autumn_mirror ? 5 : 1,
    idleStonesMult: mirror * (1 + collectionBonus), cultivationMult: mirror * (1 + teamBonus),
    guardianRankLift: full('star_myriad_seal') ? 3 : seal ? 2 : 0, guardianStatBonus: seal,
    guardianFullRage: full('star_myriad_seal'),
    arrayAndHerbMult: value('heaven_palm_bottle') || 1,
    alchemyYieldMult: bottle ? 2 : 1, guaranteedFine: bottle === 5,
    alchemyFormationExpMult: bottle ? 1.8 + (bottle - 1) * .05 : 1,
    demonEncounterMult: owned.demon_blood_gourd ? 2 : 1, demonPoolBonus: value('demon_blood_gourd'),
    demonLossRate: owned.demon_blood_gourd ? .15 : .5, demonCrystalAndChest: full('demon_blood_gourd'),
    weaponLevelLift: value('kunlun_forge_anvil'), forgeJumpChanceMult: anvil ? 2 : 1,
    salvageMult: anvil ? 1.6 + (anvil - 1) * .15 : 1, forgePierceInterval: anvil === 5 ? 20 : 0,
    daoExpMult: value('primordial_dao_stele') || 1,
    daoDamageBonus: owned.primordial_dao_stele ? totalTier * .03 : 0,
    secondaryDaoShare: full('primordial_dao_stele') ? .5 : 0,
    ticketCapBonus: bell ? 2 : 0, extraTicketsPerDay: bell ? 1 : 0,
    raidCrystalBonus: (seal ? .25 : 0) + (full('world_bell') ? .4 : 0),
    worldBossMechanicMult: bell || 1, bellFinalSeconds: full('world_bell') ? 15 : 0,
    extraDestinySlots: owned.eternal_chronicle ? 1 : 0,
    mortalSealRelief: full('eternal_chronicle') ? .5 : 0,
  };
}
