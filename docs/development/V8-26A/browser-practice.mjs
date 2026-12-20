// Isolated integration host, not a player page. Use the frozen 10 / 3301 loss from battle-audit --full.
// The test driver presses controls; only pointer events can add the demonstrated interventions.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {build} from 'esbuild';
const opt=k=>process.argv.includes(k)?process.argv[process.argv.indexOf(k)+1]:null;
const file=opt('--case'),dir=opt('--out'),phase=opt('--phase')??'round2';
assert(file&&dir&&path.isAbsolute(dir)&&path.relative(process.cwd(),dir).startsWith('..'+path.sep));
assert(['round1','round2'].includes(phase));await fs.mkdir(dir);
const f=JSON.parse(await fs.readFile(file,'utf8'));assert.equal(f.id,'10:3301:fresh-held');assert.equal(f.original.result.won,false);
const pw=createRequire(import.meta.url)(process.env.PW_PATH??'playwright');
const hash=x=>createHash('sha256').update(x).digest('hex');
const fixture=JSON.stringify({input:f.input,tape:f.original.result.tape,seed:f.seed});
const program=await build({stdin:{resolveDir:process.cwd(),loader:'ts',contents:`
import {useGameStore} from './src/store/useGameStore';
import {encodeSave} from './src/engine/saveEngine';
import {createArena,queueInput,stepArena,inkResult} from './src/engine/towerInk';
import {witnessTowerDefeat} from './src/engine/firstJourney/diagnosis';
import {loadTowerCoach26} from './src/engine/journeyGuidance/recovery';
import {seededRandom} from './src/utils/random';
const get=useGameStore.getState,key='wendao_changsheng_save_v1',read=()=>localStorage.getItem(key),plan={auto:false,form:'sword',stance:'A'};
let row,review,clip,a,setup,ix=0,centre,phase='ready',log=window.__proof={events:[],disk:{},contacts:[]};
function snap(v){return v.observed?{state:v.status,tick:v.observed.tick,remaining:v.observed.enemyHp,contacts:v.observed.hits,hp:v.observed.hp,total:v.inputs.length}:v}
function paint(title){const view=clip?.view();document.querySelector('h2').textContent=title;
 if(document.body.dataset.round==='round2'){
  const allowed={ready:['begin'],short:['ignore'],rewound:['watch'],cue:['dash','art'],'practice-end':['again','leave'],closed:['retry'],retry:['dash','art'],done:[]};
  for(const b of document.querySelectorAll('button'))b.disabled=!allowed[phase]?.includes(b.id);
  const inClip=!!view?.observed&&phase!=='retry'&&phase!=='done';
  const frame=inClip?view.observed.tick:a?.tick;
  document.querySelector('#frame').textContent=frame===undefined?'尚未开局':(inClip?'练习片段':'正式战场')+' · 当前第 '+frame+' 拍';
  document.querySelector('#frame').dataset.tick=String(frame??'');
  const note=document.querySelector('#measure');
  note.textContent=inClip?'当前片段挨击 '+view.observed.hits+' 次，剩余气血 '+view.observed.hp+'。下方展开可核对原始数据。':
   phase==='done'?'原生战果与重复结算已核对。':'此页只在本次隔离档验证。';
 }
 document.querySelector('p').textContent=phase==='retry'?'正式再战，逐次点按；不替玩家出招。':'合成存档 · 接口实操台（不是正式游戏界面）。';
 document.querySelector('pre').textContent=JSON.stringify({phase,practice:view?snap(view):null,position:a?.tick,touches:log.contacts.length,issue:log.finish?.actual??null},null,2);
 window.__phase=phase;
}
const listen=(id,fn)=>document.querySelector('#'+id)?.addEventListener('pointerup',async ev=>{
 try{if(!ev.isTrusted)throw Error('untrusted');log.events.push({id,pointer:ev.pointerType,phase});await fn(ev);}
 catch(err){window.__error=String(err);document.querySelector('h2').textContent=String(err);}
});
function finishClip(){let v=clip.view();while(v.status==='playing')v=clip.step(48);return v}
function nextTick(){while(ix<row.tape.length&&row.tape[ix].tick===a.tick+1)queueInput(a,row.tape[ix++].input)}
function to(target){while(a.status==='running'&&a.tick<target){nextTick();stepArena(a)}}
function awaitTouch(){const i=log.contacts.length;if(i<centre.length){to(centre[i].tick-1);if(a.status!=='running')throw Error('unexpected-terminal');paint('正式再战 · 第'+(i+1)+'次出手');}
 else{to(14400);const actual=inkResult(a);log.finish=review.settleAndCompare(setup,actual);log.duplicate=review.settleAndCompare(setup,actual);
 get().leaveInk(setup);review.close();log.disk.settled=read();phase='done';paint('正式战果已保存');}}
listen('begin',async()=>{if(phase!=='ready')throw Error('stage');
 row=await (await fetch('/fixture')).json();Math.random=seededRandom(row.seed);
 if(!get().importSaveBase64(encodeSave(JSON.stringify(row.input))))throw Error('import-refused');const s=get().beginInk(plan,10);
 if(!s||!get().launchInk(s))throw Error('native-launch');a=createArena(s);ix=0;to(14400);
 const lost=inkResult(a),accepted=get().settleInk(s,lost);
 log.loss={won:lost.won,hp:lost.hp,enemyHp:lost.enemyHp,ticks:lost.ticks,accepted};if(lost.won||!accepted)throw Error('different-source');
 get().leaveInk(s);const ep={setup:s,result:lost,saveEpoch:get().saveEpoch,witness:witnessTowerDefeat(get(),get().saveEpoch,s,lost,accepted)};
 log.disk.before=read();const c=await loadTowerCoach26(get,()=>({canStartBattle:true,floor:10}));review=await c.inspect(ep,{preference:'manual'});
 if(!review.ok||!review.practice||review.primary?.change.kind!=='read-tell')throw Error('no-real-short-lesson:'+review.reason);
 clip=review.practice;centre=review.projected;log.samples=review.samples;log.start=clip.view();phase='short';paint('锁妖塔十层 · 原败局');});
listen('ignore',()=>{if(phase!=='short')throw Error('stage');log.noTouch=snap(finishClip());log.replayed=clip.replay();phase='rewound';paint('原片段 · 已回到开头');});
listen('watch',()=>{if(phase!=='rewound')throw Error('stage');clip.step(centre[0].tick-clip.view().observed.tick-1);log.danger=clip.view();phase='cue';paint('预警已落 · 请亲手选择');});
for(const kind of ['dash','art'])listen(kind,()=>{
 if(phase==='cue'){const taken=clip.input({type:kind});if(!taken)throw Error('practice-input');
 log.practiced=snap(finishClip());log.trainingTokens=clip.view().inputs;log.disk.after=read();phase='practice-end';paint('短练已毕 · 不记胜负');}
 else if(phase==='retry'){const tick=a.tick+1;nextTick();queueInput(a,{type:kind});stepArena(a);log.contacts.push({tick,input:{type:kind}});awaitTouch();}
 else throw Error('out-of-turn');});
listen('again',()=>{if(phase!=='practice-end')throw Error('stage');log.wrong=snap(clip.view());log.wrongTokens=clip.view().inputs;log.disk.afterWrong=read();clip.replay();phase='rewound';paint('对照完毕 · 原片段重开');});
listen('leave',()=>{if(phase!=='practice-end')throw Error('stage');log.close=clip.close();log.disk.closed=read();phase='closed';paint('已退出练习');});
listen('retry',()=>{if(phase!=='closed')throw Error('stage');setup=get().beginInk(plan,10);if(!setup||!review.bindRetry(setup)||!get().launchInk(setup))throw Error('retry-ticket');
 a=createArena(setup);ix=0;phase='retry';awaitTouch();});
window.__loadedFromDisk=read();paint('锁妖塔十层 · 合成战报');
`},format:'iife',platform:'browser',target:'es2022',bundle:true,write:false,define:{'process.env.NODE_ENV':'"production"','import.meta.env.DEV':'false','import.meta.env.PROD':'true'}});
const js=program.outputFiles[0].contents,labels={begin:'复核原败局',ignore:'先观察，再重放',watch:'看预警',dash:'闪身',art:'施展法相',leave:'结束短练',again:'只重练本片段',retry:'自愿再战'};
const html='<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{max-width:54rem;margin:1.2rem auto;padding:0 16px;background:#0c1b1c;color:#e8dfc8;font:16px/1.5 system-ui}button{min-height:44px;padding:7px 15px;margin:3px;border:1px solid #658580;border-radius:5px;background:#243c39;color:#f4e2b7;font-size:16px}button:disabled{opacity:.24}output{display:block;color:#a7e8d8;font-weight:700}small{display:block;margin-bottom:10px}h2{margin-bottom:0}pre{font:14px/1.35 monospace;white-space:pre-wrap}</style><body data-round="'+phase+'"><h2></h2><p></p><output id="frame"></output><small id="measure"></small><main>'+Object.entries(labels).filter(([k])=>k!=='again'||phase==='round2').map(([k,v])=>'<button id="'+k+'">'+v+'</button>').join('')+'</main>'+(phase==='round2'?'<details><summary>原始观察记录</summary><pre></pre></details>':'<pre></pre>')+'<script src="/practice.js"></script></html>';
const web=createServer((req,res)=>{const key=req.url;
 if(!['/','/practice.js','/fixture'].includes(key)){res.writeHead(404);res.end();return;}
 res.writeHead(200,{'Content-Type':key==='/practice.js'?'text/javascript':key==='/fixture'?'application/json':'text/html;charset=utf-8','cache-control':'no-store'});
 res.end(key==='/practice.js'?js:key==='/fixture'?fixture:html);});
await new Promise(r=>web.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+web.address().port;
let browser;
try{
 browser=await pw.chromium.launch({headless:true,executablePath:process.env.CHROME||undefined,args:['--disable-dev-shm-usage','--disable-background-networking','--disable-component-update']});
 for(const phone of [false,true]){
  const viewport=phone?{width:390,height:844}:{width:1280,height:800},label=phone?'phone':'desktop',out=path.join(dir,label);await fs.mkdir(out);
  const ctx=await browser.newContext({viewport,hasTouch:phone,isMobile:phone,serviceWorkers:'block'});const p=await ctx.newPage(),errors=[];
  try{
   p.on('pageerror',e=>errors.push(e.message));await p.addInitScript(at=>{const real=Date;window.Date=new Proxy(real,{get:(t,k)=>k==='now'?()=>at:Reflect.get(t,k),construct:(t,v)=>Reflect.construct(t,v.length?v:[at]),apply:()=>new real(at).toString()});},f.input.lastSavedAt);
   await p.goto(origin);const hit=async(id,phase)=>{await p.locator('#'+id)[phone?'tap':'click']();
    await p.waitForFunction(expected=>window.__error||window.__phase===expected,phase);
    assert.equal(await p.evaluate(()=>window.__error),undefined);};
   await hit('begin','short');await hit('ignore','rewound');await hit('watch','cue');
   await p.screenshot({path:path.join(out,'01-cue.png')});
   const moves=await p.evaluate(()=>window.__proof.samples.find(s=>s.timing===0).responses.map(m=>m.input.type));
   if(phase==='round2'){
    assert.equal(await p.locator('#frame').getAttribute('data-tick'),String(f.samples[1].responses[0].tick-1));
    assert.equal(await p.locator('#retry').isDisabled(),true);
    await hit(moves[0]==='dash'?'art':'dash','practice-end');await hit('again','rewound');await hit('watch','cue');
   }
   await hit(moves[0],'practice-end');await hit('leave','closed');await p.screenshot({path:path.join(out,'02-practiced.png')});
   await hit('retry','retry');for(let i=0;i<moves.length;i++)await hit(moves[i],i===moves.length-1?'done':'retry');
   await p.screenshot({path:path.join(out,'03-accepted.png')});const l=await p.evaluate(()=>window.__proof),snapshot=l.disk;
   assert.deepEqual(l.start,l.replayed);assert.deepEqual(l.close,{status:'closed'});assert.equal(l.practiced.total,1);assert.equal(l.noTouch.total,0);
   if(phase==='round2'){
    assert.equal(l.wrong.total,1);assert.notDeepEqual(l.wrongTokens,l.trainingTokens);
    assert.equal(l.wrong.contacts,l.noTouch.contacts,'wrong gesture cannot evade the cue');assert.equal(l.wrong.hp,l.noTouch.hp);
    assert(l.practiced.contacts<l.wrong.contacts||l.practiced.hp>l.wrong.hp,'native practiced gain');
    assert.equal(snapshot.afterWrong,snapshot.before);
   }
   assert.equal(l.loss.ticks,f.original.result.ticks);assert.equal(l.loss.enemyHp,f.original.result.enemyHp);assert.equal(l.loss.won,false);
   assert.equal(l.finish.accepted,true);assert.equal(l.finish.relation,'sample-reproduced');assert.equal(l.finish.actual.won,true);
   assert.equal(l.finish.actual.ticks,f.controls.adopt.result.ticks);assert.deepEqual(l.duplicate,{accepted:false,reviewed:false,reason:'uncommitted'});
   assert.equal(l.contacts.length,moves.length);assert(l.events.every(v=>v.pointer===(phone?'touch':'mouse')));
   assert(snapshot.before&&snapshot.before===snapshot.after&&snapshot.before===snapshot.closed);
   assert.notEqual(snapshot.before,snapshot.settled);await p.reload();assert.equal(await p.evaluate(()=>window.__loadedFromDisk),snapshot.settled);
   const disk=Object.fromEntries(Object.entries(snapshot).map(([k,v])=>[k,hash(v)]));delete l.disk;
   assert.deepEqual(errors,[]);await fs.writeFile(path.join(out,'record.json'),JSON.stringify({phase,label,viewport,origin:'isolated API consumer',chrome:browser.version(),seed:f.seed,
    branchInput:hash(fixture),program:hash(js),disk,reload:disk.settled,errors,log:l},null,2)+'\n');
   await fs.writeFile(path.join(out,'after-loss.v21.json'),snapshot.before);
  }finally{await ctx.close();}
 }console.log(JSON.stringify({phase,dir,views:2}));
}finally{await browser?.close();await new Promise(r=>web.close(r));}
