// Compare full unmodified production directories. No user profile, no request interceptor.
import assert from 'node:assert/strict';
import { resolve, join } from 'node:path';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { chrome, env, host, manifest, require, sha, viewport, vite } from './driver.mjs';
import { KEY, baseSave, seed } from './seed.mjs';
process.env.NODE_ENV = 'production';
const [before,after]=process.argv.slice(2).map(x=>resolve(x));
assert(before&&after,'Pass built baseline and candidate project directories');
const sum=rows=>rows.reduce((t,r)=>({raw:t.raw+r.raw,encoded:t.encoded+r.encoded,count:t.count+1}),{raw:0,encoded:0,count:0});
const report={node:process.version,playwright:require(env.playwright+'/package.json').version,failures:[]};
const compare=(test,a,b)=>{
  for(const k of ['raw','encoded','count']) if(b[k]>a[k]) report.failures.push([test,k,a[k],b[k]]);
};

async function graph(root) {
  const cwd=process.cwd();
  process.chdir(root);
  let output;
  try { ({output}=await vite(root).build({root,logLevel:'error',build:{write:false}})); }
  finally { process.chdir(cwd); }
  const emitted=new Map(output.map(p=>[p.fileName,p]));
  const chunks=output.filter(p=>p.type==='chunk');
  for(const p of output) {
    assert.equal(sha(readFileSync(join(root,'dist',p.fileName))),sha(p.type==='asset'?p.source:p.code),'Build drift: '+p.fileName);
  }
  const js=chunks.map(p=>[p.fileName,Buffer.byteLength(p.code)]).sort((a,b)=>b[1]-a[1]);
  assert(js[0][1]<=500000,'JS chunk budget');
  const files=new Set(['index.html']);
  function visit(file) {
    if(files.has(file)) return;
    files.add(file);
    const chunk=emitted.get(file);
    if(chunk?.type!=='chunk')return;
    chunk.imports.forEach(visit); chunk.viteMetadata.importedCss.forEach(visit);
  }
  const entry=chunks.find(p=>p.isEntry&&p.facadeModuleId?.endsWith('/index.html'));
  const mount=chunks.find(p=>p.moduleIds.some(id=>id.endsWith('/src/mount.tsx')));
  assert(entry.dynamicImports.includes(mount.fileName));
  visit(entry.fileName); visit(mount.fileName);
  const statics=[...files].sort().map(file=>{
    const data=readFileSync(join(root,'dist',file));
    assert(!/浑天星盘|停船一班|月食井纹|观兆推演台|千里断流/.test(data.toString()),'Eager story text '+file);
    return {file,raw:data.length,encoded:gzipSync(data).length};
  });
  const star=chunks.flatMap(c=>{
    const names=Object.entries(c.modules).filter(([id,m])=>m.renderedLength&&/\/src\/(?:(engine|data)\/starDao\/|components\/(?:panels\/(?:star\/|TalentsPanel\.|LawsPanel\.)|visuals\/StarChart\.))/.test(id))
      .map(([id])=>id.slice(id.lastIndexOf('/src/')+1)).sort();
    if(!names.length)return [];
    assert(!files.has(c.fileName),'Star implementation eager: '+c.fileName);
    return [{file:c.fileName,names}];
  });
  assert(star.length>=2);
  const styles=output.map(p=>p.fileName).filter(file=>/\/scene-(talents|laws)-[^/]+\.css$/.test(file));
  assert.equal(styles.length,2);
  return {manifest:sha(await manifest(root)),matched:output.length,largest:js[0],statics,staticTotal:sum(statics),star,styles};
}

async function measure(browser,url,g,touch,id,raw) {
  const game=id==='new'?null:id==='concord'?seed(raw):{...raw,lastSavedAt:Date.now()};
  const context=await browser.newContext({...viewport(touch),storageState:game?{cookies:[],origins:[{origin:url,
    localStorage:[{name:KEY,value:JSON.stringify(game)}]}]}:undefined});
  try {
    const page=await context.newPage();
    page.setDefaultTimeout(6500);
    const requests=new Set(),errors=[];
    page.on('request',r=>requests.add(new URL(r.url()).pathname.slice(1)||'index.html'));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    page.on('pageerror',e=>errors.push(String(e)));
    page.on('requestfailed',r=>errors.push(r.failure()?.errorText));
    page.on('response',r=>{if(r.status()>=400)errors.push(r.status());});
    const cdp=await context.newCDPSession(page);
    const noGesture=async expression=>(await cdp.send('Runtime.evaluate',{expression,userGesture:false,returnByValue:true})).result.value;
    await cdp.send('Page.navigate',{url:url+'/?prologue=1'});
    const condition="document.readyState==='complete'&&document.querySelector('.hub-mountain')&&"+
      (game?'true':"!!document.querySelector('dialog[open][data-avg=stage]')")+
      "&&[...document.querySelectorAll('.hub-mountain img')].every(i=>i.complete&&i.naturalWidth)";
    const end=Date.now()+6000;
    while(!await noGesture(condition).catch(()=>false)) {
      if(Date.now()>=end) throw Error('cold frame not ready '+id);
      await page.waitForTimeout(15);
    }
    await page.waitForTimeout(250);
    assert.equal(await noGesture("document.querySelectorAll('dialog[open]').length"),game?0:1);
    assert.equal(await noGesture('navigator.userActivation.hasBeenActive'),false,'activation: '+id);
    const resources=await noGesture(`[...performance.getEntriesByType('navigation'),...performance.getEntriesByType('resource')].map(r=>({
      file:new URL(r.name).pathname.slice(1)||'index.html',raw:r.decodedBodySize,encoded:r.encodedBodySize}))`);
    assert(resources.every(r=>r.raw>0&&r.encoded>0));
    assert.deepEqual([...requests].filter(p=>!resources.some(r=>r.file===p)),[],'unmeasured cold request');
    for(const f of g.statics) assert(resources.some(r=>r.file===f.file&&r.raw===f.raw),'missing entry dependency '+f.file);
    assert(!resources.some(r=>/\/(CombatPanel|ChronicleBook)-/.test(r.file)),'warmup began before measurement');
    if(!game) await page.locator('[data-avg=skip]').click();
    await page.waitForTimeout(4700);
    for(const bundle of ['CombatPanel','ChronicleBook'])assert([...requests].some(p=>p.includes('/'+bundle+'-')),bundle+' did not warm up');
    const banned=[...g.styles,...g.star.map(p=>p.file)].filter(file=>requests.has(file));
    assert.deepEqual(banned,[],'star request before intentional visit');
    assert.deepEqual(errors,[]);
    return {name:(touch?'phone-':'desktop-')+id,cold:sum(resources),
      other:resources.filter(r=>!g.statics.some(s=>s.file===r.file)).sort((a,b)=>a.file.localeCompare(b.file)),
      requestsThroughIdle:requests.size,starThroughIdle:banned,errors};
  } finally { await context.close(); }
}

const raw=await baseSave(before);
const b=await chrome();
report.chrome=b.version();
try {
  for(const [name,root] of [['before',before],['after',after]]){
    const g=await graph(root);
    const {server,url}=await host(root);
    try {
      report[name]={...g,cases:[]};
      for(const touch of [false,true]) {
        const records=await Promise.all(['old','concord','new'].map(id=>measure(b,url,g,touch,id,raw)));
        report[name].cases.push(...records);
      }
    } finally { await server.close(); }
    assert.equal(sha(await manifest(root)),g.manifest,'served directory changed');
  }
} finally { await b.close(); }
compare('static',report.before.staticTotal,report.after.staticTotal);
for(const item of report.after.cases) {
  const base=report.before.cases.find(v=>v.name===item.name);
  compare(item.name,base.cold,item.cold);
  const art=rows=>rows.filter(r=>!/\.(css|js)$/.test(r.file));
  assert.deepEqual(art(item.other),art(base.other),'unexpected change in initial art');
}
console.log(JSON.stringify(report,null,2));
assert.deepEqual(report.failures,[],'Initial responses grew');
