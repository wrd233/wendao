import { build } from 'esbuild';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
if (process.versions.node.split('.')[0]!=='24') throw new Error('Node 24 required');
const dir=mkdtempSync(join(tmpdir(),'v821a-contract-'));
try {
 const out=join(dir,'check.mjs');
 await build({entryPoints:[fileURLToPath(new URL('contract-example.ts',import.meta.url))],outfile:out,
  bundle:true,platform:'node',format:'esm',define:{'import.meta.env.DEV':'false'}});
 await import(out);
} finally { rmSync(dir,{recursive:true,force:true}); }
