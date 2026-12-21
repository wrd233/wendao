import {readFileSync,existsSync,writeFileSync} from 'node:fs'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const home=fileURLToPath(new URL('.',import.meta.url)),sha=b=>createHash('sha256').update(b).digest('hex')
const names=['route.mjs','design.mjs','../../V8-26A/lives/journey-policy.mjs','../../V8-26A/lives/policies.mjs','../../V8-25A/lives/late.mjs']
const archivedLayout={
 'route.mjs':'327b48b81010c05b9d07ce9b3fefdbb2fbd32f041e679c08a84b1acbded54b7b',
 'design.mjs':'584d2ba7a65f683ab732549cc3f0bf2be82d8c19478171092fcf61ec245f4e0c'
}
export function stamp(binary,dir,version){
 const meta=JSON.parse(readFileSync(binary+'.json'))
 assert.equal(version,meta.version)
 assert.equal(meta.binary,sha(readFileSync(binary)))
 const f=join(dir,'inputs.json'),expected=existsSync(f)?JSON.parse(readFileSync(f)):null
 const host=Object.fromEntries(names.map(name=>{
  const bytes=readFileSync(join(home,name)),historical=archivedLayout[name]
  // The Git archive removes exactly one terminal blank line from two known archived
  // harness files. Recover that exact byte fingerprint, never accept a general rewrite.
  if(historical&&expected?.host?.[name]===historical&&sha(Buffer.concat([bytes,Buffer.from('\n')]))===historical)
   return [name,historical]
  return [name,sha(bytes)]
 }))
 const body={version,closure:meta.closure,binary:meta.binary,host,worldHost:sha(readFileSync(binary+'.world.mjs')),productionInputs:meta.inputs.length}
 if(expected)assert.deepEqual(body,expected,'use fresh directory after inputs change')
 else writeFileSync(f,JSON.stringify(body)+'\n',{flag:'wx'})
 return body
}
if(import.meta.url===pathToFileURL(resolve(process.argv[1]??'.')).href)console.log(JSON.stringify(stamp(...process.argv.slice(2))))
