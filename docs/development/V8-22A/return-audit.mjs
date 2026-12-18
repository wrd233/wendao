import {mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const dir=dirname(fileURLToPath(import.meta.url)), tmp=await mkdtemp(join(tmpdir(),'wendao-return-'));
const require=createRequire(import.meta.url);
try {
  async function load(candidate=false) {
    const outfile=join(tmp,candidate?'candidate.cjs':'current.cjs');
    const plugins=candidate?[{name:'isolated-fractional-refining',setup(builder){builder.onLoad({filter:/[/\\]offlineEngine\.ts$/},async args=>{
      const source=await readFile(args.path,'utf8');
      const needle='advanceRefining(s, Math.floor(effectiveSec))';
      assert.equal(source.split(needle).length,2,'pinned original refining call');
      const copy=join(tmp,'offlineEngine.ts');
      await writeFile(copy,source.replace(needle,'advanceRefining(s, effectiveSec)'));
      return {contents:await readFile(copy,'utf8'),resolveDir:dirname(args.path),loader:'ts'};
    });}}]:[];
    await build({entryPoints:[join(dir,'return-matrix.ts')],platform:'node',target:'node24',format:'cjs',bundle:true,logLevel:'silent',outfile,plugins});
    return require(outfile);
  }
  const current=await load(), result=current.runMatrix(), original=current.refiningPair(), candidate=(await load(true)).refiningPair();
  assert.notEqual(original.whole.remaining,original.split.remaining,'control should exhibit lost half-seconds');
  assert.deepEqual(candidate.whole,candidate.split,'candidate split');
  assert.deepEqual(candidate.online,candidate.split,'candidate foreground');
  const a=result.parity.find(x=>x.id==='eight-hours');
  assert.deepEqual(a.whole.herbBag,a.split.herbBag);assert.deepEqual(a.whole.pillBag,a.online.pillBag);
  assert.equal(a.whole.stones,a.split.stones+Number(process.argv.includes('--negative')),'eight-hours.stones');
  assert.equal(result.byStock[0].herbs.used,0);assert.ok(result.byStock[1].herbs.used>0);
  assert.equal(result.contacts.retry.autoRetried,true,'observed retry');
  assert.equal(result.contacts.tamper[0],'pair.receipt');
  console.log(JSON.stringify({...result,temporaryExperiment:{field:'refiningTrial.strikeTimeLeft',original,candidate}},null,2));
} finally {await rm(tmp,{recursive:true,force:true});}
