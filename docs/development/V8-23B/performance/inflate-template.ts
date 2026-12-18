import { packed,decodedBytes } from './packet.ts';
// Fixed RFC 1951 packet types for this trusted, generated catalogue. No code is in the data packet.
function inflate(encoded:string,expected:number){
 const source=atob(encoded),dest=new Uint8Array(expected),n=source.length;
 let i=0,bits=0,buffer=0,at=0;
 function read(len:number){
  while(bits<len){if(i>=n)throw Error('catalogue-truncated');buffer|=source.charCodeAt(i++)<<bits;bits+=8}
  const w=buffer&((1<<len)-1);buffer>>>=len;bits-=len;return w
 }
 function codes(lengths:number[]){
  const cnt=Array<number>(16).fill(0),next=cnt.slice(),tables=cnt.map(()=>new Map<number,number>());let c=0;
  for(const l of lengths)if(l)cnt[l]++;
  for(let l=1;l<16;l++)next[l]=c=(c+cnt[l-1])<<1;
  lengths.forEach((l,symbol)=>{if(l)tables[l].set(next[l]++,symbol)});
  return ()=>{
   let code=0;
   for(let l=1;l<16;l++){
    code=(code<<1)|read(1);
    const s=tables[l].get(code);if(s!==undefined)return s;
   }
   throw Error('catalogue-code')
  }
 }
 const lengthBase=[3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258];
 const order=[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15];
 let final:number;
 do{
  final=read(1);const type=read(2);let lit:()=>number,dist:()=>number;
  if(type===0){
   read(bits%8);const len=read(16);if((read(16)^len)!==65535||at+len>expected)throw Error('catalogue-length');
   for(let j=0;j<len;j++)dest[at++]=read(8);continue;
  }
  if(type===1){
   lit=codes(Array.from({length:288},(_,j)=>j<144?8:j<256?9:j<280?7:8));dist=codes(Array(32).fill(5));
  }else if(type===2){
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
   lit=codes(vals.slice(0,hl));dist=codes(vals.slice(hl));
  }else throw Error('catalogue-frame');
  for(;;){
   const s=lit();if(s===256)break;
   if(at>=expected||s>285)throw Error('catalogue-symbol');
   if(s<256){dest[at++]=s;continue;}
   const l=s-257,count=lengthBase[l]+read(l<8||l===28?0:(l>>2)-1);
   const id=dist(),more=id<4?0:(id>>1)-1;
   const d=id<4?id+1:((2+(id&1))<<more)+1+read(more);
   if(d>at||id>29||at+count>expected)throw Error('catalogue-distance');
   for(let j=0;j<count;j++,at++)dest[at]=dest[at-d];
  }
 }while(!final);
 if(at!==expected)throw Error('catalogue-size');
 return new TextDecoder('utf-8',{fatal:true}).decode(dest)
}
const references:object[]=[];
const unpack=(v:unknown):unknown=>{
 if(!v||typeof v!=='object')return v;
 if(Object.hasOwn(v,'$')){const id=(v as {$:number}).$;return id?references[id-1]:undefined}
 references.push(v);
 for(const k of Object.keys(v)){const r=v as Record<string,unknown>;r[k]=unpack(r[k]);}
 return v
};
export const catalogue=unpack(JSON.parse(inflate(packed,decodedBytes))) as readonly unknown[];
