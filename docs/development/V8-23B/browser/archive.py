"""Offline packaging of recorded artifacts only; no fixtures, screenshots, verdicts or run hashes are fabricated."""
import argparse, pathlib, hashlib, json, zipfile, html
from urllib.parse import quote
p=argparse.ArgumentParser();p.add_argument('out');p.add_argument('title');p.add_argument('--run',nargs=2,action='append',default=[],metavar=('LABEL','RUN_DIR'));p.add_argument('--files',nargs=2,action='append',default=[],metavar=('LABEL','PATH'));a=p.parse_args()
out=pathlib.Path(a.out).resolve();out.parent.mkdir(exist_ok=True,parents=True);files={};cards=[]
h=lambda b:hashlib.sha256(b).hexdigest()
esc=html.escape
def put(k,v):
 assert k not in files and not k.startswith('/') and '..' not in k.split('/'), k
 files[k]=v
def add(k,f):
 if f.is_dir():
  for g in sorted(f.rglob('*')):
   if g.is_file():put(k+'/'+g.relative_to(f).as_posix(),g.read_bytes())
 else:put(k,f.read_bytes())
def ref(k,text):return '<a href="'+quote(k)+'">'+esc(text)+'</a>'
for label,where in a.run:
 assert label and '/' not in label
 root=pathlib.Path(where);summary=json.loads((root/'summary.json').read_text())
 assert summary['complete'] and summary['cleanup']['closed'] and summary['cleanup']['browserClosed'], label
 add(label,root);cards.append('<h2>'+esc(label)+'</h2><p>真实 Chromium '+esc(summary['chromium'])+' · 生产清单 <code>'+esc(summary['distSHA'])+'</code><br>'+ref(label+'/summary.json','查看原始轮次回执')+'</p>')
 for profile in sorted(summary['profiles'],key=lambda x:(x['lane'],x['device'])):
  assert profile['ok']
  dev,lane=profile['device'],profile['lane'];tag=dev+'-'+lane;link=label+'/'+tag;result=json.loads((root/tag/'actions.json').read_text());assert result['ok'] and not result['errors']
  caption={'fresh':'无导入新档 · 原游戏','frontier':'公开 F4 前置 · 原游戏','lifetime':'合成起点 · 原游戏渡劫/渡口 + 正式 Store 薄接线台','gift':'持同一旧剑的另一条分支 · 真实亲传/重逢 + Store 点名'}[lane]
  cards.append('<section><h3>'+('桌面　1280×800' if dev=='desktop' else '手机触控模拟　390×844')+'</h3><p>'+esc(caption)+'；'+str(len(result['actions']))+' 次可信鼠标/触控操作 · '+str(len(result['saves']))+' 份前后档。</p><p>'+ref(link+'/actions.json','完整操作时序、浏览器控制台、网络与 SHA 校验')+'</p>')
  if (root/tag/'transactions.json').is_file():cards.append(ref(link+'/transactions.json','逐笔试演、落定与拒绝回执'))
  for f in sorted((root/tag).glob('*frozen*.json')):cards.append('　'+ref(link+'/'+f.name,'真正封存的同敌输入/输出 '+f.stem))
  if result.get('video'):cards.append('<p>'+ref(link+'/'+result['video']['file'],'观看 Chromium 直接录下的画面（非重演）')+'</p>')
  cards.append('<div class="grid">')
  for s in result['shots']:
   f=s['label']+'.jpg';assert files[link+'/'+f] and h(files[link+'/'+f])==s['sha256']
   cards.append('<figure><a href="'+quote(link+'/'+f)+'"><img loading="lazy" src="'+quote(link+'/'+f)+'" alt="'+esc(s['label'])+'"></a><figcaption>'+esc(s['label'])+'</figcaption></figure>')
  cards.append('</div><details><summary>复算用完整合成存档</summary><ul>')
  for s in result['saves']:
   k=link+'/'+s['file'];assert h(files[k])==s['sha256'];cards.append('<li>'+ref(k,s['label'])+'</li>')
  cards.append('</ul></details></section>')
for label,f in a.files:add(label,pathlib.Path(f))
title=esc(a.title);head='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+title+'</title><style>body{background:#131a19;color:#e7e4d5;max-width:1250px;margin:auto;padding:clamp(12px,3vw,38px);font:16px/1.55 system-ui,sans-serif}a{color:#a5d9c4}code{overflow-wrap:anywhere}section,details{padding:12px 0}h2{margin-top:40px;border-bottom:1px solid #455951}h3,figcaption{color:#c9b78a}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px}figure{margin:0;background:#1e2725}img{display:block;height:145px;width:100%;object-fit:contain;background:#111}figcaption{padding:6px;overflow-wrap:anywhere;font-size:13px}</style>'
body='<h1>'+title+'</h1><p>页面纯本地，无脚本、无外链。点击画面看原尺寸，点击回执看动作与保存证据。正式控件与隔离审计接线台的截图分开；每个场景均由独立临时浏览器档发起。手机为 Chromium 原生触控模拟，不宣称实体设备。局部时间停在合成检查点的日历日，不加快战斗帧。失败截图另留，不计通过。精确事实以同目录 actions.json、summary.json 和 V21 前后档为准。</p>'
if a.files:body+='<h2>附件索引</h2><ul>'+''.join('<li>'+ref(label, label)+'</li>' if pathlib.Path(f).is_file() else '<li>'+esc(label)+'（目录）</li>' for label,f in a.files)+'</ul>'
put('gallery.html',(head+body+''.join(cards)+'</html>').encode())
put('SHA256SUMS',(''.join(h(b)+'  '+k+'\n' for k,b in sorted(files.items()))).encode())
with zipfile.ZipFile(out,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=6) as z:
 for k,b in sorted(files.items()):z.writestr(k,b,compress_type=zipfile.ZIP_STORED if k.endswith(('.jpg','.mp4')) else zipfile.ZIP_DEFLATED)
with zipfile.ZipFile(out) as z:assert z.testzip() is None
print(str(out),out.stat().st_size,h(out.read_bytes()),len(files))
