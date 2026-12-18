"""Compare the real built game on the cold start before adopting the optional art entry.
python3 docs/development/V8-22B/art/cold-probe.py /path/to/untouched/baseline/dist /external/record.json
Rebuilds candidate in an isolated temporary dir. Never starts Vite dev mode or edits the game.
"""
from pathlib import Path
import sys,tempfile,hashlib,subprocess,os,threading,json,gzip
from functools import partial
from urllib.parse import urlparse,unquote
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[4];base=Path(sys.argv[1]).resolve();output=Path(sys.argv[2]).resolve()
assert not output.is_relative_to(root) and (base/'index.html').is_file()
sha=lambda x:hashlib.sha256(x).hexdigest()
class Handler(SimpleHTTPRequestHandler):
 def copyfile(self,src,out):
  try:super().copyfile(src,out)
  except (BrokenPipeError,ConnectionResetError):pass
 def log_message(self,*a):pass
 def end_headers(self):self.send_header('Cache-Control','no-store');super().end_headers()
def files(r):return {str(q.relative_to(r)):sha(q.read_bytes()) for q in r.rglob('*') if q.is_file()}
with tempfile.TemporaryDirectory(prefix='wendao-v822b-cold-proof-') as tmp:
 candidate=Path(tmp)/'game'
 cmd=[str(root/'node_modules/.bin/vite'),'build','--outDir',str(candidate),'--emptyOutDir']
 build=subprocess.run(cmd,cwd=root,capture_output=True,text=True,check=True);log=build.stdout+build.stderr
 a,b=files(base),files(candidate)
 rec={'scope':'Temporary actual production game build vs untouched fixed base; real network identity transfer, codecs are offline estimates. No user storage, external sites or product UI changes.','base':str(subprocess.check_output(['git','rev-parse','HEAD'],cwd=base.parent,text=True)).strip(),'sameDist':a==b,'baselineDistFiles':len(a),'candidateDistFiles':len(b),'largeChunkWarning':'larger than 500' in log,'indexSha':{'baseline':a['index.html'],'candidate':b['index.html']},'profiles':[]}
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.getenv('CHROME','/usr/bin/chromium'),args=['--disable-dev-shm-usage']);rec['chromium']=browser.version
  for which,r in [('base',base),('candidate',candidate)]:
   server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(r)));assert server.server_port not in range(4100,4109);origin='http://127.0.0.1:'+str(server.server_port)
   th=threading.Thread(target=server.serve_forever,daemon=True);th.start()
   try:
    for w,h in [(1280,800),(390,844)]:
     mobile=w==390;ctx=browser.new_context(viewport={'width':w,'height':h},is_mobile=mobile,has_touch=mobile,service_workers='block');page=ctx.new_page();issues=[];page.on('pageerror',lambda e:issues.append(str(e)))
     page.add_init_script("""{const R=Date,t=Date.parse('2026-06-01T09:30:00Z'),start=performance.now();class D extends R{constructor(...a){super(...(a.length?a:[t+performance.now()-start]))}static now(){return Math.round(t+performance.now()-start)}}window.Date=D}""")
     page.add_init_script("let v=822;Math.random=()=>{v=(Math.imul(1664525,v)+1013904223)>>>0;return v/4294967296}")
     page.route('**/*',lambda rt:rt.continue_() if rt.request.url.startswith(origin+'/') else rt.abort());page.goto(origin,wait_until='networkidle')
     rr=page.evaluate("()=>[...performance.getEntriesByType('navigation'),...performance.getEntriesByType('resource')].filter(x=>x.name.startsWith(location.origin)).map(x=>({path:new URL(x.name).pathname.slice(1)||'index.html',size:x.encodedBodySize,transfer:x.transferSize,type:x.initiatorType})).sort((a,b)=>a.path.localeCompare(b.path))")
     names=[i['path'] for i in rr if (r/i['path']).is_file()]
     static=[n for n in names if n=='index.html' or n.endswith(('.js','.css'))]
     assert 'index.html' in static and any(n.endswith('.css') for n in static) and len(static)>=5, ('Incomplete timeline',rr)
     staticRaw=sum((r/n).stat().st_size for n in static);staticGzip=sum(len(gzip.compress((r/n).read_bytes(),mtime=0)) for n in static)
     staticBr=int(subprocess.check_output(['node','-e',"let fs=require('node:fs'),z=require('node:zlib');let a=JSON.parse(fs.readFileSync(0,'utf8'));console.log(a.reduce((t,p)=>t+z.brotliCompressSync(fs.readFileSync(p)).length,0))"],input=json.dumps(static),cwd=r,text=True))
     raw=sum((r/n).stat().st_size for n in names);gz=sum(len(gzip.compress((r/n).read_bytes(),mtime=0)) for n in names)
     br=int(subprocess.check_output(['node','-e',"let fs=require('node:fs'),z=require('node:zlib');let a=JSON.parse(fs.readFileSync(0,'utf8'));console.log(a.reduce((t,p)=>t+z.brotliCompressSync(fs.readFileSync(p)).length,0))"],input=json.dumps(names),cwd=r,text=True))
     rec['profiles'].append({'tag':which,'width':w,'height':h,'network':rr,'static':static,'staticRaw':staticRaw,'staticGzip':staticGzip,'staticBr':staticBr,'raw':raw,'gzip':gz,'br':br,'identityTransfer':sum(i['transfer'] for i in rr),'errors':issues})
     assert not issues and not any('v8-22b-natal' in n for n in names);ctx.close()
   finally:server.shutdown();server.server_close();th.join(2)
  browser.close()
 output.write_text(json.dumps(rec,indent=2)+'\n')
 for j in range(2):
  x,y=rec['profiles'][j],rec['profiles'][j+2]
  assert y['staticRaw']<=x['staticRaw'] and not rec['largeChunkWarning'],(x,y)
 output.write_text(json.dumps(rec,indent=2)+'\n')
 print(rec['sameDist'],[(r['tag'],r['raw'],r['gzip'],r['br'],r['identityTransfer'],len(r['network'])) for r in rec['profiles']])
