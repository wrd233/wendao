import { packed, compressedBytes, decodedBytes } from './packet.ts';
// Fixed RFC 1951 packet types for this trusted, generated catalogue. No code is in the data packet.
function inflate(encoded:string,expected:number){

 // This packet contains authored data only. The escape-free basE91 envelope is standard 13/14-bit groups.
 const n = compressedBytes, source = new Uint8Array(n), dest = new Uint8Array(expected);
 const digits = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!#$%&()*+,./:;<=>?@[]^_`{|}~-";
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

 let i=0,bits=0,buffer=0,at=0;
 function read(len:number){
  while(bits<len){if(i>=n)throw Error('catalogue-truncated');buffer|=source[i++]<<bits;bits+=8}
  const w=buffer&((1<<len)-1);buffer>>>=len;bits-=len;return w
 }
 // The build packet uses a dynamic canonical tree. Sorting by length then native
 // symbol order gives the canonical order without building a map per bit length.
 function codes(lengths:number[]){
  const counts=Array<number>(16).fill(0)
  const order=lengths.map((l,i)=>{counts[l]++;return i}).filter(i=>lengths[i]).sort((a,b)=>lengths[a]-lengths[b]||a-b)
  return ()=>{
   let code=0,first=0,offset=0
   for(let l=1;l<16;l++){
    code=(code<<1)|read(1)
    const n=counts[l],delta=code-first
    if(delta>=0&&delta<n)return order[offset+delta]
    offset+=n;first=(first+n)<<1
   }
   throw Error('catalogue-code')
  }
 }
 const order=[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15];
 let final:number;
 do{
  final=read(1)
  if(read(2)!==2)throw Error('catalogue-frame');
   const hl=read(5)+257,hd=read(5)+1,hc=read(4)+4;
   const lens=Array<number>(19).fill(0);for(let j=0;j<hc;j++)lens[order[j]]=read(3);
   const sym=codes(lens),vals:number[]=[];
   while(vals.length<hl+hd){
    const k=sym();
    if(k<16)vals.push(k);
    else {
     const char=k===16?vals.at(-1):0, amount=k===16?read(2)+3:k===17?read(3)+3:read(7)+11;
     if(char===undefined||vals.length+amount>hl+hd)throw Error('catalogue-repeat');
     for(let j=0;j<amount;j++)vals.push(char);
    }
   }
   const lit=codes(vals.slice(0,hl)),dist=codes(vals.slice(hl));
  for(;;){
   const s=lit();if(s===256)break;
   if(at>=expected||s>285)throw Error('catalogue-symbol');
   if(s<256){dest[at++]=s;continue;}
   const l=s-257,moreLength=l<8||l===28?0:(l>>2)-1;
   const count=(l===28?258:l<8?l+3:((4+(l&3))<<moreLength)+3)+read(moreLength);
   const id=dist(),more=id<4?0:(id>>1)-1;
   const d=id<4?id+1:((2+(id&1))<<more)+1+read(more);
   if(d>at||id>29||at+count>expected)throw Error('catalogue-distance');
   for(let j=0;j<count;j++,at++)dest[at]=dest[at-d];
  }
 }while(!final);
 if(at!==expected)throw Error('catalogue-size');
 return new TextDecoder('gb18030',{fatal:true}).decode(dest)
}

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
