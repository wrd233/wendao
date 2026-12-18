// Lab-only substitution on the pinned input. Never written into the Store or selected by a player.
// The two sparse lanes reproduce the original published early filter. The second pays six
// ordinary essence per withheld item's *exact, newly crossed* floor, once; neither lane
// grants materials by reading an already-cleared floor. Everything else is the real game.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
export function economyPolicy(name) {
  if(!['sparse','material'].includes(name))return [];
  return [{name:'v823-lab-early-drop',setup(build){
    build.onLoad({filter:/[/\\]worldStore\.ts$/},async ({path})=>{
      let src=await readFile(path,'utf8');
      const guard='if (relic.dropWave === undefined || waveReached < relic.dropWave';
      const marker='    ...recordAbyssProgress(state, waveReached),';
      assert.equal(src.split(guard).length,2,'sparse policy must be applied to the original base');
      assert.equal(src.split(marker).length,2,'missing original transaction');
      const withheld='relic.dropWave !== undefined && relic.dropWave > 5 && relic.dropWave < 20 && ![10,15].includes(relic.dropWave)';
      src=src.replace(guard,'if (('+withheld+') || relic.dropWave === undefined || waveReached < relic.dropWave');
      if(name==='material')src=src.replace(marker, marker+'\n    relicEssence: state.relicEssence + (waveReached === state.bestTowerWave + 1 ? RELICS.filter(relic => '+withheld+' && relic.dropWave === waveReached).length*6 : 0),');
      return {contents:src,loader:'ts'};
    });
  }}];
}
