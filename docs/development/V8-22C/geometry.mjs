// An art label may intentionally extend beyond its hit target. Check the
// text rect itself against the viewport and every clipping ancestor.
import {createRequire} from 'node:module';
import {preview} from 'vite';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
const {chromium}=createRequire(import.meta.url)(process.env.PW_PATH);
const server=await preview({configFile:false,publicDir:false,build:{outDir:resolve(process.argv[2])},preview:{host:'127.0.0.1',port:0}});
const origin='http://127.0.0.1:'+server.httpServer.address().port;
const browser=await chromium.launch();
try{
 for(const phone of [false,true]){
  const p=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1280,height:800},hasTouch:phone,isMobile:phone,serviceWorkers:'block',reducedMotion:'reduce'});
  await p.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
  await p.goto(origin);
  const act=async s=>p.locator(s).first()[phone?'tap':'click']();
  const measure=async stage=>{
   await p.waitForTimeout(550);
   const rows=await p.evaluate(()=>{
    const list=[];
    for(const b of document.querySelectorAll('button')){
     if(!b.offsetWidth||!b.innerText.trim()||!(/吐纳引气|^灵海穴$|^涌泉脉$|^剑骨穴$|^印堂穴$/.test(b.innerText)))continue;
     const walk=document.createTreeWalker(b,NodeFilter.SHOW_TEXT);
     while(walk.nextNode()){
      const node=walk.currentNode;
      if(!node.textContent.trim())continue;
      const r=document.createRange();r.selectNodeContents(node);
      for(const rect of r.getClientRects()){
       if(!rect.width)continue;
       let left=0,right=innerWidth,top=0,bottom=innerHeight;
       for(let a=node.parentElement;a;a=a.parentElement){
        const css=getComputedStyle(a),box=a.getBoundingClientRect();
        if(css.overflowX!=='visible'){left=Math.max(left,box.left);right=Math.min(right,box.right)}
        if(css.overflowY!=='visible'){top=Math.max(top,box.top);bottom=Math.min(bottom,box.bottom)}
       }
       list.push([node.textContent,Math.min(rect.left-left,right-rect.right,rect.top-top,bottom-rect.bottom)]);
      }
     }
    }
    return list;
   });
   console.log(phone,stage,rows);
   assert(rows.length&&rows.every(([,gap])=>gap>=-1));
  };
  await p.waitForSelector('.hub-quest-slip');await measure('arrival');
  await act('[data-guide=dantian]');
  await p.waitForFunction(()=>document.querySelector('.hub-quest-slip')?.innerText.includes('穴')&&!document.querySelector('.hub-quest-slip')?.innerText.includes('吐纳'));
  await act('.hub-quest-slip');await p.waitForSelector('[data-inner-act=unseal]:enabled');
  await measure('before');await act('[data-inner-act=unseal]');await measure('after');
  await p.close();
 }
}finally{await browser.close();await server.close()}
