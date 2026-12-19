// Same *unmodified natural archive* and explicit named command on two independent checkouts.
// Lab-only Node globals, no saves, commits, storage or network. Each source must have its npm ci.
import {build} from 'esbuild'
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {resolve,isAbsolute} from 'node:path'
import {createHash} from 'node:crypto'
const [before,after,out]=process.argv.slice(2);assert([before,after,out].every(isAbsolute))
const cp=JSON.parse(await readFile(resolve(out,'traditional-2/checkpoint-realm-8.json'))),rows=[]
const bytes=cp.bytes,id='old:relic_wooden_sword',cmd={kind:'epoch',id}
for(const root of [before,after]){
 const built=await build({absWorkingDir:root,stdin:{resolveDir:root,contents:`export {applyLifetime} from './src/engine/natalCraft/lifetime/actions';export {parseSave,serializeSave} from './src/engine/saveEngine';export {readLifetime} from './src/engine/natalCraft/lifetime/core';export {validEpochInheritance} from './src/engine/ascensionEngine';`},write:false,bundle:true,format:'esm',platform:'node',target:'node24',logLevel:'silent'})
 const E=await import('data:text/javascript;base64,'+Buffer.from(built.outputFiles[0].contents).toString('base64')),s=E.parseSave(bytes,cp.now)
 assert(s);const b=E.readLifetime(s),o=b.items.find(x=>x.id===id);assert(o&&o.quality===3&&o.inscription&&o.bonded&&b.contract===id)
 const out=E.applyLifetime(s,cmd),choice={kind:'relic',id:o.species}
 const view={implicit:E.validEpochInheritance(s,choice),explicit:E.validEpochInheritance(s,choice,id),wrongName:E.validEpochInheritance(s,choice,'old:unrelated')}
 rows.push({kind:root===before?'fixed-base':'candidate',source:createHash('sha256').update(bytes).digest('hex'),command:cmd,observed:{stars:o.stars,enhance:o.enhance,refine:o.refine,quality:o.quality,used:o.used,inscription:o.inscription,contract:b.contract,slots:b.slots},
  ok:out.ok,reason:out.ok?null:out.reason,selected:out.ok?out.patch.relicLifetime.epochOriginal:null,view})
}
assert.equal(rows[0].source,rows[1].source);assert(!rows[0].ok&&rows[0].reason==='epoch-eligibility')
assert(rows[1].ok&&rows[1].selected===id);assert.equal(rows[1].view.wrongName,null);assert.deepEqual(rows[1].view.explicit,{kind:'relic',id:'relic_wooden_sword'})
await writeFile(resolve(out,'epoch-same-archive.json'),JSON.stringify(rows)+'\n');console.log(JSON.stringify(rows))
