import {build} from 'esbuild';import {readFile} from 'node:fs/promises';import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
const cpp=await readFile(new URL('checkpoint.ts',import.meta.url),'utf8');
const result=await build({stdin:{contents:cpp,sourcefile:'checkpoint.ts',resolveDir:process.cwd(),loader:'ts'},platform:'node',target:'node24',format:'esm',bundle:true,write:false,define:{'import.meta.env.DEV':'false','import.meta.env.PROD':'true'}});
const {start,late,early}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'));
export {start,late,early};
