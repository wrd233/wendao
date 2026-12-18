/** Replay from the checked-out commit into a NEW caller-supplied directory. No live profile, Store or game-site access. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join, resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
const root=fileURLToPath(new URL('../../../../',import.meta.url));
const [target]=process.argv.slice(2);
if(!target)throw Error('Usage: node docs/development/V8-22B/items/export.mjs <new-output-directory>');
const output=resolve(target);await mkdir(output); // EEXIST refuses overwriting or mixing in earlier evidence
const names=['01-seed-harvest-furnace','02-dose','03-blueprint','04-shard-core','05-duplicate-exchange','06-gift','07-clone-return','08-current-tea-market'];
const files={};
const save=async(rel,obj)=>{const data=typeof obj==='string'?obj:JSON.stringify(obj,null,2)+'\n';await writeFile(join(output,rel),data);files[rel]=createHash('sha256').update(data).digest('hex');};
const run=(cmd,args,env=process.env)=>{const proc=spawnSync(cmd,args,{cwd:root,env,encoding:'utf8',maxBuffer:32*1024*1024});if(proc.status!==0)throw Error((proc.stderr||'')+(proc.stdout||'')+(proc.error?.message||''));return proc.stdout;};
const on=join(output,'stores');await mkdir(on);await mkdir(join(output,'cases'));
const pass=run(join(root,'node_modules','.bin','vitest'),['run','src/engine/itemProvenance/provenance.test.ts','docs/development/V8-22B/items/store-chains.test.ts','--reporter=verbose'],{...process.env,V822B_ITEM_EVIDENCE:on});
await writeFile(join(output,'verified-items.log'),pass); // duration is not gameplay data; excluded from deterministic manifest
for(const name of names){
  const file='stores/'+name+'.json',bytes=await readFile(join(output,file));
  files[file]=createHash('sha256').update(bytes).digest('hex');
  const row=JSON.parse(bytes);assert.equal(row.synthetic,true);assert(row.stages.length);
  for(const side of ['initial','final']){assert.equal(row[side].schemaVersion,21);await save('cases/'+name+'-'+side+'.json',row[side]);}
}
const audit=(...args)=>run(process.execPath,['docs/development/V8-22B/items/audit.mjs',...args]);
await save('catalog-569.json',audit('--rows'));
await save('catalog-blueprint-save.json',audit('--save',join(output,'cases','03-blueprint-final.json'),'--rows'));
await save('one-gift-holder.json',audit('--save',join(output,'cases','06-gift-final.json'),'--item','relic','relic_cloud_sword'));
const digest1=Object.values(files)[0];assert(digest1&&files['catalog-569.json']);
const result={schema:1,evidence:'synthetic-replay',items:569,storeChains:names.length,files};
await writeFile(join(output,'manifest.json'),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({output,chains:names.length,files:Object.keys(files).length}));
