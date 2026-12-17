// Usage: PW_PATH=/absolute/path/to/playwright CHROME=/path/to/chromium \
//   V8_DIST=dist node docs/development/V8-20A/browser.mjs final
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { join,resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { preview } from 'vite';
import { connect,hash,now } from '../V8-13A/browser-profile.mjs';
import { walk } from './browser-play.mjs';
import { checkProfile } from './browser-check.mjs';

const phase=process.argv[2]||'final';
assert(['baseline','round1','final','assets','probe'].includes(phase));
const lanes=phase==='assets'?['assets']:process.argv.length>3?process.argv.slice(3):['low','lowgear','lowstar','high'];
const require=createRequire(import.meta.url);
const pw=process.env.PW_PATH||'playwright';
const dist=resolve(process.env.V8_DIST||'dist');
const assets=join(dist,'assets');
const files=(await readdir(assets)).sort();
assert(files.some(f=>f.startsWith('GearPanel-')));
const dir=await mkdtemp(join(process.env.V8_EVIDENCE||tmpdir(),'clarity-'+phase+'-'));
const report={phase,lanes,node:process.version,playwright:require(pw+'/package.json').version,dateNow:now,
  html:hash(await readFile(join(dist,'index.html'))),assets:hash(files.join('\n')),
  profiles:[],errors:[],warnings:[]};
console.log('evidence',dir);
const server=await preview({configFile:false,publicDir:false,build:{outDir:dist},
  preview:{host:'127.0.0.1',port:Number(process.env.V8_PORT || 0),strictPort:true,open:false}});
const origin='http://127.0.0.1:'+server.httpServer.address().port;
const save=()=>writeFile(join(dir,'browser-'+phase+'.json'),JSON.stringify(report,null,2)+'\n');
let browser;
try {
  browser=await require(pw).chromium.launch({executablePath:process.env.CHROME||undefined});
  report.chromium=browser.version();
  async function run(lane,phone) {
    const io=await connect({browser,origin,dir,phone,report});
    try {
      await walk(io,lane,origin,phase);
      io.info.complete=true;
    } catch(e) {
      report.errors.push([lane,io.info.label,e.message.slice(0,280)]);
      console.error(lane,io.info.label,e.stack.slice(0,1400));
      await io.inspect().catch(()=>{});
    } finally { await io.close(); }
  }
  const screen=process.env.V8_SCREEN;
  const full=lanes.flatMap(lane=>(screen?[screen==='phone']:[false,true]).map(phone=>[lane,phone]));
  const workers=Number(process.env.V8_JOBS || 2);
  assert(Number.isInteger(workers)&&workers>0);
  for(let i=0;i<full.length;i+=workers){
    await Promise.all(full.slice(i,i+workers).map(args=>run(...args)));
    await save();
  }
  const shots=report.profiles.flatMap(p=>p.screens);
  const sum=key=>shots.reduce((n,s)=>n+s[key],0);
  report.summary={gestures:report.profiles.reduce((n,p)=>n+p.gestures,0),
    screens:shots.length,checked:sum('checked'),hits:sum('hits'),
    issues:shots.filter(s=>s.problems).map(s=>s.name)};
  console.log(JSON.stringify(report.summary));
  assert.deepEqual(report.errors,[]);
  if (phase!=='probe') for (const p of report.profiles) checkProfile(p,phase);
  report.complete=true;
} finally {
  await browser?.close();
  await server.close();
  await save();
}
