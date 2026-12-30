import { FUTURE_HORIZON_SYSTEMS, REBIRTH_SEAL_CRYSTAL_COST, WORLD_BOSS_MAP, WORLD_BOSS_DAILY_TICKETS,
  type FutureHorizonStation } from '../data/playerLoopContract';
import type { GameState } from '../types/game';
import { evaluateReincarnationGate, readArtifactAggregateBonuses } from './reincarnationArtifactEngine';

export function readFutureHorizonStations(state: GameState, maxCount = 3): FutureHorizonStation[] {
  const wave = state.bestTowerWave;
  const realm = state.realmIndex;
  const gate = evaluateReincarnationGate(state);
  const { spec } = gate;
  const boss = WORLD_BOSS_MAP[spec.requiredWorldBossId];
  const crystals = state.worldBoss?.crystals ?? 0;
  const seals = state.worldBoss?.lifeRebirthSeals ?? 0;
  const required = Math.max(0, spec.requiredRebirthSeals - seals) * REBIRTH_SEAL_CRYSTAL_COST;
  const bonus = readArtifactAggregateBonuses(state);
  const daily = (WORLD_BOSS_DAILY_TICKETS + bonus.extraTicketsPerDay) *
    Math.round(boss.baseCrystalsPerRaid * .5 * (1 + bonus.raidCrystalBonus + (state.worldBoss?.records.red_furnace_lord?.everSlain ? .4 : 0)));
  const days = Math.ceil(Math.max(0, required - crystals) / daily);
  const stations: FutureHorizonStation[] = [];
  for (const station of FUTURE_HORIZON_SYSTEMS) {
    if (station.system === 'prestige') {
      if (!gate.ready && state.realmIndex < 11) stations.push({ ...station,
        id: spec.rebirthNumber === 1 ? station.id : 'horizon_rebirth_' + spec.rebirthNumber,
        title: spec.title + ' · 太古神器', unlockStage: spec.requiredTowerStage, unlockRealmIndex: spec.requiredRealmIndex,
        unlockConditionText: gate.seals.filter(s => !s.met).map(s => s.label + ' ' + s.targetText).join('、'),
        rewardHook: '自选跨世神器，已集齐 ' + gate.metCount + '/4 印',
        hoardResourceLabel: '镇世魂晶', hoardCurrent: crystals, hoardRecommended: required,
        hoardTip: days ? '按每日讨伐破 3 管估算，还需约 ' + days + ' 天（未计首破与首杀）' :
          required ? '魂晶已够，去镇世碑兑换剩余信物' : '轮回信物已齐' });
      continue;
    }
    if (station.system === 'world_boss') {
      if (wave < boss.raidUnlockStage) stations.push({ ...station,
        id: boss.order === 1 ? station.id : 'horizon_' + boss.id,
        title: '世界 BOSS · ' + boss.name, unlockStage: boss.raidUnlockStage,
        unlockRealmIndex: [3, 5, 7, 10][boss.order - 1],
        unlockConditionText: '通过第 ' + boss.raidUnlockStage + ' 关',
        hoardTip: '讨伐令每日至少补 2 枚，可攒 ' + (6 + bonus.ticketCapBonus) + ' 枚' });
      continue;
    }
    if (station.system === 'talents') {
      if (!state.starterGuardianPicked && realm < station.unlockRealmIndex && wave < station.unlockStage)
        stations.push({ ...station });
      continue;
    }
    if (realm >= station.unlockRealmIndex && wave >= station.unlockStage) continue;
    if (station.system === 'alchemy' || station.system === 'cave') {
      const herbs = state.herbs.green_spirit_grass ?? 0;
      stations.push({ ...station, hoardResourceLabel: '青灵草', hoardCurrent: herbs, hoardRecommended: 20,
        hoardTip: '已囤青灵草 ' + herbs + ' 株，建议留 20 株给丹房首炉' });
    } else stations.push({ ...station, hoardResourceLabel: '星核碎片', hoardCurrent: state.starCoreShards });
  }
  return stations.sort((a, b) => a.unlockStage - b.unlockStage).slice(0, Math.max(0, Math.floor(maxCount)));
}
