// Bind the sealed kernel to the source actually being reviewed. No in-repository outputs.
import assert from 'node:assert/strict'
import {mkdtemp,readFile,rm} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {tmpdir} from 'node:os'
import {prepareGame} from './prepare-game.mjs'
const [repo,batch]=process.argv.slice(2);assert(repo&&batch,'usage: verify-source.mjs <checkout> <recorded-batch>')
const temp=await mkdtemp(join(tmpdir(),'wd26-native-compare-'))
try{
  const p=await prepareGame(resolve(repo),join(temp,'native-engine.mjs'))
  const current=JSON.parse(await readFile(join(temp,'native-manifest.json'))),archived=JSON.parse(await readFile(join(resolve(batch),'native-manifest.json')))
  assert.deepEqual(current.inputs,archived.inputs,'lives26.reviewed-physical-source');assert.equal(current.sourceInputSHA,archived.sourceInputSHA,'lives26.reviewed-source-digest')
  assert.equal(p,archived.binarySHA,'lives26.reviewed-engine-digest');console.log(JSON.stringify({sourceInputs:Object.keys(current.inputs).length,sourceSHA:current.sourceInputSHA,engineSHA:p}))
}finally{await rm(temp,{recursive:true,force:true})}
