"""U1 编排。冻结编排种与敌表，首领奖励另用 I3。"""
from crowd import SHAPES
from fight import *
from itertools import product
env="""山狼 木盾卒 飞鼠 青骨
焰雀 炉卫 吐炭童 火晶
冰獭 蚌卫 雪翎 寒髓
蛭群 沼甲 纱蛾 毒藤
断锋 背匣人 悬刃 剑锈
奔电 引雷柱 云鸦 雷晶
夜游魂 纸甲 冥灯 烬芯
隙兽 界碑 游针 空纹
逐浪鲛 负舟螺 射潮蚌 潮珠
溺影 锚卒 投索人 舟钉
食日犬 执旌者 落羽 日砂
星驹 残台 候箭 星屑
春蚕 秋蜕 逆种 年轮
追影客 守门石 问路人 素墨""".splitlines()
def make():
    out=[];seen=[];kinds=set()
    candidates=list(product(SHAPES,('追挡射','追追挡','追射射','挡挡射','追挡挡'),('同至','后至','分流')))
    for row in table():
        w=row['层'];d=zone(w);start=END[d-1] if d else 0
        n=w-start;length=END[d]-start
        a,b,c,item=env[d].split()
        if w%5:
            shape,roles,tempo={1:('溪径','追挡射','同至'),2:('合围','追追挡','同至'),3:('浮桥','追射射','后至'),4:('林隙','挡挡射','分流')}.get(w,(None,)*3)
            if not shape:
                legal=[q for q in candidates if q not in seen[-36:] and q[0]!=seen[-1][0] and q[1:]!=seen[-1][1:]]
                shape,roles,tempo=legal[seedkey(812,w)%len(legal)]
            seen.append((shape,roles,tempo));kinds.add(seen[-1])
            foes='、'.join(dict(追=a,挡=b,射=c)[r] for r in roles)
            tag='预示' if n==length-1 else '变势' if n*3>length*2 else '显形' if n*3>length else '初见'
        else:
            shape,roles,tempo='独镇','王','右中'
            foes=row['首领'] if row['首领']!='巡王' else (a,b,c)[w//5%3]+'首'
            tag='吐息' if w==5 else '相位'+str(d+1)
        out.append({**row,'阵形':shape,'职责半队':roles,'敌':foes,'入阵':tempo,'域法':tag,'核心样品':item if w==END[d] else ''})
    assert len(seen)==800 and sum(r['初遇需赴战'] for r in out)==8
    assert all(x not in seen[max(0,i-36):i] for i,x in enumerate(seen))
    to_csv('encounters',out)
    print('阵形职责时序组合',len(kinds),'域内独有',sum(len({(r['阵形'],r['职责半队'],r['入阵']) for r in out if r['域']==z and r['首领']=='群'}) for z in ZONES))
if __name__=='__main__':make()
