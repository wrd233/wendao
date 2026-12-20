// Optional supplement: the same synthetic eight-hour input, at the exact first native
// V21 write, no rewriting of storage or live store state. Run outside the main queue.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdtemp,mkdir,writeFile,readFile} from 'node:fs/promises';
import {join,resolve,relative,isAbsolute} from 'node:path';
import {tmpdir} from 'node:os';
import {preview} from 'vite';
import {sha,setup,compileInputs,mainKey} from '../V8-21B/browser-shared.mjs';
const [distInput]=process.argv.slice(2);assert(distInput,'browser-power-return.mjs DIST');
const dist=resolve(distInput),parent=resolve(process.env.V8_EVIDENCE??tmpdir()),rel=relative(process.cwd(),parent);
assert(isAbsolute(rel)||rel.startsWith('..'),'evidence must be outside repository');
await mkdir(parent,{recursive:true});const dir=await mkdtemp(join(parent,'offline-power-'));
const {fixtures,fixtureTime}=await compileInputs(dir),raw=fixtures.gold,end=fixtureTime+8*3600_000;
const server=await preview({configFile:false,publicDir:false,build:{outDir:dist},preview:{host:'127.0.0.1',port:0,strictPort:true,open:false}});
const origin='http://127.0.0.1:'+server.httpServer.address().port,req=createRequire(import.meta.url),rows=[],errors=[],warnings=[];
let browser;
try{
  browser=await req(process.env.PW_PATH??'playwright').chromium.launch({executablePath:process.env.CHROME||undefined,args:['--disable-dev-shm-usage']});
  for(const mode of ['rich','eco','still'])for(const phone of [false,true]){
    const label=(phone?'phone':'desktop')+'-'+mode,io=await setup(browser,origin,dir,label,phone,end,errors,warnings),{page,at,use}=io;
    try{
      await page.goto(origin);await at('.hub-mountain').waitFor();await use('[aria-label="存档与设置"]');
      await use('[data-save-tab=power]');await use('[data-power='+mode+']');await at('html[data-ink-power='+mode+']').waitFor({state:'attached'});
      await use('[data-save-tab=local]');await at('#save-import').fill(raw);
      // Only observe the first successful matching write; never write a different value.
      await page.evaluate(({key,end})=>{
        let seed=17;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
        const update=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){
          const result=update.call(this,k,v);
          if(k===key&&!window.__firstEight){
            const s=JSON.parse(v);
            if(s.realmIndex===4&&s.lastSavedAt===end)window.__firstEight=v;
          }return result;
        };
      },{key:mainKey,end});
      await use(io.button('导入并替换当前进度'));await page.waitForFunction(()=>!!window.__firstEight);
      const code=await page.evaluate(()=>window.__firstEight),s=JSON.parse(code);await writeFile(join(dir,label+'-first-write.v21.json'),code);
      const d=at('dialog[data-sheet="shell:offline"]'),q=at('.quiet-return');await d.or(q).filter({visible:true}).first().waitFor();
      if(await q.isVisible())await use(q);assert.match(await d.innerText(),/8\s*小时/);await io.shot('real-eight-hours');
      const account={time:s.lastSavedAt,qi:s.qi,spirit:s.spirit,stones:s.spiritStones,wave:s.bestTowerWave,paid:s.towerRewardWave,serial:s.sweepSerial,
        herbs:s.herbs,pills:s.pills,essence:s.relicEssence,originals:s.relicLifetime,stars:s.relicStars,owned:s.ownedRelics,head:s.pendingCuratedPick,queue:s.queuedCuratedPicks};
      rows.push({label,mode,input:sha(raw),rawSha256:sha(code),account,proof:io.profile});
    }finally{await io.context.close();}
  }
  for(const row of rows)assert.deepEqual(row.account,rows[0].account,'same imported save, clock and seed; renderer changed settlement');
  assert.deepEqual(errors,[]);
}finally{
  await browser?.close();await server.close();
  const report={html:sha(await readFile(join(dist,'index.html'))),count:rows.length,input:sha(raw),rows,errors,warnings};
  await writeFile(join(dir,'results.json'),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify({dir,rows:rows.length,errors:errors.length,first:rows[0]?.account?.qi,rawHashes:[...new Set(rows.map(r=>r.rawSha256))]}));
}
