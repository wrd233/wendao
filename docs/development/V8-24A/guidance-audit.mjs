import {build} from 'esbuild';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
const args=process.argv.slice(2),arg=(n)=>args.includes(n)?args[args.indexOf(n)+1]:null;
const project=process.cwd(), base=arg('--base'), negative=args.includes('--wrong-route')||args.includes('--negative'),out=await mkdtemp(join(arg('--out')??tmpdir(),'guidance24-'));
console.log('Evidence: '+out);
async function run(file,root,tag,flags=[]){
 const text=await readFile(new URL(file,import.meta.url),'utf8'), candidate=resolve(root);
 const dest=join(out,tag+'.cjs');
 await build({stdin:{contents:text.replaceAll("'SRC/","'"+candidate+"/src/"),sourcefile:file,loader:'ts',resolveDir:candidate},
    format:'cjs',bundle:true,platform:'node',target:'node24',outfile:dest,logLevel:'silent',define:{'import.meta.env.DEV':'false'}});
 const blob=execFileSync(process.execPath,[dest,...flags],{encoding:'utf8',maxBuffer:75*1024*1024});
 const raw=JSON.parse(blob.trim().split('\n').at(-1));await writeFile(join(out,tag+'.json'),JSON.stringify(raw),{flag:'wx'});return raw;
}
const routes=await run('guidance-routes.ts',project,'routes',negative?['--wrong-route']:[]);
if(negative)throw Error('negative control did not fail');
const rows=routes.rows;
const stats={targets:routes.targets,routes:rows.length,detours:rows.filter(x=>x.trail.length>1).length,bad:routes.errors,
  controlMatrix:rows.filter(x=>x.landing?.matching==='inspect-control').length,cycles:0};
if(!args.includes('--routes-only')){
 const a=await run('guidance-opening.ts',project,'opening');
 assert(a.rows.length===24&&a.rows.every(x=>x.snap.map(s=>s.at).join(',')==='0,180,600,1200,1800'&&x.saveReadable),'guidance.half-hour');
 for(const r of a.rows.filter(r=>r.policy==='dismiss'||r.policy==='explore'))assert(r.snap.every(x=>!x.primary),'guidance.protected-quiet');
 for(const r of a.rows.filter(r=>!['idle','dismiss','explore'].includes(r.policy)))assert(r.flags.retry==='won'&&r.snap.some(p=>p.retried),'guidance.same-floor-retry');
 for(const o of a.older)assert(o.paid&&o.delta===8&&!o.secondPaid&&o.otherDelta===0&&o.mark===o.afterReopen,'guidance.separate-compensation');
 stats.opening={runs:a.rows.length,snapshots:a.rows.reduce((n,r)=>n+r.snap.length,0),events:a.rows.reduce((n,r)=>n+r.events.length,0),older:a.older};
 if(base){const b=await run('guidance-opening.ts',base,'baseline');const differences=[];
  // Branches may genuinely diverge after a recovered drop. Join observations by
  // event+time, never re-label a different action as the baseline of this one.
  for(const [i,r] of a.rows.entries()){
    const old=b.rows[i];assert.equal(r.seed,old.seed);assert.equal(r.policy,old.policy);
    const slot=e=>e.at+':'+e.name, slots=new Map(old.events.map(e=>[slot(e),e]));
    for(const e of r.events){const o=slots.get(slot(e));slots.delete(slot(e));
      if(!o||e.after?.reason!==o.after?.reason)differences.push({seed:r.seed,policy:r.policy,at:e.at,after:e.name,before:o?.after?.reason??null,now:e.after?.reason??null});
    }
    for(const e of slots.values())differences.push({seed:r.seed,policy:r.policy,at:e.at,after:e.name,before:e.after?.reason??null,now:null});
  }
  stats.opening.changed= differences.length;await writeFile(join(out,'differences.json'),JSON.stringify(differences),{flag:'wx'});
 }
}
await writeFile(join(out,'summary.json'),JSON.stringify(stats,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify(stats));
