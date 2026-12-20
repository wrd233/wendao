// V8-26A independent checks. No stdout line or digest stands in for the domain assertions.
import assert from 'node:assert/strict';
import {verifyRecordedRunner,languageProof} from './lives/policy-format.mjs';
import {createHash} from 'node:crypto';
import {spawnSync,execFileSync} from 'node:child_process';
import {closeSync,cpSync,existsSync,lstatSync,mkdirSync,mkdtempSync,openSync,readFileSync,readdirSync,readSync,realpathSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url)), root=path.resolve(here,'../../..'), join=path.join;
const expectedBase='5fadb47ad9464a3531b5d9e5db7e52b7a120a13c';
const args=process.argv.slice(2);
const valued=new Set(['--check','--seal','--out','--base','--base-source','--workers','--browser']);
const standalone=new Set(['--full','--negative','--controls']);
const seen=new Set();
for(let i=0;i<args.length;i++){
  const tok=args[i];
  assert((valued.has(tok)||standalone.has(tok))&&!seen.has(tok),'unexpected or repeated option: '+tok);
  seen.add(tok);
  if(valued.has(tok)){assert(args[i+1]&&!args[i+1].startsWith('--'),'missing value: '+tok);i++;}
  else if(tok==='--full'&&args[i+1]&&!args[i+1].startsWith('--'))i++;
}
assert(!seen.has('--out')||seen.has('--full'),'--out only creates a new full proof');
if(seen.has('--workers'))assert(seen.has('--full')&&/^[1-9][0-9]*$/.test(args[args.indexOf('--workers')+1]),'--workers needs a positive integer in --full mode');
const option=f=>{let i=args.indexOf(f);return i>=0&&args[i+1]&&!args[i+1].startsWith('--')?args[i+1]:null};
const full=args.includes('--full'), read=option('--check'), seal=option('--seal'), negative=args.includes('--negative');
assert(!args.includes('--check')||read,'--check needs the complete raw evidence directory');
assert(!args.includes('--seal')||seal,'--seal needs the complete raw evidence directory');
assert([full,!!read,!!seal,negative].filter(Boolean).length<=1,'choose one mode');
const controls=args.includes('--controls');
assert(!controls||full||read||seal,'--controls expects a full raw evidence directory');
assert.equal(process.versions.node.split('.')[0],'24','Node 24 required');
const git=(cwd,...v)=>execFileSync('git',['-C',cwd,...v],{encoding:'utf8'}).trim();
const temp=mkdtempSync(join(tmpdir(),'v826-verify-'));
const cleanups=[];
const passes=[];
const json=f=>JSON.parse(readFileSync(f,'utf8'));
function call(label,file,argv=[],failField){
  const started=performance.now();
  const run=spawnSync(process.execPath,[join(here,file),...argv],{cwd:root,encoding:'utf8',maxBuffer:32*1024*1024});
  if(run.error)throw run.error;
  if(failField){
    assert(run.status!==0&&run.status!==null&&run.stderr.includes(failField)&&run.stderr.includes('AssertionError'),label+' did not reject the named field '+failField);
  }else if(run.status!==0)throw Error(label+' exited '+run.status+' ('+(run.signal??'no signal')+')\n'+(run.stderr+run.stdout).slice(-6000));
  passes.push({label,ms:Math.round(performance.now()-started)});
  process.stderr.write('ok '+label+'\n');return run.stdout;
}
function digest(file){
  const h=createHash('sha256'),f=openSync(file,'r'),buf=Buffer.allocUnsafe(65536);let n;
  try{while((n=readSync(f,buf))>0)h.update(buf.subarray(0,n));return h.digest('hex')}finally{closeSync(f)}
}
function sourceIdentity(){
  const h=createHash('sha256');
  // Markdown commentary may be amended after analysis; executables, fixtures, source and lock must not drift.
  const common=['src','package.json','package-lock.json','docs/development/V8-26A','docs/development/V8-25A/lives'];
  const files=execFileSync('git',['ls-files','-co','--exclude-standard','-z','--',...common],{cwd:root,encoding:'utf8',maxBuffer:8*1024*1024})
    .split('\0').filter(v=>v&&(v.startsWith('src/')||v.startsWith('package')||/\.(?:mjs|cjs|ts|py|sh)$/.test(v)||
      /(?:^|\/)(?:bridge-(?:base|fix)\.jsonl|guidance-(?:base|fixed|windows-base)\.json)$/.test(v))).sort();
  for(const name of files)h.update(name+'\0'+digest(join(root,name))+'\0');
  return {files:files.length,sha256:h.digest('hex')};
}
function evidenceIndex(folder){
  const records=[];
  function visit(prefix){
    for(const name of readdirSync(join(folder,prefix)).sort()){
      if(!prefix&&name==='manifest.json')continue;
      const rel=prefix?prefix+'/'+name:name, f=join(folder,rel), st=lstatSync(f);
      assert(!st.isSymbolicLink(),'archive.link.'+rel);
      if(st.isDirectory())visit(rel);
      else{assert(st.isFile(),'archive.not-file.'+rel);records.push({file:rel,bytes:st.size,sha256:digest(f)});}
    }
  }
  visit('');return records;
}
function baseCheckout(){
  let base=option('--base')??option('--base-source')??process.env.V826_BASE_CHECKOUT;
  if(!base){
    const records=git(root,'worktree','list','--porcelain').split(/\n\n/);
    for(const r of records){const p=r.match(/^worktree (.+)$/m)?.[1];if(p&&r.includes('HEAD '+expectedBase)&&existsSync(join(p,'node_modules/esbuild'))) {base=p;break;}}
  }
  if(!base){
    base=join(temp,'frozen');
    execFileSync('git',['worktree','add','--quiet','--detach',base,expectedBase],{cwd:root,stdio:'inherit'});
    cleanups.push(()=>execFileSync('git',['worktree','remove','--force',base],{cwd:root}));
    assert.deepEqual(readFileSync(join(base,'package-lock.json')),readFileSync(join(root,'package-lock.json')),'base.lock');
    mkdirSync(join(base,'node_modules'));
    // A symlink to another checkout embeds that checkout's pathname in esbuild's metafile.
    // Copy only installed package entries, not Vitest/Vite caches; keep relative .bin links intact.
    for(const e of readdirSync(join(root,'node_modules')))if(!e.startsWith('.')||e==='.bin')
      cpSync(join(root,'node_modules',e),join(base,'node_modules',e),{recursive:true,verbatimSymlinks:true});
  }
  base=realpathSync(base);assert.equal(git(base,'rev-parse','HEAD'),expectedBase,'wrong frozen checkout');
  assert.equal(git(base,'status','--porcelain','--untracked-files=all'),'','base checkout has edits');
  return base;
}
function makeDest(){
  const dir=option('--out')??option('--full');
  if(!dir)return mkdtempSync(join(tmpdir(),'V8-26A-proof-'));
  assert(path.isAbsolute(dir)&&!existsSync(dir),'--out must be an absolute, absent directory');
  const d=join(realpathSync(path.dirname(dir)),path.basename(dir));
  assert(path.relative(realpathSync(root),d).startsWith('..'+path.sep),'--out must be outside checkout');
  mkdirSync(d);return d;
}
function smoke(){
  call('equip-disk','equipment-audit.mjs');
  call('paid-window-and-faults','receipt-audit.mjs');
  call('native-growth-bridge','bridge.mjs',['--check',join(here,'bridge-fix.jsonl')]);
  call('historical-economy','economy25-audit.mjs');
  call('realm-and-tracking','guidance.mjs');
  call('battle-practice','battle-audit.mjs');
  call('hunting-and-ledgers','hunt-audit.mjs');
  call('login-budgets','idle-budget.mjs',['--quick']);
  call('life-smoke','lives.mjs',['--smoke']);
}
function gen(d,b){
  call('record-equip','equipment-audit.mjs',['--run',root,join(d,'equip.json')]);
  call('record-equip-baseline','equipment-audit.mjs',['--baseline',b,join(d,'equip-base.json')]);
  call('record-paid','receipt-audit.mjs',['--base',b,'--out',join(d,'receipt.json')]);
  writeFileSync(join(d,'bridge.jsonl'),call('record-bridge','bridge.mjs',['--repo',root,'--check',join(here,'bridge-fix.jsonl')]),{flag:'wx'});
  writeFileSync(join(d,'bridge-base.jsonl'),call('record-bridge-baseline','bridge.mjs',['--repo',b,'--baseline','--check',join(here,'bridge-base.jsonl')]),{flag:'wx'});
  call('record-economic-history','economy25-audit.mjs',['--full',join(d,'historical-economy')]);
  call('record-guidance','guidance.mjs',['--full','--out',join(d,'guidance')]);
  call('record-guidance-baseline','guidance.mjs',['--repo',b,'--baseline','--full','--out',join(d,'guidance-base')]);
  call('record-battles','battle-audit.mjs',['--full',join(d,'battle'),'--baseline',b]);
  call('record-sources-and-flows','hunt-audit.mjs',['--full','--out',join(d,'hunt'),'--base-checkout',b]);
  call('record-budgets','idle-budget.mjs',['--base',b,'--out',join(d,'idle.json')]);
  call('record-lives','lives.mjs',['--full','--base-source',b,'--out',join(d,'lives'),'--workers',option('--workers')??'2']);
}
async function check(d,b){
  let oldRunnerReviewed=false;
  call('verify-equip','equipment-audit.mjs',['--check',join(d,'equip.json')]);
  const opening=call('verify-equip-baseline','equipment-audit.mjs',['--baseline',b]);
  assert.deepEqual(JSON.parse(opening),json(join(d,'equip-base.json')),'equip.base.native-observation');
  call('verify-paid','receipt-audit.mjs',['--base',b,'--check',join(d,'receipt.json')]);
  call('verify-bridge','bridge.mjs',['--repo',root,'--check',join(d,'bridge.jsonl')]);
  call('verify-bridge-baseline','bridge.mjs',['--repo',b,'--baseline','--check',join(d,'bridge-base.jsonl')]);
  call('verify-economic-history-and-controls','economy25-audit.mjs',['--check',join(d,'historical-economy'),'--self-test']);
  for(const n of ['old-attachment','repacked-level1']){
    const raw=join(d,'round-history','economy25',n);
    if(existsSync(raw))call('verify-old-file-'+n,'economy25-audit.mjs',['--check',raw]);
  }
  for(const name of ['guidance','guidance-base'])assert(existsSync(join(d,name,'hour.json')),'archive.full-first-hour.'+name);
  call('verify-guidance','guidance.mjs',['--full','--check',join(d,'guidance')]);
  call('verify-guidance-baseline','guidance.mjs',['--repo',b,'--baseline','--full','--check',join(d,'guidance-base')]);
  call('verify-battles','battle-audit.mjs',['--check',join(d,'battle')]);
  call('verify-sources-and-flows','hunt-audit.mjs',['--check',join(d,'hunt')]);
  call('verify-budgets','idle-budget.mjs',['--base',b,'--check',join(d,'idle.json')]);
  // A consistent file list and matching self-hash are not proof that the current code was used.
  const seenInputs=new Map(),lives=join(d,'lives');
  const branches=readdirSync(lives).filter(n=>existsSync(join(lives,n,'native-manifest.json')));
  for(const required of ['cohort-base','cohort-adopt','cohort-ignore','routes-base','routes-adopt','decade','pilot','omitted-bag'])
    assert(branches.includes(required),'lives26.missing-native-group.'+required);
  const oldBuild=JSON.parse(call('rebuild-native-lifetimes-baseline','lives/verify-source.mjs',[b,join(lives,'cohort-base')]));
  const newBuild=JSON.parse(call('rebuild-native-lifetimes-candidate','lives/verify-source.mjs',[root,join(lives,'cohort-adopt')]));
  for(const branch of branches){
    const baseline=branch.endsWith('-base'),checkout=baseline?b:root,compiled=baseline?oldBuild:newBuild;
    const native=json(join(lives,branch,'native-manifest.json'));
    assert.equal(native.sourceInputSHA,compiled.sourceSHA,'lives26.checked-source.'+branch);
    assert.equal(native.binarySHA,compiled.engineSHA,'lives26.checked-binary.'+branch);
    assert.equal(digest(join(lives,branch,'native-engine.mjs')),compiled.engineSHA,'lives26.checked-file.'+branch);
    const scenarioManifest=join(lives,branch,'manifest.json');
    if(existsSync(scenarioManifest)){
      for(const [p,expected] of Object.entries(json(scenarioManifest).hashInputs??{})){
        assert(/^[a-z0-9-]+\.mjs$/.test(p),'lives26.policy-entry.'+p);
        const src=p==='native-late.mjs'?join(checkout,'docs/development/V8-25A/lives/late.mjs'):join(here,'lives',p);
        const archived=join(lives,branch,'policy',p);
        assert.equal(digest(archived),expected,'lives26.recorded-policy.'+branch+'.'+p);
        if(p==='run.mjs'){
          const live=readFileSync(src),saved=readFileSync(archived),form=verifyRecordedRunner(live,saved);
          if(form!=='exact'&&!oldRunnerReviewed){
            const proof=await languageProof(live,saved);
            assert.deepEqual(proof.exactDelta.removedASCII,[32,32,32,32]);
            assert.equal(proof.exactDelta.physicalLine,81);assert.equal(proof.rejectedAlternatives,6);
            oldRunnerReviewed=true;
          }
        }else assert.equal(digest(src),expected,'lives26.actual-policy.'+branch+'.'+p);
      }
    }
    for(const [spec,expected] of Object.entries(native.inputs)){
      const filename=spec.split('?')[0];
      assert(/^(src|node_modules)\//.test(filename)&&!filename.split('/').includes('..'),'lives26.source.path.'+spec);
      const file=join(checkout,filename);
      if(!seenInputs.has(file))seenInputs.set(file,digest(file));
      assert.equal(seenInputs.get(file),expected,'lives26.actual-source.'+branch+'.'+spec);
    }
  }
  call('verify-lives','lives.mjs',['--check',join(d,'lives')]);
  const observed=JSON.parse(call('verify-native-realm-decision-gaps','guidance-windows.mjs',[join(d,'lives','routes-base','traditional-17','route.jsonl')]));
  assert.deepEqual(observed,json(join(here,'guidance-windows-base.json')),'guidance.windows-baseline-native');
  const windows=JSON.parse(call('compare-all-36-realm-windows','realm-windows.mjs',[join(d,'lives','routes-base'),join(d,'lives','routes-adopt')]));
  const table=join(d,'realm-window-comparison.json');
  if((full||seal)&&!existsSync(table))writeFileSync(table,JSON.stringify(windows,null,2)+'\n',{flag:'wx'});
  else assert.deepEqual(windows,json(table),'guidance.windows-all-routes-archive');

}
try{
  let dir=null;
  if(negative){
    call('reject-forged-observed-damage','bridge.mjs',['--negative'],'bridge.wood-55-star-2.observedAfter');
    console.error('REJECTED bridge.wood-55-star-2.observedAfter');process.exitCode=1;
  }else if(full||read||seal){
    const base=baseCheckout();
    dir=full?makeDest():realpathSync(read??seal);
    if(seal){assert(!existsSync(join(dir,'manifest.json')),'--seal never overwrites');assert(path.relative(realpathSync(root),dir).startsWith('..'+path.sep),'--seal outside checkout only');}
    if(full){console.log('EVIDENCE='+dir);gen(dir,base);}
    else if(read){
      const manifest=json(join(dir,'manifest.json'));
      assert.equal(manifest.version,1,'archive.version');assert.equal(manifest.base,expectedBase,'archive.base');
      assert.deepEqual(manifest.production,sourceIdentity(),'archive.production.source-bytes');
      assert.deepEqual(manifest.files,evidenceIndex(dir),'archive.file-paths-and-bytes');
    }
    await check(dir,base);
    if(controls){
      call('control-equip','equipment-audit.mjs',['--negative',join(dir,'equip.json')],'equip.failed.memory-weapon');
      call('control-receipt','receipt-audit.mjs',['--negative'],'receipt.restart.sweeps-stones');
      call('control-bridge','bridge.mjs',['--negative'],'bridge.wood-55-star-2.observedAfter');
      call('control-archived-transaction','economy25-audit.mjs',['--check',join(dir,'historical-economy'),'--negative','transaction'],'economy25.transaction.facts');
      call('control-grounded-guidance','guidance.mjs',['--negative'],'guidance.farm-keep-existing.current');
      call('control-battle','battle-audit.mjs',['--negative',join(dir,'battle')],'battle26.adopt.enemyHp');
      call('control-hunt','hunt-audit.mjs',['--check',join(dir,'hunt'),'--negative'],'hunt26.amount');
      call('control-budget','idle-budget.mjs',['--quick','--negative'],'idle26.ledger.rollforward.sweeps');
      call('control-life','lives.mjs',['--negative',join(dir,'lives')],'lives26.wallet.stones');
    }
  }else smoke();
  if(!negative){
    const browser=option('--browser');
    if(browser){
      const filmed=JSON.parse(call('verify-actual-chromium','browser-audit.mjs',['--check',realpathSync(browser)]));
      const dist=dir&&join(dir,'round-history','engineering','dist-403-manifest.json');
      if(dist&&existsSync(dist)){
        const published=json(join(here,'verification.json')),entries=json(dist);
        assert.equal(digest(dist),published.dist.filesSHA256,'browser.independent-build-manifest');
        assert.equal(Object.keys(entries).length,published.dist.completeFiles,'browser.independent-build-files');
        for(const row of filmed.round2.rows)assert.equal(row.html,entries['index.html'],'browser.filmed-exact-independent-build');
      }
      if(controls)call('control-browser','browser-audit.mjs',['--negative',realpathSync(browser)],'fifth.materials');
    }
    if(full||seal)writeFileSync(join(dir,'manifest.json'),JSON.stringify({version:1,base:expectedBase,atCommit:git(root,'rev-parse','HEAD'),production:sourceIdentity(),files:evidenceIndex(dir)},null,2)+'\n',{flag:'wx'});
    console.log(JSON.stringify({ok:true,mode:full?'full-generated-and-recomputed':read?'check-raw-evidence':seal?'sealed-after-recomputation':'smoke',checks:passes.length,browser:browser?'raw-verified':'not requested: provide --browser',elapsedMs:passes.reduce((n,v)=>n+v.ms,0),...(dir?{evidence:dir}:{})}));
  }
}finally{
  for(const f of cleanups.reverse())f();
  rmSync(temp,{recursive:true,force:true});
}
