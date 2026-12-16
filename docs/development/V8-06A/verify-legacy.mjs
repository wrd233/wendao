// Compare historical acceptance, rejection paths and narrated text; Node 24 from repository root.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseTiandao as after } from '../../../src/engine/chronicle/tiandaoSchema.ts';
import { sceneBeats } from '../../../src/engine/chronicle/tiandaoBeats.ts';
const sha='1ca3d45cf8e3ff252d624fd9e12a7fe7e285855a:';
const baseline=path=>execFileSync('git',['show',sha+path],{encoding:'utf8'});
const tmp=mkdtempSync(join(tmpdir(),'v806a-old-schema-'));
const oldParser=join(tmp,'schema-before-protocol.ts');
writeFileSync(oldParser,baseline('src/engine/chronicle/tiandaoSchema.ts'));
try {
const {parseTiandao:before}=await import(pathToFileURL(oldParser).href);
const files=['docs/development/V8-04/samples/reed-letter.json','docs/development/V8-05A/support/inkstone.json','docs/development/V8-05A/support/oath.json',
 ...['night-ferry','pine-furnace','second-lamp'].map(s=>'src/data/tiandaoArcs/'+s+'.json')];
const values=[undefined,null,[],{},false,true,0,1,-1,'','雪','旅'.repeat(10),'陌'.repeat(20),'山'.repeat(300),'山'.repeat(301),
 '账本','http://x.co','\n字','夜\n雾','青\u202e山','剑'.repeat(24*1024)];
function run(parse,s){try{return ['ok',parse(s)]}catch(e){return ['bad',e.message]}}
const reports=[];
for (const file of files) {
 const text=baseline(file),old=before(text),copy=JSON.parse(text);
 const result={file,version:old.version,pass:0,fail:0,beats:0};
 function check(s) {
  const a=run(before,s),b=run(after,s);
  if(JSON.stringify(a)!==JSON.stringify(b))throw Error('Mismatch '+file+' '+(result.pass+result.fail));
  if(a[0]==='ok')result.pass++;else result.fail++;
 }
 check(text);
 for(const item of old.scenes){
  const pieces=sceneBeats(item);
  if(pieces.map(p=>p.text).join('')!==item.body.replaceAll('\n','')) throw Error('lost text '+item.id);
  result.beats+=pieces.length;
 }
 function visit(o){
  if(o===null||typeof o!=='object')return;
  for(const k of Object.keys(o)){
   const saved=o[k];
   for(const value of values){o[k]=value;check(JSON.stringify(copy));}
   o[k]=saved;
   visit(saved);
  }
 }
 visit(copy);
 reports.push(result);
}
console.log(JSON.stringify({reports,pass:reports.reduce((n,r)=>n+r.pass,0),fail:reports.reduce((n,r)=>n+r.fail,0),mismatch:0},null,2));
} finally { rmSync(tmp,{recursive:true,force:true}); }
