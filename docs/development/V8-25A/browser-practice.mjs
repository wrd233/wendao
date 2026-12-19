// NOT a production page. The exported QA host is only for the new headless public adapter:
// users keep the existing C-owned screens. Use an actual terminal V21 from a formal browser loss.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {argument,makeDir,pw,launchOptions,key,json,sum,serving,gpuIndependentSetup,errorsFor} from './browser-common.mjs';
const {phase,dist,dir}=argument();assert.equal(phase,'round2');
const raw=fs.readFileSync(process.argv[5],'utf8'),s=JSON.parse(raw);assert.equal(s.bestTowerWave,5);assert.equal(s.towerInk.auto,false);
const {server,origin}=await serving(dist);
const program=await build({stdin:{resolveDir:process.cwd(),loader:'ts',contents:`
 import {useGameStore} from './src/store/useGameStore';
 import {createArena,stepArena,inkResult} from './src/engine/towerInk';
 import {witnessTowerDefeat} from './src/engine/firstJourney/diagnosis';
 import {loadTowerCoach25} from './src/engine/journeyGuidance/recovery';
 const get=useGameStore.getState, Q='wendao_changsheng_save_v1';
 let coach,clip,first,initial,closed,output={};
 async function begin(){
  const setup=get().beginInk({auto:false,form:'sword',stance:'A'},5);
  if(!setup||!get().launchInk(setup))throw Error('practice.formal-ticket');
  const a=createArena(setup);while(a.status==='running')stepArena(a);const result=inkResult(a),accepted=get().settleInk(setup,result);get().leaveInk(setup);
  if(!accepted||result.won)throw Error('practice.expected-native-loss');
  const ep={setup,result,saveEpoch:get().saveEpoch,witness:witnessTowerDefeat(get(),get().saveEpoch,setup,result,accepted)};
  coach=await loadTowerCoach25(get,()=>({canStartBattle:true,floor:5}));first=localStorage.getItem(Q);
  const r=await coach.inspect(ep,{preference:'manual'});
  if(!r.ok||!(clip=r.practice))throw Error('practice.no-live-clip '+JSON.stringify(r.reason));
  output.cue=r.clipCue;output.primary=r.primary?.change;output.actualRewardAttempt=get().settleInk(setup,result);
  output.dangerBefore=initial=clip.view();output.worldBefore=first;output.normalResult=r.recorded;
  if(output.actualRewardAttempt)throw Error('practice.duplicate-native-payment');publish();
 }
 function finish(){let v=clip.view();while(v.status==='playing')v=clip.step(48);return v}
 function plain(){output.noAction=finish();output.replay=clip.replay();publish()}
 function stepCue(){const g=output.primary,c=output.cue;
  const tick=g&&'cue' in g?g.tick:Math.max(clip.view().observed.tick+1,c.end-6);
  clip.step(Math.max(0,tick-clip.view().observed.tick-1));
  output.inputAt=tick;output.input=g&&'cue' in g?g.input:{type:'guard'};
  publish();
 }
 function command(ev){if(!ev.isTrusted)throw Error('practice.not-a-physical-event');
  output.pointer=ev.pointerType;output.sent=clip.input(output.input);output.afterGesture=finish();output.worldAfter=localStorage.getItem(Q);publish()}
 function end(){output.closed=clip.close();coach.close();output.worldClosed=localStorage.getItem(Q);publish()}
 function publish(){const status=document.querySelector('pre');status.textContent=JSON.stringify({time:clip?.view()?.observed?.tick,cue:output.cue?.name,action:output.input?.type,observed:output.afterGesture?.observed||output.noAction?.observed||initial?.observed},null,2);globalThis.__practice=output;}
 for(const [id,fn] of Object.entries({begin,plain,stepCue,end}))document.querySelector('#'+id).addEventListener('click',()=>Promise.resolve(fn()).catch(e=>{document.querySelector('pre').textContent=e.message;window.__qaError=e.message}));
 document.querySelector('#gesture').addEventListener('pointerup',command);
 `},format:'iife',platform:'browser',target:'es2022',bundle:true,write:false,define:{'process.env.NODE_ENV':'"production"','import.meta.env.DEV':'false','import.meta.env.PROD':'true'}});
const js=program.outputFiles[0].text,html='<meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>body{background:#071717;color:#f0dcad;font:17px system-ui;margin:20px}button{margin:6px;padding:12px}</style><h1>短练接口验证</h1><p>独立测试工具，不是正式游戏页面。</p>'+['begin','plain','stepCue','gesture','end'].map((id,i)=>'<button id="'+id+'">'+['读取正式失利','不动作，再重放','推进到危险前','提交一次身法输入','退出'][i]+'</button>').join('')+'<pre></pre><script src="/__practice.js"></script>';
const browser=await pw.chromium.launch(launchOptions);
try{for(const phone of [false,true]){
 const label=(phone?'phone':'desktop')+'-practice',d=makeDir(dir,label),view=phone?{width:390,height:844}:{width:1280,height:800};
 const context=await browser.newContext({viewport:view,hasTouch:phone,isMobile:phone,serviceWorkers:'block',storageState:{cookies:[],origins:[{origin,localStorage:[{name:key,value:raw}]}]}});
 const p=await context.newPage(),log={label,phase,synthetic:true,originType:'isolated API consumer',input:sum(raw),program:sum(js),errors:[],console:[]};errorsFor(p,log);
 try{
  await gpuIndependentSetup(p,{seed:17,at:s.lastSavedAt});await p.route('**/*',r=>{const u=new URL(r.request().url());return u.origin!==origin?r.abort():u.pathname==='/__practice.js'?r.fulfill({contentType:'text/javascript',body:js}):u.pathname==='/__practice'?r.fulfill({contentType:'text/html',body:html}):r.continue()});
  await p.goto(origin+'/__practice');const action=async id=>p.locator('#'+id)[phone?'tap':'click']();await action('begin');await p.waitForFunction(()=>window.__qaError||window.__practice?.dangerBefore);assert.equal(await p.evaluate(()=>window.__qaError),undefined);
  await action('plain');await action('stepCue');await p.screenshot({path:path.join(d,'danger.jpg'),type:'jpeg',quality:77});
  await action('gesture');await action('end');const o=await p.evaluate(()=>window.__practice);
  assert.deepEqual(o.dangerBefore,o.replay,'practice.rewind-state');assert.equal(o.actualRewardAttempt,false);assert.equal(o.sent,true);assert.equal(o.pointer,phone?'touch':'mouse');assert.equal(o.afterGesture.inputs.length,1);assert.equal(o.closed.status,'closed');
  assert.equal(o.worldAfter,o.worldBefore,'practice.modified-save');assert.equal(o.worldClosed,o.worldBefore,'practice.close-modified-save');assert.deepEqual(log.errors,[]);
  fs.writeFileSync(path.join(d,'origin-after-formal-loss.v21.json'),o.worldBefore);const {worldBefore,worldAfter,worldClosed,...rest}=o;log.comparison=rest;log.unchanged=[worldBefore,worldAfter,worldClosed].map(sum);log.ok=true;await p.screenshot({path:path.join(d,'closed.jpg'),type:'jpeg',quality:77});
 }catch(e){log.failure=e.stack;throw e}finally{json(path.join(d,'record.json'),log);await context.close();}
}}
finally{await browser.close();await server.close()}
