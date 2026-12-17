// Isolate the public art consumer in a real Vite production build. This is an HTTP
// request + image decoder probe on an empty text document, NOT an alternate game UI.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { once } from 'node:events';
import { build } from 'vite';

const req = createRequire(import.meta.url);
const pw = req(process.env.PW_PATH || 'playwright');
const root = resolve(import.meta.dirname, '../../..');
const index = JSON.parse(await readFile(join(import.meta.dirname,'art-index.json'),'utf8'));
const parent = resolve(process.env.V8_EVIDENCE || tmpdir()); await mkdir(parent,{recursive:true});
const proof = await mkdtemp(join(parent,'art-consumer-'));
const work = await mkdtemp(join(tmpdir(),'v821b-art-build-'));
let browser,server;
try {
  const dist = join(work,'dist');
  const result = await build({root,configFile:false,publicDir:false,logLevel:'warn',build:{outDir:dist,emptyOutDir:false,
    rollupOptions:{input:join(root,'src/data/itemArt.ts'),preserveEntrySignatures:'strict'}}});
  assert(!Array.isArray(result) && 'output' in result);
  const files = new Set(result.output.map(p=>p.fileName));
  const svgFiles = [...files].filter(p=>p.endsWith('.svg'));
  const entry = result.output.find(p=>p.type==='chunk' && p.isEntry);
  assert(entry && entry.type==='chunk');assert.equal(svgFiles.length,index.items.length);
  let requested=[];
  server=createServer(async(q,s)=>{
    const pathname=new URL(q.url || '/', 'http://127.0.0.1').pathname.slice(1);
    if(!pathname){s.writeHead(200,{'Content-Type':'text/plain'});s.end();return;}
    if(!files.has(pathname)){s.writeHead(pathname==='favicon.ico'?204:404);s.end();return;}
    requested.push(pathname);
    s.writeHead(200,{'Content-Type':pathname.endsWith('.svg')?'image/svg+xml':'text/javascript','Cache-Control':'no-store'});
    s.end(await readFile(join(dist,pathname)));
  });
  server.listen(0,'127.0.0.1');await once(server,'listening');
  const port=server.address().port; assert(port<4100 || port>4108);
  const origin='http://127.0.0.1:'+port;
  browser=await pw.chromium.launch({executablePath:process.env.CHROME || undefined,args:['--disable-dev-shm-usage']});
  const report={scope:'Blank text document; real Vite URL resolution and Chromium network/decode. No production screen wired.',node:process.version,chromium:browser.version(),plates:svgFiles.length,profiles:[]};
  for(const [width,height,touch] of [[1280,800,false],[390,844,true]]) {
    const ctx=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch});const page=await ctx.newPage();
    try {
      await ctx.route('**/*',route=>{
        const u=new URL(route.request().url());return u.origin===origin?route.continue():route.abort();
      });
      await page.goto(origin);requested=[];
      const moduleUrl=origin+'/'+entry.fileName;
      const count=()=>requested.filter(p=>p.endsWith('.svg')).length;
      const info=await page.evaluate(async(url)=>(await import(url)).getItemArtInfo('relic:relic_wooden_sword',48),moduleUrl);
      assert.equal(info.reading,'individual');
      const afterMetadata=count();assert.equal(afterMetadata,0);
      const first=await page.evaluate(async(url)=>(await import(url)).loadItemArt('relic:relic_wooden_sword',48),moduleUrl);
      assert(first && !first.url.startsWith('data:'));
      const afterUrl=count();assert.equal(afterUrl,0);
      const firstDimensions=await page.evaluate(async(src)=>{const im=new Image();im.src=src;await im.decode();return [im.naturalWidth,im.naturalHeight];},first.url);
      const afterDecode=count();assert.equal(afterDecode,1);assert.deepEqual(firstDimensions,[320,320]);
      const rest=index.items.filter(r=>r.id!==info.artKey).map(r=>r.id);
      const decoded=await page.evaluate(async({url,keys})=>{
        const {loadItemArt}=await import(url);const seen=[];
        for(const key of keys){const p=await loadItemArt(key,key.startsWith('relic:')?48:16); if(!p?.url)throw Error(key);
          const im=new Image();im.src=p.url;await im.decode();if(im.naturalWidth!==320)throw Error(key);
          seen.push(im.currentSrc);}
        return new Set(seen).size;
      },{url:moduleUrl,keys:rest});
      assert.equal(decoded,rest.length);assert.equal(count(),index.items.length);
      report.profiles.push({width,height,touch,svgAfterMetadata:afterMetadata,svgAfterUrl:afterUrl,svgAfterFirstDecode:afterDecode,
        distinctRequestedSvg:new Set(requested.filter(n=>n.endsWith('.svg'))).size,decoded:decoded+1,firstDimensions});
    } finally {await ctx.close();}
  }
  await writeFile(join(proof,'art-consumer.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));console.log('Evidence:',proof);
} finally {await browser?.close();if(server)await new Promise(ok=>server.close(ok));await rm(work,{recursive:true,force:true});}
