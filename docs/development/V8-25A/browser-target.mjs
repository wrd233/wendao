// Branch from an actual previously recorded official home return. No rewards are synthesized.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {argument,makeDir,pw,launchOptions,key,serving,json,sum,gpuIndependentSetup,errorsFor} from './browser-common.mjs';
const {phase,dist,dir}=argument(),raw=fs.readFileSync(process.argv[5],'utf8'),start=JSON.parse(raw);assert.equal(start.bestTowerWave,5);
const {server,origin}=await serving(dist),browser=await pw.chromium.launch(launchOptions);
try{for(const phone of [false,true]){
 const label=(phone?'phone':'desktop')+'-frontier',folder=makeDir(dir,label),view=phone?{width:390,height:844}:{width:1280,height:800};
 const ctx=await browser.newContext({hasTouch:phone,isMobile:phone,viewport:view,locale:'zh-CN',serviceWorkers:'block',storageState:{cookies:[],origins:[{origin,localStorage:[{name:key,value:raw}]}]}});
 const p=await ctx.newPage(),log={phase,label,view,input:sum(raw),browser:browser.version(),html:sum(fs.readFileSync(path.join(dist,'index.html'))),errors:[],console:[],actions:[],shots:[]};errorsFor(p,log);const at=sel=>p.locator(sel).filter({visible:true}).first();
 const press=async sel=>{const b=at(sel);await b.waitFor();await b[phone?'tap':'click']();log.actions.push(sel)};
 const snap=async name=>{const a=await p.evaluate(k=>localStorage.getItem(k),key),s=JSON.parse(a);const image=await p.screenshot({path:path.join(folder,name+'.jpg'),type:'jpeg',quality:76,scale:'css'});fs.writeFileSync(path.join(folder,name+'.v21.json'),a);log.shots.push({name,input:sum(a),photo:sum(image),best:s.bestTowerWave,stones:s.spiritStones,herbs:s.herbs,serial:s.sweepSerial});return s;};
 try{
  await gpuIndependentSetup(p,{seed:17,at:start.lastSavedAt});await p.goto(origin);await at('.hub-mountain').waitFor();
  if(await at('[data-hub-entry=combat],[data-hub-entry=dock-combat]').count())await press('[data-hub-entry=combat],[data-hub-entry=dock-combat]');else{await press('[data-hub-entry=gates]');await press('[data-route=combat]');}
  const intro=at('.scene-intro-enter');if(await intro.waitFor({timeout:300}).then(()=>true,()=>false))await press('.scene-intro-enter');
  const gate=at('.vt-gate[data-tower-floor="6"] [data-guide=tower-enter]');await gate.waitFor({timeout:12000});
  const opts=at('[data-tower=options]');if(await opts.getAttribute('aria-expanded')==='false')await press('[data-tower=options]');if(await at('[data-tower=auto]').getAttribute('aria-pressed')==='false')await press('[data-tower=auto]');
  const walking=at('[data-tower=progress]');await walking.waitFor();assert.equal(await walking.getAttribute('aria-pressed'),'true');await press('[data-tower=progress]');assert.equal(await walking.getAttribute('aria-pressed'),'false');
  const before=await snap('before-real-six');assert.equal(before.towerAuto.enabled,false);await press('[data-guide=tower-enter]');
  const stop='.vt-stage[data-tower-flow="passing"][data-tower-floor="6"] .tf-stop';await at(stop).waitFor({timeout:40000});await press(stop);await at('.vt-gate[data-tower-floor="7"]').waitFor();
  const won=await snap('first-six');assert.equal(won.bestTowerWave,6);assert.equal(won.towerInk.bouts,before.towerInk.bouts+1);
  const material=s=>(s.herbs.crimson_ginseng||0);assert.equal(material(won)-material(before),phase==='baseline'?0:1,'directed.crimson-sixth');
  assert.equal(won.herbs.corrosive_vine-before.herbs.corrosive_vine,1);assert.equal(won.spiritStones-before.spiritStones,90);
  await p.reload();await at('.hub-mountain').waitFor();const again=await snap('refresh');assert.deepEqual(again.herbs,won.herbs);assert.equal(again.spiritStones,won.spiritStones);
  log.delta={crimson:material(won)-material(before),vine:won.herbs.corrosive_vine-before.herbs.corrosive_vine,stones:won.spiritStones-before.spiritStones};log.ok=true;
 }catch(e){log.failure=e.message;log.screen=(await p.locator('body').innerText()).slice(0,4500);log.visibleTower=await p.locator('[data-tower-floor]').evaluateAll(nodes=>nodes.slice(0,12).map(n=>[n.className,n.dataset.towerFloor]));await p.screenshot({path:path.join(folder,'failure.jpg'),type:'jpeg',quality:72}).catch(()=>{});throw e}finally{json(path.join(folder,'record.json'),log);await ctx.close()}
}}finally{await browser.close();await server.close()}
