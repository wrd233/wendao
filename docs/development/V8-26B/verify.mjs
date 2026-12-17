// The default never writes. Work from committed rules/raw evidence, not screenshots as an oracle.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, realpathSync, existsSync, readFileSync } from 'node:fs'
import { isAbsolute, relative, resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'
const root=fileURLToPath(new URL('../../../',import.meta.url)),zone='docs/development/V8-26B/'
const base='5fadb47ad9464a3531b5d9e5db7e52b7a120a13c',first='948fbcb8abc72f2d12feba4276dbdbd4abe5049b'
const args=process.argv.slice(2),arg=name=>args.includes(name)?args[args.indexOf(name)+1]:undefined
const check=arg('--check'),full=arg('--full'),basis=arg('--base')??process.env.BASE_SOURCE
const bad=args.includes('--negative')
assert([check,full,bad].filter(Boolean).length<=1)
const outside=p=>{assert(isAbsolute(p??'')&&relative(root,resolve(p)).startsWith('..'+(process.platform==='win32'?'\\':'/')),'expected an absolute directory outside checkout');return resolve(p)}
const proofs=[],releaseFailures=[]
const invoke=(name,source,argv=[],options={})=>{
 const r=spawnSync(source==='@shell'?'bash':process.execPath,source==='@shell'?argv:[zone+source,...argv],
  {cwd:root,stdio:['ignore','pipe','pipe'],encoding:'utf8',maxBuffer:128*1024*1024,
   env:{...process.env,GOMAXPROCS:process.env.GOMAXPROCS??'2',...options.env}})
 if(r.error)throw r.error
 const log=((r.stderr??'')+(r.stdout??'')).replace(/data:text\/javascript;base64,[A-Za-z0-9+/=]+/g,'<bundle>')
 const allowed=Array.isArray(options.status)?options.status:[options.status??0]
 assert(allowed.includes(r.status),name+'\n'+log.slice(-6200))
 if(options.cause)assert(log.includes(options.cause),name+' did not reject for the specified reason')
 proofs.push({name,status:r.status,...(options.cause&&{negative:options.cause})})
 return r.stdout
}
if(bad){
 invoke('forged learning/source claim','research/verify.mjs',['--negative'],{status:1,cause:'research-source-identity-mismatch'})
 console.error('research-source-identity-mismatch');process.exit(1)
}
invoke('first commit real hit coefficients','bridge.mjs')
invoke('A-owned old successful-appearing write is honestly detected','firstfix/disk.mjs',['--strict'],
 {status:1,cause:'old-store-published-unwritten-equipment'})
if(!check&&!full)invoke('paid/committed study + verified actual turn (read-only)','research/verify.mjs')
if(check||full){
 const e=outside(full??check)
 let generatedBrowser=false
 assert(basis,'--base exact independently installed baseline checkout is required for cross-version probes')
 const b=realpathSync(basis)
 const g=spawnSync('git',['rev-parse','HEAD'],{cwd:b,encoding:'utf8'});assert.equal(g.stdout?.trim(),base)
 if(full){
  mkdirSync(e)
  invoke('generate genuine sources, paid quotes, and actual next fights','research/verify.mjs',['--full',join(e,'research')])
  invoke('produce earned-original equip/use forks','catalogue/verify.mjs',['--input',join(e,'research/02-real-F31.json'),'--out',join(e,'catalogue')])
  invoke('produce native solutions, rescue, and frozen legacy controls','combat/full.mjs',[join(e,'combat'),b])
  invoke('recreate six-seed three-route trials and actual wallet evidence','growth/full.mjs',['--base',b,'--out',join(e,'growth')])
  invoke('recreate 100-crossing pressure and 512 paid choices','memory/pressure.mjs',['--out',join(e,'memory')])
  invoke('recreate fixed, responsive, blind and leave-out replay','matrix/full.mjs',[join(e,'matrix','accepted')])
  const chrome=process.env.CHROME,playwright=process.env.PW_PATH
  const media=process.env.V826_BROWSER_SOURCE
  // Portable release bundles need the original Mac hidden-tab native capture.
  if(!media&&chrome&&playwright&&process.env.V826_FIRST_SOURCE&&process.env.V826_FIRST_DIST&&process.env.BASE_DIST&&
     process.env.V826_NATIVE_BASE&&process.env.V826_NATIVE_CANDIDATE){
   for(const [phase,dir,dist] of [['baseline',b,process.env.BASE_DIST],['first',process.env.V826_FIRST_SOURCE,process.env.V826_FIRST_DIST],['r2-integration',root,resolve(root,'dist')]]){
    invoke('take real Chromium '+phase,'@shell',[join(root,zone,'browser/run.sh'),phase,dist,join(e,'browser')],
     {env:{INPUT_TREE:dir,STUDY_INPUT:join(e,'research/01-real-F5.json')}})
   }
   // Mac visibility must be supplied from independent native captures, never fabricated in the runner.
   cpSync(outside(process.env.V826_NATIVE_BASE),join(e,'browser/native-base'),{recursive:true,errorOnExist:true})
   cpSync(outside(process.env.V826_NATIVE_CANDIDATE),join(e,'browser/r2-extra/native-final'),{recursive:true,errorOnExist:true})
   generatedBrowser=true
  }
 }
 invoke('independent learned/source/target, payment and real damage replay','research/verify.mjs',['--check',join(e,'research')])
 const catalogue=join(e,'catalogue'),native=join(catalogue,'native-F31-v21.json')
 const oldCat=JSON.parse(readFileSync(join(catalogue,'native-trials.json'),'utf8'))
 const catReport=JSON.parse(invoke('replay all real + controlled-slot decisions','catalogue/verify.mjs',['--input',native]))
 assert.deepEqual(catReport.sameEncounterForks.map(({uid,fact})=>[uid,fact]),oldCat.map(({uid,fact})=>[uid,fact]))
 invoke('counterfeit original cannot enter catalogue evidence','catalogue/verify.mjs',['--input',native,'--negative'],
  {status:1,cause:'invented-acquisition-of-original'})
 invoke('combat traces and ownership','combat/verify.mjs',[join(e,'combat')])
 invoke('actual first-source fork/legacy compatibility','combat/extended.mjs',[join(e,'combat')])
 invoke('growth payments and native full-life routes','growth/verify.mjs',['--check',join(e,'growth'),'--base',b])
 const memory=existsSync(join(e,'memory','pressure.json'))?join(e,'memory'):join(e,'memory','pressure')
 invoke('1/3/10/50/100 worlds and independent rights audit','memory/pressure.mjs',['--verify',memory])
 invoke('forged rescue cannot claim another original','memory/pressure.mjs',['--verify',memory,'--negative'],
  {status:1,cause:'unwitnessed-rescue-or-wrong-original'})
 const matrix=existsSync(join(e,'matrix','accepted'))?join(e,'matrix','accepted'):join(e,'matrix')
 invoke('all fixed and held-out statistics from signed inputs','matrix/verify.mjs',['--check',matrix])
 assert(invoke('independent paired input negative','matrix/verify.mjs',['--check',matrix,'--negative']).includes('wrong-paired-control-fingerprint:'))
 invoke('first physical difference through the actual engine','matrix/replay.mjs',
  ['--check',matrix,'--case','dense:validation:net:occasional:8','--against','net-bare'])
 const browser=process.env.V826_BROWSER_SOURCE??join(e,'browser')
 if(existsSync(browser)){
  const observed=JSON.parse(invoke('actual dual-endpoint raw input + disk and console','browser/verify.mjs',
    ['--check',outside(browser),...(generatedBrowser?['--fresh-replay']:[])],{status:[0,1]}))
  assert(observed.raw&&observed.journeys>=22&&observed.coldGateFailures instanceof Array&&
    observed.ok===(observed.coldGateFailures.length===0)&&proofs.at(-1).status===(observed.ok?0:1),
    'browser verifier did not complete the required functional checks')
  releaseFailures.push(...observed.coldGateFailures)
 }else releaseFailures.push('missing continuous browser evidence')
}
console.log(JSON.stringify({ok:releaseFailures.length===0,base,first,mode:full?'full':check?'check':'read-only',
 proofs,releaseFailures,browserIncluded:proofs.some(p=>p.name.includes('dual-endpoint'))},null,2))
if(releaseFailures.length)process.exit(1)
