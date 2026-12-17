// Run from repository root after npm run build. All writes are to a fresh temp dir.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { preview } from 'vite';
import { hash, now } from '../V8-13A/browser-profile.mjs';
import { connectGame } from './browser-profile.mjs';
import { disclosure, lesson, held, peak } from './browser-play.mjs';
import { battle, quiet } from './browser-field.mjs';

const phase = process.argv[2] || 'final';
assert(['baseline','round1','final'].includes(phase));
const cases = {disclosure,peak,lesson,held,battle,quiet};
const selection = process.argv.slice(3);
const lanes = selection.length ? selection : phase==='baseline'?['disclosure','battle']:Object.keys(cases);
const dir = await mkdtemp(join(tmpdir(),'v815b-'+phase+'-'));
console.log('evidence',dir);
const require=createRequire(import.meta.url);
const pw=process.env.PW_PATH||'playwright', dist=resolve(process.env.V8_DIST || 'dist');
const files=(await readdir(join(dist,'assets'))).sort();
const chunks=files.filter(n=>/^(Sect|WorldMap|WorldScroll|worldCampaign|sectRts|sectPanel|sectDisclosure)/.test(n));
const report = {
  phase,node:process.version,playwright:require(pw+'/package.json').version,dateNow:now,
  html:hash(await readFile(join(dist,'index.html'))),assets:hash(files.join('\n')),
  chunks:Object.fromEntries(await Promise.all(chunks.map(async n=>[n,hash(await readFile(join(dist,'assets',n)))]))),
  profiles:[],errors:[],warnings:[],
};
const server=await preview({configFile:false,publicDir:false,build:{outDir:dist},
  preview:{host:'127.0.0.1',port:0,strictPort:true,open:false}});
const origin='http://127.0.0.1:'+server.httpServer.address().port;
let browser;
try{
  browser=await require(pw).chromium.launch({executablePath:process.env.CHROME||undefined});
  report.chromium=browser.version();
  for(const lane of lanes){
    assert(Object.hasOwn(cases,lane));
    console.log('begin',lane);
    await Promise.all([false,true].map(async phone=>{
      const io=await connectGame({browser,origin,dir,report,phone},lane);
      io.strict = phase==='final';
      try { await cases[lane](io,phase); }
      catch(e){
        report.errors.push([io.info.label,lane,e.message.slice(0,340)]);
        console.error(io.info.label,lane,e.stack.slice(0,1100));
        await io.inspect().catch(()=>{});
      } finally {await io.close();}
    }));
  }
  assert.deepEqual(report.errors,[]);
  report.completed=true;
} finally{
  await browser?.close();
  await server.close();
  await writeFile(join(dir,'browser-'+phase+'.json'),JSON.stringify(report,null,2)+'\n');
}
