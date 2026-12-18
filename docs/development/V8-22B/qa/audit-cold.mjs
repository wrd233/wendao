import { readFileSync, readdirSync } from 'node:fs';
import { resolve, relative } from 'node:path';
import { gzipSync, brotliCompressSync } from 'node:zlib';
const paths = process.argv.slice(2);
if (paths.length !== 2) throw new Error('node audit-cold.mjs <base dist> <candidate dist>');
const measure = dir => {
  const root = resolve(dir);
  const html = readFileSync(resolve(root, 'index.html'));
  // The shipped mountain-preload plugin enumerates the locked mount's complete
  // synchronous JS/static CSS closure in index.html. Do not include its JSON
  // idle hints, scene imports, later art, or service-worker prefetch.
  const tags = [...html.toString().matchAll(/<(?:script|link)\b[^>]+>/gi)].map(([tag]) =>
    Object.fromEntries([...tag.matchAll(/([\w-]+)\s*=\s*["']([^"']*)["']/g)].map(([,k,v])=>[k,v])));
  const fileNames = ['index.html', ...new Set(tags.flatMap(t => {
    if (t.type === 'module' && t.src) return [t.src];
    if (t.href && (t.rel === 'modulepreload' || t.rel === 'stylesheet' ||
      (t.rel === 'preload' && t.as === 'style'))) return [t.href];
    return [];
  }).map(p => decodeURI(p).replace(/^\//, '').split('?')[0]))];
  if (!fileNames.some(n=>n.includes('mount-')) || fileNames.some(n=>n.includes('GearPanel') || n.includes('SectPanel')))
    throw new Error('startup closure no longer matches mount preload contract');
  const files = fileNames.map(name=>{
    const b=readFileSync(resolve(root,name));
    return { name, bytes:b.length, gzip:gzipSync(b,{level:9}).length, brotli:brotliCompressSync(b).length };
  });
  const sum = key => files.reduce((acc,x)=>acc+x[key],0);
  const JS = readdirSync(resolve(root,'assets')).filter(n=>n.endsWith('.js')).map(n=>({
    name:n, bytes:readFileSync(resolve(root,'assets',n)).length,
  })).sort((a,b)=>b.bytes-a.bytes);
  return {root,files, bytes:sum('bytes'),gzip:sum('gzip'),brotli:sum('brotli'),chunks:JS.length,
    maxJS:JS[0],oversizeJS:JS.filter(x=>x.bytes>500000)};
};
const [baseline,candidate]=paths.map(measure);
const delta=Object.fromEntries(['bytes','gzip','brotli'].map(k=>[k,candidate[k]-baseline[k]]));
console.log(JSON.stringify({baseline,candidate,delta,rawPass:delta.bytes<=0,
  chunkPass:candidate.oversizeJS.length===0},null,2));
if (delta.bytes>0 || candidate.oversizeJS.length) process.exitCode=1;
