import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {join,relative,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=fileURLToPath(new URL('.',import.meta.url));
const bits=f=>[f.status,f.tick,f.hp,f.enemyHp,f.hits,f.taken];
const json=async p=>JSON.parse(await readFile(p));
function pack(rows,controls){
 return {schema:1,
   // phase, floor, seed, former primary, explicit-assist row forecast, chosen option, actual native retry.
   options:rows.map(r=>[r.phase,r.floor,r.seed,r.old?.kind??null,
     r.rows.find(s=>s.change.kind==='assist')?.samples[0]?.terminal.status??null,r.primary?.kind??null,r.live?bits(r.live):null]),
   // Stable input series: only the attempted timing of one added real action changes.
   trials:controls.trials.map(r=>[r.seed,r.type,r.tick,r.maxHp,r.spent,r.interrupted,bits(r.terminal)])};
}
export async function checkBattleControls25(args=[]) {
 const arg=k=>args.includes(k)?args[args.indexOf(k)+1]:null;
 const ref=join(root,'battle-controls.json');
 const p=arg('--paired')?pack(await json(join(arg('--paired'),'cases.json')),await json(join(arg('--sweep'),'timing-sweep.json'))):await json(ref);
 if(arg('--emit-controls-outside')){
   const target=resolve(arg('--emit-controls-outside'));assert(relative(process.cwd(),target).startsWith('..'));
   await writeFile(target,JSON.stringify(p)+'\n',{flag:'wx'});
 }else if(arg('--paired'))assert.deepEqual(p,await json(ref),'battle25.controls.fresh');
 assert.equal(p.options.length,148);assert.equal(p.trials.length,208);
 const original=p.options.filter(x=>x[0]!=='new-holdout'&&x[3]==='assist');
 assert.equal(original.length,63,'battle25.old-assisted');assert(original.every(x=>x[4]==='win'&&x[5]==='assist'&&x[6][0]==='win'),'battle25.opted-assist.native-win');
 const casters=p.trials.filter(x=>x[0]===17&&x[1]==='art'),at=t=>casters.find(x=>x[2]===t);
 for(const tick of [348,546]){const x=at(tick);assert.equal(x[4],1);assert.equal(x[5],0);assert.equal(x[6][0],'lose');}
 for(const tick of [512,521,530]){const x=at(tick);assert.equal(x[4],1);assert.equal(x[5],1);assert.equal(x[6][0],'win');}
 const nearLosses=p.trials.filter(x=>x[6][0]==='lose'&&x[6][3]<=x[3]*.2).length;
 assert(nearLosses>0);return {retainedAssist:original.length,timingAttempts:p.trials.length,nearLosses};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)
 console.log(JSON.stringify(await checkBattleControls25(process.argv.slice(2))));
