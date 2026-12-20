"""Repackage the actual media without resizing, redrawing or inventing any frames."""
from pathlib import Path
import argparse, hashlib, html, json, shutil, zipfile
from collections import defaultdict
P=argparse.ArgumentParser();P.add_argument('raw',type=Path);P.add_argument('out',type=Path);args=P.parse_args();raw=args.raw.resolve();out=args.out.resolve()
assert raw.is_dir() and out.is_absolute() and out!=raw and not out.exists();out.mkdir(parents=True)
h=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
folders=[p for p in raw.iterdir() if p.is_dir() and p.name!='logs']
files=[q for p in folders for q in sorted(p.rglob('*')) if q.is_file()]
assert len(files)>10
for p in files: assert not p.is_symlink() and raw in p.resolve().parents
rows=[]; totals=defaultdict(int); quick={}; previews=[]
for fold in folders:
 for f in sorted(fold.glob('*/observations.json')):
  r=json.loads(f.read_text());q=f.parent; rel=q.relative_to(raw).as_posix()
  if 'actions' in r and r.get('flowComplete'):
   shots=[s for s in r['steps'] if (q/(s['name']+'.jpg')).is_file()]
   name=fold.name+'/'+q.name; tags=[s for s in shots if s['name'] in ('07-five','08-compare','09-trial','10-decision','11-undo','13-rematch','15-loss','19-reloaded')]
   rows.append((name,rel,r.get('round',''),str(len(r['actions']))+' 次正式控件操作',[(s['name'],s['name']+'.jpg') for s in shots]))
   if q.name in ['desktop-17','phone-17'] and fold.name in ['base','first','final']:
    for s in tags:
     n=fold.name+'-'+q.name+'-'+s['name']+'.jpg'; quick[n]=q/(s['name']+'.jpg');previews.append((name,s['name'],n))
  elif r.get('scenario') and r.get('ok'):
   rows.append((fold.name+'/'+q.name,rel,'独立水镜实验台','不是正式游戏面板；实际 Store 及实战引擎',[(s['id'],s['id']+'.jpg') for s in r['steps']]))
   if r['scenario'] in ('natural','forged','borrow'):
    for s in r['steps']:
     if s['id'] not in ('practice','battle'):continue
     n=fold.name+'-'+q.name+'-'+s['id']+'.jpg';quick[n]=q/(s['id']+'.jpg');previews.append((fold.name,q.name+' '+s['id'],n))
def elem(s):return html.escape(str(s),quote=True)
css='<meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>body{margin:24px auto;max-width:1120px;padding:0 14px;background:#eff0e8;color:#203731;font:16px/1.5 -apple-system,sans-serif}section,details{padding:8px;border-bottom:1px solid #a5b1a8}a{color:#18594b}figure{display:inline-block;vertical-align:top;width:200px;margin:6px}img{max-width:200px;height:125px;object-fit:contain;background:#152425}small{display:block}</style>'
def fig(url,t):return '<figure><a href="'+elem(url)+'"><img loading="lazy" src="'+elem(url)+'" alt="'+elem(t)+'"></a><figcaption>'+elem(t)+'</figcaption></figure>'
gallery=css+'<title>V8-27B 实拍与原始账</title><h1>万器殊相 · 双端原证</h1><p>把各卷解压到同一目录。点击原图、录像或原始状态；旧失败保留，页面录制与实验台分开。</p>'
for title,rel,label,b,shots in sorted(rows):
 gallery+='<details><summary>'+elem(title)+' · '+elem(label)+' · '+elem(b)+'</summary><a href="'+elem(rel+'/observations.json')+'">原始输入与状态</a> · <a href="'+elem(rel+'/continuous.webm')+'">未剪辑录像</a><div>'+''.join(fig(rel+'/'+f,k) for k,f in shots)+'</div></details>'
for fold in sorted(folders):
 if any(s.startswith(fold.name+'/') for s,*_ in rows):continue
 gallery+='<details><summary>'+elem(fold.name)+' · 附加验收</summary>'
 for asset in sorted(fold.rglob('*.jpg')):gallery+=fig(asset.relative_to(raw).as_posix(),asset.stem)
 for asset in sorted(fold.rglob('*.json')):gallery+='<a href="'+elem(asset.relative_to(raw).as_posix())+'">'+elem(asset.relative_to(fold).as_posix())+'</a> '
 gallery+='</details>'
quickHTML=css+'<title>V8-27B 轻量审阅</title><h1>水镜实玩与回山新档</h1><p>照片原尺寸保留；点击放大。水镜验证台不是正式 HUD。完整曝光、存档、轨迹及连续录像见原证包。</p>'
for lab,t,n in previews:quickHTML+=fig('quick/'+n,lab+' '+t)
groups=defaultdict(list)
for p in files:
 relative=p.relative_to(raw).as_posix()
 if p.suffix!='.webm':groups['00-原始图账'].append(p);continue
 phase=relative.split('/')[0].split('-')[0];groups[{'base':'01-基点连续录像','first':'02-首笔连续录像','final':'03-整合连续录像'}.get(phase,'04-精修前连续录像')].append(p)
manifest=''.join(h(p)+'  '+p.relative_to(raw).as_posix()+'\n' for p in sorted(files));results=[]
for grp,f in sorted(groups.items()):
 dest=out/('V8-27B-浏览器-'+grp+'.zip')
 with zipfile.ZipFile(dest,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=4,allowZip64=True) as z:
  for p in f:z.write(p,'browser/'+p.relative_to(raw).as_posix(),compress_type=zipfile.ZIP_STORED if p.suffix in ('.jpg','.webm','.zip') else zipfile.ZIP_DEFLATED)
  if grp.startswith('00'):z.writestr('browser/gallery.html',gallery);z.writestr('browser/SHA256SUMS',manifest)
 results.append([dest.name,dest.stat().st_size,h(dest)])
dest=out/'V8-27B-浏览器-05-轻量实拍.zip'
with zipfile.ZipFile(dest,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=4) as z:
 z.writestr('browser/quick.html',quickHTML)
 for name,p in quick.items():z.write(p,'browser/quick/'+name,compress_type=zipfile.ZIP_STORED)
results.append([dest.name,dest.stat().st_size,h(dest)])
for n,_,_ in results:
 with zipfile.ZipFile(out/n) as z:assert z.testzip() is None
print(json.dumps({'archives':results,'rawFiles':len(files),'screenshots':sum(p.suffix=='.jpg' for p in files),'recordings':sum(p.suffix=='.webm' for p in files),'rawShotsInQuick':len(quick),'mainRows':len(rows),'manifest':hashlib.sha256(manifest.encode()).hexdigest()},indent=2,ensure_ascii=False))
