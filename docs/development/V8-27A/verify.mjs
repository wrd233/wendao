// Generate the natural reference, then exercise the real first return and all write/input controls.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdirSync,mkdtempSync,readFileSync,readdirSync,realpathSync,rmSync,statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,isAbsolute,join,relative,sep,basename} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=realpathSync(fileURLToPath(new URL('../../../',import.meta.url)));
const zone='docs/development/V8-27A/';
const args=process.argv.slice(2);
assert(args.length===0||args.length===1&&args[0]==='--negative'||
  args.length===2&&['--check','--full'].includes(args[0])&&isAbsolute(args[1]),
  'verify.mjs [--full /new-output | --check /evidence | --negative]');
assert.equal(process.versions.node.split('.')[0],'24');
const scratch=mkdtempSync(join(tmpdir(),'v827-verify-'));
const external=arg=>{
  const p=join(realpathSync(dirname(arg)),basename(arg));
  assert(relative(root,p).startsWith('..'+sep),'evidence must be outside checkout');
  return p;
};
const child=(script,...params)=>execFileSync(process.execPath,[script,...params],{cwd:root,encoding:'utf8',maxBuffer:24*1024*1024});
const compare=(expected,actual,section)=>{
  assert.deepEqual(readdirSync(actual).sort(),readdirSync(expected).sort(),section+'.paths');
  for(const name of readdirSync(actual)){
    const a=join(actual,name),e=join(expected,name);
    if(statSync(a).isDirectory())compare(e,a,section+'/'+name);
    else assert(readFileSync(a).equals(readFileSync(e)),section+'/'+name+' mismatch');
  }
};
try {
  const out=args[0]==='--full'?external(args[1]):scratch;
  if(out!==scratch)mkdirSync(out);
  const route=join(out,'route');
  child('docs/development/V8-26B/routes.mjs','--seed','17','--route','traditional','--out',route);
  if(args[0]==='--negative'){
    child(zone+'first/probe.mjs','--route',route,'--out',join(out,'negative'),'--negative');
    assert.fail('mutated origin was accepted');
  }
  child(zone+'first/probe.mjs','--route',route,'--out',join(out,'first'));
  child(zone+'first/controls.mjs',route,join(out,'controls'));
  if(args[0]==='--check'){
    const expected=external(args[1]);
    for(const section of ['first','controls'])compare(join(expected,section),join(out,section),section);
  }
  console.log(JSON.stringify({ok:true,scope:'first-return',replayed:['natural-seed-17','one-original','no-repeat','full-storage','write-refusal','real-loss','real-timeout'],retained:out!==scratch}));
} finally {
  rmSync(scratch,{force:true,recursive:true});
}
