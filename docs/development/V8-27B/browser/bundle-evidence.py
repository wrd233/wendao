"""Package simulated game saves and real browser captures from one named immutable build; never includes Chrome profiles or user data."""
from pathlib import Path
import argparse, hashlib,html,json,zipfile
from collections import Counter
p=argparse.ArgumentParser();p.add_argument('raw',type=Path);p.add_argument('phase');p.add_argument('zip',type=Path);p.add_argument('--source',required=True);p.add_argument('--status',required=True);a=p.parse_args()
raw=a.raw.resolve(); dest=a.zip.resolve(); assert a.phase in ('base','r1','first','final') and raw.is_dir() and not dest.exists()
files=sorted(f for d in raw.iterdir() if d.is_dir() and (d.name==a.phase or d.name.startswith(a.phase+'-')) and d.name!=a.phase+'-early-offline' for f in d.rglob('*') if f.is_file())
assert files and all(not f.is_symlink() and raw in f.resolve().parents for f in files)
h=lambda b:hashlib.sha256(b).hexdigest()
def pretty(x):return json.dumps(x,ensure_ascii=False,indent=2)
def esc(x):return html.escape(str(x),quote=True)
intro='<meta charset=utf-8><meta name=viewport content="width=device-width"><style>body{font:16px/1.5 system-ui,sans-serif;background:#f7f4ea;color:#18382c;max-width:65rem;margin:2rem auto;padding:0 1rem}figure{display:inline-block;width:11rem;margin:.5rem}img{width:11rem;height:7rem;object-fit:contain;background:#111e19}summary{font-weight:600;cursor:pointer}a{color:#145c46}section,details{border-top:1px solid #c5cbbb;padding:1rem 0}code{overflow-wrap:anywhere}</style><title>万器殊相 · 实拍原始证据</title>'
intro+='<h1>万器殊相 · 实拍原始证据</h1><p>版本：<code>'+esc(a.source)+'</code>。'+esc(a.status)+'</p><p>正式界面使用原生鼠标或触屏；水镜和器物事实复验台使用正式 Store、战斗与结算，不是新玩家前端。所有存档均为独立测试档。</p>'
man={}; groups=Counter(); links=0
with zipfile.ZipFile(dest,'x',compression=zipfile.ZIP_DEFLATED,compresslevel=5,allowZip64=True) as z:
 for f in files:
  n=f.relative_to(raw).as_posix();b=f.read_bytes();man[n]=h(b);groups[f.suffix]+=1
  z.writestr('browser/'+n,b,compress_type=zipfile.ZIP_STORED if f.suffix in ('.jpg','.webm','.zip') else zipfile.ZIP_DEFLATED)
 for d in sorted(set(f.parent for f in files if f.name=='observations.json')):
  obs=json.loads((d/'observations.json').read_text()); rel=d.relative_to(raw).as_posix(); group='正式游戏实玩' if 'flowComplete' in obs else '独立事实复验台';intro+='<details><summary>'+esc(group+' · '+rel)+'</summary><p><a href="'+esc(rel)+'/observations.json">操作与浏览器记录</a> · <a href="'+esc(rel)+'/continuous.webm">连续录像</a> · <a href="'+esc(rel)+'/input-trace.zip">原始输入轨迹</a></p>'
  for st in obs.get('steps',[]):
   name=st.get('name') or st.get('id');f=d/(str(name)+'.jpg')
   if f.is_file():
    url=esc(f.relative_to(raw).as_posix());intro+='<figure><a href="'+url+'"><img loading=lazy src="'+url+'" alt="'+esc(name)+'"></a><figcaption>'+esc(name)+'</figcaption></figure>';links+=1
  intro+='</details>'
 for d in sorted(set(f.relative_to(raw).parts[0] for f in files)):
  if d in (a.phase,a.phase+'-mirror',a.phase+'-field',a.phase+'-quota'):continue
  intro+='<details><summary>'+esc(d)+'</summary>'
  for f in files:
   if f.relative_to(raw).parts[0]!=d or f.suffix not in ('.jpg','.json','.webm') or f.name.endswith('.v21.json') or f.name.endswith('.live.json'):continue
   n=esc(f.relative_to(raw).as_posix());intro+='<a href="'+n+'">'+n+'</a><br>'
  intro+='</details>'
 z.writestr('browser/gallery-'+a.phase+'.html',intro);z.writestr('browser/'+a.phase+'-SHA256SUMS',''.join(d+'  '+f+'\n' for f,d in man.items()));z.writestr('browser/'+a.phase+'-manifest.json',pretty({'source':a.source,'status':a.status,'dataFiles':len(files),'counts':dict(groups),'galleryPhotos':links,'note':'continuous.webm is an uncut VP8 session; desktop viewport 1280x800, recorded 800x500; phone 390x844 at capture and in video.'})+'\n')
with zipfile.ZipFile(dest) as z:assert z.testzip() is None
print(pretty({'name':dest.name,'bytes':dest.stat().st_size,'sha256':h(dest.read_bytes()),'dataFiles':len(man),'counts':dict(groups),'galleryPhotos':links}))
