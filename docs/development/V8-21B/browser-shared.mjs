import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { mkdtemp, writeFile,unlink,rmdir } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

export const mainKey='wendao_changsheng_save_v1';
export const sha=b=>createHash('sha256').update(b).digest('hex');
export async function compileInputs(dir){
  const temp=await mkdtemp(join(tmpdir(),'wendao-21b-fixture-'));
  const path=join(temp,'vectors.cjs');
  try {
  await build({entryPoints:['docs/development/V8-21B/fixtures/browser-inputs.ts'],bundle:true,platform:'node',format:'cjs',target:'node24',outfile:path,logLevel:'silent',define:{'import.meta.env.DEV':'false'}});
  const engine=createRequire(pathToFileURL(path))(path);
  const fixtures=engine.browserInputs();
  for(const [key,raw] of Object.entries(fixtures)) await writeFile(join(dir,'fixture-'+key+'.json'),raw);
  return {...engine,fixtures};
  } finally {await unlink(path).catch(e=>{if(e.code!=='ENOENT')throw e;});await rmdir(temp);}
}
export async function setup(browser,origin,dir,label,phone,time,errors,warnings){
  const width=phone?390:1280, height=phone?844:800;
  const context=await browser.newContext({viewport:{width,height},hasTouch:phone,isMobile:phone,deviceScaleFactor:phone?2:1,locale:'zh-CN',timezoneId:'Asia/Shanghai',serviceWorkers:'block'});
  assert.deepEqual((await context.storageState()).origins,[]);
  const page=await context.newPage(); page.setDefaultTimeout(7000);
  const profile={label,width,height,input:phone?'touch':'mouse',activations:0,swipes:0,steps:[],shots:[],issues:[]};
  const at=s=>page.locator(s),button=(name)=>page.getByRole('button',{name,exact:true});
  page.on('pageerror',e=>errors.push([label,'page',e.message]));
  page.on('console',m=>{if(m.type()==='warning'&&!warnings.includes(m.text()))warnings.push(m.text()); if(m.type()==='error')errors.push([label,'console',m.text()]);});
  page.on('response',r=>{if(r.status()>=400) errors.push([label,r.status(),new URL(r.url()).pathname]);});
  await context.route('**/*',route=>{if(new URL(route.request().url()).origin===origin)return route.continue(); errors.push([label,'external origin']);return route.abort();});
  // Freeze calendar time only; the production simulation, animation and pointer input run normally.
  await page.clock.setFixedTime(time);
  async function use(o){const el=typeof o==='string'?at(o):o; if(phone)await el.tap();else await el.click();profile.activations++;}
  async function revealCard(el){
    if(!phone)return;
    const cdp=await context.newCDPSession(page);
    try {for(let i=0;i<6;i++){
      const b=await el.boundingBox();assert(b);const x=b.x+b.width/2,y=b.y+b.height/2;
      const hit=await el.evaluate((n,p)=>n.contains(document.elementFromPoint(p.x,p.y)),{x,y});
      if(hit)return;
      const start=height*.83, end=height*.34;
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x:width*.52,y:start}]});
      for(let j=1;j<=7;j++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:width*.52,y:start+(end-start)*j/7}]});await page.waitForTimeout(20);}
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});profile.swipes++;await page.waitForTimeout(180);
    }throw Error('candidate cannot be brought under a single finger');}finally{await cdp.detach();}
  }
  async function stateAt(id){const s=await main();const file=label+'-'+id+'.json';await writeFile(join(dir,file),JSON.stringify(s));return s;}
  async function shot(name){
    const filename=label+'-'+name+'.jpg';const file=join(dir,filename);
    await page.evaluate(()=>document.fonts.ready);
    // Use CSS-pixel output at both desktop and touch viewport dimensions.
    const b=await page.screenshot({path:file,type:'jpeg',quality:82,scale:'css',timeout:10000});
    const geo=await page.evaluate(()=>({width:innerWidth,height:innerHeight,root:[document.documentElement.scrollWidth,document.documentElement.scrollHeight]}));
    profile.shots.push({name:filename,sha256:sha(b),...geo});assert.deepEqual([geo.width,geo.height],[width,height]);return filename;
  }
  const step=(id,fields={})=>{profile.steps.push({id,...fields}); console.log(label,id,JSON.stringify(fields).slice(0,220));};
  const main=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),mainKey);
  async function importSave(raw){
    await page.goto(origin);await at('.hub-mountain').waitFor();
    await page.waitForFunction(k=>!!localStorage.getItem(k),mainKey);
    const blank=await main();assert.equal(blank.realmIndex,0);assert.deepEqual(blank.ownedRelics,['relic_wooden_sword']);
    await use('[aria-label="存档与设置"]');
    if(process.env.V8_POWER){const mode=process.env.V8_POWER;assert(['rich','eco','still'].includes(mode));await use('[data-save-tab=power]');await use('[data-power='+mode+']');await at('html[data-ink-power='+mode+']').waitFor({state:'attached'});profile.power=mode;}
    await use('[data-save-tab=local]');await at('#save-import').fill(raw);await use(button('导入并替换当前进度'));
    await at('dialog[data-sheet="shell:save"]').waitFor({state:'detached'}); await at('.hub-mountain').waitFor();
    await page.waitForFunction(([key,idx])=>JSON.parse(localStorage.getItem(key)).realmIndex===idx,[mainKey,JSON.parse(raw).realmIndex]);
    step('native-import',{source:sha(raw),realm:(await main()).realmIndex});
  }
  return {context,page,at,button,use,shot,step,main,stateAt,revealCard,importSave,profile};
}
export function projection(s){return {realm:s.realmIndex,stones:s.spiritStones,tokens:s.immortalSeekTokens,essence:s.relicEssence,
  won:s.lifeDefeatedMasters,ever:s.defeatedMasters,cores:s.ownedStarCores,owned:s.ownedRelics,stars:s.relicStars,equipped:s.equippedBySlot,
  head:s.pendingCuratedPick?.optionIds??null,queue:s.queuedCuratedPicks,frontier:s.bestTowerWave};}
