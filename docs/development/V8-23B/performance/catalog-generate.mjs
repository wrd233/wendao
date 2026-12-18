import { readFileSync,writeFileSync,mkdirSync } from 'node:fs';
import { resolve,join } from 'node:path';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { deflateRawSync } from 'node:zlib';
import { createHash } from 'node:crypto';
const [modulesPath,masterDir,inflateSource,outDir]=process.argv.slice(2);
if(!outDir)throw Error('node generate.mjs <repo with node_modules> <editable four master files dir> <existing RFC1951 decoder TS> <output dir>');
const {build}=createRequire(join(resolve(modulesPath),'package.json'))('esbuild');
const tableNames={
 gearDepth:['REFORGE_AFFIXES','REFORGE_GRADES','NATAL_FORGE_TIERS','TECHNIQUE_MASTERY_RANKS','CORE_TECHNIQUE_SECRETS','GEAR_FOCUS_PATHS','TECHNIQUE_COMBOS'],
 gearSets:['LEGENDARY_EFFECTS','GEAR_SETS'],
 relicsAndTechniques:['THUNDERSTORM','CAVE_OVERLOAD','LIFE_LEECH','VOID_SWORD','TECHNIQUES','RELICS'],
 refining:['REFINING_TIERS','INSCRIPTIONS']
};
async function fromMaster() {
 const mods=Object.keys(tableNames);
 const b=await build({stdin:{contents:mods.map(name=>'export * as '+name+' from '+JSON.stringify(join(resolve(masterDir),name+'.ts'))+';').join('\n'),resolveDir:masterDir},write:false,bundle:true,platform:'node',format:'esm'});
 const e=await import('data:text/javascript;base64,'+Buffer.from(b.outputFiles[0].contents).toString('base64'));
 return mods.flatMap(ns=>tableNames[ns].map(key=>e[ns][key]));
}
const source=await fromMaster();
const shapes=[],shapeIds=new Map(),refs=new Map();let refCount=0,undCount=0;
function encode(x) {
 if(x===undefined){undCount++;return [-1,0];}
 if(typeof x==='number'&&(!Number.isFinite(x)||Object.is(x,-0)))throw Error('unexpected numeric literal');
 if(!x||typeof x!=='object'){
  if(typeof x==='function'||typeof x==='symbol'||typeof x==='bigint')throw Error('only authored simple data, no functions or code');
  return x;
 }
 if(refs.has(x)){refCount++;return [-1,refs.get(x)];}
 refs.set(x,refs.size+1);
 if(Array.isArray(x)){
  if(Object.getPrototypeOf(x)!==Array.prototype||Object.keys(x).length!==x.length)throw Error('not a dense authored array');
  return [0,...x.map(encode)];
 }
 if(Object.getPrototypeOf(x)!==Object.prototype||Object.getOwnPropertySymbols(x).length)throw Error('not a literal authored object');
 const ks=Object.keys(x),signature=JSON.stringify(ks);
 if(ks.includes('__proto__')||Object.getOwnPropertyNames(x).length!==ks.length)throw Error('unsupported authoring keys');
 let id=shapeIds.get(signature);
 if(id===undefined){id=shapes.push(ks);shapeIds.set(signature,id);}
 return [id,...ks.map(k=>encode(x[k]))];
}
const encoded=encode(source), raw=JSON.stringify([shapes,encoded]);
// Authoring only: native JS TextEncoder only writes UTF-8. Production needs *no* Python or new dependency.
const cp=spawnSync('python3',['-c',"import sys; s=sys.stdin.buffer.read().decode('utf8'); b=s.encode('gb18030'); assert b.decode('gb18030')==s; sys.stdout.buffer.write(b)"],{input:raw,maxBuffer:10_000_000});
if(cp.status!==0||cp.error)throw cp.error??Error(cp.stderr.toString());
const gb=cp.stdout;
if(new TextDecoder('gb18030',{fatal:true}).decode(gb)!==raw)throw Error('this catalogue contains a non-roundtripping WHATWG GB18030 code point');
// basE91 using an equivalent escape-free alphabet (hyphen replaces quote).
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!#$%&()*+,./:;<=>?@[]^_`{|}~-';
if(alphabet.length!==91||new Set(alphabet).size!==91)throw Error('bad alphabet');
const data=deflateRawSync(gb,{level:9});
let packed='',queue=0,bits=0;
for(const byte of data){
 queue|=byte<<bits;bits+=8;
 if(bits>13){
  let value=queue&8191;
  const width=value>88?13:14;
  if(width===14)value=queue&16383;
  queue>>>=width;bits-=width;
  packed+=alphabet[value%91]+alphabet[Math.floor(value/91)];
 }
}
if(bits){
 packed+=alphabet[queue%91];
 if(bits>7||queue>90)packed+=alphabet[Math.floor(queue/91)];
}
const whole=readFileSync(inflateSource,'utf8');
const markers=['const references:', '/** Rehydrate data only:'];
const marker=markers.map(m=>whole.indexOf(m)).filter(i=>i>=0).sort((a,b)=>a-b)[0];if(marker===undefined)throw Error('pass the audited decoder template');
const inflate=whole.slice(0,marker).replace("new TextDecoder('utf-8'","new TextDecoder('gb18030'")
 .replace("import { packed,decodedBytes }","import { packed, compressedBytes, decodedBytes }")
 .replace(" const source=atob(encoded),dest=new Uint8Array(expected),n=source.length;", `
 // This packet contains authored data only. The escape-free basE91 envelope is standard 13/14-bit groups.
 const n = compressedBytes, source = new Uint8Array(n), dest = new Uint8Array(expected);
 const digits = ${JSON.stringify(alphabet)};
 let pending=-1, buffer91=0, bits91=0, written=0;
 const invalid = () => { throw Error('catalogue-base91'); };
 const byte = (v: number) => { if (written >= n) invalid(); source[written++] = v; };
 for(const c of encoded){
   const d = digits.indexOf(c);
   if(d < 0) invalid();
   if(pending < 0) { pending = d; continue; }
   pending += d * 91;
   buffer91 |= pending << bits91;
   bits91 += (pending & 8191) > 88 ? 13 : 14;
   while(bits91 >= 8){byte(buffer91);buffer91 >>>= 8;bits91 -= 8}
   pending = -1;
 }
 if(pending >= 0) byte(buffer91 | (pending << bits91));
 if(written !== n) invalid();
 `).replace('source.charCodeAt(i++)','source[i++]');
if(!inflate.includes('catalogue-base91'))throw Error('expected the audited Base64 decoder template');
const unpack=`
/** Rehydrate data only: preserve ordered own keys, unique array/object identity, explicit undefined,
 * and references shared across catalogues. Encoded arrays always begin with a tag, so no collision
 * with artist-authored strings, leading numbers or empty arrays. No code or user input is decoded. */
type Packed = null | string | number | boolean | [number, ...Packed[]];
function readCatalogue(text: string) {
const [shapes, root] = JSON.parse(text) as [string[][], Packed];
const instances: object[] = [];
function restore(value: Packed): unknown {
  if (!Array.isArray(value)) return value;
  const tag = value[0];
  if (tag < 0) { const ref = value[1] as number; return ref ? instances[ref - 1] : undefined }
  const result: Record<string, unknown> | unknown[] = tag ? {} : [];
  instances.push(result);
  for (let i = 1; i < value.length; i++)
    (result as Record<string | number, unknown>)[tag ? shapes[tag - 1][i - 1] : i - 1] = restore(value[i]);
  return result;
}
return restore(root) as readonly unknown[];
}
export const catalogue = readCatalogue(inflate(packed, decodedBytes));
`;
mkdirSync(outDir,{recursive:true});
writeFileSync(join(outDir,'inflate.ts'),(inflate+unpack).replace(/[ \t]+$/gm,''));
writeFileSync(join(outDir,'packet.ts'),'// Generated only from editable equipment catalogue masters; data, never executable.\nexport const packed = '+JSON.stringify(packed)+';\nexport const compressedBytes = '+data.length+';\nexport const decodedBytes = '+gb.length+';\n');
async function runtime(dir){
 const b=await build({entryPoints:[join(resolve(dir),'inflate.ts')],platform:'browser',target:'es2020',format:'esm',bundle:true,write:false,minify:true});
 const js=b.outputFiles[0].contents, m=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
 return {catalogue:m.catalogue,bytes:js.length};
}
const live=await runtime(outDir);
const mapped=new Map(),back=new Set();
function same(a,b){
 if(typeof a!=='object'||!a||typeof b!=='object'||!b){if(!Object.is(a,b))throw Error('different primitive');return;}
 if(mapped.has(a)){if(mapped.get(a)!==b)throw Error('lost shared object');return;}
 if(back.has(b))throw Error('collapsed separate objects');mapped.set(a,b);back.add(b);
 if(Object.getPrototypeOf(a)!==Object.getPrototypeOf(b)||JSON.stringify(Reflect.ownKeys(a))!==JSON.stringify(Reflect.ownKeys(b)))throw Error('different own keys/order/prototype');
 for(const k of Reflect.ownKeys(a)){
  const da=Object.getOwnPropertyDescriptor(a,k),db=Object.getOwnPropertyDescriptor(b,k);
  if(da.enumerable!==db.enumerable||da.writable!==db.writable||da.configurable!==db.configurable||da.get!==db.get||da.set!==db.set)throw Error('different descriptor');
  if(k!=='length'||!Array.isArray(a))same(a[k],b[k]);
 }
}
same(source,live.catalogue);
// Node builds may emit different valid DEFLATE streams. Check the shipped values too.
if (process.argv.includes('--verify-existing')) {
  mapped.clear();
  back.clear();
  same(source,(await runtime(masterDir)).catalogue);
}
const result={tables:source.length,rows:refs.size,orderedShapes:shapes.length,sharedReferences:refCount,explicitUndefined:undCount,rawUtf8:Buffer.byteLength(raw),gb18030:gb.length,deflateBytes:data.length,base91Chars:packed.length,miniRuntimeAndPacket:live.bytes,masterValueFingerprint:createHash('sha256').update(raw).digest('hex'),passed:true};
console.log(JSON.stringify(result,null,2));writeFileSync(join(outDir,'roundtrip.json'),JSON.stringify(result,null,2)+'\n');
