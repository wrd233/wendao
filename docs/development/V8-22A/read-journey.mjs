// Read only the supplied synthetic/desensitized exports, no game or browser storage.
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {build} from 'esbuild';
const [file,...options]=process.argv.slice(2);
if (!file) throw Error('node docs/development/V8-22A/read-journey.mjs <desensitized-V21.json> [--target <kind[:id]>] [--before <desensitized-before.json>]');
let target, before;
for(let i=0;i<options.length;i+=2) {
  const value=options[i+1];
  if(!value) throw Error('Missing option value');
  if(options[i]==='--target' && target===undefined) {
    const parts=value.split(':');
    if(parts.length>2) throw Error('Invalid target');
    target=parts.length===2?{kind:parts[0],id:parts[1]}:{kind:parts[0]};
  } else if (options[i]==='--before' && before===undefined) before=value;
  else throw Error('Unsupported or repeated option');
}
const compiled=await build({entryPoints:['docs/development/V8-22A/fixtures/read-journey.ts'],bundle:true,platform:'node',target:'node24',format:'cjs',write:false});
const req=createRequire(import.meta.url);
const virtual=new (req('node:module').Module)(import.meta.url);
virtual.paths=req.resolve.paths('esbuild')||[];
virtual._compile(compiled.outputFiles[0].text,resolve('docs/development/V8-22A/fixtures/read-journey.cjs'));
const raw=await readFile(file,'utf8');
const prior=before===undefined?undefined:await readFile(before,'utf8');
try {
  const output=virtual.exports.inspectExport(raw,target,prior);
  process.stdout.write(JSON.stringify(output,null,2)+'\n');
} catch (error) {
  process.stderr.write('V8-22A inspection: '+(error instanceof Error ? error.message : String(error))+'\n');
  process.exitCode=1;
}
