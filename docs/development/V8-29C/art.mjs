import fs from 'node:fs';
import {createRequire} from 'node:module';
import {build} from 'esbuild';
import assert from 'node:assert/strict';
const dir=process.argv[2];
fs.mkdirSync(dir,{recursive:true});
const {outputFiles}=await build({stdin:{resolveDir:process.cwd(),contents:"export {getItemIdentity} from './src/engine/itemCatalog'"},format:'esm',platform:'node',bundle:true,write:false,define:{'import.meta.env.DEV':'false','import.meta.env.PROD':'true'}});
const {getItemIdentity}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));
const keys=['resource','relic','herb','pill','technique'];
const marks=[...fs.readdirSync('src/assets/v8-28c'),...fs.readdirSync('src/assets/v8-29c')].map(f=>f.slice(0,-4));
const paths=fs.readdirSync('src',{recursive:true}).filter(p=>/\.tsx?$/.test(p)&&!p.includes('.test.')).map(p=>[p,fs.readFileSync('src/'+p,'utf8')]);
const data=marks.map(id=>{
 const svg=fs.readFileSync('src/assets/'+(id.startsWith('tech_')?'v8-29c/':'v8-28c/')+id+'.svg','utf8');
 assert(!/href=|script/.test(svg));
 const k=keys.find(k=>getItemIdentity(k,id));
 assert(k,id);
 const item=getItemIdentity(k,id);
 const pattern=new RegExp('\\b'+id+'\\b','g');
 const count=s=>s.match(pattern)?.length??0;
 const uses=paths.filter(([p,t])=>p.startsWith('components/')&&t.includes('ItemMark')&&count(t)).map(([p])=>p);
 return {id,k,name:item.name??({arenaPrestige:"威望",reforgeStones:"洗练石"})[id],mentions:paths.reduce((n,[,t])=>n+count(t),0),uses,svg};
}).sort((a,b)=>b.mentions-a.mentions);
assert(new Set(data.map(d=>d.svg.match(/<path d="([^"]+)/)[1])).size>=24);
fs.writeFileSync(dir+'/atlas.json',JSON.stringify(data.map(({svg,...r})=>r),null,2));
const {chromium}=createRequire(import.meta.url)(process.env.PW_PATH||'playwright');
const b=await chromium.launch(),page=await b.newPage({viewport:{width:1080,height:1160}});
await page.setContent(`<style>body{margin:30px;background:#0c191e;color:#ebdbb9;font:17px serif}main{display:grid;grid-template-columns:1fr 1fr;gap:6px 24px}section{height:62px;display:flex;align-items:center;border-bottom:1px solid #254045;justify-content:space-between}small{color:#99bcb7;display:block;font-size:12px}span{width:146px}</style>
<svg width="0" height="0"><filter id="cvd"><feColorMatrix values=".367 .861 -.228 0 0 .28 .673 .047 0 0 -.012 .043 .969 0 0 0 0 0 1 0"/></filter></svg>
<h2>器谱 · 暗底　16 / 24 / 40　　低亮 · 灰阶 · 绿色弱模拟</h2><main>${data.map(({name,id,svg})=>'<section><span>'+name+'<small>'+id+'</small></span>'+[16,24,40,24,24,24].map((n,i)=>'<img alt="'+name+'" width="'+n+'" style="filter:'+(['none','none','none','brightness(.45)','grayscale(1)','url(#cvd)'][i])+'" src="data:image/svg+xml;base64,'+Buffer.from(svg).toString('base64')+'">').join('')+'</section>').join('')}</main>`);
assert(await page.evaluate(()=>[...document.images].every(i=>i.complete&&i.naturalWidth)));
await page.screenshot({path:dir+'/atlas.png',fullPage:true});
await b.close();
