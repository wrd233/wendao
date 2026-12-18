import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

// Compare every export to the exact original evaluator, without rewriting
// either source in the checkout or duplicating a table of domain thresholds.
const root = fileURLToPath(new URL('../../../', import.meta.url));
const base = '4ca73f8ef74a70dbdc642601342ebc9c16c48a4a';
const path = 'src/engine/progressionUnlocks.ts';
const old = execFileSync('git', ['show', base + ':' + path], {cwd:root, encoding:'utf8'});
async function load(contents) {
  const {outputFiles} = await build({
    ...(contents ? {stdin:{contents,loader:'ts',resolveDir:resolve(root,'src/engine')}} : {entryPoints:[resolve(root,path)]}),
    bundle:true, write:false, format:'esm', platform:'node', target:'node24',
  });
  return import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
}
const [baseline,candidate] = await Promise.all([load(old),load()]);
const gates = Object.keys(baseline);
assert.deepEqual(Object.keys(candidate),gates,'changed published unlock signatures');
const daos = ['gear_soul','cave_world','alchemy_sage','meridian_innate','talent_sovereign','sect_court','market_tycoon'];
let cases = 0;
for (let realmIndex=0;realmIndex<=12;realmIndex++) {
  for (const dao of daos) for (const tier of [undefined,0,1,2,3,4]) {
    const daoTiers = tier===undefined ? {} : {[dao]:tier};
    for (const legacyV20Privileges of [undefined, {natalSlot:true}, {sectInfusion:true}, {natalSlot:true,sectInfusion:true}]) {
      for (const natalWeaponId of [undefined,'kept-weapon']) for (const check of ['kept-weapon','other-weapon']) {
        const state={realmIndex,daoTiers,legacyV20Privileges,natalWeaponId,awakenedSingularities:[]};
        for (const gate of gates) {
          assert.equal(candidate[gate](state,check),baseline[gate](state,check),
            gate+' '+JSON.stringify({realmIndex,dao,tier,legacyV20Privileges,natalWeaponId,check}));
          cases++;
        }
      }
    }
  }
}
console.log(JSON.stringify({base,exports:gates.length,legacyAndDomainCases:cases,verified:true}));
