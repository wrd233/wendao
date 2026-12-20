"""Create an offline, portable result viewer and ZIPs from untouched browser evidence.
Usage: python3 pack.py /absolute/evidence/browser /absolute/output [--early] [--four-cut]
Default: package exactly the three actual frozen products: base, first, integration candidate.
--early writes complete immutable video volumes and excludes unfinished stages.
"""
import sys,hashlib,json,html,zipfile,zlib
from pathlib import Path
R,P=(Path(a).resolve() for a in sys.argv[1:3]);P.mkdir(exist_ok=True,parents=True)
stages={'baseline':'共同基点（两线合并）','first':'首笔事实与身份修复','r2-integration':'整合候选（单独来源，不混充最后产物）','final':'精修后终版','baseline-natural':'基点空白新档','r2-extra/final-natural':'整合候选空白新档','final-natural':'终版空白新档'}
extras=['base-seat','final-seat','final-quota','power-desktop','power-phone','power-base-desktop','power-base-phone','native-base','native-final','study-final','r2-study','r2-extra','unvisited-base-immediate','unvisited-base-settled','unvisited-final-immediate','unvisited-final-settled','cold-tail-base','cold-tail-r2','cold-tail-final']
groups={'01-基点连续实录':['baseline','baseline-natural','base-seat'],'02-首笔修复连续实录':['first'],'05-整合候选连续实录':['r2-integration','r2-study','r2-extra'],'03-精修终版连续实录':['final','final-natural','final-seat','final-quota','study-final']}
three='--four-cut' not in sys.argv
if three:
 stages={k:v for k,v in stages.items() if not k.startswith('final')};stages['r2-integration']='精修后整合候选（未宣称发布）'
 extras=[d for d in extras if d in ['base-seat','power-base-desktop','power-base-phone','native-base','r2-study','r2-extra','unvisited-base-immediate','unvisited-base-settled','cold-tail-base','cold-tail-r2']]
 groups={k:v for k,v in groups.items() if not k.startswith('03-')}
release='r2-integration' if three else 'final'
def sha(f):
 h=hashlib.sha256()
 with f.open('rb') as o:
  for b in iter(lambda:o.read(1<<20),b''):h.update(b)
 return h.hexdigest()
def read(f):return json.loads(f.read_text())
def create(name,files):
 p=P/('V8-26B-双端-'+name+'.zip')
 if p.exists():
  with zipfile.ZipFile(p) as existing:
   members={'browser/'+f.relative_to(R).as_posix():f for f in set(files)}
   assert set(existing.namelist())==set(members),('different frozen volume exists',p)
   for record in existing.infolist():
    f=members[record.filename];assert record.file_size==f.stat().st_size and record.CRC==zlib.crc32(f.read_bytes()),('different contents in frozen volume',record.filename)
  print(p.name,p.stat().st_size,sha(p),'unchanged',flush=True);return p
 with zipfile.ZipFile(p,'w',zipfile.ZIP_DEFLATED,compresslevel=3,allowZip64=True) as z:
  for f in sorted(set(files)):z.write(f,'browser/'+f.relative_to(R).as_posix(),compress_type=zipfile.ZIP_STORED if f.suffix in ['.jpg','.webm','.zip'] else zipfile.ZIP_DEFLATED)
 print(p.name,p.stat().st_size,sha(p),flush=True);return p
early='--early'in sys.argv
for name,ds in groups.items():
 clips=[f for d in ds for f in (R/d).rglob('continuous.webm')]
 required={'01-基点连续实录':10,'02-首笔修复连续实录':6,'03-精修终版连续实录':14,'05-整合候选连续实录':14}[name]
 if early and len(clips)!=required:continue
 assert len(clips)==required,(name,len(clips),required)
 if not (P/('V8-26B-双端-'+name+'.zip')).exists() or not early:create(name,clips)
if early:sys.exit()
sessions=[];book=[];lite=[];sections=[];E=html.escape
for k,label in stages.items():
 for folder in sorted((R/k).glob('*-*')):
  if not folder.is_dir():continue
  r=read(folder/'observations.json');assert r['flowComplete']
  s=r['steps'];get=lambda key:next(q for q in s if q['name']==key);t=get('10-decision');last=read(folder/'19-reloaded.live.json');nm=folder.relative_to(R).as_posix();items=[(q['id'],q['used']) for q in last['relicLifetime']['items']]
  names=['03-opened','07-five','08-compare','09-trial','10-decision']+(['11-undo'] if r['seed']==73 else [])+['13-rematch','15-loss','17-retry-loss','19-reloaded']
  sessions.append(dict(phase=k,device=r['device'],seed=r['seed'],dir=nm,dist=r['distSHA'],actions=sum(len(a['events']) for a in r['actions']),photos=sum(f.endswith('.jpg') for f,h in r['hashes']),finalUses=items))
  if k in ('baseline','first','r2-integration') and r['seed']==17:lite.extend(folder/(x+'.jpg') for x in ['09-trial','10-decision','15-loss'])
  if k==release and r['seed']==17:lite.extend([folder/(x+'.jpg') for x in ['07-five','09-trial','10-decision','13-rematch','15-loss','17-retry-loss']]);lite.extend(folder/n for n in ['observations.json','19-reloaded.v21.json'])
  def ahref(n,txt):return '<a href="'+E(nm+'/'+n)+'">'+E(txt)+'</a>'
  def fig(n):return '<figure><a href="'+nm+'/'+n+'.jpg"><img src="'+nm+'/'+n+'.jpg" loading="lazy" alt="'+n+'"></a><figcaption>'+n+'</figcaption></figure>'
  book.append('<details><summary>'+label+' · '+('触屏' if r['device']=='phone' else '桌面')+' · '+('种子 '+str(r['seed']) if r['seed'] else '纯空白，无时间或随机数替换')+'</summary><p>决定后的实际原物：'+E(str(t['original']))+'；战八结束 '+E(str(items))+'.</p><p>'+' · '.join([ahref('observations.json','输入、控制台与网络'),ahref('10-decision.live.json','决定时内存'),ahref('10-decision.v21.json','同一步落盘'),ahref('input-trace.zip','原始输入追踪'),ahref('continuous.webm','连续录像')])+'</p><video controls preload="none" poster="'+nm+'/07-five.jpg" src="'+nm+'/continuous.webm"></video><div class="grid">'+''.join(fig(n) for n in names)+'</div></details>')
for d in extras:
 root=R/d
 if not root.exists():continue
 document={'r2-extra':'*','r2-study':'session.json','unvisited-base-immediate':'unvisited.json','unvisited-base-settled':'unvisited.json','unvisited-final-immediate':'unvisited.json','unvisited-final-settled':'unvisited.json','cold-tail-base':'*.json','cold-tail-r2':'*.json','cold-tail-final':'*.json','power-desktop':'actions.json','power-phone':'actions.json','power-base-desktop':'actions.json','power-base-phone':'actions.json','native-base':'summary.json','native-final':'summary.json','study-final':'session.json','base-seat':'seat.json','final-seat':'seat.json','final-quota':'write-failure.json'}[d]
 links=[f for f in sorted(root.rglob(document)) if f.is_file() and (d!='r2-extra' or f.name in ['summary.json','write-failure.json','seat.json','unvisited.json','observations.json'])];assert links
 sections.append('<li>'+E(d)+'：'+' · '.join('<a href="'+f.relative_to(R).as_posix()+'">'+E(str(f.relative_to(root)))+'</a>' for f in links)+'</li>')
 if d in ('study-final','final-seat') or (three and d in ('r2-study','r2-extra')):
  for f in root.rglob('*'):
   if d=='r2-extra' and 'final-seat' not in f.parts:continue
   if f.name in ['04-unpaid-trial.jpg','05-learn.jpg','07-real-fifth.jpg','10-reloaded-unfit.jpg','01-refused.jpg','03-real-reload.jpg','seat.json','session.json']:lite.append(f)
intro='录像来自实际 Chromium 的测试上下文，与真实玩家和展台无关。桌面截图为 1280×800，录像压至 800×500；移动端为 390×844 的真实触屏输入视口，并非实体手机。正式页面的五层换装和原层重试，与隔离的观器悟法 Store 验收分列。基点已包含 V8-25B 换剑修复；本轮发现的 A 线旧整备入口拒写后错误发布，另列未修问题，不能用 B 入口的通过结果替代。'
if three:intro+=' 此交付只有三个真实采样版本：共同基点、首笔提交、精修后整合候选；不把同一套轨迹再计为第四套。冷启动在双端都多 5,598 字节，且未预热分包在完全断供时不可用，故没有宣布发布。'
sty='body{margin:auto;max-width:1040px;padding:26px;background:#f5f1e7;color:#243a32;font:16px/1.55 system-ui}h1{font:700 34px/1.2 serif}h2{margin-top:1.5rem}details{border-bottom:1px solid #aeab97;padding:.65em 0}summary{cursor:pointer;font-weight:650}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px}figure{margin:0}img{width:100%;height:220px;object-fit:contain;background:#192622}video{width:100%;max-height:480px;background:#192622}a{color:#255f4a}li{overflow-wrap:anywhere}'
def quick_caption(f):
 parts=f.relative_to(R).parts;key=parts[1] if parts[0]=='r2-extra' else parts[0];phase=stages.get(key,{'r2-study':'整合候选·观器悟法','study-final':'终版·观器悟法','final-seat':'旧整备入口拒写'}.get(key,key));device='触屏' if any(s.startswith('phone') for s in parts) else '桌面'
 steps={'07-five':'五层首胜掉宝','09-trial':'同敌试演不入账','10-decision':'明确换上丝剑','13-rematch':'同层再胜','15-loss':'取消托管后失利','17-retry-loss':'败后重试','04-unpaid-trial':'未付费试演','05-learn':'付费学回锋','07-real-fifth':'实际第五层结算','10-reloaded-unfit':'卸下并重读','01-refused':'拒写后内存与磁盘分歧','03-real-reload':'恢复磁盘再重读'}
 return E(f'{phase} · {device} · {steps.get(f.stem,f.stem)}')
fmt=lambda title,main:'<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+'</title><style>'+sty+'</style><main><h1>'+title+'</h1>'+main+'</main></html>'
(R/'gallery.html').write_text(fmt('万器有灵 · 双端实测放映册','<p>'+intro+'</p><p>下列'+str(len(sessions))+'条主旅程包括 '+str(sum(x['actions']for x in sessions))+' 次可信输入与 '+str(sum(x['photos']for x in sessions))+' 张全视口实拍。先展开某条路径看第五层的装备选择，再看第六至第八场同行记录归给了谁。</p>'+''.join(book)+'<h2>专项：老入口磁盘拒写、断网、后台与观器悟法</h2><ul>'+''.join(sections)+'</ul><p>连续录像分卷与图账包解压到同一目录即可离线播放。另列真实断供的未暖分包负例，不能把该缺口说成支持全部离线。实体手机与线上用户数据不在证明范围。</p>'))
(R/'quick.html').write_text(fmt('万器有灵 · 十分钟抽查','<p>'+intro+'</p><p>从手机和桌面各自的第五层起点，核对试演、换装、同层再战、手动失利，再看从真实丝剑学回锋以及复验后仍由 A 线处理的问题。</p><div class="grid">'+''.join('<figure><a href="'+f.relative_to(R).as_posix()+'"><img src="'+f.relative_to(R).as_posix()+'" loading="lazy"></a><figcaption>'+quick_caption(f)+'</figcaption></figure>' for f in sorted(set(lite)) if f.suffix=='.jpg')+'</div>'))
(R/'SESSIONS.json').write_text(json.dumps(sessions,ensure_ascii=False,indent=2)+'\n')
files=[f for k in list(stages)+extras for f in sorted((R/k).rglob('*')) if f.is_file() and f.name!='SHA256SUMS']+[R/'gallery.html',R/'quick.html',R/'SESSIONS.json']
files=list(dict.fromkeys(files))
(R/'SHA256SUMS').write_text(''.join(sha(p)+'  '+p.relative_to(R).as_posix()+'\n' for p in sorted(files)))
create('00-全部实拍与原始账',[x for x in files if x.suffix!='.webm']+[R/'SHA256SUMS'])
create('04-轻量快速抽查',lite+[R/'quick.html'])
