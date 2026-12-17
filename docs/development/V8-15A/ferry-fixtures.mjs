import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join } from 'node:path';

// These synthetic V21 seeds are made outside Chromium. App actions below always
// use the production interface, never a store, private route or React hook.
export const now = Date.parse('2026-12-17T00:00:00+08:00');
export const key = 'wendao_changsheng_save_v1';

export async function seeds(root) {
  const { build } = createRequire(join(root, 'package.json'))('esbuild');
  const { outputFiles } = await build({
    stdin: { contents: [
      "export {createInitialState, parseSave, serializeSave} from './src/engine/saveEngine.ts';",
      "export {REALMS, MAHAYANA_REALM_INDEX} from './src/data/realms.ts';",
      "export {actLives} from './src/engine/chronicle/lives.ts';",
      "export {startAscension} from './src/engine/ascensionEngine.ts';",
      "export {advanceIdleProduction} from './src/engine/offlineEngine.ts';",
      "export {calculatePrestigeDaoFruits} from './src/engine/prestigeEngine.ts';",
    ].join('\n'), resolveDir: root },
    platform:'node', format:'esm', bundle:true, write:false, logLevel:'silent',
  });
  const { createInitialState, serializeSave, parseSave, REALMS, MAHAYANA_REALM_INDEX, actLives,
    startAscension, advanceIdleProduction, calculatePrestigeDaoFruits } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
  function seed(name) {
    const realm = REALMS[name === 'sky' ? MAHAYANA_REALM_INDEX : name === 'elder' ? 6 : 5];
    const s = createInitialState(now);
    s.towerAuto.enabled = false;
    s.logs = [];
    Object.assign(s, {
      realmIndex:realm.index, unlockedSystems:realm.unlocksSystems, sceneIntrosSeen:realm.unlocksSystems,
      qi:1_000_000, spirit:2_000, spiritStones:40_000, mainQuest:{meditate:'claimed'},
      lifeManualTowerWave:45, bestTowerWave:45, towerPeakWave:45, towerManualFirstClears:[5,10,15,20,25,30,35,40,45],
      goldenCoreGrade:6, alchemyBrewCount:27, daoFruits:name === 'first' ? 0 : 120,
      ownedRelics:[...s.ownedRelics,'relic_cloud_sword','relic_thunder_box','relic_venom_gourd'],
      historicalRelics:[...s.historicalRelics,'relic_cloud_sword','relic_thunder_box','relic_venom_gourd'],
      ownedStarCores:['sword_core','cave_core'],ownedCurios:['merchant_weights','jade_calculator'],
      spiritFires:['moon','nether'], discoveredSpiritFires:['moon','nether'], spiritFire:'nether',
      caveCare:{decor:['tea'],autoGather:false,gentleSealUsed:false},
    });
    if (name === 'elder') {
      s.reincarnationCount = 1;
      s.sect.name = '青石门';
      s.alchemy.mastered = { qi_gathering_pill:'gentle' };
      s.alchemy.signatures = { qi_gathering_pill:{name:'雨初歇',note:'clear'} };
      s.daoTiers = {alchemy_sage:2};
      s.everDaoTiers = {alchemy_sage:2};
    }
    if (name === 'sect') s.sect.name = '照溪门';
    if (name === 'sword' || name === 'sect') {
      s.daoTiers = {gear_soul:5};
      s.everDaoTiers = {gear_soul:5};
    }
    if (name === 'first' || name === 'elder') {
      const id = (s.reincarnationCount+1)+':qingxuan';
      for (const act of [{type:'admit',id},{type:'teach',id,item:'tech_qingyun_sword'}]) {
        const change = actLives(s,act);
        assert(change,act.type);
        Object.assign(s,change);
      }
      s.lives.elapsed = 1800*32;
    }
    if (name === 'sky') {
      s.caveGrid[2][2] = {row:2,col:2,buildingId:'pocket_core',pocketCoreId:2};
      Object.assign(s, {
        realmSubStage:2, ascensionMirrorCleared:true, qi:realm.qiCap, spirit:realm.breakthroughReq.spiritMin,
        spiritStones:realm.breakthroughReq.spiritStones, towerManualFirstClears:[100], bestTowerWave:104,
        towerPeakWave:107, towerRewardWave:100, towerStartWave:101, imprintedSweepWave:100,
        mainQuest:{meditate:'claimed',weave_law:'claimed'},daoEvidence:{verifiedLaws:['inverted_elements','double_pupil']},
        learnedLaws:['inverted_elements','double_pupil'],equippedLaws:['inverted_elements','double_pupil'],
        pocketCores:[{id:2,generation:3,qiPerSec:850,spiritPerSec:44,relicExpPerSec:.6}],
        epochInheritance:{kind:'core',id:2}, trials:{activeId:'no_pills',completed:['no_pills']},
      });
    }
    const raw = serializeSave(s,now);
    const state = parseSave(raw,now);
    assert(state && state.realmIndex === realm.index && state.schemaVersion === 21, 'V21 '+name);
    if (name === 'sky') assert(startAscension(state)?.lawCharges === 2);
    return {name, raw, gain:calculatePrestigeDaoFruits, valid:bytes=>!!parseSave(bytes,now),
      recovered:(s,t)=>advanceIdleProduction(s,t.lives.elapsed-s.lives.elapsed).spirit??s.spirit};
  }
  return Object.fromEntries(['first','elder','sky','alone','sword','sect'].map(name => [name,seed(name)]));
}
