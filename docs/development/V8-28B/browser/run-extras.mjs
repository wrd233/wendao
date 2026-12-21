// Supplement a --full production-browser capture with independently frozen V8-27B Store/effect witnesses.
// No player UI is rendered by the two Store benches. The new-room offline comparison does use the official dist.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {gunzipSync} from 'node:zlib';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const [root,dist,raw]=process.argv.slice(2);
assert([root,dist,raw].every(v=>v&&path.isAbsolute(v))&&fs.existsSync(path.join(raw,'r2-play','desktop-17','04-return.v21.json')));
assert(process.env.PW_PATH&&process.env.CHROME);
const here=path.dirname(fileURLToPath(import.meta.url)), old=path.join(root,'docs/development/V8-27B/browser'), tmp=fs.mkdtempSync(path.join(os.tmpdir(),'b28-browser-witnesses-'));
try{
  for(const [lane,s] of [['mirror','mirror.input.json.gz'],['field','field.input.json.gz']]){
    const dest=path.join(raw,'r2-'+lane), seed=path.join(tmp,lane+'.json');assert(!fs.existsSync(dest),'will not overwrite '+dest);
    const bytes=gunzipSync(fs.readFileSync(path.join(here,'fixtures',s)));
    assert.equal(createHash('sha256').update(bytes).digest('hex'),JSON.parse(fs.readFileSync(path.join(here,'fixtures','witness-ids.json')))[lane].sha256);
    fs.writeFileSync(seed,bytes);
    const r=spawnSync(process.execPath,[path.join(old,lane+'.mjs'),root,seed,dest],{cwd:root,env:{...process.env,INPUT_TREE:root},stdio:'inherit'});if(r.error)throw r.error;assert.equal(r.status,0,lane+' failed');
  }
  const dest=path.join(raw,'r2-first-entry');assert(!fs.existsSync(dest),'will not overwrite '+dest);
  const p=spawnSync(process.execPath,[path.join(old,'early-offline.mjs'),root,dist,path.join(raw,'r2-play/desktop-17/04-return.v21.json'),dest],{cwd:root,env:{...process.env,INPUT_TREE:root},stdio:'inherit'});if(p.error)throw p.error;assert.equal(p.status,0,'early-offline failed');
}finally{fs.rmSync(tmp,{recursive:true,force:true})}
