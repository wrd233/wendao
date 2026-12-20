"""Build a portable index from capture files. Run only on a copy of the evidence directory."""
from pathlib import Path
from html import escape
import sys

root = Path(sys.argv[1])
out = []
def add(s):
    out.append(s)

add('''<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>剑随我长 · 观剑录</title>
<style>
*{box-sizing:border-box}body{background:#091416;color:#d9d9c9;font:16px/1.65 system-ui;margin:auto;max-width:1550px;padding:0 4vw 100px}
header{padding:55px 0 26px;border-bottom:1px solid #394540}
h1,h2,summary{font-family:"Songti SC",serif;color:#f1d59b;font-weight:500;letter-spacing:.1em}
h1{font-size:clamp(34px,6vw,72px);margin:6px 0}h2{margin-top:50px}p{max-width:50em}a,small{color:#96ccbe}a{text-underline-offset:.28em}
nav{position:sticky;top:0;z-index:1;padding:10px 0;background:#091416;display:flex;align-items:center;gap:1.1em;overflow:auto;white-space:nowrap}
button,input,select{font:inherit;background:#122222;color:#d3deca;padding:6px 12px;border:1px solid #4e675f;border-radius:3px;cursor:pointer}
button[aria-pressed=true]{background:#daba80;color:#192a28}
.line{display:grid;gap:1vw;grid-template-columns:repeat(var(--n,3),minmax(0,1fr));margin:1em 0 2em}figure{margin:0}figcaption{padding:5px 0;color:#d7ba89;font-size:14px}
img{max-width:100%;display:block;margin:auto;cursor:zoom-in}
.phone img{max-height:76vh}section{scroll-margin-top:78px}details{padding:14px 0;border-top:1px solid #334344}summary{cursor:pointer;font-size:18px}details a{word-break:break-word;display:block;padding:.26em}
#more{columns:3;overflow-wrap:anywhere}#more a{display:block;font-size:14px;break-inside:avoid}
#more a[hidden]{display:none}video{width:100%;max-height:72vh}dialog{background:#0d1618;border:1px solid #516260;color:#ffebbb;max-height:96vh;max-width:98vw;padding:6px}dialog::backdrop{background:#000b}dialog img{max-height:88vh;cursor:zoom-out}dialog a{margin-left:14px}
@media(max-width:760px){.line{display:flex;overflow:auto;scroll-snap-type:x mandatory;gap:12px}figure{flex:0 0 92%;scroll-snap-align:start}#more{columns:1}nav{gap:9px}button{padding:6px}}
header{display:grid;grid-template-columns:minmax(0,1fr) minmax(288px,32%);gap:3vw;align-items:center;padding-top:30px}
.cover{text-align:center}.cover a{display:block;max-width:304px;aspect-ratio:1.14;overflow:hidden;margin:auto;mask-image:radial-gradient(ellipse,#000 56%,transparent 73%)}
.cover img{width:100%;transform:translateY(-12.5%)}.cover button{margin:0 3px;font-size:14px}
@media(max-width:850px){header{display:block;padding:24px 0 12px}.cover a{max-width:205px}.cover{margin-top:12px}h1{font-size:clamp(23px,8vw,49px)}header p{font-size:14px}}
</style>
<header><div><small>问鼎长生录　/　V8 · 25 C　/　实机记录</small><h1>剑随我长，亲手入道</h1>
<p>从一柄尚未立契的青竹剑，到剑中九雷。点击原图放大，窄屏横滑比较。所有游戏画面取自本机 Chromium 生产构建，手机使用触摸模拟。图鉴与两套操作原型另列。</p>
<a href="ACCEPTANCE.md">验收记录</a>　<a href="handoff.md">接力说明</a>　<a href="revision.txt">版本</a></div>
<div class="cover"><a href="rites/phone-rites-storm9.jpg"><img src="rites/phone-rites-storm9.jpg" alt="实拍器身局部，点击查看完整画面"></a>
<button data-stage="bare" aria-pressed="false">初见</button><button data-stage="unspent1" aria-pressed="false">初劫</button><button data-stage="storm4" aria-pressed="false">四雷</button><button data-stage="storm9" aria-pressed="true">九雷</button></div></header>
<nav><button aria-pressed="true" id="ph">手机</button><button aria-pressed="false" id="pc">桌面</button><a href="#comp">三版对照</a><a href="#growth">器物</a><a href="#teach">短课</a><a href="#tour">六处界面</a><a href="#video">全程录像</a><a href="#all">全索引</a></nav>
<dialog><button>收起</button><a target="_blank">查看原文件</a><img alt="放大实拍"></dialog>
<section id="comp"><h2>一　五处变化</h2><p>同一行使用相同起点与视口。旧版为组合基点，实战用种子 17。炼器使用同一份已立契的隔离档。点图查看细节。</p>''')

def line(title,paths,labels=('组合基点','首轮','精修')):
    assert len(paths)==len(labels)
    add('<h3>'+title+'</h3>')
    for device in ['phone','desktop']:
        add(f'<div class="line {device}" style="--n:{len(paths)}">')
        for file,label in zip(paths,labels):
            name=file.replace('@',device).replace('%',str(device=='phone').lower())
            assert (root/name).is_file(), name
            add(f'<figure><figcaption>{label}</figcaption><a href="{name}"><img alt="{label} · {title}" loading="lazy" src="{name}"></a></figure>')
        add('</div>')

def trio(title,dirs,file):
    line(title,[d+'/@-'+file+'.jpg' for d in dirs.split()])
trio('01　先看这一柄，再看分剑还差多少','before hall1 hall2','hall1')
trio('02　从参数选择改为在剑路上动手','forge0 forge1 forgeRelease','start')
trio('03　同敌试战，先看最重的一击','duel-old duel-first-17 duel-final-17','same')
line('04　丹房随实际火候指向炉心',[d+'/alchemy%-spot.jpg' for d in ('lessonOld','lessonScenes','lessonScenes2')])
trio('05　仙途录，先读当下能做的事','tour0 tour1 tour2','sword-quest')
add('</section><section id="growth"><h2>二　从旧藏到九雷</h2><p>受控档提供材料。每次铭刻、护持、收回、炼化和落锤都在正式界面操作。每行图均可从下方录像和原始日志核查。</p>')
for title,states,labels in [
 ('同形三印','stamp0 stampr1 stampr2','旧藏 第一印 第二印'),
 ('温养','quote receipt silent','报价 核账 静观砺刃')]:
    line(title,['portrait2/@-sword-'+n+'.jpg' for n in states.split()],labels.split())
line('材质与轮廓',['portrait2/@-gallery-relic_'+i+'.jpg' for i in ['wooden_sword','silk_sword','iron_cleaver','water_mirror']],['竹','丝','铁','镜'])
for title,states,labels in [
 ('经历与能力分读','bare unspent1 storm1','未渡劫 已渡劫未取雷 一雷入器'),
 ('同一柄剑','bare storm4 storm9','零雷 四雷 九雷'),
 ('器传与旧影','remember all again结契','近事 全部经历 重看立契')]:
    line(title,['rites/@-rites-'+i+'.jpg' for i in states.split()],labels.split())
line('原型比较 · 仅验证手势',['forgeProto/@-a-end.jpg','forgeProto/@-b-end.jpg'],['点图三步','嵌符六步'])
line('正式炼器',['forgeRelease/@-'+i+'.jpg' for i in ['pull','drag','foldReload']],['左拉回锋','下拖分枝','重开仍为折返'])
line('第五层 · 两件战利品与同敌交锋',['repeat/@-'+i+'.jpg' for i in ['five','key','result']],['两件入袋','回到最重一击','签收原层战果'])
line('同一关的三种决定',['duel-final-17/@-decision.jpg','duel-final-42/@-decision.jpg','duel-final-73/@-undo.jpg'],['17 · 换上','42 · 保留','73 · 撤回'])
line('战败回看 · 种子 42',['duel-final-42/@-'+i+'.jpg' for i in ['manualOutcome','review','manualAgain']],['手动失利','同敌推演建议','仍按原式再试'])
add('</section><section id="teach"><h2>三　亲手完成</h2>')
for task,title in zip('alchemy warm cave breakthrough arena grow forge contract'.split(),'开炉 接火 相生 破境 登台 强化 改招 立契'.split()):
    line(title,['lessonFinal/@-'+task+'-'+n+'.jpg' for n in ('focus','result')],['仅聚焦，尚未完成','操作后'])
add('</section><section id="tour"><h2>四　六处界面</h2>')
for scene,name in zip('quest retreat arena combat combat-result gear'.split(),'仙途录 出关 擂台 备战 战果 藏剑阁'.split()):
    for f,kind in [('sword','较早档'),('sect0','后期档')]:
        trio(name+' · '+kind,'tour0 tour1 tour2',f+'-'+scene)
add('<h3>正式图标组件 · 独立尺寸对照</h3><a href="plate/marks.png"><img loading="lazy" src="plate/marks.png" alt="图标明暗底"></a></section>')
add('<section id="video"><h2>五　全程录像</h2><p>在浏览器中播放 WebM，或打开原文件。试战视频含开局、塔前、试装、原层再战、失利和重试。早期录像保留在全索引。</p><video id="player" controls playsinline></video><p id="which"></p>')
files=sorted(p.relative_to(root).as_posix() for p in root.rglob('*') if p.is_file() and p.name!='index.html')
for folder,title in [('portrait2','第一次温养与三印'),('hall2','锁定与化去'),('rites','从零雷到九雷'),('forgeRelease','改招、取消、落锤与重开'),('lessonFinal','八组课内操作'),('duel-final-fresh','全新开局'),('repeat','种子 17 · 换上再战'),('duel-final-42','种子 42 · 保留原装'),('duel-final-73','种子 73 · 换后撤回')]:
    add('<p>'+title+'　')
    for f in files:
        if f.startswith(folder+'/') and f.endswith('.webm'):
            label='手机' if 'phone' in f else '桌面'
            add(f'<a class="movie" href="{escape(f)}">{label}</a>　')
    add('</p>')
add('</section><section id="all"><h2>六　原始文件 · '+str(len(files))+'</h2><input id="q" placeholder="按目录、动作或后缀筛选"><p>含首轮失败、补测、合成输入、控制台与回归日志。验收所用记录见报告。</p><div id="more">')
for f in files:
    add(f'<a href="{escape(f)}">{escape(f)}</a>')
add('''</div></section><script>
const el=s=>document.querySelector(s),each=(s,f)=>document.querySelectorAll(s).forEach(f);
function change(phone){
 each('.line',r=>r.style.display=r.classList.contains('phone')===phone?'':'none');
 el('#ph').setAttribute('aria-pressed',phone);el('#pc').setAttribute('aria-pressed',!phone)
}
each('.cover button',b=>b.onclick=()=>{
  el('.cover a').href=el('.cover img').src='rites/phone-rites-'+b.dataset.stage+'.jpg';
  each('.cover button',n=>n.setAttribute('aria-pressed',n===b));
});
change(true);el('#ph').onclick=()=>each('.cover button',b=>b.onclick=()=>{
  el('.cover a').href=el('.cover img').src='rites/phone-rites-'+b.dataset.stage+'.jpg';
  each('.cover button',n=>n.setAttribute('aria-pressed',n===b));
});
change(true);el('#pc').onclick=()=>change(false);
each('a:has(img)',a=>a.onclick=e=>{e.preventDefault();el('dialog img').src=el('dialog a').href=a.href;el('dialog').showModal()});
el('dialog').onclick=e=>{if(e.target.tagName!='A')el('dialog').close()};
each('a.movie',a=>a.onclick=e=>{e.preventDefault();el('video').src=a.href;el('#which').textContent=a.innerText;el('video').play();el('video').scrollIntoView({block:'center'})});
el('#q').oninput=e=>each('#more a',a=>a.hidden=!a.textContent.toLowerCase().includes(e.target.value.toLowerCase()));
</script></html>''')
(root/'index.html').write_text('\n'.join(out))
