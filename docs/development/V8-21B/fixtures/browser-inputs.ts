// Generated V21 research fixtures for the existing local save import control.
// No source data from a player profile, browser account, or production service.
import { createInitialState, parseSave, serializeSave } from '../../../../src/engine/saveEngine';
import { REALMS } from '../../../../src/data/realms';
import { queueCuratedPick } from '../../../../src/engine/curatedPickEngine';
import { seededRandom } from '../../../../src/utils/random';
import golden from './golden-input.json';
import type { GameState } from '../../../../src/types/game';

export const fixtureTime = 1_798_471_800_000;
export const originalIds = ['relic:relic_jiuxiao_armor', 'relic:relic_shennian_mask', 'relic:relic_danhuo_robe'];
export function browserInputs() {
  function init(realm: number) {
    const base = createInitialState(fixtureTime, seededRandom(17));
    const systems = [...REALMS[realm].unlocksSystems];
    return Object.assign(base, { realmIndex: realm, unlockedSystems: systems, sceneIntrosSeen: systems,
      logs:[], caveLeylines: [], towerAuto:{...base.towerAuto, enabled:false}, alchemy:{...base.alchemy,autoCraft:false},
      soundEnabled:false, lastSavedAt:fixtureTime });
  }
  const std = init(4);
  // The published research vector contains a subset of GameState, not a save file.
  // Go through the actual V21 reader rather than casting the JSON to GameState.
  const gold = parseSave(JSON.stringify({...std,...structuredClone(golden),bazaar:{...std.bazaar,...golden.bazaar}}),fixtureTime);
  if (!gold || gold.ownedRelics.length !== 26 || gold.bestTowerWave !== 39) throw Error('golden input');
  function trio(realm: number){
    const s = init(realm);
    const drawn = queueCuratedPick(s,'sword',seededRandom(142922));
    if (drawn.pendingCuratedPick?.optionIds.join() !== originalIds.join()) throw Error('source vector diverged');
    return Object.assign(s,drawn);
  }
  function encode(s:GameState){const raw=serializeSave(s,fixtureTime); if(!parseSave(raw,fixtureTime))throw Error('V21 read'); return raw;}
  const first = init(4);
  // Deliberately choose the fifth frontier (boss settlement), not five claimed wins.
  Object.assign(first,{bestTowerWave:4,towerRewardWave:0,towerPeakWave:4,lifeManualTowerWave:4});
  const steep=init(2); Object.assign(steep,{bestTowerWave:44,towerPeakWave:44,towerRewardWave:44,lifeManualTowerWave:0});
  return {gold:encode(gold), 'original-gold':encode(trio(4)), 'original-foundation':encode(trio(2)), 'original-fire':encode(trio(4)), 'tower-five':encode(first), 'tower-45':encode(steep)};
}
