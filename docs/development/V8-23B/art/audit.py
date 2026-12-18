"""Audit the real lazy resolver, raw SVGs, and shared catalogue with Chromium. No product imports or writeback.
python3 docs/development/V8-23B/art/audit.py ABS_CHECKOUT ABS_OUTPUT baseline|candidate
Dependencies: Python Playwright + externally installed Chromium, Node 24 and the checkout's npm ci. Outputs never inside the repository."""
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
import tempfile,sys,json,os,threading,subprocess,hashlib
DOC=Path(__file__).resolve().parent;ROOT=Path(sys.argv[1]).resolve();OUT=Path(sys.argv[2]).resolve();KIND=sys.argv[3]
assert ROOT!='/' and (ROOT/'package.json').is_file() and not OUT.is_relative_to(ROOT) and KIND in ('baseline','candidate')
OUT.mkdir(exist_ok=True,parents=True)
def put(f,obj): (OUT/f).write_text(json.dumps(obj,ensure_ascii=False,separators=(',',':'))+'\n')
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
 def end_headers(self):self.send_header('Cache-Control','no-store');super().end_headers()
SAMPLE=r"""async()=>{
 const a=window.optics, list=a.listItemCatalog(), paths=Object.entries({...a.raw,...a.newRaw})
 const index=[],raw=[],cache=new Map()
 async function picture(url){if(!cache.has(url)){const img=new Image();img.src=url;const value=img.decode().then(()=>img);cache.set(url,value)}return cache.get(url)}
 const c=document.createElement('canvas'),ctx=c.getContext('2d',{willReadFrequently:true}),sizes=[16,24,32,48,96]
 function measure(img,n){
   c.width=c.height=n;ctx.clearRect(0,0,n,n);ctx.drawImage(img,0,0,n,n)
   const d=ctx.getImageData(0,0,n,n).data;let ink=0,edge=0,dark=0,low=0,mono=0,xmin=n,ymin=n,xmax=-1,ymax=-1,mask=''
   for(let y=0;y<n;y++) for(let x=0;x<n;x++){
     const i=(y*n+x)*4,alpha=d[i+3]/255
     if(alpha>=.25){const lum=(.2126*d[i]+.7152*d[i+1]+.0722*d[i+2])*alpha+28*(1-alpha);ink++;edge+=(x===0||y===0||x===n-1||y===n-1)?1:0
       dark+=lum>=67;low+=28+(lum-28)*.53>=49;mono+=lum>=67;xmin=Math.min(xmin,x);ymin=Math.min(ymin,y);xmax=Math.max(xmax,x);ymax=Math.max(ymax,y)}
     if(n===16)mask+=alpha>=.353?'1':'0'
   }
   if(!ink||!dark||!low||!mono)throw Error('no legible nonbackground pixels')
   return {ink,edge,dark,low,mono,box:[xmin,ymin,xmax,ymax],...(n===16?{mask}:null)}
 }
 for(const p of paths){
   const url=await p[1](), img=await picture(url);raw.push({path:p[0],url,metrics:sizes.map(n=>measure(img,n))})
 }
 for(const r of list){const ref={kind:r.kind,id:r.id},row={kind:r.kind,id:r.id,name:r.name,slot:r.slot,a:[]}
   for(const n of sizes){const p=a.getLifetimeItemPlate?a.getLifetimeItemPlate(ref,n):a.getNatalPlate(ref,n)
     const url=await(a.getLifetimeItemPlate?a.loadLifetimePlate(p):a.loadNatalPlate(p));if(!url)throw Error(r.id);await picture(url)
     row.a.push([n,p.glyph??p.plate,p.layer,url,p.sheet??p.basis,p.family])}
   index.push(row)
 }
 const pairs=[['relic','relic_jiuxiao_armor','relic_mingwang_armor'],['relic','relic_jiuxiao_armor','relic_qingming_robe'],['relic','relic_danhuo_robe','relic_star_palace'],['relic','relic_shennian_mask','relic_wooden_sword'],['seed','nether_lotus','corrosive_vine'],['seed','nether_lotus','pearl_fern'],['herb','heaven_orchid','thunder_fungus'],['pill','qi_gathering_pill','star_breakthrough_pill']]
 const score=[]
 for(const [kind,first,last] of pairs){
  const rows=[first,last].map(id=>index.find(x=>x.kind===kind&&x.id===id))
  const [m,v]=await Promise.all(rows.map(async r=>measure(await picture(r.a[0][3]),16).mask));let un=0,it=0;for(let i=0;i<256;i++){un+=(m[i]==='1'||v[i]==='1');it+=(m[i]==='1'&&v[i]==='1')}
  score.push({kind,first,last,iou:+(it/un).toFixed(5)})
 }
 const explicit=[];for(const n of sizes){
  for(const id of ['bamboo-plain','bamboo-scars','bamboo-return','bamboo-deep','mirror-plain','mirror-return']){const p=a.getStudyPlate(id,n);const url=await a.loadNatalPlate(p);await picture(url);explicit.push(['study:'+id,n,p.plate,url]);}
  for(const id of ['star-core','spirit-fire','scroll','curio']){const p=a.getNatalPlateByArtKey('category:'+id,n);const url=await a.loadNatalPlate(p);await picture(url);explicit.push(['category:'+id,n,p.plate,url]);}
  if(a.getOriginalPlate)for(const trait of ['ordinary','stout','swift','storm-knot','twin']){const p=a.getOriginalPlate({id:'optics:'+trait,form:'relic_wooden_sword',species:'relic_wooden_sword',phase:'body',innate:trait},n);const url=await a.loadLifetimePlate(p);await picture(url);explicit.push(['body:wood/'+trait,n,p.glyph,url]);}
  if(a.loadMatureBambooStudy){const url=await a.loadMatureBambooStudy(n);await picture(url);explicit.push(['study:bamboo-spring',n,'study--bamboo-spring',url])}
 }
 const missing=raw.filter(x=>x.metrics.some(m=>m.edge));return {index,raw,score,explicit,edge:missing.map(x=>x.path),uniqueDecoded:cache.size}
}"""
byfiles=[]
for dirname in ['v8-22b-natal','v8-23b-relics']:
 for p in sorted((ROOT/'src/assets'/dirname).glob('*/*.svg')):
  b=p.read_text()
  assert '<svg' in b and not any(x in b.lower() for x in ['<script','<image','xlink:','javascript:','url(http'])
  byfiles.append(dict(path=str(p.relative_to(ROOT)),sha256=digest(p),bytes=p.stat().st_size))
put('source-art.json',byfiles)
with tempfile.TemporaryDirectory(prefix='v823b-art-') as td:
 build=subprocess.check_output(['node',str(DOC/'build-consumer.mjs'),str(ROOT),td,KIND],cwd=ROOT,text=True)
 srv=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=td));assert not 4100<=srv.server_port<=4108
 origin=f'http://127.0.0.1:{srv.server_port}';thread=threading.Thread(target=srv.serve_forever,daemon=True);thread.start()
 run={'mode':KIND,'note':'isolated optical QA; geometry is not a human recognition experiment','build':json.loads(build),'profiles':[],'rootHead':subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip()}
 try:
  with sync_playwright() as p:
   br=p.chromium.launch(executable_path=os.getenv('CHROME','/usr/bin/chromium'),args=['--disable-dev-shm-usage']);run['chromium']=br.version
   for width,height,touch in [(1280,800,False),(390,844,True)]:
    slug='phone' if touch else 'desktop';ctx=br.new_context(viewport={'width':width,'height':height},is_mobile=touch,has_touch=touch,device_scale_factor=2 if touch else 1)
    page=ctx.new_page();page.set_default_timeout(30000);errs=[];req=[];bad=[];failed=[];steps=[]
    page.on('pageerror',lambda x:errs.append(str(x)));page.on('console',lambda x:errs.append(x.text) if x.type=='error' else None);page.on('request',lambda x:req.append(x.url));page.on('requestfailed',lambda x:failed.append([x.url,x.failure]));page.on('response',lambda x:bad.append([x.url,x.status]) if x.status>=400 else None)
    page.add_init_script("window.realClicks=[];document.addEventListener('click',e=>window.realClicks.push([e.isTrusted,e.target.textContent?.slice(0,24),performance.now()]),true)")
    page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(origin+'/') else r.abort());page.goto(origin)
    def click(s):
     b=page.locator(s)
     if touch:b.tap()
     else:b.click()
    def countImages():return len([u for u in req if urlsplit(u).path.endswith('.svg')])
    initial=countImages();click('#begin');page.wait_for_selector('body[data-ready=yes]');meta=countImages()
    page.evaluate('()=>{const a=optics;if(a.getLifetimeItemPlate)a.getLifetimeItemPlate({kind:"relic",id:"relic_shennian_mask"},16);else a.getNatalPlate({kind:"relic",id:"relic_shennian_mask"},16)}')
    metadataLookup=countImages()
    page.evaluate('async()=>{const a=optics,r={kind:"relic",id:"relic_shennian_mask"};if(a.getLifetimeItemPlate)await a.loadLifetimePlate(a.getLifetimeItemPlate(r,16));else await a.loadNatalPlate(a.getNatalPlate(r,16))}')
    resolution=countImages()
    assert initial==meta==metadataLookup==resolution==0
    for group in ['gear','material','innate']:
     old=page.locator('body').get_attribute('data-render') or '0';click('[data-group="'+group+'"]');page.wait_for_function('(x)=>Number(document.body.dataset.render)>Number(x)',arg=old)
     for mode in ['dark','low','mono']:
      old=page.locator('body').get_attribute('data-render') or '0';click('[data-mode="'+mode+'"]');page.wait_for_function('(x)=>Number(document.body.dataset.render)>Number(x)',arg=old)
      fn=f'{slug}-{group}-{mode}.jpg';page.screenshot(path=str(OUT/fn),type='jpeg',quality=82)
      dimensions=page.locator('.samples').first.locator('img').evaluate_all('(xs)=>xs.map(i=>[i.width,i.height,i.getBoundingClientRect().width,i.getBoundingClientRect().height])')
      steps.append(dict(group=group,mode=mode,screenshot=fn,actualVisualSize=dimensions))
    result=page.evaluate(SAMPLE)
    put(slug+'-explicit.json',result['explicit']);put(slug+'-geometry.json',result['raw']);put(slug+'-catalog.json',result['index'])
    assert len(result['index'])==569 and len(result['raw'])==len(byfiles)
    assert len([f for f in byfiles if 'v8-22b-natal/' in f['path']])==460
    assert not errs and not failed and not bad
    run['profiles'].append(dict(name=slug,viewport=[width,height],dpr=2 if touch else 1,sourceChecks=len(byfiles),decoded=result['uniqueDecoded'],rawRasters=5*len(byfiles),threeDisplayChecks=5*3*len(byfiles),mappedResolutions=569*5,edge=result['edge'],pairScores=result['score'],steps=steps,noPreload=[initial,meta,metadataLookup,resolution],errors=errs,failed=failed,bad=bad,external=[u for u in req if not u.startswith(origin+'/')],clicks=page.evaluate('window.realClicks')))
    ctx.close()
   br.close()
 finally:srv.shutdown();srv.server_close()
put('browser.json',run);print(json.dumps({k:run[k] for k in ['chromium','mode']})+' '+str([(p['name'],p['rawRasters'],p['edge'],p['pairScores']) for p in run['profiles']]))
