// Re-run five paired subjects with the actually recorded historical and the delivered runner.
// All input bytes other than one blank line, native engines, schedules, seeds and choices are identical.
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir,readdir,copyFile} from 'node:fs/promises'
import {resolve,join,isAbsolute} from 'node:path'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'
import {fingerprint,former,delivered,originalRunnerBytes,verifyRecordedRunner,languageProof} from './policy-format.mjs'
import {checkRun} from './check.mjs'
const S=process.argv.slice(2),v=k=>S[S.indexOf(k)+1],check=S.includes('--check'),root=resolve(v('--batches')),out=resolve(v(check?'--check':'--out'))
assert(isAbsolute(v('--batches'))&&isAbsolute(v(check?'--check':'--out')))
const live=await readFile(new URL('./run.mjs',import.meta.url)),old=originalRunnerBytes(live),json=async(d,k)=>JSON.parse(await readFile(join(d,k),'utf8'))
const jobs=[
 ['cohort-base','missed-1301'],['cohort-adopt','missed-1301'],['cohort-ignore','missed-1301'],
 ['routes-base','traditional-1301'],['decade','traditional-17']
]
const langs=await languageProof(live,old),baseline=join(root,'cohort-adopt','policy')
const inputFiles=(await readdir(baseline)).sort()
if(!check){
 await mkdir(out)
 for(const [key,buf] of [['original',old],['clean',live]]){
  const dest=join(out,'policy-'+key);await mkdir(dest)
  for(const p of inputFiles){
   if(p==='run.mjs')await writeFile(join(dest,p),buf,{flag:'wx'})
   else await copyFile(join(baseline,p),join(dest,p))
  }
 }
}
const historical=await readFile(join(out,'policy-original','run.mjs')),clean=await readFile(join(out,'policy-clean','run.mjs'))
assert.equal(fingerprint(historical),former);assert.equal(fingerprint(clean),delivered);assert.equal(verifyRecordedRunner(live,historical),'recorded-line81-before-trim')
assert.equal(verifyRecordedRunner(live,clean),'exact')
const evidence=[]
for(const [group,id] of jobs){
 const ref=join(root,group),j=await json(ref,'manifest.json'),name=group+'--'+id,job=j.rows.find(o=>[o.profile??o.route,o.seed].join('-')===id)
 assert(job);const binary=join(ref,'native-engine.mjs')
 assert.equal(fingerprint(await readFile(binary)),j.binarySHA)
 const archived=await readFile(join(ref,'policy','run.mjs'));assert.equal(fingerprint(archived),j.hashInputs['run.mjs'])
 const recorded=verifyRecordedRunner(live,archived)
 const outputs={}
 for(const variant of ['original','clean']){
  const prg=join(out,'policy-'+variant)
  for(const p of inputFiles.filter(k=>k!=='run.mjs')){
    const a=await readFile(join(prg,p)),b=await readFile(join(ref,'policy',p))
    assert(a.equals(b),'lives26.identical-replay-program.'+p);assert.equal(fingerprint(b),j.hashInputs[p])
  }
  const dest=join(out,name+'--'+variant)
  if(!check){
    await mkdir(dest);const opts={source:process.cwd(),binary,nativeLate:join(prg,'native-late.mjs'),out:dest,...job,arm:j.arm,phase:j.phase,mode:j.mode}
    const r=spawnSync(process.execPath,[join(prg,'worker.mjs'),JSON.stringify(opts)],{encoding:'utf8',maxBuffer:1024*1024})
    assert.equal(r.status,0,'lives26.format-independent-execution.'+name+'.'+variant+' '+r.stderr)
  }
  const observed=await checkRun(dest),list=(await readdir(dest)).sort()
  const prior=(await readdir(join(ref,id))).filter(p=>p!=='stderr.log').sort();assert.deepEqual(list,prior,'lives26.complete-format-proof-files')
  const hashes={}
  for(const k of list){const a=await readFile(join(ref,id,k)),b=await readFile(join(dest,k))
    assert(a.equals(b),'lives26.format-output-bytes.'+name+'.'+variant+'.'+k);hashes[k]=fingerprint(b)}
  outputs[variant]={files:hashes,ledger:observed.eventsSHA,v21:observed.terminal.sha,life:observed.life,actions:observed.steps}
 }
 assert.deepEqual(outputs.original,outputs.clean,'lives26.replayed-every-outcome.'+name)
 evidence.push({group,id,native:j.binarySHA,originalPhysicallyRecorded:recorded!=='exact',result:outputs.clean})
}
const result={version:1,language:langs,cases:evidence,replays:2*jobs.length,scope:'one historical blank line; not an equivalence exception for any other module, changed token, source byte, or scenario output'}
if(check){const saved=await json(out,'audit.json');const {node:actualNode,...current}=result.language,{node:recordedNode,...then}=saved.language
 assert.deepEqual(current,then,'lives26.read-language-proof');assert.deepEqual({...result,language:{...result.language,node:recordedNode}},saved,'lives26.format-recomputed')}
else await writeFile(join(out,'audit.json'),JSON.stringify(result,null,2)+'\n',{flag:'wx'})
console.log(JSON.stringify({cases:evidence.length,replays:result.replays,allRawFiles:evidence.reduce((n,x)=>n+Object.keys(x.result.files).length,0),
  tokens:langs.tokens,compiledJS:langs.compiledJS,rejected:langs.rejectedAlternatives}))
