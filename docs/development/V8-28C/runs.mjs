import {spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {pack,seeds,read,devices,previous,summary} from './audit.mjs';
import assert from 'node:assert/strict';
export const here=dirname(fileURLToPath(import.meta.url));
export const old=resolve(here,'../V8-25C');
const fixtures=here+'/fixtures';
export function run(program,args=[],env={},output){
 const cmd=program.includes('/')?program:here+'/'+program;
 console.log('→',cmd.split('/').at(-1),...args);
 const p=spawnSync(process.execPath,[cmd,...args],{encoding:'utf8',env:{...process.env,PW_PATH:process.env.PW_PATH||'playwright',...env},
  stdio:output?'pipe':'inherit',maxBuffer:32*1024*1024});
 if(output){writeFileSync(output,p.stdout);if(p.stderr)console.error(p.stderr.slice(-900))}
 assert.equal(p.status,0,cmd+' failed');
}
export function edges(dir,out){
 for(const seed of seeds){
   const d=out+'/duel-final-'+seed;
   mkdirSync(d,{recursive:true});
   writeFileSync(d+'/phone.json',JSON.stringify(read(dir,'phone',seed)));
 }
 run(old+'/duel-edge.mjs',[out]);
}
export function replay(dist,dir,out,selected=seeds){
 for(const seed of selected){
   const target=out+'/play-'+seed;
   run('walk.mjs',[dist,target,({17:'equip',42:'keep',73:'undo'})[seed],seed]);
   pack(target,dir,seed,seed===17);
   for(const device of devices)if(seed!==17){
     const name=device+'-'+(seed===42?'identity':'undo')+'.jpg';
     writeFileSync(dir+'/'+name,readFileSync(target+'/'+name));
   }
 }
 console.log(previous(dir,selected));
 const data=summary(dir,selected);
 console.log('events',data.unique,'/',data.total);
 return data;
}
export function regress(dist,out,parts){
 mkdirSync(out,{recursive:true});
 for(const part of parts){
  switch(part){
   case 'lesson':
    run(old+'/lessonScenes.mjs',[dist,fixtures,out+'/lessonScenes']);
    run('practice.mjs',[dist,fixtures,out+'/lessonFinal']);
    run(old+'/lessonVerify.mjs',[out]);
    break;
   case 'forge': {
    // Isolate the smith's herb bill from concurrent automatic pill batches.
    const save=JSON.parse(readFileSync(fixtures+'/forge.json'));
    save.alchemy.autoCraft=false;
    save.alchemy.batch=null;
    writeFileSync(out+'/billing.json',JSON.stringify(save));
    for(const phase of ['test','stale'])run(phase==='stale'?'stale.mjs':old+'/forge.mjs',[dist,out+'/'+phase,out+'/billing.json',phase],{STILLS:'1'});
    run(old+'/forgeCheck.mjs',[out+'/test']);
    break;
   }
   case 'background': {
    // Real tab visibility needs a real clock. Avoid a months-long absence
    // opening the return modal over the lesson on load.
    const save=JSON.parse(readFileSync(fixtures+'/sword.v21.json'));
    save.lastSavedAt=Date.now();
    writeFileSync(out+'/foreground.json',JSON.stringify(save));
    for(const mode of ['native','course'])run(old+'/background.mjs',[dist,out+'/foreground.json',...(mode==='native'?[mode]:[])],{},out+'/'+mode+'.jsonl');
    break;
   }
   case 'tour':
    run(old+'/tour.mjs',[dist,out+'/tour',fixtures]);
    break;
   case 'extra':
    run('cases.mjs',[out+'/cases']);
    run('special.mjs',[dist,out+'/special',out+'/cases']);
    run('special.mjs',[dist,out+'/detour',out+'/cases','detour']);
    run('explore.mjs',[dist,out+'/explore']);
    run(old+'/lifecycle.mjs',[dist,fixtures,out+'/life']);
    break;
   case 'play':
    replay(dist,out+'/round2',out);
    edges(out+'/round2',out);
    break;
   case 'power':
    run('power.mjs',[dist,out+'/round2',out+'/power']);
    break;
   default:throw Error(part);
  }
 }
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const [dist,out,...parts]=process.argv.slice(2);
 assert(existsSync(dist+'/index.html'));
 regress(resolve(dist),resolve(out),parts);
}
