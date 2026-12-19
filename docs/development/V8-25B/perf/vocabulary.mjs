// The readable definitions are authoritative. Default is compare-only.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { isAbsolute } from 'node:path';
const source = new URL('../../../../src/engine/natalCraft/sharedKeys.ts',import.meta.url);
const shipped = new URL('../../../../src/engine/natalCraft/runtimeKeys.js',import.meta.url);
const text=await readFile(source,'utf8');
const rows=[...text.matchAll(/^export const (\w+) = (".*?");$/gm)].map(m=>[m[1],JSON.parse(m[2])])
 .sort((a,b)=>a[1]<b[1]?-1:a[1]>b[1]?1:0);
const aliases=[...text.matchAll(/^export \{.*\};$/gm)].map(m=>m[0]);
const alphabet='!#$%&()*+,-./:;<=>?@[]^{}~';
let last='',max=0;
const words=rows.map(([,word])=>{
 assert(![...word].some(c=>alphabet.includes(c)));
 let n=0;while(n<word.length&&n<last.length&&word[n]===last[n])n++;
 assert(n<alphabet.length);max=Math.max(max,n);
 const code=alphabet[n]+word.slice(n);last=word;return code;
});
const code=await import(shipped), baseline=await import(source);
const entries=Object.entries(code).sort();
assert.deepEqual(entries,Object.entries(baseline).sort(),'public key value or alias changed');
assert.equal(rows.length,321);
const mod=await readFile(shipped,'utf8');
assert(mod.includes(JSON.stringify(alphabet.slice(0,max+1))), 'runtime used a different immutable codebook');
const expected=words.join('');
const parts=[...mod.matchAll(/^  (".*?")(?: \+)?$/gm)].map(m=>JSON.parse(m[1])).join('');
assert.equal(parts,expected,'runtime suffix string did not derive from the ordinary key definitions');
if(process.argv.length>2) {
 assert(process.argv.length===4&&process.argv[2]==='--emit-suffixes'&&isAbsolute(process.argv[3]??''));
 await writeFile(process.argv[3],JSON.stringify({markers:alphabet.slice(0,max+1),orderedNames:rows.map(r=>r[0]),suffixes:words,aliases},null,2)+'\n',{flag:'wx'});
}
console.log(JSON.stringify({literals:rows.length,exported:entries.length,sha:createHash('sha256').update(JSON.stringify(entries)).digest('hex')}));
