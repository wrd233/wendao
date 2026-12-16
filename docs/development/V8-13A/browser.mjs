import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { preview } from 'vite';
import { connect, hash, now } from './browser-profile.mjs';

const phase=process.argv[2] ?? 'final';
assert(['baseline','round1','final'].includes(phase));
const deep=process.argv[3]==='deep';
assert(!deep || phase !== 'baseline');
const dir=await mkdtemp(join(tmpdir(),'v813a-'+phase+'-'));
console.log('evidence',dir);
const require=createRequire(import.meta.url);
const pw=process.env.PW_PATH || 'playwright';
const dist=resolve(process.env.V8_DIST || 'dist');
const files=(await readdir(join(dist,'assets'))).sort();
const report={phase,...(deep&&{deep:true}),node:process.version,playwright:require(pw+'/package.json').version,dateNow:now,
  html:hash(await readFile(join(dist,'index.html'))),assets:hash(files.join('\n')),
  bundles:files.filter(name=>/^Sword/.test(name)),profiles:[],warnings:[],errors:[]};
const server = await preview({configFile:false, publicDir:false, build:{outDir:dist},
  preview:{host:'127.0.0.1',port:0,strictPort:true,open:false}});
const origin='http://127.0.0.1:'+server.httpServer.address().port;
let browser;
try {
  const outfile=join(dir,'reader.mjs');
  await require('esbuild').build({stdin:{contents:
    "export { decide } from './src/engine/swordDeck/audit';"+
    "export { stepBattle, legalActions, cardInfo } from './src/engine/swordDeck';"+
    (phase==='baseline' ? '' : "export { startTutorial, stepTutorial, tutorialGuide } from './src/engine/swordDeck/tutorial';") +
    "export { CARDS } from './src/data/swordDeck/cards';", resolveDir:process.cwd()},
    platform:'node',format:'esm',bundle:true,outfile});
  const engine=await import(pathToFileURL(outfile).href);
  browser=await require(pw).chromium.launch({executablePath:process.env.CHROME || undefined});
  report.chromium=browser.version();
  await Promise.all([false,true].map(async phone=>{
    const io=await connect({browser,origin,dir,report,phone});
    try {
      await io.boot();
      if(!deep) await io.snap('door');
      await io.use(io.sword('open-tomb'));
      if(deep) {
        const {explore}=await import('./browser-play.mjs');
        await explore(io,engine,phase==='final');
      } else if(phase==='baseline') {
        await io.sword('shallow').waitFor();
        await io.snap('entry');
        await io.use(io.sword('shallow'));
        await io.use('[data-sword-node="1"]');
        await io.at('[data-sword-battle]').waitFor();
        await io.snap('battle');
        const b=(await io.side()).active.run.battle;
        io.step('baseline-hand',{hand:b.hand,enemy:b.enemy});
        await io.use(io.at('[data-sword-card]').first());
        await io.snap('preview');
      } else {
        const {play}=await import('./browser-play.mjs');
        await play(io,engine);
      }
    } catch(e) {
      report.errors.push([io.info.label,e.message.slice(0,280)]);
      console.error(e.stack.slice(0,1300));
      await io.inspect().catch(()=>{});
    } finally { await io.close(); }
  }));
  assert.deepEqual(report.errors,[]);
  if(phase!=='baseline'&&!deep) {
    const {skip}=await import('./browser-play.mjs');
    report.skippedInvite=[];
    for(const phone of [false,true]) {
      const io=await connect({browser,origin,dir,phone,report:{...report,profiles:report.skippedInvite}});
      try { await skip(io); }
      catch(e) {
        report.errors.push([io.info.label,e.message.slice(0,280)]);
        await io.inspect().catch(()=>{});
        throw e;
      } finally { await io.close(); }
    }
    assert.deepEqual(report.errors,[]);
  }
  report.completed=true;
} finally {
  await browser?.close();
  await server.close();
  await writeFile(join(dir,'browser-'+phase+(deep?'-deep':'')+'.json'),JSON.stringify(report,null,2)+'\n');
}
