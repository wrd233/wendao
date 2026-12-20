// Final cold-size changes are a narrowly checked, reversible source transform.
// Recompile the EXACT delivery src tree as well; compare two native worlds, not just prettyprinted JS.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFile,readdir,mkdtemp,mkdir} from 'node:fs/promises'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {resolve,relative,join,sep} from 'node:path'
import {tmpdir} from 'node:os'
import {build} from 'esbuild'
import {sourceId} from '../../V8-24A/journey-input-id.mjs'
import {code} from './native-entry.mjs'
const [sourceName,frozenDir]=process.argv.slice(2)
assert(sourceName&&frozenDir,'usage: node release-parity.mjs SOURCE FROZEN_QUICK')
const source=resolve(sourceName), frozen=JSON.parse(await readFile(join(frozenDir,'manifest.json'))),actual=await sourceId(source)
const h=b=>createHash('sha256').update(b).digest('hex'),w='src/store/worldStore.ts'
const src=await readFile(join(source,w),'utf8'),keys=await readFile(join(source,'src/engine/natalCraft/sharedKeys.ts'),'utf8')
let undo=src
const changed=actual.sha256!==frozen.source.sha256
if(changed){
  for(const name of ['bestTowerWave','lastSavedAt']){
    assert(keys.includes('export const K_'+name+' = "'+name+'";'),'lives.alias.definition.'+name)
    assert(undo.includes('[K_'+name+']'));undo=undo.replaceAll('[K_'+name+']','.'+name)
  }
  assert(undo.includes('import { K_bestTowerWave, K_lastSavedAt, K_saveEpoch, K_spiritStones }'))
  undo=undo.replace('import { K_bestTowerWave, K_lastSavedAt, K_saveEpoch, K_spiritStones }','import { K_saveEpoch, K_spiritStones }')
  assert.match(undo,/function persistWorld\(\): true \{[^}]*return true;[^}]*\}/)
  assert(undo.includes('    set(patch);\n    return persistWorld();\n  }'))
  undo=undo.replace('    set(patch);\n    return persistWorld();\n  }','    set(patch);\n    persistWorld();\n    return true;\n  }')
}
const files=[]
async function walk(p){for(const file of await readdir(p,{withFileTypes:true})){
 const at=join(p,file.name);if(file.isDirectory())await walk(at);else if(file.isFile()&&!/\.(test|spec)\.[cm]?[jt]sx?$/.test(file.name))files.push(relative(source,at).split(sep).join('/'))
}}
await walk(join(source,'src'));const id=createHash('sha256')
for(const f of files.sort())id.update(f+'\0'+h(f===w?undo:await readFile(join(source,f)))+'\n')
const normalized={sha256:id.digest('hex'),files:files.length}
assert.deepEqual(normalized,frozen.source,'lives.alias.reversal-entire-src')
const temp=await mkdtemp(join(tmpdir(),'v825-lives-link-')),runtime=join(temp,'game.mjs')
await build({stdin:{contents:code,resolveDir:source},outfile:runtime,bundle:true,platform:'node',format:'esm',define:{'import.meta.env.DEV':'false','process.env.NODE_ENV':'"production"'}})
const probes=[]
for(const [role,scenario] of [['manual','cohort'],['idle','triad']]){
 const name=scenario+'-'+role+'-17',dir=join(temp,name);await mkdir(dir)
 await promisify(execFile)(process.execPath,[join(frozenDir,'input/run-world.mjs'),runtime,dir,role,'17',scenario])
 const hashes={};for(const f of ['bouts.json','ledger.json','row.json','terminal.json']){
    const got=h(await readFile(join(dir,f)));assert.equal(got,h(await readFile(join(frozenDir,name,f))),'lives.release.'+name+'.'+f);hashes[f]=got
 }
 probes.push({name,hashes})
}
console.log(JSON.stringify({physicalSource:actual,expandedSource:normalized,changed,store:{old:h(undo),final:h(src)},
 compiledHash:h(await readFile(runtime)),probes}))
