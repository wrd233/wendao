// Isolate a naturally-encountered economic change from the opt-in hunt. The only host addition is
// writing the already accumulated ledger; no action, input, authorization, clock or RNG is modified.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
const [source,bin,out,arm,stage,pace='mix',kind='long']=process.argv.slice(2),loc=new URL('./world.mjs',import.meta.url)
let s=readFileSync(loc,'utf8')
s=s.replace(/from '([.][^']+)'/g,(_,name)=>"from '"+new URL(name,loc).href+"'")
const anchor='watch();abort.abort()';assert.equal(s.split(anchor).length,2)
s=s.replace(anchor,`writeFileSync(join(out,'native-ledger.json.gz'),gzipSync(JSON.stringify(w.ledger))); `+anchor)
const {run}=await import('data:text/javascript;base64,'+Buffer.from(s).toString('base64'))
const d=join(out,stage);mkdirSync(d,{recursive:true})
await run({source:resolve(source),binary:resolve(bin),out:d,arm,seed:17,pace,policy:'natural',mode:kind})
console.log(JSON.stringify({stage,events:JSON.parse(gunzipSync(readFileSync(join(d,'native-ledger.json.gz')))).length}))
