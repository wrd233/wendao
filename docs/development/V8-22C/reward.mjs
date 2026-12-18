import {setup,mainKey} from '../V8-21B/browser-shared.mjs';
import {createRequire} from 'node:module';
import {preview} from 'vite';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
const [dist,fixtures,out]=process.argv.slice(2);
fs.mkdirSync(out,{recursive:true});
const {chromium}=createRequire(import.meta.url)(process.env.PW_PATH);
const server=await preview({configFile:false,publicDir:false,build:{outDir:resolve(dist)},preview:{host:'127.0.0.1',port:0}});
const origin='http://127.0.0.1:'+server.httpServer.address().port;
const browser=await chromium.launch();
const errors=[];
try{
 for(const phone of [false,true]){
  const label=phone?'phone':'desktop';
  const raw=fs.readFileSync(fixtures+'/dew117.v21.json','utf8');
  const io=await setup(browser,origin,out,label,phone,JSON.parse(raw).lastSavedAt,errors,[]);
  const {page:p,use,at,shot,stateAt}=io;
  p.setDefaultTimeout(25000);
  await io.importSave(raw);
  await use(p.getByText(/^仙途录/).first());
  await use(at('.story-sheet-tabs button').nth(1));
  await at('.quest-leaf select').selectOption({index:0});
  const claim=at('.story-choice-btn').nth(1);
  await claim.waitFor();
  const before=await stateAt('before');
  await p.evaluate(key=>{
    const save=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){
      if(k===key && JSON.parse(v).storyChoices?.awakening)throw new DOMException('injected','QuotaExceededError');
      return save.call(this,k,v);
    };
    window.restore=()=>Storage.prototype.setItem=save;
  },mainKey);
  await use(claim);await p.waitForTimeout(800);
  console.log(label,await p.locator('body').innerText());
  const failed=await stateAt('failed');
  assert.equal(failed.storyChoices.awakening,undefined);
  assert.equal(failed.timeDew,117);
  assert.equal(failed.spiritStones,before.spiritStones);
  await shot('refused');
  await p.evaluate(()=>window.restore());
  await p.reload();await at('.hub-mountain').waitFor();
  await use(p.getByText(/^仙途录/).first());
  await use(at('.story-sheet-tabs button').nth(1));
  await at('.quest-leaf select').selectOption({index:0});
  if(phone){await claim.tap();await claim.tap({force:true})}else await claim.dblclick();
  await p.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).storyChoices.awakening==='mercy',mainKey);
  await p.reload();await at('.hub-mountain').waitFor();
  const after=await stateAt('after');
  assert.equal(after.spiritStones,before.spiritStones+120);
  assert.equal(after.timeDew,120);
  await io.context.close();
 }
 console.log(errors);
}finally{await browser.close();await server.close()}
