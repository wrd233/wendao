// Controlled trials. Read one replay-produced actual pre-battle save. Never use a UI
// prediction as a win or alter the hero's level, inventory, money, random stream or enemy.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {build} from 'esbuild';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../../../../',import.meta.url));
const [source, output]=process.argv.slice(2);
assert(source && output, 'usage: hundred.mjs <natural-checkpoint.json> <new-output.json>');
const cp=JSON.parse(await readFile(source,'utf8')), saved=JSON.parse(cp.bytes);
assert.equal(saved.schemaVersion,21);assert.equal(saved.bestTowerWave,99,'room for a genuine floor-100 victory');
let rng=cp.rng,now=saved.lastSavedAt; Date.now=()=>now;Math.random=()=>((rng=(Math.imul(1664525,rng)+1013904223)>>>0)/4294967296);
const memory=new Map();globalThis.localStorage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
globalThis.window={matchMedia:()=>({matches:true,addEventListener(){},removeEventListener(){}})};
const js=await build({stdin:{contents:`export {useGameStore as store} from './src/store/useGameStore'; export {saveSession} from './src/store/saveSession';export {inkSynth} from './src/audio/inkSynth';
export {encodeSave,serializeSave} from './src/engine/saveEngine';export {runInkDuel} from './src/engine/towerInk';
export {computeAttributeBasis} from './src/engine/attributeEngine';export {evaluateGameCave} from './src/engine/caveGrid';export {RELIC_MAP} from './src/data/relicsAndTechniques';export {swordForms} from './src/engine/swordDeck/equipment';export {inkForms} from './src/engine/towerFusion';`,resolveDir:root},
  bundle:true,write:false,platform:'node',format:'esm',define:{'import.meta.env.DEV':'false','process.env.NODE_ENV':'"production"'}});
const g=await import('data:text/javascript;base64,'+Buffer.from(js.outputFiles[0].contents).toString('base64'));
const get=g.store.getState;g.saveSession.load();g.inkSynth.enabled=false;
const sha=x=>createHash('sha256').update(x).digest('hex');
const trials=[], ids=[null,...saved.ownedRelics.filter(id=>!saved.equippedRelics.includes(id))];
for(const id of ids){
  now=saved.lastSavedAt;rng=cp.rng;assert(get().importSaveBase64(g.encodeSave(cp.bytes)));rng=cp.rng;
  const a=get(),slot=id?g.RELIC_MAP[id]?.slot:null, beforeSlots={...a.equippedBySlot};
  if(id && (!slot || !a.equipRelicSlot(slot,id)))continue; // the old archive is authoritative
  const b=get(),setup=b.beginInk({form:'sword',stance:'A',auto:true},100);assert(setup);assert(b.launchInk(setup));
  const result=g.runInkDuel(setup);
  now+=Math.round(result.ticks*1000/120);
  assert(get().settleInk(setup,result));get().leaveInk(setup);
  const c=get();assert.equal(c.bestTowerWave, result.won?100:99);
  const afterSlots={...c.equippedBySlot};
  assert.equal(Object.keys(afterSlots).filter(k=>beforeSlots[k]!==afterSlots[k]).length, Number(id!==null),'one user action, no secondary training');
  const basis=g.computeAttributeBasis(b,g.evaluateGameCave(b));
  trials.push({id,slot,player:{...setup.player},codexEntries:new Set(b.discoveredCodex).size,owned:b.ownedRelics.length,codexCritContribution:basis.codexCritBonus,forge:{...b.weaponForgeTier},equipment:{...b.equippedBySlot},realm:[b.realmIndex,b.realmSubStage],enemyDigest:sha(JSON.stringify(setup.enemy)),fingerprint:setup.fingerprint,form:setup.form,stance:setup.stance,
    beforeFloor:b.bestTowerWave,afterFloor:c.bestTowerWave,won:result.won,ticks:result.ticks,enemyHp:result.enemyHp,hp:result.hp,
    stonesSpent:a.spiritStones-b.spiritStones,essenceSpent:a.relicEssence-b.relicEssence,source:sha(cp.bytes),seed:cp.seed});
}
assert(trials.length>1);assert(new Set(trials.map(t=>t.codexCritContribution)).size===1,'single-swap trials conserve codex contributions');assert(trials.every(t=>t.enemyDigest===trials[0].enemyDigest));assert(trials.every(t=>t.stonesSpent===0&&t.essenceSpent===0));
const recovery=trials.slice(1).find(t=>t.won)??null;
await writeFile(resolve(output),JSON.stringify({source:sha(cp.bytes),initial:trials[0],recovery,trials})+'\n',{flag:'wx'});
console.log(JSON.stringify({seed:cp.seed,initial:trials[0].won,alternatives:trials.length-1,successful:trials.filter(t=>t.won).length,recovery:recovery?.id??null}));
