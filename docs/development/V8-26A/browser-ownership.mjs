// Isolated browser harness for the immutable save-session API (not a player screen).
// Two real, same-origin tabs use browser Web Storage; no mocked disk.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import { argument, makeDir, pw, key, H, t, inputs, serving, launchOptions, json, sum } from '../V8-25A/browser-common.mjs';
const {phase,dist,dir}=argument();
const at=makeDir(dir,'ownership'),start=(await inputs()).old(), next=JSON.stringify({...JSON.parse(start),lastSavedAt:t+H*2});
const {server,origin}=await serving(dist),browser=await pw.chromium.launch(launchOptions);
const program=(await build({stdin:{resolveDir:process.cwd(),loader:'ts',contents:`
  import {createSaveSession} from './src/store/saveSession';
  import {SAVE_KEY} from './src/engine/saveEngine';
  const stock=()=>localStorage.getItem(SAVE_KEY);
  let session;
  window.audit26={
    open(now){Date.now=()=>now;session=createSaveSession();const x=session.load();return {status:x.saveStatus,anchor:x.state.lastSavedAt,serial:x.state.sweepSerial}},
    write(bytes,now,settled){Date.now=()=>now;return session.write(bytes,false,settled)},
    read:stock, keys(){return Object.keys(localStorage).map(k=>k.startsWith(SAVE_KEY+':paid:')?'witness':k)},
    label(title){document.querySelector('h2').textContent=title;}
  };
`},bundle:true,platform:'browser',format:'iife',write:false,define:{'import.meta.env.DEV':'false','import.meta.env.PROD':'true'}})).outputFiles[0].text;
const report={phase,scope:'real browser localStorage, controlled clock and supplied V21 fixture',program:sum(program),html:sum(fs.readFileSync(path.join(dist,'index.html'))),rows:[]};
try{
 for(const [device,width,height] of [['desktop',1280,800],['phone',390,844]]) {
  const phone=device==='phone',ctx=await browser.newContext({viewport:{width,height},isMobile:phone,hasTouch:phone,serviceWorkers:'block',
    storageState:{cookies:[],origins:[{origin,localStorage:[{name:key,value:start}]}]}});
  try{
   const errors=[];
   async function tab(){
     const p=await ctx.newPage();
     p.on('pageerror',e=>errors.push(String(e)));
     await p.route('**/*',r=>{
       const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();
       if(u.pathname==='/validate.js')return r.fulfill({contentType:'text/javascript',body:program});
       if(u.pathname==='/two-tabs')return r.fulfill({contentType:'text/html',body:'<meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><style>body{background:#101d1b;color:#eedbb4;font:20px system-ui;padding:24px}h2{border-top:1px solid #735f37;padding-top:18px}</style><h1>本地存档验证台</h1><p>独立测试，不是正式游戏页面。</p><h2></h2><script src=/validate.js></script>'});
       return r.abort();
     });
     await p.goto(origin+'/two-tabs');
     await p.waitForFunction(()=>!!window.audit26);
     return p;
   }
   const a=await tab(),b=await tab(),open=(p,ms)=>p.evaluate(ms=>window.audit26.open(ms),ms),
     write=(p,bytes,now,settled)=>p.evaluate(a=>window.audit26.write(...a),[bytes,now,settled]),
     read=p=>p.evaluate(()=>window.audit26.read());
   assert.equal(await read(a),start);assert.equal(await read(b),start);
   const row={device,width,height,phase,original:sum(start),events:[],errors,photos:[]};
   row.events.push(await open(a,t),await open(b,t));
   row.first=await write(a,next,t+H*2,t+H);
   row.oldPage=await write(b,next,t+H*2,t+H/2);
   row.events.push(await open(a,t+H),await open(b,t+H));
   row.sameBytesWinner=await write(a,next,t+H*2,t+H*1.5);
   // At this point the old tab has indeed read the new raw data. The
   // comparison must detect the marker change even though main bytes match.
   assert.equal(await read(b),next,'ownership.same-primary');
   row.sameBytesOld=await write(b,next,t+H*2,t+H*1.25);
   const c=await tab();row.reopened=await open(c,t+H*1.5);
   const final=await read(c);row.bytes= sum(final);
   assert.equal(final,next,'ownership.no-spent-rights-change');
   assert.equal(row.first,'ready');assert.equal(row.oldPage,'stale');assert.equal(row.sameBytesWinner,'ready');
   assert.equal(row.sameBytesOld,phase==='baseline'?'ready':'stale','ownership.marker-is-part-of-fence');
   assert.equal(row.reopened.anchor,t+H*1.5);
   assert.deepEqual(errors,[]);
   await c.evaluate(x=>window.audit26.label(x),row.sameBytesOld==='stale'?'字节相同，旧页仍被拒绝':'对照：字节相同，旧页未被挡住');
   const photo=device+'-two-tabs.jpg',bites=await c.screenshot({path:path.join(at,photo),type:'jpeg',scale:'css'});
   row.photos.push({file:photo,sha256:sum(bites)});
   fs.writeFileSync(path.join(at,device+'-primary.v21.json'),final,{flag:'wx'});
   report.rows.push(row);
   json(path.join(at,'record.json'),report);
  }finally{await ctx.close();}
 }
 report.ok=true;json(path.join(at,'record.json'),report);
}finally{await browser.close();await server.close();}
