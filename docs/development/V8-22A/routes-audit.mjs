/** Node 24. A temporary bundle keeps production imports real and supplies no browser or private data. */
import { build } from 'esbuild';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
const dir = await mkdtemp(join(tmpdir(),'wendao-route-read-'));
const bad = process.argv.find(a => a.startsWith('--negative='))?.slice(11);
const changes = {
  'drop-intent': ['if (query.target) return direct(query.target);','if (query.target && tracking !== "off") return direct(query.target);'],
  'repay': ["if (mark === 'archived' || mark === 'claimed') return action(t, 'complete', 'already-settled', p);",
    "if (mark === 'archived' || mark === 'claimed') return action(t, 'claim', 'fixed-reward', p);"],
  'forge-victory': ["if (c.challengeReady) return action(t, 'ready', 'chapter-boss', p);",
    "if (c.challengeReady) return action(t, 'complete', 'chapter-won', p);"],
};
if(bad && !Object.hasOwn(changes,bad)) throw Error('unknown negative');
const plugins = !bad ? [] : [{name:'isolated-mutant',setup(b){
  b.onLoad({filter:/[/\\]src[/\\]engine[/\\]nextAction\.ts$/},async ({path})=>{
    const text=await readFile(path,'utf8'),[from,to]=changes[bad];
    if (text.split(from).length !== 2) throw Error('mutation point missing or ambiguous: '+bad);
    return {contents:text.replace(from,to),loader:'ts'};
  });
}}];
if(process.argv.includes('--clone-fix')){
  // Optional experiment against the real writer, NOT a change to the build or player's save.
  plugins.push({name:'clone-proof-in-temp-bundle',setup(b){
    b.onLoad({filter:/[/\\]src[/\\]store[/\\]worldStore\.ts$/},async({path})=>{
      const text=await readFile(path,'utf8');
      const old="...(job !== 'idle' ? { mainQuest: rememberQuest(state.mainQuest, 'dispatch_clone') } : {})";
      if(text.split(old).length!==2) throw Error('version mismatch at clone writer');
      return {contents:"import { nascentCloneProgress } from '../engine/questProgressFacts';\n"+
        text.replace(old,"...(nascentCloneProgress({ ...state, clones }) === 2 ? { mainQuest: rememberQuest(state.mainQuest, 'dispatch_clone') } : {})"),loader:'ts'};
    });
  }});
}
try {
  const out = join(dir,'run.cjs');
  await build({entryPoints:[fileURLToPath(new URL('routes-replay.ts',import.meta.url))],outfile:out,format:'cjs',bundle:true,
    plugins,platform:'node',target:'node24',define:{'import.meta.env.DEV':'false'}, logLevel:'silent'});
  const r=spawnSync(process.execPath,[out,...process.argv.slice(2)],{cwd:resolve('.'),stdio:'inherit'});
  if(r.error) throw r.error;
  process.exitCode=r.status ?? 1;
} finally { await rm(dir,{recursive:true,force:true}); }
