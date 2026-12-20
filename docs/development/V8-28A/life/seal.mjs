// Developer promotion only. Requires the complete independently verified raw pair; no recalibrating or dropping worlds.
import assert from 'node:assert/strict'
import {copyFileSync,readFileSync,writeFileSync,mkdirSync,existsSync,readdirSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {resolve,join,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {audit,compactCheck} from './audit.mjs'
import {digest} from './host.mjs'
const [rawArg,dstArg]=process.argv.slice(2);assert(rawArg&&dstArg)
const root=resolve(rawArg),dst=resolve(dstArg),x=audit(root);compactCheck(x.data,x.result);mkdirSync(dst,{recursive:true})
const metrics=JSON.stringify(x.result)+'\n';writeFileSync(join(dst,'metrics.json'),metrics)
writeFileSync(join(dst,'world-facts.json.gz'),gzipSync(JSON.stringify(x.data),{level:9}))
const dirs=[['candidate/long/17-hunter','example'],['historical/natural','history/natural'],['historical/dedicated','history/dedicated']]
for(const [src,d] of dirs){
 const dir=join(dst,d);mkdirSync(dir,{recursive:true})
 for(const name of readdirSync(join(root,src)))if(name.endsWith('.v21.json.gz')||name==='row.json.gz')copyFileSync(join(root,src,name),join(dir,name))
}
mkdirSync(join(dst,'crown'),{recursive:true});for(const f of readdirSync(join(root,'crown')))copyFileSync(join(root,'crown',f),join(dst,'crown',f))
const h=readFileSync(join(root,'historical/results.json'));copyFileSync(join(root,'historical/results.json'),join(dst,'history/results.json'))
writeFileSync(join(dst,'index.json'),JSON.stringify({version:2,manifestSHA:x.result.manifestSHA,metricsSHA:digest(metrics),historicalSHA:digest(h),exampleSHA:x.data.candidate.long.find(z=>z.seed===17&&z.policy==='hunter').rawSHA})+'\n')
console.log('sealed',x.manifest.length,dst)
