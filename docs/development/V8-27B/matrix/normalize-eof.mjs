// Whitespace-only migration for earlier evidence: preserve original stamps and all row payload seals.
// Never use this tool for changed JS or changed engine sources.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,renameSync,existsSync,copyFileSync,readdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {json,here,closureId} from './runtime.mjs'
import {hash} from './protocol.mjs'
const out=resolve(process.argv[2]),p=join(out,'matrix-lock.json'),old=json(p)
assert.equal(old.engine,closureId)
const dst={}
for(const [file,id] of Object.entries(old.scripts)){
 const now=readFileSync(join(here,file),'utf8');assert(now.endsWith('\n'));let found=false;for(let n=0;n<=2;n++)if(hash(now+'\n'.repeat(n))===id)found=true
 assert(found,'not exclusively trailing-newline change: '+file);dst[file]=hash(now)
}
const seal=hash(dst)
if(seal===old.protocol){console.log('already current');process.exit(0)}
assert(!existsSync(join(out,'original-lock-before-whitespace.json')));copyFileSync(p,join(out,'original-lock-before-whitespace.json'))
for(const f of readdirSync(join(out,'runs')).filter(n=>n.endsWith('.jsonl'))){
 const src=join(out,'runs',f),body=readFileSync(src,'utf8').trimEnd().split('\n').map(line=>{
  const r=JSON.parse(line);assert.equal(r.protocol,old.protocol);assert.equal(r.engine,old.engine);assert.equal(r.seal,hash([r.k,r.stock,r.input,r.rows]));r.protocol=seal;return JSON.stringify(r)+'\n'
 }).join('')
 writeFileSync(src+'.normalize',body);renameSync(src+'.normalize',src)
}
writeFileSync(p,JSON.stringify({...old,scripts:dst,protocol:seal})+'\n')
console.log(JSON.stringify({old:old.protocol,new:seal,reason:'terminal empty-line removal only; source/stock/seed/simulation/row seals unchanged'}))
