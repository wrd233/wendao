import { HERB_MAP } from '../data/herbs';
import { getRealmByIndex } from '../data/realms';
import { RELICS } from '../data/relicsAndTechniques';
import type { GameState, OfflineSummary } from '../types/game';
import { evaluateCaveGrid, hasElementBoost } from './caveGrid';
import { mutationBonus, mutationChance } from './farmEngine';
import { computeDerivedStats } from './modifierEngine';

const FULL_EFFICIENCY_CAP_SEC = 12 * 3600; // 基础满效离线 12 小时

export interface OfflineApplyResult {
  nextState: Partial<GameState>;
  summary: OfflineSummary;
}

/**
 * 确定性离线结算引擎：睡一晚醒来收灵田变异大菜、法宝温养、秘境拓印扫荡与岁月凝露
 */
export function calculateOfflineProgress(state: GameState, rawElapsedSec: number): OfflineApplyResult {
  const elapsedSec = Math.max(0, Math.floor(rawElapsedSec));
  const fullSec = Math.min(elapsedSec, FULL_EFFICIENCY_CAP_SEC);
  const overflowSec = Math.max(0, elapsedSec - FULL_EFFICIENCY_CAP_SEC);
  const effectiveSec = fullSec + overflowSec * 0.35;

  const caveEval = evaluateCaveGrid(state.caveGrid, hasElementBoost(state));
  const stats = computeDerivedStats(state, caveEval);
  const realm = getRealmByIndex(state.realmIndex);

  // 1. 灵气产出与溢出转【岁月凝露】
  const totalQiProduced = stats.qiPerSec * effectiveSec;
  const qiSpace = Math.max(0, realm.qiCap - state.qi);
  const qiGained = Math.min(totalQiProduced, qiSpace);
  const overflowQi = Math.max(0, totalQiProduced - qiGained);
  const daoSpLv = state.daoUpgrades.dao_spirit_cap ?? 0;
  const dewEfficiency = 1 + daoSpLv * 0.25;
  const timeDewGained = Math.floor((overflowQi / Math.max(25, stats.qiPerSec * 12)) * dewEfficiency);

  const nextQi = Math.min(realm.qiCap, state.qi + qiGained);
  const nextSpirit = Math.min(stats.spiritMax, state.spirit + stats.spiritPerSec * effectiveSec);

  // 2. 灵田成熟收获 + 五行变异掷骰
  const herbs = { ...state.herbs };
  const herbsHarvested: Record<string, number> = {};
  const mutatedHerbs: string[] = [];
  const discovered = new Set(state.discoveredCodex);
  const farmMutationBonus = mutationBonus(state.discoveredCodex);
  const newCodexUnlocked: string[] = [];

  const nextGrid = state.caveGrid.map((row, r) =>
    row.map((cell, c) => {
      if (cell.buildingId !== 'herb_plot' || !cell.farm?.herbId) return cell;
      const herb = HERB_MAP[cell.farm.herbId];
      if (!herb) return cell;
      const cellEval = caveEval.cells[r]?.[c];
      const growthMult = stats.herbGrowthSpeed * (cellEval?.efficiencyMult ?? 1);
      const totalProgress = cell.farm.progressSec + effectiveSec * growthMult;
      const harvests = Math.floor(totalProgress / herb.growthSec);
      const remainder = totalProgress % herb.growthSec;

      if (harvests > 0) {
        herbs[herb.id] = (herbs[herb.id] ?? 0) + harvests;
        herbsHarvested[herb.id] = (herbsHarvested[herb.id] ?? 0) + harvests;
        if (!discovered.has(herb.codexId)) {
          discovered.add(herb.codexId);
          newCodexUnlocked.push(herb.codexId);
        }

        // 变异判定（每次成熟掷骰一次，上限 20 次防卡顿）
        if (herb.mutatesIntoId) {
          const mutHerb = HERB_MAP[herb.mutatesIntoId];
          const mutChance = mutationChance(herb, cellEval?.generatesBonusCount ?? 0, farmMutationBonus);
          const rolls = Math.min(20, harvests);
          for (let i = 0; i < rolls; i++) {
            if (Math.random() < mutChance && mutHerb) {
              herbs[mutHerb.id] = (herbs[mutHerb.id] ?? 0) + 1;
              herbsHarvested[mutHerb.id] = (herbsHarvested[mutHerb.id] ?? 0) + 1;
              mutatedHerbs.push(mutHerb.name);
              if (!discovered.has(mutHerb.codexId)) {
                discovered.add(mutHerb.codexId);
                newCodexUnlocked.push(mutHerb.codexId);
              }
            }
          }
        }
      }

      return {
        ...cell,
        farm: {
          ...cell.farm,
          progressSec: remainder,
        },
      };
    }),
  );

  // 3. 庚金剑池法宝离线温养
  const relicSpiritExp = { ...state.relicSpiritExp };
  const relicSpiritGained =
    caveEval.swordPoolCount > 0 ? Math.floor((effectiveSec / 30) * caveEval.swordPoolCount * 3) : 0;
  if (relicSpiritGained > 0 && state.equippedRelics.length > 0) {
    for (const rid of state.equippedRelics) {
      relicSpiritExp[rid] = (relicSpiritExp[rid] ?? 0) + relicSpiritGained;
    }
  }

  // 4. 秘境拓印自动扫荡（离线出货惊喜！）
  const sweepRuns = state.imprintedSweepWave > 0 ? Math.floor(effectiveSec / 180) : 0;
  let spiritStonesGained = 0;
  const ownedRelics = new Set(state.ownedRelics);

  if (sweepRuns > 0) {
    spiritStonesGained = Math.floor(
      sweepRuns * (18 + state.imprintedSweepWave * 14) * stats.dropRateMultiplier,
    );
    // 离线有概率直接摸出未拥有的高阶古宝！
    const unownedRelics = RELICS.filter((r) => r.dropWave && state.imprintedSweepWave >= r.dropWave && !ownedRelics.has(r.id));
    if (unownedRelics.length > 0 && state.imprintedSweepWave >= 6) {
      const relicDropChance = Math.min(0.4, sweepRuns * 0.008 * stats.dropRateMultiplier);
      if (Math.random() < relicDropChance) {
        const picked = unownedRelics[Math.floor(Math.random() * unownedRelics.length)];
        ownedRelics.add(picked.id);
        if (!discovered.has(picked.codexId)) {
          discovered.add(picked.codexId);
          newCodexUnlocked.push(picked.codexId);
        }
      }
    }
  }

  const summary: OfflineSummary = {
    elapsedSec,
    effectiveSec,
    qiGained,
    timeDewGained,
    spiritStonesGained,
    herbsHarvested,
    mutatedHerbs,
    relicSpiritGained,
    sweepRuns,
    newCodexUnlocked,
  };

  return {
    nextState: {
      qi: nextQi,
      spirit: nextSpirit,
      timeDew: state.timeDew + timeDewGained,
      spiritStones: state.spiritStones + spiritStonesGained,
      caveGrid: nextGrid,
      herbs,
      relicSpiritExp,
      ownedRelics: Array.from(ownedRelics),
      discoveredCodex: Array.from(discovered),
    },
    summary,
  };
}
