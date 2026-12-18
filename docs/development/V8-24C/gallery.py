"""Build an offline index alongside the browser captures, never change the captures."""
from pathlib import Path
import sys, html
from urllib.parse import quote
root=Path(sys.argv[1])
archived=set()
if len(sys.argv)>2:
    import zipfile
    with zipfile.ZipFile(sys.argv[2]) as z: archived=set(z.namelist())
parts=['''<!DOCTYPE html><html lang="zh"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>藏锋于山 · 实机记录</title>
<style>body{background:#071218;color:#e5d9bb;margin:auto;max-width:1440px;font:16px/1.65 serif;padding:3vw}h1{font-size:40px;letter-spacing:.15em}h2{border-top:1px solid #986e45;padding-top:22px;margin-top:44px}a{color:#91d9c0}section{display:flex;flex-wrap:wrap;gap:14px}figure{margin:0;flex:1 1 290px;max-width:670px}video,img{display:block;width:100%;max-height:620px;object-fit:contain;background:#04090c}figcaption{padding:6px 0}</style>
<h1>藏锋于山</h1><p>V8-24C · Chromium 实机录屏与截图。点击画面查看原尺寸。手机 390 × 844，桌面 1280 × 800。42、73 两组录像为半分辨率，截图保持原尺寸。</p>
<p><a href="ACCEPTANCE.md">验收记录</a>　<a href="handoff.md">复跑与接线</a>　<a href="observed.json">六组实测摘要</a></p>''']
def block(title,files):
    parts.append('<h2>'+html.escape(title)+'</h2><section>')
    for path in files:
        if not (root/path).is_file() and path not in archived: continue
        link=quote(path)
        tag='<video controls preload="none" src="'+link+'"></video>' if path.endswith('webm') else '<a href="'+link+'"><img loading="lazy" alt="'+html.escape(path)+'" src="'+link+'"></a>'
        parts.append('<figure>'+tag+'<figcaption>'+html.escape(path)+'</figcaption></figure>')
    parts.append('</section>')
for dev in ['phone','desktop']:
    def views(title,seq):block(title,[d+'/'+dev+'-'+f+'.jpg' for d,f in seq])
    views('首屏 · 基点、横剑构图、第一轮和定稿', [('before','hall1'),('composition','alternative'),('first','hall1'),('regular','hall1')])
    for t,f in [('第五层','five'),('得失','compare'),('选择','decision'),('原层再战','result')]:
        views(t,[(d,f) for d in ['baseJourney','firstJourney','s17','s42','s73','fresh']])
    views('从丹田到破境 · 修正登塔误跳过后',[('fresh',f) for f in ['home','node','tower','five','compare','same','decision','homeAgain']])
    views('同名三件 · 温养、试战与重载',[('regular',f) for f in ['growth','cost','three','trialr2','hall20','hall29']])
    views('过劫 · 高阶测试档，神识和器魄为初始条件',[('ritual',f) for f in ['inscribe','scar','vow','bound','zero','story','storm','installed']])
    views('同名消耗 · 锁定第一炉，化去第二炉',[('donor',f) for f in ['three','protected','sacrifice','star']])
    views('九次过劫 · 高阶材料档',[('nine','scar'+str(i)) for i in range(1,10)]+[('nine','nine'),('nine','hall75')])
    views('借还与赠徒 · 初始通过正式收徒动作准备',[('pupil',f) for f in ['new','loan','return','offer','given','proof']])
    views('牵引 · 测试档先领取丝剑再入塔',[('silk',f) for f in ['silk','frontier','pull','fitted']])
    views('失利与重战',[(d,f) for d in ['s17','s42','s73'] for f in ['manualOutcome','manualAgain']])
    block('连续录像 · '+dev,[d+'/'+dev+'.webm' for d in ['fresh','nine','ritual','s17','s42','s73','before','first','second','baseJourney','firstJourney','donor','rite1','riteFinal']])
for d,t in [('verifiedOffline','功耗与断网刷新'),('recheck','旧档、出关和任务'),('lessons','场景与七道'),('controlledTrial','同敌比较'),('rite2','第二轮 · 桌面确认失效样本'),('modes','修正前 · Esc 误归山')]:
    block(t,[str(f.relative_to(root)) for f in sorted((root/d).rglob('*.jpg'))])
(root/'index.html').write_text(''.join(parts)+'</html>',encoding='utf8')
