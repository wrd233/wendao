// Exception is intentionally narrow: permit one known trailing blank line, never a changed rule.
// Reconstruct the exact old bytes from the live file, verify both raw hashes, compare compiled JS.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {createRequire} from 'node:module'
import {createHash} from 'node:crypto'
const sha=b=>createHash('sha256').update(b).digest('hex')
export async function equivalent(before,after){
 assert.equal(before.experimentHash,after.experimentHash)
 const changed=[...new Set([...Object.keys(before.files),...Object.keys(after.files)])].filter(p=>before.files[p]!==after.files[p])
 if(!changed.length){assert.equal(before.modelHash,after.modelHash);return {kind:'exact-text',dependencies:Object.keys(after.files).length,from:before.modelHash,to:after.modelHash}}
 const f='src/engine/natalCraft/lifetime/memory26.ts';assert.deepEqual(changed,[f],'release inputs changed beyond the known terminal LF')
 const root=resolve(process.env.V826_MATRIX_TREE??process.cwd()),bytes=await readFile(join(root,f)),old=Buffer.concat([bytes,Buffer.from('\n')])
 assert.equal(sha(bytes),after.files[f]);assert.equal(sha(old),before.files[f],'compiled-source equivalence must not mask a functional diff')
 const esbuild=createRequire(join(root,'package.json'))('esbuild')
 const compile=b=>esbuild.transformSync(b.toString(),{sourcefile:f,loader:'ts',target:'node24',format:'esm',sourcemap:false}).code
 const a=compile(old),z=compile(bytes);assert.equal(a,z)
 return {kind:'proved-one-terminal-LF-only',dependencies:Object.keys(after.files).length,from:before.modelHash,to:after.modelHash,
  changedFile:f,oldRaw:sha(old),currentRaw:sha(bytes),identicalCompiledJS:sha(z),savedJSBytes:Buffer.byteLength(z),otherDependenciesByteIdentical:Object.keys(after.files).length-1}
}
