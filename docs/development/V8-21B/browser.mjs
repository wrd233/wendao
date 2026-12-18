// Real production routes only. Creates a new output directory and rejects non-local traffic.
import assert from 'node:assert/strict';
import { readFile,readdir,mkdtemp,mkdir,writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve,join } from 'node:path';
import { tmpdir } from 'node:os';
import { preview } from 'vite';
import { compileInputs,setup,sha } from './browser-shared.mjs';
import { runGold,runOriginal,runTower,runFresh } from './browser-scenes.mjs';
const phase=process.argv[2]||'final';assert(['baseline','round1','final','probe'].includes(phase));
const full=['fresh','gold','original-gold','original-foundation','original-fire','tower-five','tower-45'];const lanes=process.argv.slice(3);if(!lanes.length)lanes.push(...full);assert(lanes.every(v=>full.includes(v)));
const root=resolve(process.env.V8_EVIDENCE||tmpdir());await mkdir(root,{recursive:true});const dir=await mkdtemp(join(root,'items-'+phase+'-'));console.log('evidence',dir);
const dist=resolve(process.env.V8_DIST||'dist');const report={phase,builtHtml:sha(await readFile(join(dist,'index.html'))),node:process.version,profiles:[],errors:[],warnings:[]};
const distFiles=[];
async function walkTree(sub=''){
 for(const e of await readdir(join(dist,sub),{withFileTypes:true})){
  const relative=sub?sub+'/'+e.name:e.name;
  if(e.isDirectory())await walkTree(relative);else if(e.isFile())distFiles.push(relative);
 }
}
await walkTree();const hashes=[];for(const name of distFiles.sort())hashes.push(name+'\0'+sha(await readFile(join(dist,name))));
report.productionTree={files:hashes.length,sha256:sha(hashes.join('\n')+'\n')};
const {fixtures,fixtureTime}=await compileInputs(dir);const req=createRequire(import.meta.url);const pw=process.env.PW_PATH||'playwright';report.playwright=req(pw+'/package.json').version;
const server=await preview({configFile:false,publicDir:false,build:{outDir:dist},preview:{host:'127.0.0.1',port:0,strictPort:true,open:false}});const port=server.httpServer.address().port;assert(port<4100||port>4108);const origin='http://127.0.0.1:'+port;report.localPort=port;report.checkFutureIntegration=process.env.V8_EXPECT_CONNECTED==='1';
let browser;
try{browser=await req(pw).chromium.launch({executablePath:process.env.CHROME||undefined,args:['--disable-dev-shm-usage']});report.chromium=browser.version();
 const jobs=lanes.flatMap(mode=>[false,true].map(phone=>[mode,phone]));
 async function run([mode,phone]){const label=(phone?'phone':'desktop')+'-'+mode;const io=await setup(browser,origin,dir,label,phone,fixtureTime,report.errors,report.warnings);report.profiles.push(io.profile);
   try {if(mode==='fresh')await runFresh(io,origin);else if(mode==='gold')await runGold(io,fixtures[mode]);else if(mode.startsWith('tower-'))await runTower(io,fixtures[mode],mode);else await runOriginal(io,fixtures[mode],mode);io.profile.pass=true;}
   catch(e){console.error(label,e.stack);report.errors.push([label,'flow',e.message]);console.error(label,'screen',await io.page.locator('body').innerText().then(s=>s.slice(-700)));await io.shot('failure').catch(()=>{});}
   finally{await io.context.close();}}
 const workers=Number(process.env.V8_JOBS||2);assert(workers>=1&&workers<=6);
 for(let i=0;i<jobs.length;i+=workers)await Promise.all(jobs.slice(i,i+workers).map(run));assert.deepEqual(report.errors,[]);report.complete=true;
}finally{await browser?.close();await server.close();await writeFile(join(dir,'run.json'),JSON.stringify(report,null,2)+'\n');console.log(dir,'screenshots',report.profiles.reduce((n,p)=>n+p.shots.length,0),'errors',report.errors.length);}
