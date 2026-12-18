import { build } from 'esbuild';
import { tmpdir } from 'node:os';
import { mkdtemp, rm, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const work=await mkdtemp(join(tmpdir(),'wendao-journey-'));
try{
  const built=join(work,'journey.mjs');
  await build({entryPoints:[fileURLToPath(new URL('./journey.ts',import.meta.url))],outfile:built,
    bundle:true,platform:'node',target:'node24',format:'esm',define:{'import.meta.env.DEV':'false'}});
  const {runJoinedJourney,inspectV21}=await import(pathToFileURL(built).href);
  const [mode,operand,out]=process.argv.slice(2);
  if(!out||!['joined','inspect'].includes(mode))throw Error('joined - <output.json> or inspect <input.v21.json> <output.json>');
  if(mode==='inspect'&&operand===out)throw Error('Input cannot be overwritten');
  const result=mode==='joined'?runJoinedJourney():inspectV21(await readFile(operand,'utf8'));
  await writeFile(out,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
  console.log(out);
}finally{await rm(work,{recursive:true,force:true});}
