// Native engine/Store reruns; never write the checkout or modify the evidence being checked.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdirSync,mkdtempSync,readFileSync,readdirSync,realpathSync,rmSync,statSync,writeFileSync} from 'node:fs';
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
  const anchor=join(route,'checkpoint-realm-10.json');
  child(zone+'first/probe.mjs','--route',route,'--out',join(out,'first'));
  child(zone+'first/controls.mjs',route,join(out,'controls'));
  const raw=['first','controls','coverage','worlds'];
  child(zone+'recovery/coverage.mjs',route,join(out,'coverage'));
  child(zone+'recovery/worlds.mjs',route,join(out,'worlds'));
  const check=args[0]==='--check',full=args[0]==='--full';
  if(full){
    child(zone+'hunt/encounters.mjs',anchor,join(out,'hunt'),'--strict','--negative');
    child(zone+'catalog/audit.mjs','--emit',join(out,'catalog'));
    child(zone+'arena/audit.mjs','--full',join(out,'arena'));
    child(zone+'battle/audit.mjs','--emit',join(out,'battle'));
    child(zone+'bridge.mjs','--emit',join(out,'bridge'));
  }
  if(full||check){
    const expected=full?out:external(args[1]);
    if(check)for(const section of raw)compare(join(expected,section),join(out,section),section);
    child(zone+'hunt/encounters.mjs',anchor,join(scratch,'check-hunt'),'--strict','--check',join(expected,'hunt','rows.jsonl'));
    child(zone+'catalog/audit.mjs','--check',join(expected,'catalog'));
    child(zone+'arena/audit.mjs','--check',join(expected,'arena'));
    child(zone+'battle/audit.mjs','--check',join(expected,'battle'));
    child(zone+'bridge.mjs','--check',join(expected,'bridge'));
    const fixed=readFileSync(join(expected,'bridge','inputs','earned-17.v21.json'),'utf8');
    const stock=join(scratch,'catalog-stock-17.json');
    writeFileSync(stock,JSON.stringify({seed:17,label:'realm-10',atMs:JSON.parse(fixed).lastSavedAt-1790000000000,bytes:fixed}));
    child(zone+'catalog/release.mjs',stock);
  }else{
    child(zone+'hunt/encounters.mjs',anchor,join(scratch,'hunt'),'--strict','--negative');
    child(zone+'catalog/audit.mjs');
    child(zone+'arena/audit.mjs');
    child(zone+'battle/audit.mjs');
  }
  child(zone+'lives/check.mjs','--quick');
  console.log(JSON.stringify({ok:true,scope:'native-domain-replays',
    replayed:['natural-seed-17','first-and-repeat','actual-loss-and-timeout','tower-coverage','carry-and-legacy','hunt','catalog','arena','battle',...(full||check?['bridge']:[])],
    retained:full}));
} finally {
  rmSync(scratch,{force:true,recursive:true});
}
