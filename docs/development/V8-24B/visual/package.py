"""Offline evidence pack. Exclude test-machine internals, real profiles, remote credentials and browser binaries."""
from pathlib import Path
from hashlib import sha256
from zipfile import ZipFile,ZIP_DEFLATED
import argparse,html,json
parser=argparse.ArgumentParser();parser.add_argument('root',type=Path);parser.add_argument('bundle',type=Path);args=parser.parse_args();root=args.root;zpath=args.bundle
table=json.loads((root/'verified.json').read_text());assert table['summary']['complete']
include={};add=lambda key,p:include.update({key:p.read_bytes()})
for run in table['runs']:
 d=root/run['dir']
 for p in d.rglob('*'):
  if p.is_file() and p.suffix in ['.json','.jpg','.png','.txt']:add(str(p.relative_to(root)),p)
for prep in ['prep-base','prep-r1','prep-r1-withdrawal','prep-r2']:
 for name in ['sources/inputs.json','sources/probe.js','sources/index.html']:
  p=root/prep/name;add(str(p.relative_to(root)),p)
 for name in ['fixture-gold.json','fixture-original-foundation.json','owner-nine.json','two-smith.json','nine-provenance.json']:
  p=root/prep/'fixtures'/name
  if p.exists():add(str(p.relative_to(root)),p)
add('verified.json',root/'verified.json')
for sub in ['mac-native','source-r2-sealed']:
 for p in (root/sub).glob('*'):
  if p.is_file() and (p.name=='SHA256SUMS' or p.suffix in ['.md','.json','.mjs','.cjs','.html','.jpg','.log']):add(str(p.relative_to(root)),p)
for extra in ['fixture-provenance.json','negatives.json','RESULTS.json','r2.log']:
 if (root/extra).exists():add(extra,root/extra)
for p in Path(__file__).parent.iterdir():
 if p.suffix in ['.mjs','.md','.py','.html'] and not p.name.startswith('art') and p.name not in ['ART.md']:add('reproduce/'+p.name,p)
# Standalone prepared-save replay: preserve the legacy relative import layout without touching a checkout.
for n in ['browser.mjs','other-routes.mjs','frame-watch.mjs','profile.mjs']:
 add('portable/docs/development/V8-24B/visual/'+n,Path(__file__).parent/n)
legacy=Path(__file__).resolve().parents[2]/'V8-22B'/'qa'/'cold-resources.mjs'
add('portable/docs/development/V8-22B/qa/cold-resources.mjs',legacy)
include['portable/README.txt']='从解压目录以外的工作目录运行 Node24，并把 PW_PATH / CHROME 指向已安装的 Playwright 和 Chromium。browser.mjs 参数是目标生产 dist、全新仓外结果目录与场景；包内 prep-*/fixtures 和 sources 可直接作 QA24_FIXTURES 与 QA24_AUDIT。无需修改游戏；生产 dist 通过指定 Git 分支构建，见 reproduce/BROWSER.md。\n'.encode()
styles=':root{color-scheme:dark;background:#122020;color:#eee4c9;font:16px/1.55 system-ui,sans-serif}body{max-width:1150px;margin:auto;padding:16px}a{color:#b7dcc6}h1,h2,h3{font-family:serif}article{border-top:1px solid #52615a;padding:8px 0}summary{cursor:pointer;padding:7px 0;font-weight:600}figure{display:inline-block;vertical-align:top;width:min(173px,43vw);margin:4px}figure img{display:block;width:100%;height:108px;object-fit:contain;background:#0c1414}figcaption{font:12px/1.4 monospace;overflow-wrap:anywhere}small{color:#b9c6ae}code{word-break:break-all}details{margin-bottom:10px}nav{display:flex;flex-wrap:wrap;gap:9px}p{max-width:78ch}'
buf=['<!doctype html><html lang=zh-CN><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>器随人道 · 实机证据</title><style>'+styles+'</style><h1>器随人道 · 逐场复核</h1><p>蓝绿链接直接打开原始像素、时间戳、V21 或封存样本。正式游戏与标为独立验收的报价台分开记录。失败与不适用也是结果，不计入通过。</p><nav><a href="verified.json">核验汇总</a><a href="SHA256SUMS">全部哈希</a><a href="reproduce/BROWSER.md">方法与限制</a></nav>']
names={'wood':'同一剑 · 零取','three':'同一剑 · 仅三取','nine':'同一剑 · 全九取','old':'无亲手吐纳的旧档','away':'八小时出关','world':'从空档到败后重战','twins':'同型真品与撤回价票','gear':'正式藏剑铭印','release':'最终构建的清洁 F5 实战','cue-wood':'已炼成 · 木守实拍','cue-three':'已炼成 · 三雷实拍','cue-nine':'已炼成 · 九雷实拍'}
for group in table['runs']:
 folder=group['dir'];buf.append('<section><h2>'+html.escape(folder)+'</h2>');
 for c in group['cases']:
  case=c['id'];d=root/folder/case;a=json.loads((d/'actions.json').read_text());rel=(Path(folder)/case).as_posix();descr=names.get(c['lane'],c['lane']);buf.append('<article><details><summary>'+html.escape(case+' · '+descr)+'</summary><p>'+str(c['gestures'])+' 次可信输入 · '+str(c['virtualSaves'])+' 份 V21 · <a href="'+rel+'/actions.json">行动与账本</a></p>')
  if (d/'sealed-same-opponent.json').exists():buf.append('<p><a href="'+rel+'/sealed-same-opponent.json">封存的两份实战与所有真实事件</a> · <a href="'+rel+'/transactions.json">逐笔报价与扣款</a></p>')
  for q in a['shots']:
   x=html.escape(q['file']);buf.append('<figure><a href="'+rel+'/'+x+'"><img loading=lazy src="'+rel+'/'+x+'" alt="'+x+'"></a><figcaption>'+x+'</figcaption></figure>')
  buf.append('</details></article>')
 for c in group.get('rejected',[]):
  x=html.escape(c['id']);t=html.escape(c['why']);h=folder+'/'+x+'/actions.json';buf.append('<p><small>保留的未过样本 '+('<a href="'+h+'">'+x+'</a>' if h in include else x)+'：'+t+'</small></p>')
 buf.append('</section>')
if 'mac-native/summary.json' in include:
 buf.append('<h2>实机补证：Mac 原窗口切换标签</h2><p><a href="mac-native/README.md">复验操作、时长及边界</a> · <a href="mac-native/summary.json">独立生产构建摘要</a></p>')
 for mode in ['rich','eco','still']:
  buf.append('<article><h3>'+mode+'</h3><a href="mac-native/'+mode+'-result.json">可信 hidden、停绘及前后台原始数据</a><br>')
  for suffix in ['active61','visible-resumed']:
   n=mode+'-'+suffix+'.jpg';buf.append('<figure><a href="mac-native/'+n+'"><img loading=lazy src="mac-native/'+n+'" alt="'+mode+' '+suffix+'"></a><figcaption>'+n+'</figcaption></figure>')
  buf.append('</article>')
include['gallery.html']=''.join(buf).encode()
include['README.txt']='打开 gallery.html 看实拍，reproduce/BROWSER.md 有方法。V21 只来自公开初始化或有出处的独立构造；不含玩家私人存档。\n'.encode()
manifest=''.join(sha256(v).hexdigest()+'  '+k+'\n' for k,v in sorted(include.items()));include['SHA256SUMS']=manifest.encode();zpath.parent.mkdir(parents=True,exist_ok=True)
with ZipFile(zpath,'w',ZIP_DEFLATED,compresslevel=6) as zipf:
 for k,v in sorted(include.items()):zipf.writestr(k,v)
with ZipFile(zpath) as zipf:
 assert zipf.testzip() is None
 for k,v in include.items():assert zipf.read(k)==v,k
print(zpath,zpath.stat().st_size,sha256(zpath.read_bytes()).hexdigest(),len(include))
