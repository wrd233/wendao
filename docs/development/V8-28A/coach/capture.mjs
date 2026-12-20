// Maintenance only. The normal --check never calls this and never rewrites a fixture.
// node .../capture.mjs BASE_RUN_DIR CANDIDATE_RUN_DIR  (outputs alongside this tool)
import assert from 'node:assert/strict';
import {readFileSync as read,writeFileSync as write} from 'node:fs';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {gunzipSync,gzipSync} from 'node:zlib';
import {validate,pairedDrift} from './stats.mjs';
const [old,newer]=process.argv.slice(2);assert(old&&newer);
const here=dirname(fileURLToPath(import.meta.url)),H=b=>createHash('sha256').update(b).digest('hex');
const unpack=dir=>gunzipSync(read(join(dir,'matched.ndjson.gz'))).toString().trim().split('\n').map(x=>JSON.parse(x));
const legacy=unpack(old),rows=unpack(newer);assert(legacy.length===rows.length&&rows.length>=512);
const oldInfo=JSON.parse(read(join(old,'summary.json'))),newInfo=JSON.parse(read(join(newer,'summary.json')));
assert(oldInfo.old&&!newInfo.old&&oldInfo.sourceFive.join('|')===newInfo.sourceFive.join('|'));
for(const [i,r]of rows.entries()){
 const prior=legacy[i];assert.deepEqual([prior.case,prior.identity,prior.initial,prior.arms.control],[r.case,r.identity,r.initial,r.arms.control],'not the same loss');
 assert(r.officialAdoption);
 // Join independent observations by both case and physical trace. No game outcome is derived here.
 r.pairedOld=true;r.baseReason=prior.offer;
}
const zip=rs=>gzipSync(Buffer.from(rs.map(r=>JSON.stringify(r)).join('\n')+'\n'),{level:9});
const measured=validate(rows),baseMeasured=validate(legacy),raw=zip(rows),braw=read(join(old,'matched.ndjson.gz'));
const prep=o=>({base:o.base,node:o.node,seconds:o.seconds,attempted:o.attempted,startingWins:o.startingWins,rawDuplicatePhysicalLosses:o.duplicatePhysicalLosses,
 sourceClosure:o.sourceClosure??null,prepRefused:o.prepFailures,sourceFive:o.sourceFive});
const evidence={schema:1,base:oldInfo.base,baselineSHA256:H(braw),compressedSHA256:H(raw),countsFromRaw:true,unit:'same-defeat-opponent-kit-and-budget',
 edgeSHA256:H(read(join(here,'edges.json'))),publicSHA256:H(read(join(here,'public.json'))),
 reducedMatrixVolatileFields:'Wall time and node version not part of physical signatures. first five admitted rewards are fixtures, not 576 natural worlds.',
 baselineRun:prep(oldInfo),candidateRun:prep(newInfo),measured,baseMeasured,...pairedDrift(legacy,rows)};
write(join(here,'baseline.ndjson.gz'),braw);write(join(here,'matched-losses.ndjson.gz'),raw);
const peeks=JSON.parse(read(join(newer,'examples.json')));
const samples={probes:peeks,limits:['not independent worlds','late stocks are targeted separately','only recorded losses enter the audit','paid practice is never adopted silently'],
 observations:[rows.find(r=>r.offer==='silent'),rows.find(r=>r.claim==='improvement'),rows.find(r=>r.arms.adopt.outcome==='won'&&r.arms.reverse.outcome!=='won'),rows.find(r=>r.offer==='silent'&&r.arms.auto.outcome==='won'),
 rows.filter(r=>r.arms.blind.outcome!=='won').sort((a,b)=>(a.arms.blind.ticks-a.arms.control.ticks)-(b.arms.blind.ticks-b.arms.control.ticks))[0]].filter(Boolean)};
write(join(here,'samples.json'),JSON.stringify(samples,null,2)+'\n');
evidence.supportingDigests=Object.fromEntries(['samples.json','polish.json','frozen.json'].map(n=>[n,H(read(join(here,n)))]));
write(join(here,'evidence.json'),JSON.stringify(evidence,null,2)+'\n');console.log(JSON.stringify({measured:measured.claims,drift:evidence.changeAgainstOld}));
