"""Package strict raw Chromium files (blocked console, losses and rejected writes included).
Usage: python3 docs/development/V8-28A/browser/pack.py ABS_RAW ABS_NEW_BUNDLES
All downloads self-contained. Full raw -> check.mjs; quick gallery is a labeled subset, not full raw.
"""
from pathlib import Path
import sys,json,hashlib,zipfile,html
raw,out=map(lambda x:Path(x).resolve(),sys.argv[1:]);here=Path(__file__).resolve().parent
assert raw.is_dir() and not out.exists();out.mkdir(parents=True)
rows=[]
def add(heading,items):
    rows.append((heading,[(a,b) for a,b in items if (raw/a).is_file()]))
for st,l in [('baseline','冻结基线'),('round1','第一轮'),('round2','第二轮')]:
    add(l+' · 第一层停下后，同一份档',[(f'{st}-one-matched/{d}-before.jpg',label+'归山刷新') for d,label in [('desktop','桌面'),('phone','触屏')]]+[(f'{st}-one-matched/{d}-after-action.jpg',label+'真实点主签后已入塔')for d,label in [('desktop','桌面'),('phone','触屏')]])
    add(l+' · 拿到、决定、再战',[(f'{st}-main/{d}/{frame}.jpg',lab+' · '+lab2) for d,lab in [('desktop-17','桌面换装'),('phone-42','触屏留旧剑')] for frame,lab2 in [('07-five','首批实物'),('09-trial','同敌预演'),('13-rematch','再战结算'),('15-loss','保留的真实败局')]])
    add(l+' · 寻旧敌、出关、负对照',[(f'{st}-hunter-{d}/first-won.jpg',lab) for d,lab in [('desktop','旧敌23层：已收葫芦'),('phone','旧敌29层：已收雷甲')]]+[(f'{st}-return-{d}/arrival.jpg',lab) for d,lab in [('desktop','8小时归来'),('phone','24小时归来')]]+[(f'{st}-interrupt-desktop/after-abort-refresh.jpg','中退后未毕业'),(f'{st}-quota-phone/write-refused.jpg','写盘受拒')])
add('第二轮 · 首次真实写入“已完成”的那笔交易',[(f'round2-settlement-{d}/{f}.jpg',lab+' · '+l2) for d,lab in [('desktop','桌面'),('phone','触屏')] for f,l2 in [('viewed','查看而不结算'),('write-refused','实际写入失败'),('after-abort-refresh','刷新仍未毕业')]])
add('第二轮 · 无预置的新玩家',[(f'round2-unseeded/{d}-0/{f}.jpg',l+' · '+l2)for d,l in [('desktop','桌面'),('phone','触屏')] for f,l2 in [('00-home','原始新档'),('13-rematch','真正再战结算'),('19-reloaded','刷新')]])
add('真切签、真恢复',[(f'round2-native/evidence/{mode}-visible-resumed.jpg',caption+'：真实切回后') for mode,caption in [('rich','精细'),('eco','省电'),('still','静止')]])
assert all(items for _,items in rows)
styles='<style>html{background:#101814;color:#e3e5da;font:16px/1.55 system-ui}body{max-width:1200px;margin:auto;padding:20px}h1,h2{color:#d9c794}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(235px,1fr));gap:8px}figure{padding:8px;margin:0;background:#1d2923}img{display:block;width:100%;height:207px;object-fit:contain}a{color:#acdbc5}small{color:#bac8bf}</style>'
def gallery(quick):
    h=['<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>仙途实玩证据</title>'+styles+'<main><h1>《问鼎长生录》· 仙途实玩证据</h1><p>'+('精选包：只含下列截屏、对应摘要与可复读观察报告，不代替完整原始包。' if quick else '完整包：截图、V21 存档、真实输入、连续 WebM、Console、真实后台与负对照。')+'点击图像查看原尺寸。Mac Chrome 159；手机为 390×844 触屏布局，不是物理手机。</p><p><a href="README.md">复现说明</a> / <a href="observed.json">验收数字</a> / <a href="manifest.json">原件清单</a></p>']
    for title,items in rows:
        h.extend(['<h2>'+html.escape(title)+'</h2><section>',*['<figure><a href="'+html.escape(p)+'"><img loading="lazy" src="'+html.escape(p)+'" alt="'+html.escape(t)+'"></a><figcaption>'+html.escape(t)+'</figcaption></figure>'for p,t in items],'</section>'])
    return ''.join(h+['</main></html>']).encode()
pick={n for _,items in rows for n,_ in items}
for n in list(pick):
    d=Path(n).parent
    for f in ['record.json','desktop.json','phone.json','observations.json']:
        if (raw/d/f).is_file():pick.add((d/f).as_posix())
def admitted(f):
    z=f.relative_to(raw).as_posix()
    return f.is_file() and not f.is_symlink() and f.name!='.DS_Store' and not z.startswith('round2-native/payload/dist/') and not z.startswith('recovery-run-1/')
allFiles=sorted([f for f in raw.rglob('*') if admitted(f)])
for name,files,q in [('V8-28A-browser-raw.zip',allFiles,False),('V8-28A-browser-gallery.zip',[raw/n for n in sorted(pick)],True)]:
    dst=out/name; inventory=[]
    with zipfile.ZipFile(dst,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=3,allowZip64=True) as z:
        def put(n,b):
            inventory.append({'path':n,'bytes':len(b),'sha256':hashlib.sha256(b).hexdigest()});z.writestr(n,b)
        for f in files:put(f.relative_to(raw).as_posix(),f.read_bytes())
        for n in ['README.md','observed.json']:put(n,(here/n).read_bytes())
        put('gallery.html',gallery(q));z.writestr('manifest.json',json.dumps({'quick':q,'files':inventory},indent=2))
    with zipfile.ZipFile(dst) as z:assert z.testzip() is None and len(z.namelist())==len(inventory)+1
    print(name, 'files',len(inventory)+1,'bytes',dst.stat().st_size,'sha256',hashlib.file_digest(dst.open('rb'),'sha256').hexdigest(),flush=True)

