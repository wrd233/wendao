import {createRequire} from 'node:module';
import {preview} from 'vite';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
const [dist,out]=process.argv.slice(2);
const {chromium}=createRequire(import.meta.url)(process.env.PW_PATH);
const server=await preview({configFile:false,publicDir:false,build:{outDir:resolve(dist)},preview:{host:'127.0.0.1',port:0}});
const browser=await chromium.launch();
const origin='http://127.0.0.1:'+server.httpServer.address().port;
fs.mkdirSync(out,{recursive:true});
try{
 for(const phone of [false,true]){
  const p=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1280,height:800},hasTouch:phone,isMobile:phone,serviceWorkers:'block'});
  let block=true,aborted=0;
  await p.route('**/*',r=>{
    const url=r.request().url();
    if(block && /MeridianPanel-.*\.js/.test(url)){aborted++;return r.abort()}
    return url.startsWith(origin+'/')?r.continue():r.abort();
  });
  const act=async s=>p.locator(s).first()[phone?'tap':'click']();
  const snap=async name=>{
    await p.waitForTimeout(500);
    await p.screenshot({path:out+'/'+phone+'-'+name+'.jpg'});
    console.log(phone,name,aborted,await p.evaluate(()=>[document.activeElement.className,document.body.innerText.slice(-120)]));
  };
  await p.goto(origin);
  await act('[data-hub-entry=gates]');await act('[data-route=meridian]');
  await snap('blocked');
  assert(aborted>0);
  block=false;
  if(await p.locator('.scene-unavailable').isVisible()){
   await act('.scene-unavailable .ink-primary');
   await p.waitForTimeout(900);
  }
  if(!await p.locator('[data-inner-act=unseal]').count()){
   if(await p.getByText('重新入山').isVisible())await p.getByText('重新入山').click();else await p.reload();
   await act('[data-hub-entry=gates]');await act('[data-route=meridian]');
  }
  await p.waitForSelector('[data-guide=meridian-qi_1]');
  await snap('recovered');
  await p.getByText('归山',{exact:true}).first()[phone?'tap':'click']();
  await p.waitForSelector('.hub-mountain');
  await snap('return');await p.close();
 }
}finally{await browser.close();await server.close()}
