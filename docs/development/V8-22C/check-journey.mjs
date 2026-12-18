// Replay the persisted observations, not a simulator. Take a parent evidence directory.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const root=process.argv[2];
for(const path of process.argv.slice(3)){
 for(const device of ['desktop','phone']){
  const {log,errors}=JSON.parse(readFileSync(root+'/'+path+'/'+device+'.json','utf8'));
  assert.deepEqual(errors,[]);
  const shots=log.filter(r=>r.name);
  const frame=name=>shots.find(r=>r.name===name);
  const state=name=>JSON.parse(frame(name).save.wendao_changsheng_save_v1);
  const projection=s=>[s.bestTowerWave,s.ownedRelics,s.spiritStones,s.equippedBySlot.weapon,s.relicEssence,Math.floor(s.timeDew),s.towerRewardWave];
  for(const shot of shots)assert.deepEqual(shot.scroll,device==='phone'?[390,844]:[1280,800]);
  assert.equal(state('home').schemaVersion,21);
  assert.deepEqual(state('home').unlockedMeridians,['dantian']);
  assert.equal(state('home').mainQuest.meditate,undefined);
  assert.equal(state('qi').mainQuest.meditate,'claimed');
  assert.equal(state('qi').spiritStones-state('home').spiritStones,8);
  assert(state('opened').unlockedMeridians.includes('qi_1'));
  const loot=state('five');
  assert.equal(loot.bestTowerWave,5);
  for(const id of ['relic_silk_sword','relic_iron_cleaver'])assert(loot.ownedRelics.includes(id));
  assert.deepEqual(projection(loot),projection(state('compare')));
  const original='relic_wooden_sword',fresh='relic_silk_sword';
  assert.equal(loot.equippedBySlot.weapon,original);
  const keep=log.some(r=>r.click==='[data-trial=keep]');
  assert.equal(state('decision').equippedBySlot.weapon,keep?original:fresh);
  if(frame('undo'))assert.equal(state('undo').equippedBySlot.weapon,original);
  assert.match(frame('retry').text,/玄鳞妖蟒/);
  const expected=projection(loot);
  if(!keep&&!frame('undo'))expected[3]=fresh;
  for(const k of ['retry','result','homeAgain','quests'])assert.deepEqual(projection(state(k)),expected);
  console.log(path,device,log.filter(r=>r.click).length,expected);
 }
}
