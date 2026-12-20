// Immutable inventory of the actually served production files, not the current source checkout.
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import { join, isAbsolute } from 'node:path';
import { createHash } from 'node:crypto';
const [dist,output]=process.argv.slice(2);
assert(isAbsolute(dist??'')&&isAbsolute(output??''));
const sha=b=>createHash('sha256').update(b).digest('hex'),files=[];
async function walk(dir,prefix=''){
 const rows=(await fs.readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0);
 for(const r of rows){
  const path=prefix+r.name,full=join(dir,r.name);
  if(r.isDirectory())await walk(full,path+'/');else {assert(r.isFile(),'unexpected build symlink');const b=await fs.readFile(full);files.push({path,bytes:b.length,sha256:sha(b)});}
 }
}
await walk(dist);
const manifest={algorithm:'SHA-256',html:files.find(r=>r.path==='index.html')?.sha256,count:files.length,tree:sha(JSON.stringify(files)),files};
assert(manifest.html);await fs.writeFile(output,JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({count:manifest.count,tree:manifest.tree,html:manifest.html}));
