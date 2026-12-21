import {build} from 'esbuild';
import {readFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';

const sources=['../store/hunt27/guide28.ts','../store/natalCraft/forge28.ts'];
const combined=process.argv.includes('--combined')||sources.every(path=>existsSync(resolve('src/components',path)));
const source=readFileSync('src/components/bridge28.ts','utf8');
const matches=[...source.matchAll(/import\.meta\.glob<Module28>\('([^']+)'\)/g)];
assert.deepEqual(matches.map(x=>x[1]),sources,'glob must match the exact two modules');
if(combined)for(const path of sources)assert(existsSync(resolve('src/components',path)),'missing module '+path);
let input=source;
for(const [call,path] of matches)input=input.replace(call,combined?"{'"+path+"':()=>import('"+path+"')}":'{}');
if(combined)input+="\nexport {useGameStore as host} from '../store/useGameStore';";
const bundle=await build({stdin:{contents:input,loader:'ts',resolveDir:resolve('src/components')},bundle:true,platform:'node',write:false,format:'esm',define:{'import.meta.env.DEV':'false','import.meta.env.PROD':'true'}});
const api=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
const {views,request,labels,problem,open28}=api;
const kinds={A:['next','source','reward','coach'],B:['item','difference','protect','release','thunder','memory']};
const ops={A:['navigate','track','retry'],B:['preview','try','keep','undo','protect','unprotect','release','refine','defer','decline']};
const shape=(lane,page)=>{
  assert.equal(typeof page.revision,'string');assert(page.revision.length);
  assert.deepEqual(JSON.parse(JSON.stringify(page)),page);
  assert(Array.isArray(page.rows));
  assert.equal(new Set(page.rows.map(r=>r.id)).size,page.rows.length);
  if(page.nextCursor!==undefined)assert.equal(typeof page.nextCursor,'string');
  for(const row of page.rows){
    assert(typeof row.id==='string'&&row.id);assert(kinds[lane].includes(row.kind),row.kind);
    for(const id of ['objectId','itemId'])if(row[id]!==undefined)assert.equal(typeof row[id],'string');
    if(row.floor!==undefined)assert.equal(typeof row.floor,'number');
    assert(row.facts && typeof row.facts==='object'&&!Array.isArray(row.facts));
    assert(Object.values(row.facts).every(v=>['string','boolean','number'].includes(typeof v)));
    assert(Array.isArray(row.actions));
    assert.equal(new Set(row.actions.map(a=>a.id)).size,row.actions.length);
    for(const a of row.actions){
      assert(typeof a.id==='string'&&a.id);assert(ops[lane].includes(a.kind));assert(Object.hasOwn(labels,a.kind));
      assert.equal(typeof a.enabled,'boolean');
      if(a.reason!==undefined)assert.equal(typeof a.reason,'string');
      if(a.confirm!==undefined)assert.equal(typeof a.confirm,'boolean');
    }
  }
};
// Exercise C's confirmation and refusal boundaries independently of A/B.
for(const lane of ['A','B']){
  const q={view:views[lane][0],objectId:'r1',floor:5};
  const action={id:'r1-action',kind:ops[lane][0],enabled:true};
  const row={id:'r1-row',kind:kinds[lane][0],facts:{cost:1},actions:[action]};
  const page={revision:'r1',rows:[row]};
  shape(lane,page);
  assert.throws(()=>request(q,page,row,action),/confirmation/);
  assert.equal(request(q,page,row,action,true).confirmed,true);
  assert.throws(()=>request(q,page,{...row},action,true),/unavailable/);
  assert.throws(()=>request(q,page,row,{...action},true),/unavailable/);
  action.enabled=false;
  assert.throws(()=>request(q,page,row,action,true),/unavailable/);
  assert.throws(()=>shape(lane,{...page,rows:[row,row]}),assert.AssertionError);
  assert.throws(()=>shape(lane,{...page,rows:[{...row,facts:{cost:null}}]}),assert.AssertionError);
  assert.throws(()=>shape(lane,{...page,rows:[{...row,actions:[{...action,confirm:1}]}]}),assert.AssertionError);
}
assert.match(problem('save-failed'),/未能保存/);
assert.match(problem('stale'),/重新查看/);
assert.match(problem('busy'),/稍后再试/);
const summary={combined,lanes:{}};
for(const lane of ['A','B']){
  const real=await open28(lane);
  if(!combined)assert.equal(real,null);
  else assert(real && typeof real.read==='function' && typeof real.act==='function','fallback '+lane);
  let issued=0,rejected=0,total=0;
  for (const view of views[lane]) {
    const q={view,objectId:'old:relic_wooden_sword',floor:1};
    const sample={revision:'r1',rows:[{id:view+'-row',objectId:q.objectId,kind:kinds[lane][0],facts:{used:0,capacity:9},actions:ops[lane].map(kind=>({kind,id:kind+'-'+q.objectId,enabled:true}))}]};
    const mock={read:()=>sample,act:async action=>action.revision===sample.revision?{ok:true,objectId:q.objectId}:{ok:false,reason:'stale'}};
    const bridge=real??mock;
    const before=combined?JSON.stringify(api.host.getState()):'';
    const page=bridge.read(q);
    shape(lane,page);assert.deepEqual(bridge.read(q),page,'unstable read');
    if(combined)assert.equal(JSON.stringify(api.host.getState()),before,'read modified host');
    total+=page.rows.length;
    for(const row of page.rows)for(const action of row.actions){
      if(!action.enabled){assert.throws(()=>request(q,page,row,action,true),/unavailable/);continue}
      if(['release','unprotect','defer','refine','decline'].includes(action.kind)||action.confirm)
        assert.throws(()=>request(q,page,row,action),/confirmation/);
      const ticket=request(q,page,row,action,true);
      assert.equal(ticket.q,q);assert.equal(ticket.revision,page.revision);
      const denied=await bridge.act({...ticket,revision:page.revision+'-expired'});
      assert.equal(denied.ok,false,'expired action accepted');
      rejected++;
      if(!combined||['navigate','preview','try'].includes(action.kind)&&!action.confirm&&!row.facts.cost){
        const reply=await bridge.act(ticket);
        assert.equal(typeof reply.ok,'boolean');
        if(reply.ok)issued++;
      }
    }
  }
  assert(total>0 && rejected>0 && issued>0,'no real read, refusal or successful non-paying action for '+lane);
  summary.lanes[lane]={total,rejected,issued};
}
assert.match(problem('new-unmapped-reason'),/详情/);
console.log(JSON.stringify(summary));
