// Integration audit: the same functions an on-demand consumer would import.
// The JSON research file is a vector, never an input save passed to a live app.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const vector = JSON.parse(await readFile(new URL('fixtures/natal-probe.json', import.meta.url), 'utf8'));
const bundle = await build({ absWorkingDir: root, stdin: { resolveDir:root, contents:`
export {createInitialState,parseSave} from './src/engine/saveEngine';
export {collectRelics} from './src/engine/equipmentCollection';
export {setNatalWeapon,upgradeNatalWeapon} from './src/engine/gearDepthEngine';
export {equipRelicSlot} from './src/engine/gearSetEngine';
export {previewLoadout} from './src/engine/loadoutPreview';
export {makeHordeSetup} from './src/engine/towerFusion';
export {activeArenaPacts,applyArenaPacts,duelPlayerStats} from './src/engine/arenaRules';
export {browserInputs,fixtureTime} from './docs/development/V8-21B/fixtures/browser-inputs';
` }, bundle:true, platform:'node', target:'node24', format:'esm', write:false });
const e = await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
const natal = vector.vectors.map(v => {
  const s = e.createInitialState(vector.initialTime);
  const {boundId,spareId,plan,floor,realmIndex} = vector;
  Object.assign(s,e.collectRelics(s,[spareId]),{realmIndex,spiritStones:vector.stones,relicEssence:vector.relicEssence,
    relicSpiritExp:{[boundId]:v.woodExp,[spareId]:v.silkExp}});
  if(v.bind) {const step=e.setNatalWeapon(s,boundId); assert(step); Object.assign(s,step);}
  if(v.forge) {const step=e.upgradeNatalWeapon(s,boundId); assert(step); Object.assign(s,step);}
  const original=structuredClone(s);
  const p=e.previewLoadout(s,{kind:'owned',id:boundId},{plan,floor,arena:{masterId:'lu_qingsong'}});
  assert.equal(p.status,'ready');
  const {tower,natal,loans,arena}=p.before;
  assert.deepEqual(tower,e.makeHordeSetup(s,plan,floor)); assert.deepEqual(s,original);
  assert.equal(Number(tower.player.attack.toFixed(3)),v.attack3dp + Number(process.argv.includes('--negative') && v.label==='loan-only'),v.label+'.tower.player.attack');
  assert.equal(tower.mechanisms.split,v.split,v.label+'.mechanisms.split');
  return {label:v.label,attack:tower.player.attack,split:tower.mechanisms.split,arenaNormalHit:arena.stats.swordDamage,
    stones:s.spiritStones,relicEssence:s.relicEssence, bound:natal.bound, effectiveForgeTier:natal.effectiveForgeTier,loans};
});
const raw=e.browserInputs().gold, gold=e.parseSave(raw,e.fixtureTime);
assert(gold); assert.equal(gold.realmIndex,4); assert.equal(gold.ownedRelics.length,26);
const golden=[];
for(const relic of ['relic_wooden_sword','relic_silk_sword','relic_iron_cleaver']) {
  for(const masterId of ['lu_qingsong','tang_luoyi']) {
    const plan=vector.plan, floor=40, c={floor,plan,arena:{masterId}};
    const x=e.previewLoadout(gold,{kind:'owned',id:relic},c); assert.equal(x.status,'ready');
    const real={...gold,...e.equipRelicSlot(gold,'weapon',relic)}, tower=e.makeHordeSetup(real,plan,floor);
    const arena=e.applyArenaPacts(masterId,e.duelPlayerStats(real),e.activeArenaPacts(real,masterId,[])).stats;
    assert.deepEqual(x.after.tower,tower);assert.deepEqual(x.after.arena.stats,arena);
    golden.push({relic,masterId,realTowerAttack:tower.player.attack,towerCrit:tower.player.crit,towerRate:tower.player.speed,
      towerHp:tower.player.hp,selectedForm:tower.form,favoredForm:x.after.favoredForm,
      arenaNormalHit:arena.swordDamage,arenaInterval:arena.swordInterval,arenaCrit:arena.critChance,arenaHp:arena.maxHp});
  }
}
console.log(JSON.stringify({schema:1,natal,derivedGolden26:golden},null,2));
