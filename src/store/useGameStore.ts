import { create } from 'zustand';
import { inkSynth } from '../audio/inkSynth';
import { CAVE_BUILDING_MAP } from '../data/buildings';
import { DAO_UPGRADES } from '../data/destinies';
import { HERB_MAP } from '../data/herbs';
import { MERIDIAN_NODES } from '../data/meridians';
import { PILL_MAP } from '../data/pills';
import { getRealmByIndex } from '../data/realms';
import { RELIC_MAP, TECHNIQUE_MAP } from '../data/relicsAndTechniques';
import { createEmptyCaveGrid, evaluateCaveGrid, hasElementBoost } from '../engine/caveGrid';
import { computeDerivedStats } from '../engine/modifierEngine';
import { calculateOfflineProgress } from '../engine/offlineEngine';
import { calculatePrestigeDaoFruits, rollDestinyChoices } from '../engine/prestigeEngine';
import {
  advanceTribulation,
  gradeGoldenCore,
  meetsBreakthroughRequirements,
  spiritGuardCost,
  startTribulation,
  TRIBULATION_GUARD_WINDOW,
} from '../engine/tribulationEngine';
import type { FireMode, GameState, LogEntry, SystemId } from '../types/game';
import { formatDuration, formatNumber } from '../utils/format';

const SAVE_KEY = 'wendao_changsheng_save_v1';
const SCHEMA_VERSION = 1;

function makeLog(kind: LogEntry['kind'], text: string): LogEntry {
  return {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    timestamp: Date.now(),
    kind,
    text,
  };
}

function createInitialState(): GameState {
  const now = Date.now();
  return {
    schemaVersion: SCHEMA_VERSION,
    lastSavedAt: now,
    activeTab: 'meridian',
    unlockedSystems: ['meridian', 'combat', 'codex'],
    soundEnabled: true,
    screenShakeEnabled: true,

    realmIndex: 0,
    goldenCoreGrade: 0,
    tribulationFoundation: 0,
    tribulation: null,
    tribulationResult: null,
    qi: 20,
    spirit: 10,
    spiritStones: 60,
    pillToxicity: 0,
    heartDemon: 0,
    timeDew: 3, // 赠送少量岁月凝露方便新玩家体验加速
    timeWarpRemainingSec: 0,

    unlockedMeridians: ['dantian'],
    meridianFlowFocus: 'qi',

    caveGrid: createEmptyCaveGrid(5),
    selectedBuildingId: 'spirit_spring',
    selectedSeedId: 'green_spirit_grass',

    herbs: { green_spirit_grass: 4, corrosive_vine: 2 },
    pills: {},
    alchemy: {
      fireMode: 'gentle',
      selectedRecipeId: 'qi_gathering_pill',
      autoCraft: false,
      furnaceInstability: 0,
      craftProgress: 0,
    },

    unlockedTechniques: ['tech_qingyun_sword'],
    equippedTechniques: ['tech_qingyun_sword'],
    ownedRelics: ['relic_wooden_sword'],
    equippedRelics: ['relic_wooden_sword'],
    relicSpiritExp: { relic_wooden_sword: 0 },

    bestTowerWave: 0,
    imprintedSweepWave: 0,

    discoveredCodex: ['codex_herb_green', 'codex_relic_bamboo', 'codex_tech_qingyun'],

    reincarnationCount: 0,
    daoFruits: 0,
    daoUpgrades: {},
    activeDestinyId: null,
    pendingDestinyChoices: [],
    inheritedRelicId: null,

    pendingOfflineSummary: null,
    logs: [makeLog('info', '初入仙途，一盏玄灯伴身。先引气冲开穴位，或前往秘境试剑！')],
  };
}

function loadSavedState(): GameState {
  const fallback = createInitialState();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<GameState>;
    const merged: GameState = {
      ...fallback,
      ...parsed,
      alchemy: { ...fallback.alchemy, ...(parsed.alchemy ?? {}) },
      caveGrid: parsed.caveGrid?.length === 5 ? parsed.caveGrid : fallback.caveGrid,
      pendingOfflineSummary: null,
      tribulationResult: null,
    };

    const now = Date.now();
    const elapsedSec = Math.max(0, Math.floor((now - (merged.lastSavedAt || now)) / 1000));
    if (elapsedSec >= 60) {
      const { nextState, summary } = calculateOfflineProgress(merged, elapsedSec);
      return {
        ...merged,
        ...nextState,
        lastSavedAt: now,
        // 离线 ≥ 10 分钟弹出仪式感满满的《出关简报》
        pendingOfflineSummary: elapsedSec >= 600 ? summary : null,
      };
    }
    return { ...merged, lastSavedAt: now };
  } catch {
    return fallback;
  }
}

function finishBreakthrough(state: GameState, insight: number): Partial<GameState> {
  const current = getRealmByIndex(state.realmIndex);
  const next = getRealmByIndex(state.realmIndex + 1);
  const grade = next.id === 'golden_core_1'
    ? gradeGoldenCore(state, evaluateCaveGrid(state.caveGrid).hasFiveElementCycle, insight)
    : state.goldenCoreGrade;
  const foundationGain = next.tribulation ? 1 + Math.min(6, Math.floor(insight / 3)) : 0;
  const coreMessage = next.id === 'golden_core_1' ? ` 凝成【${grade}品金丹】！` : '';
  return {
    realmIndex: next.index,
    goldenCoreGrade: grade,
    qi: Math.max(0, state.qi - current.breakthroughReq.qi * 0.65),
    spiritStones: state.spiritStones - (current.breakthroughReq.spiritStones ?? 0),
    unlockedSystems: Array.from(new Set([...state.unlockedSystems, ...next.unlocksSystems])),
    tribulationFoundation: state.tribulationFoundation + foundationGain,
    tribulation: null,
    tribulationResult: next.tribulation ? { targetRealmIndex: next.index, success: true, foundationGain } : null,
    logs: [makeLog('breakthrough', `晋升【${next.name}】！${coreMessage}`), ...state.logs].slice(0, 40),
  };
}

export interface GameActions {
  tick: (dtSec: number) => void;
  setActiveTab: (tab: SystemId) => void;
  toggleSound: () => void;
  toggleScreenShake: () => void;
  manualMeditate: () => void;
  unlockMeridian: (nodeId: string) => void;
  setMeridianFlowFocus: (focus: 'qi' | 'sword' | 'spirit') => void;
  attemptBreakthrough: () => void;
  guardTribulation: (guard: 'spirit' | 'relic') => void;
  dismissTribulationResult: () => void;

  // 洞府与灵田
  selectBuilding: (buildingId: string | null) => void;
  selectSeed: (herbId: string) => void;
  clickCaveCell: (row: number, col: number) => void;
  infuseQiIntoFarm: (row: number, col: number) => void;

  // 炼丹与丹毒
  setFireMode: (mode: FireMode) => void;
  selectRecipe: (pillId: string) => void;
  toggleAutoCraft: () => void;
  craftPillNow: () => void;
  suppressFurnaceWithSpirit: () => void;
  consumePill: (pillId: string) => void;

  // 功法与法宝
  unlockTechnique: (techId: string) => void;
  toggleEquipTechnique: (techId: string) => void;
  toggleEquipRelic: (relicId: string) => void;

  // 秘境战斗结算与拓印
  recordCombatProgress: (
    waveReached: number,
    loot: { spiritStones: number; herbs: Record<string, number> },
  ) => void;
  imprintBestWave: () => void;

  // 离线简报 & 岁月凝露加速 & 调试模拟过夜
  dismissOfflineSummary: () => void;
  useTimeDewWarp: () => void;
  simulateOfflineHours: (hours: number) => void;

  // 兵解转生
  buyDaoUpgrade: (upgradeId: string) => void;
  setInheritedRelic: (relicId: string | null) => void;
  performReincarnation: () => void;
  chooseDestiny: (destinyId: string) => void;

  // 存档管理
  saveNow: () => void;
  exportSaveBase64: () => string;
  importSaveBase64: (code: string) => boolean;
  hardReset: () => void;
}

export const useGameStore = create<GameState & GameActions>((set, get) => ({
  ...loadSavedState(),

  tick: (dtSec) => {
    const previousTrial = get().tribulation;
    set((state) => {
      const timeScale = state.timeWarpRemainingSec > 0 ? 5 : 1;
      const effDt = dtSec * timeScale;
      const caveEval = evaluateCaveGrid(state.caveGrid, hasElementBoost(state));
      const stats = computeDerivedStats(state, caveEval);
      const realm = getRealmByIndex(state.realmIndex);

      const qiDelta = stats.qiPerSec * effDt;
      const rawNextQi = state.qi + qiDelta;
      const overflowQi = Math.max(0, rawNextQi - realm.qiCap);
      const nextQi = Math.min(realm.qiCap, rawNextQi);

      // 溢出灵气缓慢化为岁月凝露
      let nextDew = state.timeDew;
      if (overflowQi > 0) {
        nextDew += overflowQi / Math.max(120, realm.qiCap * 0.25);
      }

      const nextSpirit = Math.min(stats.spiritMax, state.spirit + stats.spiritPerSec * effDt);

      // 丹毒缓慢自然代谢（拥有化毒真经或万毒圣体时代谢大幅减慢以保层数）
      const keepTox =
        state.equippedTechniques.includes('tech_poison_sutra') ||
        state.activeDestinyId === 'destiny_toxic_body';
      const toxDecay = keepTox ? 0.08 : 0.65;
      const nextTox = Math.max(0, state.pillToxicity - toxDecay * effDt);

      // 灵田实时推进生长（成熟后可点击收获或自动收获）
      const herbs = { ...state.herbs };
      const discovered = new Set(state.discoveredCodex);
      let gridChanged = false;
      const nextGrid = state.caveGrid.map((row, r) =>
        row.map((cell, c) => {
          if (cell.buildingId !== 'herb_plot' || !cell.farm?.herbId) return cell;
          const herb = HERB_MAP[cell.farm.herbId];
          if (!herb) return cell;
          const mult = stats.herbGrowthSpeed * (caveEval.cells[r]?.[c]?.efficiencyMult ?? 1);
          const nextProg = cell.farm.progressSec + effDt * mult;
          gridChanged = true;
          if (nextProg >= herb.growthSec) {
            herbs[herb.id] = (herbs[herb.id] ?? 0) + 1;
            discovered.add(herb.codexId);
            // 变异检查
            if (herb.mutatesIntoId) {
              const mutChance = 0.08 + 0.06 * (caveEval.cells[r]?.[c]?.generatesBonusCount ?? 0);
              if (Math.random() < mutChance) {
                const mut = HERB_MAP[herb.mutatesIntoId];
                if (mut) {
                  herbs[mut.id] = (herbs[mut.id] ?? 0) + 1;
                  discovered.add(mut.codexId);
                }
              }
            }
            return { ...cell, farm: { ...cell.farm, progressSec: nextProg - herb.growthSec } };
          }
          return { ...cell, farm: { ...cell.farm, progressSec: nextProg } };
        }),
      );

      // 剑池法宝灵性温养
      const relicSpiritExp = { ...state.relicSpiritExp };
      if (caveEval.swordPoolCount > 0) {
        for (const rid of state.equippedRelics) {
          relicSpiritExp[rid] = (relicSpiritExp[rid] ?? 0) + effDt * 0.25 * caveEval.swordPoolCount;
        }
      }

      // 自动炼丹炉推进
      let alchemy = state.alchemy;
      const pills = { ...state.pills };
      if (alchemy.autoCraft && state.unlockedSystems.includes('alchemy')) {
        const recipe = PILL_MAP[alchemy.selectedRecipeId];
        const hasIng =
          recipe &&
          Object.entries(recipe.ingredients).every(([hid, need]) => (herbs[hid] ?? 0) >= need);
        if (recipe && hasIng) {
          const nextProg = alchemy.craftProgress + effDt * 22;
          const nextInstab = Math.min(
            100,
            alchemy.furnaceInstability +
              effDt * (alchemy.fireMode === 'fierce' ? 14 : alchemy.fireMode === 'demonic' ? 22 : 4),
          );
          if (nextProg >= 100) {
            for (const [hid, need] of Object.entries(recipe.ingredients)) {
              herbs[hid] = (herbs[hid] ?? 0) - need;
            }
            const failChance =
              Math.max(0.05, 1 - recipe.baseSuccessRate - stats.alchemyQualityBonus) +
              (alchemy.fireMode === 'demonic' ? 0.35 : 0) +
              caveEval.wastePillToxicityBonus * 0.4;
            if (Math.random() < failChance) {
              pills.waste_pill = (pills.waste_pill ?? 0) + (caveEval.wastePillToxicityBonus > 0 ? 2 : 1);
            } else {
              const yieldCount = alchemy.fireMode === 'fierce' && Math.random() < 0.45 ? 2 : 1;
              pills[recipe.id] = (pills[recipe.id] ?? 0) + yieldCount;
            }
            alchemy = { ...alchemy, craftProgress: 0, furnaceInstability: 0 };
          } else {
            alchemy = { ...alchemy, craftProgress: nextProg, furnaceInstability: nextInstab };
          }
        }
      }

      return {
        qi: nextQi,
        spirit: nextSpirit,
        timeDew: nextDew,
        pillToxicity: nextTox,
        timeWarpRemainingSec: Math.max(0, state.timeWarpRemainingSec - dtSec),
        caveGrid: gridChanged ? nextGrid : state.caveGrid,
        herbs,
        pills,
        alchemy,
        relicSpiritExp,
        discoveredCodex: Array.from(discovered),
      };
    });
    if (!previousTrial) return;
    const state = get();
    const strain = Math.max(0, Math.min(4, Math.floor((state.pillToxicity + state.heartDemon) / 120))
      - Math.floor(state.tribulationFoundation / 4));
    const { trial, outcome } = advanceTribulation(previousTrial, dtSec, strain);
    if (outcome === 'waiting') {
      set({ tribulation: trial });
      return;
    }

    if (outcome === 'success') {
      set(finishBreakthrough(state, trial.insight));
      inkSynth.playBreakthrough();
    } else {
      inkSynth.playThunder();
      if (outcome === 'failed') {
        const loss = getRealmByIndex(state.realmIndex).breakthroughReq.qi * 0.1;
        set({
          qi: Math.max(0, state.qi - loss),
          tribulation: null,
          tribulationResult: { targetRealmIndex: trial.targetRealmIndex, success: false, foundationGain: 0 },
        });
      } else {
        set({ tribulation: trial });
      }
    }
    get().saveNow();
  },

  setActiveTab: (tab) => set({ activeTab: tab }),

  toggleSound: () =>
    set((s) => {
      const next = !s.soundEnabled;
      inkSynth.enabled = next;
      return { soundEnabled: next };
    }),

  toggleScreenShake: () => {
    set((state) => ({ screenShakeEnabled: !state.screenShakeEnabled }));
    get().saveNow();
  },

  manualMeditate: () => {
    set((s) => {
      const stats = computeDerivedStats(s);
      const realm = getRealmByIndex(s.realmIndex);
      const gain = Math.max(6, stats.qiPerSec * 1.4);
      inkSynth.playChime(0);
      return { qi: Math.min(realm.qiCap, s.qi + gain) };
    });
  },

  unlockMeridian: (nodeId) => {
    set((s) => {
      if (s.unlockedMeridians.includes(nodeId)) return s;
      const node = MERIDIAN_NODES.find((n) => n.id === nodeId);
      if (!node) return s;
      const parentsOk = node.parents.every((p) => s.unlockedMeridians.includes(p));
      if (!parentsOk || s.qi < node.qiCost) return s;
      inkSynth.playChime(3);
      return {
        qi: s.qi - node.qiCost,
        unlockedMeridians: [...s.unlockedMeridians, nodeId],
        logs: [makeLog('info', `冲开穴位【${node.name}】：${node.description}`), ...s.logs].slice(0, 40),
      };
    });
  },

  setMeridianFlowFocus: (focus) => {
    inkSynth.playChime(1);
    set({ meridianFlowFocus: focus });
  },

  attemptBreakthrough: () => {
    const state = get();
    if (!meetsBreakthroughRequirements(state) || state.tribulationResult) return;
    const next = getRealmByIndex(state.realmIndex + 1);
    if (next.tribulation) {
      set({ tribulation: startTribulation(state) });
      inkSynth.playChime(1);
    } else {
      set(finishBreakthrough(state, 0));
      inkSynth.playBreakthrough();
    }
    get().saveNow();
  },

  guardTribulation: (guard) => {
    const state = get();
    const trial = state.tribulation;
    if (!trial || trial.guard || trial.strikeTimeLeft > TRIBULATION_GUARD_WINDOW) return;
    const cost = guard === 'spirit' ? spiritGuardCost(trial.targetRealmIndex) : 0;
    if (state.spirit < cost || (guard === 'relic' && trial.relicCharges === 0)) return;
    set({
      spirit: state.spirit - cost,
      tribulation: { ...trial, guard, relicCharges: trial.relicCharges - Number(guard === 'relic') },
    });
    inkSynth.playChime(3);
    get().saveNow();
  },

  dismissTribulationResult: () => set({ tribulationResult: null }),

  selectBuilding: (buildingId) => set({ selectedBuildingId: buildingId }),
  selectSeed: (herbId) => set({ selectedSeedId: herbId }),

  clickCaveCell: (row, col) => {
    set((s) => {
      const cell = s.caveGrid[row]?.[col];
      if (!cell) return s;

      // 拆除模式
      if (s.selectedBuildingId === null) {
        if (!cell.buildingId) return s;
        const refund = Math.floor((CAVE_BUILDING_MAP[cell.buildingId]?.costStones ?? 0) * 0.6);
        const nextGrid = s.caveGrid.map((r, ri) =>
          r.map((c, ci) => (ri === row && ci === col ? { row, col, buildingId: null } : c)),
        );
        return { caveGrid: nextGrid, spiritStones: s.spiritStones + refund };
      }

      // 若格子已是灵田，点击则种下当前选中种子
      if (cell.buildingId === 'herb_plot') {
        const herb = HERB_MAP[s.selectedSeedId];
        if (!herb || s.spiritStones < herb.seedCostStones) return s;
        const nextGrid = s.caveGrid.map((r, ri) =>
          r.map((c, ci) =>
            ri === row && ci === col
              ? { ...c, farm: { herbId: herb.id, plantedAt: Date.now(), progressSec: 0 } }
              : c,
          ),
        );
        inkSynth.playChime(2);
        return {
          caveGrid: nextGrid,
          spiritStones: s.spiritStones - herb.seedCostStones,
          logs: [makeLog('info', `灵田播下【${herb.name}】（成熟需 ${formatDuration(herb.growthSec)}）。`), ...s.logs].slice(0, 40),
        };
      }

      // 空格子建造建筑
      if (!cell.buildingId && s.selectedBuildingId) {
        const b = CAVE_BUILDING_MAP[s.selectedBuildingId];
        if (!b || s.spiritStones < b.costStones) return s;
        const nextGrid = s.caveGrid.map((r, ri) =>
          r.map((c, ci) =>
            ri === row && ci === col
              ? {
                  row,
                  col,
                  buildingId: b.id,
                  farm:
                    b.role === 'farm'
                      ? { herbId: 'green_spirit_grass', plantedAt: Date.now(), progressSec: 0 }
                      : undefined,
                }
              : c,
          ),
        );
        inkSynth.playChime(4);
        return {
          caveGrid: nextGrid,
          spiritStones: s.spiritStones - b.costStones,
        };
      }
      return s;
    });
  },

  infuseQiIntoFarm: (row, col) => {
    set((s) => {
      const cell = s.caveGrid[row]?.[col];
      if (!cell || cell.buildingId !== 'herb_plot' || !cell.farm?.herbId) return s;
      const costQi = Math.max(80, s.qi * 0.2);
      if (s.qi < costQi) return s;
      const herb = HERB_MAP[cell.farm.herbId];
      if (!herb) return s;
      const nextGrid = s.caveGrid.map((r, ri) =>
        r.map((c, ci) =>
          ri === row && ci === col && c.farm
            ? { ...c, farm: { ...c.farm, progressSec: c.farm.progressSec + herb.growthSec * 0.35 } }
            : c,
        ),
      );
      inkSynth.playChime(5);
      return {
        qi: s.qi - costQi,
        caveGrid: nextGrid,
        logs: [makeLog('info', `以真元灌注灵田，消耗 ${formatNumber(costQi)} 灵气催熟 35% 进度！`), ...s.logs].slice(0, 40),
      };
    });
  },

  setFireMode: (mode) => set((s) => ({ alchemy: { ...s.alchemy, fireMode: mode } })),
  selectRecipe: (pillId) => set((s) => ({ alchemy: { ...s.alchemy, selectedRecipeId: pillId } })),
  toggleAutoCraft: () =>
    set((s) => ({ alchemy: { ...s.alchemy, autoCraft: !s.alchemy.autoCraft } })),

  craftPillNow: () => {
    set((s) => {
      const recipe = PILL_MAP[s.alchemy.selectedRecipeId];
      if (!recipe) return s;
      const hasAll = Object.entries(recipe.ingredients).every(
        ([hid, need]) => (s.herbs[hid] ?? 0) >= need,
      );
      if (!hasAll) return s;

      const herbs = { ...s.herbs };
      for (const [hid, need] of Object.entries(recipe.ingredients)) {
        herbs[hid] -= need;
      }

      const stats = computeDerivedStats(s);
      const caveEval = evaluateCaveGrid(s.caveGrid);
      const pills = { ...s.pills };
      const failChance =
        Math.max(0.05, 1 - recipe.baseSuccessRate - stats.alchemyQualityBonus) +
        (s.alchemy.fireMode === 'fierce' ? 0.18 : s.alchemy.fireMode === 'demonic' ? 0.45 : 0) +
        caveEval.wastePillToxicityBonus * 0.45;

      const failed = Math.random() < failChance;
      if (failed) {
        const wasteYield = caveEval.wastePillToxicityBonus > 0 ? 2 : 1;
        pills.waste_pill = (pills.waste_pill ?? 0) + wasteYield;
        inkSynth.playThunder();
        return {
          herbs,
          pills,
          alchemy: { ...s.alchemy, furnaceInstability: Math.min(100, s.alchemy.furnaceInstability + 30) },
          logs: [
            makeLog('alchemy', `丹炉一震！炼制炸炉，凝出【焦黑废丹】×${wasteYield}（邪修狂喜）。`),
            ...s.logs,
          ].slice(0, 40),
        };
      }

      const yieldCount = s.alchemy.fireMode === 'fierce' && Math.random() < 0.5 ? 2 : 1;
      pills[recipe.id] = (pills[recipe.id] ?? 0) + yieldCount;
      inkSynth.playChime(4);
      return {
        herbs,
        pills,
        logs: [makeLog('alchemy', `丹香四溢！成丹【${recipe.name}】×${yieldCount}。`), ...s.logs].slice(0, 40),
      };
    });
  },

  suppressFurnaceWithSpirit: () => {
    set((s) => {
      const recipe = PILL_MAP[s.alchemy.selectedRecipeId];
      const cost = recipe?.spiritCostToSuppress ?? 25;
      if (s.spirit < cost) return s;
      const pills = { ...s.pills };
      if (recipe) {
        pills[recipe.id] = (pills[recipe.id] ?? 0) + 1;
      }
      inkSynth.playBreakthrough();
      return {
        spirit: s.spirit - cost,
        pills,
        alchemy: { ...s.alchemy, furnaceInstability: 0 },
        logs: [
          makeLog('alchemy', `以 ${cost} 点神识强行镇压丹火！化险为夷直出极品【${recipe?.name ?? '灵丹'}】！`),
          ...s.logs,
        ].slice(0, 40),
      };
    });
  },

  consumePill: (pillId) => {
    set((s) => {
      if ((s.pills[pillId] ?? 0) <= 0) return s;
      const pill = PILL_MAP[pillId];
      if (!pill) return s;
      const realm = getRealmByIndex(s.realmIndex);
      const stats = computeDerivedStats(s);
      const pills = { ...s.pills, [pillId]: s.pills[pillId] - 1 };

      const nextQi = Math.min(realm.qiCap, s.qi + (pill.effects.qiGain ?? 0));
      const nextSpirit = Math.min(stats.spiritMax, s.spirit + (pill.effects.spiritGain ?? 0));
      const toxChange = pill.effects.toxicityDelta ?? pill.baseToxicity;
      const nextTox = Math.max(0, s.pillToxicity + toxChange);

      inkSynth.playChime(2);
      return {
        pills,
        qi: nextQi,
        spirit: nextSpirit,
        pillToxicity: nextTox,
        logs: [
          makeLog(
            'alchemy',
            `吞服【${pill.name}】，当前丹毒 ${Math.floor(nextTox)} 层。`,
          ),
          ...s.logs,
        ].slice(0, 40),
      };
    });
  },

  unlockTechnique: (techId) => {
    set((s) => {
      if (s.unlockedTechniques.includes(techId)) return s;
      const tech = TECHNIQUE_MAP[techId];
      if (!tech || s.spiritStones < tech.unlockCostStones) return s;
      const discovered = Array.from(new Set([...s.discoveredCodex, tech.codexId]));
      inkSynth.playBreakthrough();
      return {
        spiritStones: s.spiritStones - tech.unlockCostStones,
        unlockedTechniques: [...s.unlockedTechniques, techId],
        equippedTechniques:
          s.equippedTechniques.length < 3
            ? [...s.equippedTechniques, techId]
            : s.equippedTechniques,
        discoveredCodex: discovered,
        logs: [makeLog('loot', `参悟功法【${tech.name}】并收录《万象仙录》！`), ...s.logs].slice(0, 40),
      };
    });
  },

  toggleEquipTechnique: (techId) => {
    set((s) => {
      if (!s.unlockedTechniques.includes(techId)) return s;
      const exists = s.equippedTechniques.includes(techId);
      if (exists) {
        return { equippedTechniques: s.equippedTechniques.filter((id) => id !== techId) };
      }
      if (s.equippedTechniques.length >= 3) return s;
      return { equippedTechniques: [...s.equippedTechniques, techId] };
    });
  },

  toggleEquipRelic: (relicId) => {
    set((s) => {
      if (!s.ownedRelics.includes(relicId)) return s;
      const exists = s.equippedRelics.includes(relicId);
      if (exists) {
        return { equippedRelics: s.equippedRelics.filter((id) => id !== relicId) };
      }
      if (s.equippedRelics.length >= 2) return s;
      return { equippedRelics: [...s.equippedRelics, relicId] };
    });
  },

  recordCombatProgress: (waveReached, loot) => {
    set((s) => {
      const herbs = { ...s.herbs };
      const discovered = new Set(s.discoveredCodex);
      for (const [hid, cnt] of Object.entries(loot.herbs)) {
        herbs[hid] = (herbs[hid] ?? 0) + cnt;
        const h = HERB_MAP[hid];
        if (h) discovered.add(h.codexId);
      }

      // 里程碑波次直接掉落流派古宝！
      const ownedRelics = new Set(s.ownedRelics);
      const logs = [...s.logs];
      if (waveReached >= 6 && !ownedRelics.has('relic_venom_gourd')) {
        ownedRelics.add('relic_venom_gourd');
        discovered.add(RELIC_MAP.relic_venom_gourd.codexId);
        logs.unshift(makeLog('loot', '秘境奇遇！斩获史诗古宝【幽冥万毒葫芦】！'));
      }
      if (waveReached >= 12 && !ownedRelics.has('relic_star_cannon')) {
        ownedRelics.add('relic_star_cannon');
        discovered.add(RELIC_MAP.relic_star_cannon.codexId);
        logs.unshift(makeLog('loot', '秘境奇遇！斩获绝世古宝【聚灵星轨阵盘】！'));
      }

      return {
        bestTowerWave: Math.max(s.bestTowerWave, waveReached),
        spiritStones: s.spiritStones + loot.spiritStones,
        herbs,
        ownedRelics: Array.from(ownedRelics),
        discoveredCodex: Array.from(discovered),
        logs: logs.slice(0, 40),
      };
    });
  },

  imprintBestWave: () => {
    set((s) => {
      if (s.bestTowerWave <= s.imprintedSweepWave) return s;
      inkSynth.playChime(5);
      return {
        imprintedSweepWave: s.bestTowerWave,
        logs: [
          makeLog('info', `成功拓印锁妖塔第 ${s.bestTowerWave} 层战绩，今后离线扫荡将按此效率爆宝！`),
          ...s.logs,
        ].slice(0, 40),
      };
    });
  },

  dismissOfflineSummary: () => set({ pendingOfflineSummary: null }),

  useTimeDewWarp: () => {
    set((s) => {
      if (s.timeDew < 1) return s;
      inkSynth.playChime(4);
      return {
        timeDew: s.timeDew - 1,
        timeWarpRemainingSec: s.timeWarpRemainingSec + 60,
        logs: [makeLog('info', '引动 1 滴【岁月凝露】，洞府与丹炉进入 5× 流速 60 秒！'), ...s.logs].slice(0, 40),
      };
    });
  },

  simulateOfflineHours: (hours) => {
    set((s) => {
      const { nextState, summary } = calculateOfflineProgress(s, hours * 3600);
      inkSynth.playBreakthrough();
      return {
        ...nextState,
        pendingOfflineSummary: summary,
      };
    });
  },

  buyDaoUpgrade: (upgradeId) => {
    set((s) => {
      const cfg = DAO_UPGRADES.find((u) => u.id === upgradeId);
      if (!cfg) return s;
      const lv = s.daoUpgrades[upgradeId] ?? 0;
      if (lv >= cfg.maxLevel) return s;
      const cost = Math.floor(cfg.baseCost * Math.pow(cfg.costMult, lv));
      if (s.daoFruits < cost) return s;
      inkSynth.playChime(5);
      return {
        daoFruits: s.daoFruits - cost,
        daoUpgrades: { ...s.daoUpgrades, [upgradeId]: lv + 1 },
      };
    });
  },

  setInheritedRelic: (relicId) => set({ inheritedRelicId: relicId }),

  performReincarnation: () => {
    set((s) => {
      const gained = calculatePrestigeDaoFruits(s);
      const base = createInitialState();
      const keptRelics = Array.from(
        new Set(['relic_wooden_sword', ...(s.inheritedRelicId ? [s.inheritedRelicId] : [])]),
      );
      const choices = rollDestinyChoices(3);
      inkSynth.playBreakthrough();

      return {
        ...base,
        soundEnabled: s.soundEnabled,
        screenShakeEnabled: s.screenShakeEnabled,
        // 跨世永久保留
        discoveredCodex: s.discoveredCodex,
        reincarnationCount: s.reincarnationCount + 1,
        daoFruits: s.daoFruits + gained,
        daoUpgrades: s.daoUpgrades,
        inheritedRelicId: s.inheritedRelicId,
        ownedRelics: keptRelics,
        equippedRelics: keptRelics.slice(0, 2),
        relicSpiritExp: s.relicSpiritExp,
        pendingDestinyChoices: choices,
        unlockedSystems: ['meridian', 'combat', 'codex', 'prestige'],
        activeTab: 'prestige',
        logs: [
          makeLog(
            'prestige',
            `第 ${s.reincarnationCount + 1} 世兵解重修！斩获 ${gained} 枚【历世道果】，请选择本世肉鸽先天命格！`,
          ),
        ],
      };
    });
    get().saveNow();
  },

  chooseDestiny: (destinyId) => {
    set((s) => ({
      activeDestinyId: destinyId,
      pendingDestinyChoices: [],
      activeTab: 'meridian',
      logs: [makeLog('prestige', '先天命格已定，携前世图鉴与护道法宝重踏仙途！'), ...s.logs].slice(0, 40),
    }));
    get().saveNow();
  },

  saveNow: () => {
    if (typeof window === 'undefined') return;
    const state = get();
    const serializable: GameState = {
      schemaVersion: SCHEMA_VERSION,
      lastSavedAt: Date.now(),
      activeTab: state.activeTab,
      unlockedSystems: state.unlockedSystems,
      soundEnabled: state.soundEnabled,
      screenShakeEnabled: state.screenShakeEnabled,
      realmIndex: state.realmIndex,
      goldenCoreGrade: state.goldenCoreGrade,
      tribulationFoundation: state.tribulationFoundation,
      tribulation: state.tribulation,
      tribulationResult: null,
      qi: state.qi,
      spirit: state.spirit,
      spiritStones: state.spiritStones,
      pillToxicity: state.pillToxicity,
      heartDemon: state.heartDemon,
      timeDew: state.timeDew,
      timeWarpRemainingSec: state.timeWarpRemainingSec,
      unlockedMeridians: state.unlockedMeridians,
      meridianFlowFocus: state.meridianFlowFocus,
      caveGrid: state.caveGrid,
      selectedBuildingId: state.selectedBuildingId,
      selectedSeedId: state.selectedSeedId,
      herbs: state.herbs,
      pills: state.pills,
      alchemy: state.alchemy,
      unlockedTechniques: state.unlockedTechniques,
      equippedTechniques: state.equippedTechniques,
      ownedRelics: state.ownedRelics,
      equippedRelics: state.equippedRelics,
      relicSpiritExp: state.relicSpiritExp,
      bestTowerWave: state.bestTowerWave,
      imprintedSweepWave: state.imprintedSweepWave,
      discoveredCodex: state.discoveredCodex,
      reincarnationCount: state.reincarnationCount,
      daoFruits: state.daoFruits,
      daoUpgrades: state.daoUpgrades,
      activeDestinyId: state.activeDestinyId,
      pendingDestinyChoices: state.pendingDestinyChoices,
      inheritedRelicId: state.inheritedRelicId,
      pendingOfflineSummary: null,
      logs: state.logs.slice(0, 25),
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(serializable));
  },

  exportSaveBase64: () => {
    get().saveNow();
    const raw = localStorage.getItem(SAVE_KEY) ?? '{}';
    return btoa(unescape(encodeURIComponent(raw)));
  },

  importSaveBase64: (code) => {
    try {
      const json = decodeURIComponent(escape(atob(code.trim())));
      const parsed = JSON.parse(json) as GameState;
      if (typeof parsed.realmIndex !== 'number') return false;
      localStorage.setItem(SAVE_KEY, json);
      set({ ...loadSavedState() });
      return true;
    } catch {
      return false;
    }
  },

  hardReset: () => {
    localStorage.removeItem(SAVE_KEY);
    set(createInitialState());
  },
}));
