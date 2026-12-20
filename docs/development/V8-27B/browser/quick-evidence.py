"""Build a small gallery from original full-resolution JPGs. No synthetic before/after render or crop."""
import argparse,hashlib,html,zipfile,json
from pathlib import Path
par=argparse.ArgumentParser();par.add_argument('raw',type=Path);par.add_argument('zip',type=Path);par.add_argument('--source',required=True);par.add_argument('--status',required=True);args=par.parse_args()
r=args.raw.resolve();zpath=args.zip.resolve();assert r.is_dir() and not zpath.exists()
rows=[];names=set();esc=html.escape
def add(section,label,relative):
 p=r/relative;assert p.is_file() and not p.is_symlink(),p
 assert relative not in names,relative;names.add(relative);rows.append((section,label,relative,p))
for dv,cn in [('phone','触屏'),('desktop','桌面')]:
 for phase,polish in [('r1','精修前'),('final','精修后')]:
  add('1 · 从截断的日志改为五个清楚的选择',cn+' '+polish+'：第五个选择是否完整可读？',f'{phase}-mirror/{dv}-natural/practice.jpg')
 for arm,label in [('natural','近应镜：移动时接近反制'),('forged','蓄远镜：静立阻断远兆'),('borrow','老竹借招：防守跟进')]:
  add('2 · 同预算并不代表同一打法',cn+' '+label+'，正式发动、已落账',f'final-mirror/{dv}-{arm}/battle.jpg')
 for seed,key,label in [(17,'07-five','第五层真实掉落'),(17,'09-trial','不落账的同敌试战'),(17,'10-decision','换上掉落的原物'),(42,'10-decision','保留原剑'),(73,'11-undo','撤回换装'),(17,'13-rematch','换装后的同层结算'),(17,'17-retry-loss','手动失利、重试仍败，不重复发奖')]:
  add('3 · 正式游戏界面：先体验，再选择',cn+' '+label,f'final/{dv}-{seed}/{key}.jpg')
 for kind,title in [('field-gourd','普通实付锻造的毒葫（不是定向掉落）'),('frontier-robe','第二世塔内掉落的九霄衣')]:
  for role,t in [('original','实得原物'),('control','QA仅移除本件异相')]:
   add('4 · 负对照：一件器物改变结果',cn+' '+title+' · '+t,f'final-field/{dv}-{kind}-{role}/battle.jpg')
 add('5 · 网络断供与恢复，不把回山当作开战',cn+' 首次入塔时断网，只回山，没有到达开战',f'final-first-entry/{dv}-immediate/02-first-entry.jpg')
 add('5 · 网络断供与恢复，不把回山当作开战',cn+' 联网后亲手进入塔门',f'final-first-entry/{dv}-immediate/05-online-gate-restored.jpg')
intro='<meta charset=utf-8><meta name=viewport content="width=device-width"><title>万器殊相 · 实拍对读</title><style>body{font:16px/1.55 system-ui,sans-serif;background:#f6f1e6;color:#223b32;margin:0}main{margin:auto;max-width:1050px;padding:1.2rem}section{border-top:1px solid #a3aaa0;margin-top:2rem;padding:.5rem}p{max-width:50rem}figure{margin:.25rem;display:inline-block;width:min(100%,235px);vertical-align:top}img{display:block;width:100%;height:170px;object-fit:contain;background:#13231c}figcaption{font-size:14px;overflow-wrap:anywhere}code{overflow-wrap:anywhere}</style><main><h1>万器殊相 · 实拍对读</h1><p>第一轮与精修后的实拍原图。水镜与两件器物使用独立验证台，按钮调用正式 Store 和战斗结算；其余标明“正式游戏界面”，不是前端接入演示。点击可看未裁切大图。</p><p>候选源码：<code>'+esc(args.source)+'</code>。'+esc(args.status)+'</p>'
last=None;manifest=[]
with zipfile.ZipFile(zpath,'x',zipfile.ZIP_DEFLATED,compresslevel=5) as z:
 for idx,(g,t,n,p) in enumerate(rows,1):
  if last!=g:
   if last is not None:intro+='</section>'
   intro+='<section><h2>'+esc(g)+'</h2>';last=g
  dest='shots/'+str(idx).zfill(2)+'-'+n.replace('/','--');url=esc(dest,quote=True);intro+='<figure><a href="'+url+'"><img src="'+url+'" loading=lazy alt="'+esc(t,quote=True)+'"></a><figcaption>'+esc(t)+'</figcaption></figure>';body=p.read_bytes();manifest.append({'entry':dest,'source':n,'label':t,'sha256':hashlib.sha256(body).hexdigest(),'bytes':len(body)});z.writestr(dest,body,compress_type=zipfile.ZIP_STORED)
 z.writestr('gallery.html',intro+'</section><p>公开数据包附每场未剪辑录像、实际输入及 V21 账本；手机使用真实 Chrome 的 390×844 触屏环境，不声称物理手机测试。</p></main>');z.writestr('SHA256.json',json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
with zipfile.ZipFile(zpath) as z:assert z.testzip() is None
assert zpath.stat().st_size<20*1024*1024
print(json.dumps({'files':len(rows),'zip':zpath.name,'bytes':zpath.stat().st_size,'sha256':hashlib.sha256(zpath.read_bytes()).hexdigest()},ensure_ascii=False))
