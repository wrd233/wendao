// Supplement (never replace or reinterpret) the existing V8-22B cold verifier.
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
const [base,candidate,...args]=process.argv.slice(2)
if(!base||!candidate)throw Error('usage: node cold-gate.mjs BASE_DIST CANDIDATE_DIST [--negative-wire]')
const audit=fileURLToPath(new URL('../../V8-22B/qa/audit-cold.mjs',import.meta.url))
const p=spawnSync(process.execPath,[audit,resolve(base),resolve(candidate)],{encoding:'utf8'})
if(!p.stdout)throw Error('missing official audit output: '+p.stderr)
const m=JSON.parse(p.stdout)
function inspect(o) {
 const issues=[]
 for (const k of ['bytes','gzip','brotli']) if(o.candidate[k]>o.baseline[k])issues.push('cold-increased:'+k)
 if(o.candidate.oversizeJS.length)issues.push('over-500kb')
 if(o.candidate.files.length!==o.baseline.files.length)issues.push('different-cold-request-count')
 return issues
}
const real=inspect(m)
if(real.length)throw Error(real.join(' / '))
assert.equal(p.status,0,p.stderr)
const names=new Set(m.candidate.files.map(x=>x.name)),sig='尚未激活套装（金丹起启套装共鸣）'
const matches=readdirSync(resolve(candidate,'assets')).filter(n=>n.endsWith('.js')&&readFileSync(resolve(candidate,'assets',n),'utf8').includes(sig)).map(n=>'assets/'+n)
assert(matches.length&&matches.every(x=>!names.has(x)),'equipment workshop projection missing or eagerly requested')
if(args.includes('--negative-wire')){
 const bad=structuredClone(m);bad.candidate.brotli=bad.baseline.brotli+1
 const issues=inspect(bad);assert.deepEqual(issues,['cold-increased:brotli'])
 console.error(issues[0]);process.exitCode=1
} else console.log(JSON.stringify({baseline:[m.baseline.bytes,m.baseline.gzip,m.baseline.brotli],candidate:[m.candidate.bytes,m.candidate.gzip,m.candidate.brotli],
 delta:m.delta,hardPass:true,aspirationalHalfRecovered:m.delta.gzip<=-10436&&m.delta.brotli<=-9305,
 coldClosureFiles:names.size,largestJS:m.candidate.maxJS,deferredWorkshop:matches,oversizeJS:[]},null,2))
