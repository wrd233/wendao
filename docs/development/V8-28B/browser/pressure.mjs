// Build two fixed, real-pressure V21 browser checkpoints from a previous, earned seed-17 archive.
// Route forced deliberately; no claim that an ordinary player naturally forges hundreds of times.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const [src,seed,out]=process.argv.slice(2);
for(const p of [src,seed,out]) assert(path.isAbsolute(p??''));
assert(!fs.existsSync(out));fs.mkdirSync(out,{recursive:true});
const source=fs.readFileSync(seed,'utf8'),initial=JSON.parse(source),key='wendao_changsheng_save_v1',sha=x=>createHash('sha256').update(x).digest('hex');
const req=createRequire(path.join(src,'package.json')),es=req('esbuild');
const c=await es.build({stdin:{contents:"export {useWorldStore} from './src/store/worldStore'; export {previewOriginalAction23,commitOriginalAction23} from './src/store/natalCraft';export {parseSave} from './src/engine/saveEngine'",resolveDir:src},format:'cjs',platform:'node',bundle:true,write:false,define:{'import.meta.env.DEV':'false','import.meta.env.PROD':'true','import.meta.env.BASE_URL':'"/"','process.env.NODE_ENV':'"production"'}});
const program=path.join(out,'create.cjs');fs.writeFileSync(program,c.outputFiles[0].contents);
const m=new Map([[key,source]]);const disk={get length(){return m.size},getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]??null};
Object.defineProperty(globalThis,'localStorage',{value:disk,configurable:true});globalThis.window={localStorage:disk};
const now=Date.now;Date.now=()=>initial.lastSavedAt;
try {
 const {useWorldStore:host,parseSave,previewOriginalAction23:quote,commitOriginalAction23:commit}=req(program);
 assert(parseSave(source));const get=host.getState,old='old:relic_wooden_sword',n0=initial.relicLifetime.items.length;
 assert.equal(get().saveStatus,'ready');assert.equal(n0,11);assert.equal(get().relicLifetime.items.length,n0);assert(get().spiritStones>=380*40&&get().herbs.green_spirit_grass>=380);
 const action={type:'growth',action:{kind:'smith',species:'relic_wooden_sword',method:'field',keep:'all'}},rows=[];
 while(get().relicLifetime.items.length<384){
  const a=get(),pre=m.get(key);const q=quote(action);assert(q.ok,q.reason);assert.equal(pre,m.get(key));const r=commit(q.ticket,{deliberate:true});assert(r.ok&&!r.duplicate&&(r.receipt?.target),r.reason);
  const post=m.get(key),z=JSON.parse(post),o=z.relicLifetime.items.find(i=>i.id===r.receipt.target);assert(o&&!a.relicLifetime.items.some(v=>v.id===o.id));assert.equal(z.relicLifetime.items.length,a.relicLifetime.items.length+1);assert.equal(z.spiritStones,a.spiritStones-40);assert.equal(z.herbs.green_spirit_grass,a.herbs.green_spirit_grass-1);assert.equal(z.relicLifetime.slots.weapon,old);assert.equal(z.relicLifetime.contract,old);assert.equal(o.source,'smith:field:'+z.relicLifetime.smith.n);rows.push({id:o.id,source:o.source,innate:o.innate,aspect:o.aspect27??0,count:z.relicLifetime.items.length,stones:z.spiritStones,green:z.herbs.green_spirit_grass,hash:sha(post)});
  if([383,384].includes(z.relicLifetime.items.length)){assert(parseSave(post));fs.writeFileSync(path.join(out,z.relicLifetime.items.length+'.v21.json'),post);}
 }
 const before=m.get(key),q=quote(action);assert(!q.ok&&q.reason==='collection-full',JSON.stringify(q));assert.equal(m.get(key),before);assert(rows.some(v=>v.aspect===2));
 const report={input:sha(source),origin:'earned seed17, 11 bodies, 35 confirmed uses of legacy bamboo before these actions; no wallet edits',rows,denial:q.reason};
 fs.writeFileSync(path.join(out,'receipts.json'),JSON.stringify(report)+'\n');console.log(JSON.stringify({purchases:rows.length,spent:40*rows.length,herbs:rows.length,uncommon:rows.filter(o=>o.aspect===1).length,rare:rows.filter(o=>o.aspect===2).length,at383:rows.at(-2),at384:rows.at(-1),denial:q.reason}));
}finally{Date.now=now;fs.unlinkSync(program);}
