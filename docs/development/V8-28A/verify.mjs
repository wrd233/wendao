// The four modes intentionally have separate assertions. Raw evidence stays outside Git.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {existsSync,mkdirSync,mkdtempSync,realpathSync,rmSync,readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {tmpdir} from 'node:os';
import {basename,dirname,isAbsolute,join,relative,sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=realpathSync(fileURLToPath(new URL('../../../',import.meta.url)));
const docs='docs/development/V8-28A/';
const [mode='quick', path, ...rest]=process.argv.slice(2);
assert.equal(process.versions.node.split('.')[0],'24','Node 24');
assert(['quick','--full','--check','--negative'].includes(mode)&&!rest.length&&
  (!path||mode!=='quick'&&isAbsolute(path)), 'verify.mjs [--full [/new-dir] | --check [/evidence-dir] | --negative [/evidence-dir]]');
function external(p) {
  const x=existsSync(p)?realpathSync(p):join(realpathSync(dirname(p)),basename(p));
  assert(relative(root,x).startsWith('..'+sep),'evidence must be outside Git checkout');
  return x;
}
const tmp=mkdtempSync(join(tmpdir(),'wendao-v828a-'));
const supplied=path&&external(path);
const out=supplied||tmp;
function run(script,...args) {
  console.log('==>',script,...args);
  const r=spawnSync(process.execPath,[script,...args],{cwd:root,stdio:'inherit'});
  if(r.error)throw r.error;
  assert.equal(r.status,0,script+' '+args.join(' ')+' failed'+(r.signal?' ('+r.signal+')':''));
}
function lane(script,...args) {run(docs+script,...args);}
function guideTests() {
  run('node_modules/vitest/vitest.mjs','run','--maxWorkers=1','src/store/hunt27/guide28.test.ts');
}

try {
  if (mode==='quick') {
    guideTests();
    lane('opening/replay.mjs');
    lane('hunt/verify.mjs');
    lane('hunt/targets.mjs','--check');
    lane('coach/replay.mjs');
    lane('life/verify.mjs','--quick',join(out,'life-quick'));
    lane('interface-samples.mjs','--check');
  } else if (mode==='--full') {
    const dists=['V828_BASE_DIST','V828_R1_DIST','V828_R2_DIST'].map(k=>{
      const value=process.env[k];
      assert(value&&isAbsolute(value)&&existsSync(join(value,'index.html')), k+' must name its frozen complete dist');
      return realpathSync(value);
    });
    if(supplied)mkdirSync(out);
    guideTests();
    lane('opening/replay.mjs','--check');
    lane('hunt/verify.mjs','--full',join(out,'hunt'));
    lane('hunt/targets.mjs','--check');
    lane('coach/replay.mjs','--full','--out',join(out,'coach'));
    lane('bridge.mjs','--emit',join(out,'bridge'));
    lane('bridge.mjs','--check',join(out,'bridge'));
    lane('life/verify.mjs','--full',join(out,'life'));
    lane('opening/replay.mjs','--baseline','--source',join(out,'life','source-control'),'--check');
    lane('interface-samples.mjs','--check');
    lane('browser/run.mjs',...dists,join(out,'browser'));
    lane('browser/check.mjs','--check',join(out,'browser'));
  } else if (mode==='--check') {
    guideTests();
    lane('opening/replay.mjs','--check');
    lane('hunt/verify.mjs','--check',...(supplied?[join(out,'hunt')]:[]));
    lane('coach/replay.mjs','--check');
    if(supplied)assert(readFileSync(join(out,'coach','matches.ndjson')).equals(gunzipSync(readFileSync(join(root,docs,'coach','matched-losses.ndjson.gz')))),'coach full raw mismatches checked archive');
    if(!supplied)lane('bridge.mjs','--emit',join(out,'bridge'));
    lane('bridge.mjs','--check',join(out,'bridge'));
    lane('life/verify.mjs','--check',...(supplied?[join(out,'life')]:[]));
    if(supplied)lane('browser/check.mjs','--check',join(out,'browser'));
    lane('interface-samples.mjs','--check');
  } else {
    lane('opening/replay.mjs','--negative');
    lane('hunt/verify.mjs','--negative');
    lane('coach/replay.mjs','--negative');
    if(!supplied)lane('bridge.mjs','--emit',join(out,'bridge'));
    lane('bridge.mjs','--negative',join(out,'bridge'));
    lane('life/verify.mjs','--negative',...(supplied?[join(out,'life')]:[]));
    if(supplied)lane('browser/check.mjs','--negative',join(out,'browser'),'round2');
  }
  console.log(JSON.stringify({ok:true,mode,retained:supplied||null}));
} finally {
  rmSync(tmp,{recursive:true,force:true});
}
