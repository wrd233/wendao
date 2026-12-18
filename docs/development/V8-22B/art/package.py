"""Build a portable optical workshop/evidence ZIP under the given outside-evidence folder.
Requires both Chromium rounds + optics-audit.json. Detail art is a separate handoff, never replaced with upscaled icons.
"""
from pathlib import Path
import sys,hashlib,zipfile,json,html
E=Path(sys.argv[1]).resolve(); ROOT=Path(__file__).resolve().parents[4];assert not E.is_relative_to(ROOT)
docs=Path(__file__).resolve().parent;out=E/'V8-22B-器物小像与双端实测.zip'
items={};digest=lambda b:hashlib.sha256(b).hexdigest()
def add(src,dest):items[dest]=src.read_bytes()
for path in [ROOT/'src/assets/v8-22b-natal',ROOT/'src/assets/v8-21b-items',ROOT/'src/data/natalCraft',docs]:
 for p in sorted(path.rglob('*')):
  if p.is_file() and '__pycache__' not in p.parts:add(p,p.relative_to(ROOT).as_posix())
for rd in ['r1','r2']:
 for p in sorted((E/rd).iterdir()):
  if p.is_file():add(p,rd+'/'+p.name)
for name in ['asset-files.json','optics-audit.json','catalog-569-art.csv','cold-probe.json']:add(E/name,name)
add(E/'orig/r1-small-plates-and-master.tar.gz','original/r1-small-plates-and-master.tar.gz')
add(E/'interim/failed-237B-css-cold.json','original/failed-237B-css-cold.json')
labels={'swords-before-after':'四处替换及保留对照','studies':'同器四种经历；同材竹镜','relics':'49 件法宝','resources':'24 个资源与读数','botanical':'草与同源种子','cores-and-fire':'14 核、五火','pills':'108 种常备、战备与衍方丹药','curios':'30 件奇珍','category':'类别信号','unlettered':'隐去标签的混排与低亮度'}
parts=['''<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>问鼎长生录 · 器物盲排与光学审阅</title><style>*{box-sizing:border-box}body{margin:auto;max-width:1500px;background:#10191c;color:#ded6c2;font:16px/1.6 system-ui,sans-serif;padding:clamp(12px,3vw,42px)}h1{font:36px/1.3 serif;color:#eee2ba}h2{margin:1.5em 0 .2em;border-bottom:1px solid #49605a;font:28px/1.5 serif}a{color:#b4d2c3}nav{display:flex;gap:1em;flex-wrap:wrap}figure{margin:4px 0 18px}img{display:block;max-width:100%;height:auto;background:#132326}summary{cursor:pointer;color:#cfbc90}small{color:#a8b6ae}p{max-width:78ch}</style><h1>器物盲排与光学审阅</h1><p>《问鼎长生录》V8-22B · 工作坊，不是正式游戏前端。青竹留有焦痕并不等于炼出了雷，实验图需要明确传入选择，正式青竹剑没有被替换。首轮包含刻意保留的失败样例。数字描述真实像素，不代表人群辨识率。</p><p><a href="catalog-569-art.csv">569 条映射</a> · <a href="optics-audit.json">透明度、轮廓与实拍审计</a> · <a href="asset-files.json">源文件及 SHA-256</a> · <a href="docs/development/V8-22B/art/ART.md">接入、制作与复验说明</a></p><nav>''']
for k,label in labels.items():parts.append(f'<a href="#{k}">{label}</a>')
parts.append('</nav>')
for k,label in labels.items():
 parts.append(f'<section id="{k}"><h2>{label}</h2>')
 for rd,rdlabel in [('r2','终轮'),('r1','首轮')]:
  for device,devlabel in [('desk','桌面 1280×800'),('phone','手机 390×844')]:
   url=f'{rd}/{device}-{k}.png'
   parts.append(f'<details'+(' open' if rd=='r2' and device=='desk' and k in ['studies','swords-before-after','resources'] else '')+f'><summary>{rdlabel} · {devlabel} · 图组</summary><figure><a href="{url}"><img loading="lazy" src="{url}" alt="{rdlabel}{devlabel}{label}"></a><figcaption><small>点击看原尺寸。对照组深底保持一致。联系表为完整画布采集，不是产品画面。</small></figcaption></figure></details>')
 parts.append('</section>')
parts.append('</html>');items['gallery.html']=''.join(parts).encode()
items['README.txt']='解压后离线打开 gallery.html。全部相对路径，未运行脚本，不访问网络。详见 docs/development/V8-22B/art/ART.md。高分辨率原画另包；这里的光学小像不是替代品。\n'.encode()
items['SHA256SUMS']=''.join(f'{digest(b)}  {p}\n' for p,b in sorted(items.items())).encode()
with zipfile.ZipFile(out,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=8) as z:
 for p,b in sorted(items.items()):z.writestr(p,b)
with zipfile.ZipFile(out) as z:
 assert z.testzip() is None
 for p,b in items.items():assert z.read(p)==b
print(out,out.stat().st_size,digest(out.read_bytes()))
