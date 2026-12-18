import {setup} from '../V8-21B/browser-shared.mjs';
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
  // Isolate the eight stones. The original input also auto-claims five later fixed quests.
  const seed=JSON.parse(fs.readFileSync(fixtures+'/noBreath.v21.json','utf8'));
  seed.mainQuest={first_meridian:'claimed',tower_two:'claimed',small_cycle:'claimed',foundation:'claimed',first_generation:'claimed'};
  const raw=JSON.stringify(seed);
  const io=await setup(browser,origin,out,label,phone,JSON.parse(raw).lastSavedAt,errors,[]);
  const {page:p,use,at,shot,stateAt}=io;
  p.setDefaultTimeout(30000);
  await io.importSave(raw);
  await use(p.getByText(/^仙途录/).first());
  await use(p.getByText(/已掌握吐纳.*补领/));
  const before=await stateAt('before');
  assert.equal(before.mainQuest.meditate,undefined);
  await shot('eight');
  await use(p.getByText('确认补领 8 灵石'));
  await p.getByText('已收入行囊').waitFor();
  await shot('confirmed');
  await p.reload();await at('.hub-mountain').waitFor();
  const after=await stateAt('after');
  console.log(label,before.spiritStones,after.spiritStones,after.mainQuest.meditate);
  assert.equal(after.spiritStones,before.spiritStones+8);
  assert.equal(after.mainQuest.meditate,'archived');
  assert.deepEqual(after.storyChoices,before.storyChoices);
  await use(p.getByText(/^仙途录/).first());
  await at('.story-sheet-tabs').waitFor();
  assert.equal(await p.getByText(/已掌握吐纳.*补领/).count(),0);
  await io.context.close();
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();await server.close()}
