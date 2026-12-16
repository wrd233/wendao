// Isolated V21 fixtures: start from a new save written by *the fixed base*.
// Never copy an actual browser profile. No prediction / narrative state seeded.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

export const KEY = 'wendao_changsheng_save_v1';

export function seed(raw, kind = 'full') {
  const s = structuredClone(raw);
  assert.equal(s.schemaVersion, 21);
  assert.equal(s.realmIndex, 0);
  const realm = kind === 'young' || kind === 'dry' ? 5 : 9;
  const systems = 'meridian combat gear cave market codex alchemy arena talents school clones prestige'.split(' ');
  if (realm === 9) systems.push('sect', 'refining', 'laws');
  const rank = realm === 9 ? 2 : 0;
  const tiers = rank ? { talent_sovereign: rank } : {};
  Object.assign(s, {
    realmIndex: realm, realmSubStage: 1, qi: 400_000, spirit: 680, spiritStones: 23_100,
    lastSavedAt: Date.now(), soundEnabled: true, unlockedSystems: systems, sceneIntrosSeen: [...systems],
    daoTiers: tiers, everDaoTiers: { ...tiers }, daoEssence: kind === 'poor' ? 0 : 800,
    talentPoints: 37, talentPointsEarned: 37, starDust: 145,
    ownedStarCores: ['sword_core', 'thunder_core', 'boundary_core'],
    bestTowerWave: 50, lifeManualTowerWave: 50, towerPeakWave: 50, towerRewardWave: 50,
    towerManualFirstClears: [5,10,15,20,25,30,35,40,45,50],
  });
  if (kind === 'dry') {
    s.talentPoints = s.talentPointsEarned = 0;
    s.clones.trips = 1;
    s.deductionPoints = s.deductionPointsEarned = 20;
  }
  Object.assign(s.towerAuto, { enabled: false, currentWave: 51 });
  Object.assign(s.towerInk, { started: true, discoveries: ['pool', 'plum', 'return', 'stele', 'echo', 'root', 'frost'] });
  if (kind==='garden') {
    s.imprintedSweepWave=50;
    Object.assign(s.caveGrid[2][1], {buildingId:'herb_plot',level:1,farm:{herbId:null,progressSec:0,plantedAt:Date.now()}});
  }
  return s;
}

export async function baseSave(root) {
  const {createServer} = createRequire(resolve(root, 'package.json'))('vite');
  const srv = await createServer({ root, configFile:false, logLevel:'silent', appType:'custom',
    optimizeDeps:{noDiscovery:true}, server:{middlewareMode:true,hmr:false,watch:null} });
  try {
    const { createInitialState, serializeSave, parseSave } = await srv.ssrLoadModule('/src/engine/saveEngine.ts');
    const t = 1770000000000;
    const raw = JSON.parse(serializeSave(createInitialState(t), t));
    for (const kind of ['full','poor','young','dry','garden']) {
      const trial = seed(raw,kind);
      assert.equal(parseSave(JSON.stringify(trial), t)?.realmIndex, trial.realmIndex);
    }
    return raw;
  } finally { await srv.close(); }
}
