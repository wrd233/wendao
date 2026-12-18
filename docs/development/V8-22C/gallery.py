"""Create a local, dependency-free comparison index from the three evidence passes."""
from pathlib import Path
import json, sys
root=Path(sys.argv[1])
def only(pattern):
    matches=list(root.glob(pattern))
    assert len(matches)==1,(pattern,matches)
    return matches[0].relative_to(root).as_posix()
html=['''<!DOCTYPE html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>山中第一日 · V8-22C 对照</title>
<style>body{margin:4vw;background:#0c191d;color:#cedbd1;font:16px/1.7 system-ui}h1,h2,h3{font-family:serif;color:#e8cb92}a{color:#a9ded1}
main{display:grid;grid-template-columns:repeat(3,minmax(240px,1fr));gap:1vw;overflow:auto}figure{margin:0}img{width:100%;max-height:74vh;object-fit:contain;object-position:top left}nav{position:sticky;top:0;padding:.6em;background:#0c191df5;border-bottom:1px solid #567}nav a{margin-right:1.5em}summary{cursor:pointer;color:#ecd49a}</style>
<h1>山中第一日</h1><p>《问鼎长生录》V8-22C　·　点图查看原尺寸，横向依次为输入快照、第一轮与精修轮。手机为触摸模拟。</p>
<nav><a href="#phone">手机</a><a href="#desktop">桌面</a><a href="#extras">反例与帮助</a><a href="UX.md">验收说明</a></nav>
<p>前三列均从空档进入，录制时间、被动灵气和战斗帧有差异。原版第五层需离场寻找装备，再进塔已到第十层。后两列在原地比较并重战第五层。下方专项按同名构造档对齐。</p>''']
def row(label,paths,counts=()):
    html.append('<h3>'+label+'</h3><main>')
    for n,(caption,p) in enumerate(zip(['输入快照','第一轮','精修轮'],paths)):
        p=only(p)
        count=f'　{counts[n]} 字符' if counts else ''
        html.append(f'<figure><figcaption>{caption}{count}</figcaption><a href="{p}"><img alt="{label}" loading="lazy" src="{p}"></a></figure>')
    html.append('</main>')
def read(p):
    return json.loads((root/p).read_text())
for index,device in [(1,'phone'),(0,'desktop')]:
    heading='390 × 844　触摸' if index else '1280 × 800　桌面'
    html.append(f'<h2 id="{device}">{heading}</h2>')
    for path,label in [('round1','第一轮'),('final','精修轮'),('keep','保留'),('undo','换回')]:
        html.append(f'<a href="{path}/{device}.webm">{label}录像</a>　')
    data=[{r['name']:r['text'] for r in read(f'{p}/{device}.json')['log'] if 'name' in r} for p in ('round1','final')]
    for n,title in zip('home qi node opened back tower fight five compare decision retry homeAgain quests'.split(),
                      '初见仙山 吐纳 灵海穴 开穴后 归山指路 塔门 第一战 五层战果 试装 确认 再战 再次归山 仙途录'.split()):
        base=('equip' if n=='decision' else n)+str(index)
        texts=[read('before/'+base+'.json')['text']]+[d[n] for d in data]
        row(title,[f'before/{base}.jpg']+[f'{p}/{device}-{n}.jpg' for p in ('round1','final')],[len(''.join(t.split())) for t in texts])
    for name,title in [('noBreath/02','不吐纳跨境后的章页'),('sword/02','持剑破境'),('tower5/02','拓印之前'),('dew119/01','凝露 119'),('return8h/01','离开八小时'),('return8h/02','出关明细')]:
        row(title,[f'quest-{p}/{device}-{name}-*.jpg' for p in ('before','first','final')])
    for name,title in [('gold-arena-prize','擂台'),('gold-first-receipt','首胜'),('gold-old-head-open','旧匣'),('original-gold-three-originals','三选一'),('original-foundation-owned-but-locked','已持有，境界未到'),('tower-five-new-blade-preview','试刀'),('tower-five-old-floor-no-regrant','旧层不重发'),('tower-45-tower-settlement','败退')]:
        mid='tower-one' if name.startswith('tower') else 'arena-runs'
        row(title,[f'{p}/items-{"round1" if p==mid else ""}*/{device}-{name}.jpg' for p in ('beforeB',mid,'items-final')])
html.append('<h2 id="extras">专项</h2>')
for path,label in [('help-final','问号、聚光与重看'),('power-rich','丰富'),('power-eco','节能'),('power-still','静态'),('edge4','满炼与暂停'),('makeup','补结八灵石'),('recovery','加载中断与重返'),('reward-browser','写入失败'),('quest-final','章节与归来'),('fixed','固定奖励抢占容量'),('quest-extra','换回旧剑')]:
    html.append(f'<details><summary>{label}</summary><main>')
    for p in sorted((root/path).rglob('*.jpg')):
        fn=p.relative_to(root).as_posix()
        html.append(f'<figure><a href="{fn}"><img loading="lazy" src="{fn}" alt="{p.stem}">{p.stem}</a></figure>')
    html.append('</main></details>')
(root/'index.html').write_text('\n'.join(html)+'</html>')
