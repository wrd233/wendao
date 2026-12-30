import { inkSynth } from '../../audio/inkSynth';
import { RELIC_MAP, TECHNIQUE_MAP } from '../../data/relicsAndTechniques';
import { immortalProtection } from '../../engine/ascensionEngine';
import { CombatEngine, type CombatCallbacks, type TowerReport } from '../../engine/combat/CombatEngine';
import { latestTowerCheckpoint, towerWorldLimit } from '../../engine/combat/runRules';
import { karmaBattleProfile } from '../../engine/karmaEngine';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { towerBenefits } from '../../engine/towerProgress';
import type { CombatHudSnapshot, CombatLoot, CombatProfile } from '../../types/combat';
import type { GameState } from '../../types/game';

const strokes = {
  flying_sword: 'sword', heavy_melee: 'heavy', venom_aura: 'poison', thunder_cast: 'thunder', orbit_array: 'star',
} as const;

function emptyPouch() {
  return { stones: 0, herbs: 0, essence: 0, dao: 0, mastery: 0, deduction: 0, spent: 0 };
}

export interface DreamVision {
  hud: CombatHudSnapshot;
  finds: ReturnType<typeof emptyPouch>;
  profile: CombatProfile;
}

// 层中拾到的灵物还在 runLoot；收招、过层后才转入囊中。只合看，不提前花用。
export function dreamFinds({ hud: { runLoot }, finds, profile }: DreamVision) {
  const gifts: [string, number][] = [
    ['灵石', profile.spiritStones + runLoot.spiritStones],
    ['灵草', finds.herbs + Object.values(runLoot.herbs).reduce((sum, n) => sum + n, 0)],
    ['道韵', finds.dao + (runLoot.daoEssence ?? 0)],
    ['器魄', finds.essence], ['临战道悟', finds.mastery], ['推演点', finds.deduction],
  ];
  return gifts.filter(([, amount]) => amount > 0).map(([name, amount]) => `${name} ${amount}`).join(' · ');
}

// 只取入梦时的修为。这里没有存档、喝丹、首胜、领悟、拓印或消耗破关意的通路。
// 用原战斗引擎的掉落喂给本局奇遇：先在梦中攒够灵石，才有钱向灵商买签。
export function dreamCallbacks(
  state: GameState, see: (vision: DreamVision) => void, finish: (report: TowerReport) => void,
) {
  const stats = computeDerivedStats(state);
  const maxWave = towerWorldLimit(state.ascensionCount > 0, state.immortalRank);
  const profile: CombatProfile = {
    realmIndex: state.realmIndex,
    spirit: state.spirit,
    spiritStones: 0,
    maxWave,
    ascended: state.ascensionCount > 0,
    immortalHpMultiplier: immortalProtection(state),
    karma: karmaBattleProfile(state),
    boonRerolls: 1 + towerBenefits(state).rerolls,
    wishArchetype: state.wishArchetype,
    archetypes: [
      ...state.equippedTechniques.map(id => TECHNIQUE_MAP[id]?.archetype),
      ...state.equippedRelics.map(id => RELIC_MAP[id]?.archetype),
    ].filter(tag => tag !== undefined),
  };
  let pouch = emptyPouch();
  const getProfile = (): CombatProfile => ({ ...profile, spiritStones: pouch.stones - pouch.spent });
  const collect = (_wave: number, loot: CombatLoot) => {
    pouch.stones += loot.spiritStones;
    pouch.herbs += Object.values(loot.herbs).reduce((total, count) => total + count, 0);
    pouch.dao += loot.daoEssence ?? 0;
  };
  const callbacks: CombatCallbacks = {
    getStats: () => stats,
    getToxicity: () => state.pillToxicity,
    screenShakeEnabled: () => state.screenShakeEnabled,
    getProfile,
    spendEncounterStones: amount => {
      if (!Number.isSafeInteger(amount) || amount <= 0 || amount > getProfile().spiritStones) return false;
      pouch.spent += amount;
      return true;
    },
    // Observe only the engine's first effective contact and successful
    // manual art. Returning no link keeps the dream free of progression.
    onDaoForm: form => {
      inkSynth.play({ kind: 'stroke', form: strokes[form] });
      return undefined;
    },
    onWaveClear: collect,
    onRunEnd: collect,
    onTowerEventReward: reward => {
      pouch.stones += reward.stones ?? 0;
      pouch.herbs += reward.herb?.[1] ?? 0;
      pouch.essence += reward.essence ?? 0;
      pouch.mastery += reward.mastery ?? 0;
      pouch.deduction += reward.deduction ?? 0;
    },
    onHudUpdate: hud => see({ hud, finds: { ...pouch }, profile: getProfile() }),
    onReport: finish,
  };
  return { callbacks, clear: () => { pouch = emptyPouch(); }, latest: latestTowerCheckpoint(state.bestTowerWave, maxWave) };
}

export function dreamRun(canvas: HTMLCanvasElement, ...[state, see, finish]: Parameters<typeof dreamCallbacks>) {
  let inDream = false;
  const { callbacks, clear, latest } = dreamCallbacks(state, see, result => {
    inDream = false;
    finish(result);
  });
  const engine = new CombatEngine(canvas, callbacks);
  return {
    engine, latest,
    start(wave: number) {
      if (inDream || (wave !== 1 && wave !== latest)) return;
      inDream = true;
      clear();
      engine.setControlMode('manual_kite');
      engine.startRun(wave, 'dream');
    },
  };
}
