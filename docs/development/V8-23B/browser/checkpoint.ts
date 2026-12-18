import {createInitialState,parseSave,serializeSave} from './src/engine/saveEngine';
import {REALMS} from './src/data/realms';
import {seededRandom} from './src/utils/random';
const when=1798471800000;
export function start(){
 const g=createInitialState(when,seededRandom(17));g.realmIndex=1;g.realmSubStage=2;g.qi=REALMS[1].qiCap;g.spirit=120;g.spiritStones=6800;g.relicEssence=80;g.herbs.green_spirit_grass=100;
 g.unlockedSystems=[...REALMS[1].unlocksSystems];g.sceneIntrosSeen=[...g.unlockedSystems];g.bestTowerWave=5;g.towerPeakWave=5;
 g.unlockedMeridians=['dantian','qi_1','qi_2','sword_1','sword_2','spirit_1','spirit_2','small_cycle'];g.towerAuto.enabled=false;g.soundEnabled=false;
 return serializeSave(g,when);
}
export function late(witness:string){
 const g=parseSave(witness,when);if(!g?.relicLifetime||g.realmIndex!==2||!g.relicLifetime.items.some(o=>o.installed&&o.scars.length))throw Error('Missing actual inherited setup');
 // The documented time-skip changes realm eligibility only. DO NOT give new assets/uses/rites/owners or a second storage.
 const before=JSON.stringify(g.relicLifetime);g.realmIndex=5;g.realmSubStage=0;g.unlockedSystems=[...new Set([...g.unlockedSystems,...REALMS[5].unlocksSystems])];g.sceneIntrosSeen=[...g.unlockedSystems];
 const encoded=serializeSave(g,when),rt=parseSave(encoded,when);if(!rt||JSON.stringify(rt.relicLifetime)!==before)throw Error('handoff changed real property');
 return encoded;
}
export function early(){
 const g=createInitialState(when,seededRandom(17));
 g.realmIndex=1;g.qi=2700;g.spirit=120;g.spiritStones=300;g.bestTowerWave=4;g.towerPeakWave=4;g.towerRewardWave=0;g.unlockedSystems=[...REALMS[1].unlocksSystems];g.sceneIntrosSeen=[...g.unlockedSystems];g.unlockedMeridians=['dantian','qi_1','qi_2','sword_1','sword_2','spirit_1','spirit_2','small_cycle'];g.towerAuto.enabled=false;g.soundEnabled=false;
 return serializeSave(g,when);
}
