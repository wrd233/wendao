// Extra scale-independent comparison: distinguish a fixed blueprint route, the economy, and a scheduled wait.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {closeSync,openSync} from 'node:fs';
import {mkdir,mkdtemp,symlink,readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
const root=fileURLToPath(new URL('../../../../',import.meta.url)), run=fileURLToPath(new URL('./runner.mjs',import.meta.url)), fight=fileURLToPath(new URL('./hundred.mjs',import.meta.url));
const base='ba7ad3c705db2a4af04114c78490096149667cf3';
const [from]=process.argv.slice(2);assert(from,'usage: node docs/development/V8-23A/life/controls.mjs <full journey audit output>');
const source=resolve(from),out=await mkdtemp(join(tmpdir(),'wendao-v823-journey-controls-')),frozen=join(out,'source');
console.log('Extra control evidence: '+out);
function shell(exe,args,options={}){const p=spawnSync(exe,args,{cwd:root,encoding:'utf8',...options});assert(!p.error,p.error?.message);assert.equal(p.status,0,p.stderr??exe+' '+args+' failed');}
await mkdir(frozen);shell('git',['archive',base,'-o',join(out,'src.tar'),'src']);shell('tar',['xf',join(out,'src.tar'),'-C',frozen]);await symlink(join(root,'node_modules'),join(frozen,'node_modules'),'dir');
const read=async p=>JSON.parse(await readFile(p,'utf8'));
function node(entry,args,env,log){const fd=openSync(log,'wx');try{shell(process.execPath,[entry,...args],{env:{...process.env,...env},stdio:['ignore',fd,fd]});}finally{closeSync(fd);}}
const factors=[];
for(const [p,route] of [['fixed-only','fixed'],['recommended','market'],['recommended','fixed']]){
  const d=join(out,p+'-'+route);node(run,['active','--life'],{JOURNEY_SOURCE:p==='fixed-only'?frozen:root,JOURNEY_SEED:'2',JOURNEY_POLICY:p,JOURNEY_BLUEPRINT_ROUTE:route,JOURNEY_RETURN_HOURS:'12',JOURNEY_MARKET_STREAM:'shared',JOURNEY_OUTPUT:d},d+'.log');
  const r=await read(join(d,'journey-active.json'));
  factors.push({p,route,seed:r.seed,time:r.end.time,realm:r.end.realm,shops:r.counters['browse-market']??0,shopSpirit:r.shopSpirit,firstHundredLosses:r.hundredBattles.filter(x=>!x.won).length});
}
const armed=[];
for(const [key,checkpoint] of [
  ...['existing','sparse','material'].map(p=>[p,join(source,'cohorts',p+'-2','checkpoint-before-hundred.json')]),
  ['recommended',join(out,'recommended-fixed','checkpoint-available-hundred.json')]]){
  const dest=join(out,'arms-'+key+'.json');node(fight,[checkpoint,dest],{},dest+'.log');
  const r=await read(dest),i=r.initial;
  armed.push({key,seed:i.seed,realm:i.realm,codex:i.codexEntries,crit:i.codexCritContribution,owned:i.owned,player:i.player,forge:i.forge,gear:i.equipment,won:i.won,enemy:i.enemyDigest});
}
const starts=[];
for(const [role,h] of [['active',2],['active',12],['explore',12],['keep',12],['tower',12],['passive',12]]){
  const d=join(out,'wait-'+role+'-'+h);
  node(run,[role,'--life'],{JOURNEY_SOURCE:root,JOURNEY_SEED:'17',JOURNEY_POLICY:'recommended',JOURNEY_BLUEPRINT_ROUTE:'fixed',JOURNEY_RETURN_HOURS:String(h),JOURNEY_MARKET_STREAM:'shared',JOURNEY_WAIT_PROBE:'1',JOURNEY_OUTPUT:d},d+'.log');
  const a=await read(join(d,'waiting-probes.json'));const {probes:ignored,...b}=a;
  assert.equal(b.intervals,b.withAlternative+b.unclassifiedIntervals);starts.push({role,h,...b});
}
const pack={factors,armed,starts};await writeFile(join(out,'controls.json'),JSON.stringify(pack,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify(pack));
