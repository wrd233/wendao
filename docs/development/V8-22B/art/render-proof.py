"""Headless Chromium/real SVG decoder plus isolated consumer. No game frontend, storage or network services.
python3 docs/development/V8-22B/art/render-proof.py <outside-output> [r1|r2]
Uses Python Playwright, Chromium, Pillow, NumPy; no npm dependencies are added.
"""
import sys,os,tempfile,subprocess,json,threading,shutil,hashlib,contextlib
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from functools import partial
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
from PIL import Image
ROOT=Path(__file__).resolve().parents[4]; OUT=Path(sys.argv[1]).resolve(); ROUND=sys.argv[2] if len(sys.argv)>2 else 'r2'
assert not OUT.is_relative_to(ROOT)
OUT.mkdir(exist_ok=True,parents=True)
def write(name,obj):(OUT/name).write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n')
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
 def end_headers(self): self.send_header('Cache-Control','no-store');super().end_headers()
JS=r"""async()=>{
 const A=window.art, cache=new Map();
 async function im(url){if(!url)return null;if(cache.has(url))return cache.get(url);const img=new Image();img.src=url;await img.decode();cache.set(url,img);return img;}
 const rows=A.listItemCatalog(), meta=[], names={}, map={};
 const legacy=[...new Set(rows.flatMap(x=>x.artKey?[x.artKey]:[]))].sort();
 for(const k of legacy)names['old|'+k]=k;
 for(const x of rows){
  const id=x.kind+':'+x.id,small=A.getNatalPlate(x,16),normal=A.getNatalPlate(x,96);
  if(!small?.plate||!normal?.plate)throw Error('unresolved: '+id);
  names[id]=x.name??x.id; meta.push({id,name:x.name,small,normal});
 }
 for(const k of A.STUDY_PLATES)names['study:'+k]=k;
 for(const id of ['star-core','spirit-fire','curio','scroll','technique','herb','seed','pill','blueprint','codex'])names['category:'+id]=id;
 async function fetchOne(id,size){
  let url,decision;
  const split=id.indexOf(':'),kind=id.slice(0,split),value=id.slice(split+1);
  if(id.startsWith('old|')){const p=await A.loadItemArt(id.slice(4),size);url=p?.url;decision='legacy';}
  else{const p=kind==='study'?A.getStudyPlate(value,size):kind==='category'?A.getNatalPlateByArtKey(id,size):A.getNatalPlate({kind,id:value},size);url=await A.loadNatalPlate(p);decision=p?.basis;}
  if(!url)throw Error(id);return {im:await im(url),url,decision};
 }
 window.named=names;window.fetchOne=fetchOne;window.meta=meta;
 window.metrics=async(ids)=>{
  const result=[];let next=0;
  async function worker(){while(next<ids.length){
   const id=ids[next++];const sampled={};
   for(const n of [16,24,32,48,96,192]){
    const {im:image,url,decision}=await fetchOne(id,n);const c=document.createElement('canvas');c.width=c.height=n;
    const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0,n,n);
    const p=ctx.getImageData(0,0,n,n).data;let ink=0,off=0,top=n,left=n,right=-1,bottom=-1,light=0;let mask='';
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=(y*n+x)*4,a=p[i+3]; if(a>=64){ink++;top=Math.min(y,top);left=Math.min(x,left);right=Math.max(x,right);bottom=Math.max(y,bottom);if(x===0||y===0||x===n-1||y===n-1)off++;if((p[i]*.2126+p[i+1]*.7152+p[i+2]*.0722)*(.8*a/255)>55)light++;}if(n===16)mask+=a>=90?'1':'0';}
    if(!ink||!light)throw Error('empty '+id+'/'+n);
    sampled[n]={ink,edge:off,box:[left,top,right,bottom],lowLightInk:light,mask:mask||undefined,provider:decision,asset:url.replace(location.origin,'')};
   }
   result.push({id,sizes:sampled});
  }}
  await Promise.all(Array.from({length:6},worker));return result.sort((a,b)=>a.id.localeCompare(b.id));
 };
 window.board=async({title,ids,style='mix',labels=true,width=1000})=>{
  // CSS pixel samples. On touch the browser is also captured with DPR=2, not just downscaled desktop images.
  const pad=12, header=49,mobile=width<500,cols=style==='sizes'?(mobile?2:4):style==='detail'?(mobile?2:5):(mobile?4:10);
  const w=Math.floor((width-2*pad)/cols), h=style==='sizes'?92:style==='detail'?139:64;
  const H=header+Math.ceil(ids.length/cols)*h+12,c=document.createElement('canvas');
  c.width=width;c.height=H;
  const x=c.getContext('2d');x.fillStyle='#101b20';x.fillRect(0,0,width,H);x.fillStyle='#e5d5aa';x.font='15px sans-serif';x.fillText(title,12,20,width-24);
  x.fillStyle='#9daaa7';x.font='11px sans-serif';x.fillText(style==='sizes'?'16 / 24 / 32 / 48 CSS pixels · dark field':style==='detail'?'96px   ·   individual optical plates':'original · monochrome · low light',12,38);
  for(let j=0;j<ids.length;j++){
   const id=ids[j],a=pad+(j%cols)*w,b=header+Math.floor(j/cols)*h;
   x.fillStyle=(j%2?'#111e23':'#152327');x.fillRect(a,b,w-2,h-2);
   if(style==='sizes'){
    let at=a+4;for(const n of [16,24,32,48]){const p=await fetchOne(id,n);x.drawImage(p.im,at,b+6+(48-n)/2,n,n);at+=n+3;}
   } else if(style==='detail') {
    const p=await fetchOne(id,96);x.drawImage(p.im,a+(w-96)/2,b+4,96,96);
   } else {
    const mono='gray'+'scale(1)';let at=a+2;for(const [size,filter] of [[24,'none'],[24,mono],[16,mono+' brightness(.62)']]){
      const p=await fetchOne(id,size);x.filter=filter;x.drawImage(p.im,at,b+4+(28-size)/2,size,size);x.filter='none';at+=size+2;
    }
   }
   if(labels){x.fillStyle='#e7ddc7';x.font='10px sans-serif';const label=(names[id]||id).replace(/^relic:relic_/,''); x.fillText(label,a+3,b+h-17,w-7);
    x.fillStyle='#a7b8b3';x.font='9px monospace';x.fillText(id.replace(/^old\|/,'').replace(/^relic:relic_/,''),a+3,b+h-6,w-7);}
  }
  document.querySelector('button').style.display='none';document.querySelector('main').replaceChildren(c);return {width,height:H};
 };
 return {n:meta.length,legacy};
}"""
def run():
 with tempfile.TemporaryDirectory(prefix='v822b-art-consumer-') as td:
  build=subprocess.check_output(['node',str(Path(__file__).with_name('build-proof.mjs')),td],cwd=ROOT,text=True)
  server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=td));assert not 4100<=server.server_port<=4108
  thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start();origin=f'http://127.0.0.1:{server.server_port}'
  report={'round':ROUND,'build':json.loads(build.strip().splitlines()[-1]),'type':'isolated production art consumer; no product frontend wired, no human recognition trial','profiles':[]}
  try:
   with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROME','/usr/bin/chromium'),args=['--disable-dev-shm-usage']);report['chromium']=browser.version
    for width,height,touch in [(1280,800,False),(390,844,True)]:
     slug='phone' if touch else 'desk';ct=browser.new_context(viewport={'width':width,'height':height},is_mobile=touch,has_touch=touch,device_scale_factor=2 if touch else 1)
     page=ct.new_page();errs=[];requests=[]
     page.on('pageerror',lambda x:errs.append(str(x)));page.on('request',lambda q:requests.append(q.url));page.on('console',lambda msg:errs.append(msg.text) if msg.type=='error' else None)
     page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(origin+'/') else r.abort());page.goto(origin)
     before=[u for u in requests if urlparse(u).path.endswith('.svg')];assert not before
     if touch:page.locator('button').tap()
     else:page.locator('button').click()
     page.wait_for_selector('[data-ready=yes]');info=page.evaluate(JS);assert info['n']==569
     assert not [u for u in requests if urlparse(u).path.endswith('.svg')]
     page.evaluate("async()=>{const p=art.getNatalPlate({kind:'relic',id:'relic_silk_sword'},16);await art.loadNatalPlate(p)}")
     assert not [u for u in requests if urlparse(u).path.endswith('.svg')]
     page.evaluate("async()=>{await fetchOne('relic:relic_silk_sword',16)}")
     assert len([u for u in requests if urlparse(u).path.endswith('.svg')])==1
     meta=page.evaluate('window.meta')
     if not touch:write('item-plate-index.json',meta)
     cats=['category:'+s for s in ['blueprint','codex','herb','pill','seed','technique','curio','scroll','star-core','spirit-fire']]
     studies=['study:'+s for s in ['bamboo-plain','bamboo-scars','bamboo-return','bamboo-deep','mirror-plain','mirror-return']]
     olds=['old|'+s for s in info['legacy']]
     direct=[m['id'] for m in meta if m['small']['family'] in ('individual','compact','category')]
     # Resolve/decode every id, including trade aliases. Distinct images tested at six sizes.
     coverage=page.evaluate("""async()=>{for (const m of meta){const p=await fetchOne(m.id,16);if(!p.im.complete)throw Error(m.id)}return meta.length}""")
     uniq=[];seen=set()
     for m in meta:
      a=(m['small']['layer'],m['small']['plate'])
      if a not in seen:seen.add(a);uniq.append(m['id'])
     measures=page.evaluate('ids=>metrics(ids)',list(dict.fromkeys(olds+uniq+cats+studies)));write(slug+'-geometry.json',measures)
     grouping=lambda kind:[m['id'] for m in meta if m['id'].startswith(kind+':')]
     botanical=[]
     for herb in grouping('herb'):
      twin=herb.replace('herb:','seed:');botanical.extend([herb]+([twin] if twin in grouping('seed') else []))
     fixes=['relic:'+s for s in ['relic_silk_sword','relic_thunder_box','relic_qingming_case','relic_tianji_sword','relic_jiuxiao_spear','relic_wooden_sword','relic_iron_cleaver']]
     contrast=[x for k in fixes for x in ('old|'+k,k)]
     import random
     mixed=grouping('herb')+grouping('seed')+grouping('resource')+grouping('spirit-fire')+grouping('star-core')+grouping('curio');random.Random(822).shuffle(mixed)
     boards=[('swords-before-after',contrast,'sizes',True),('studies',studies,'detail',True),('relics',grouping('relic'),'mix',True),('resources',grouping('resource'),'sizes',True),('botanical',botanical,'mix',True),('cores-and-fire',grouping('star-core')+grouping('spirit-fire'),'mix',True),('pills',grouping('pill'),'mix',True),('curios',grouping('curio'),'mix',True),('category',cats,'mix',True),('unlettered',mixed,'mix',False)]
     for key,ids,sty,labels in boards:
      geom=page.evaluate('v=>board(v)',{'title':key+' / '+ROUND+' / '+slug,'width':width,'ids':ids,'style':sty,'labels':labels})
      page.locator('canvas').screenshot(path=OUT/(slug+'-'+key+'.png'),scale='css')
     report['profiles'].append({'width':width,'height':height,'touch':touch,'dpr':2 if touch else 1,'decodedItemIds':coverage,'geometrySamples':len(measures)*6,'files':len(set(u for u in requests if urlparse(u).path.endswith('.svg'))),'afterMetadata':0,'afterUrl':0,'afterDecode':1,'errors':errs,'offOriginRequests':[q for q in requests if not q.startswith(origin+'/')]})
     ct.close()
    browser.close()
  finally:server.shutdown();server.server_close();thread.join(2)
  write('browser-report.json',report); print(json.dumps(report,ensure_ascii=False))
if __name__=='__main__':run()
