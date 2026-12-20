// Browser Resource Timing vs actually negotiated Content-Length, linked to the product byte manifest.
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
export function verifyTransport27(root,phase){
 const read=p=>JSON.parse(fs.readFileSync(p)),eq=assert.deepStrictEqual,dir=path.join(root,phase+'-transport'),manifest=new Map(read(path.join(root,phase,'dist-manifest.json'))),out=[];
 let sameRaw,paths;
 for(const encoding of ['gzip','br'])for(const d of ['desktop','phone']){
  const r=read(path.join(dir,d+'-'+encoding+'.json'));eq([r.d,r.encoding,r.viewport.width,r.viewport.height,r.errors],[d,encoding,...(d==='phone'?[390,844]:[1280,800]),[]]);const rows=r.rows,expected=read(path.join(root,phase+'-cold',d+'.json')).readings[0].observed.slice().sort();eq(rows.map(p=>p[0]).sort(),expected);
  assert.equal(new Set(r.served.map(s=>s.p)).size,rows.length);let body=0,raw=0;
  for(const [n,enc,dec] of rows){const t=r.served.find(q=>q.p===n);assert(t&&t.offer.split(',').map(x=>x.trim()).includes(encoding));eq([t.code,t.raw,t.encoded,t.rawSHA],[encoding,dec,enc,manifest.get(n==='/'?'index.html':n.slice(1))]);assert(/^[0-9a-f]{64}$/.test(t.entitySHA)&&Number.isSafeInteger(enc)&&enc>0);body+=enc;raw+=dec;}
  eq([r.rawBytes,r.entityBytes],[raw,body]);if(sameRaw===undefined){sameRaw=raw;paths=expected;}else eq([raw,expected],[sameRaw,paths]);out.push({d,encoding,requests:rows.length,raw,entity:body});
 }
 for(const e of ['gzip','br']){const [a,b]=out.filter(c=>c.encoding===e);eq(a.entity,b.entity);}
 return out;
}
