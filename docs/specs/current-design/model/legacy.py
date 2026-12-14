"""N–R 的边界试演，均为设计候选。"""
from itertools import product
from common import *
def abyss(n,k,form,kit,v):
    band=(n-1)//15
    z=0x732bd
    h=((band^z)*0x45d9f3b)&0xffffffff
    t=(h^(h>>16))%3
    w=(band+z)%4
    armor=((61,21,38,31),(20,73,37,48))[form=='千蛊'][w]
    res=max(0,min(60,armor-kit))
    # 无暴无神通，每2秒一式合2A，受击与出手同刻先出手
    power=38000*(100+v*k)//100
    a=power*(100+kit)//100
    p=(23000+450*n)*(100+max(0,n-75))//100
    hp=p*(14 if n%5==0 else 8)*(103,108,128)[t]//100
    enemy=p*(108,132,112)[t]//100
    d=(200*a*(100-res))//10000
    beats=ceildiv(hp,d)
    hits=((beats*200-1)*(124,106,108)[t])//20000
    return dict(版=v,层=n,阶=k,兵=form,准备=kit,势压=p,护=('玄骨','净厄','镇岳','落星')[w],候=('流风','晦雷','玄潮')[t],
        式=beats,受击=hits,胜=int(hits*enemy<10*power*(100+kit)//100 and beats<=60))
def rescue(risk,aid,retreat,important,allow):
    if risk<=2+2*aid:return '获救'
    if retreat:return '伤退'
    if important and not allow:return '待援'
    return '未救'
def test():
    a=[]
    for risk,aid,esc,imp,yes in product(range(1,7),range(3),range(2),range(2),range(2)):
        x=rescue(risk,aid,esc,imp,yes)
        if imp and not yes:assert x!='未救'
        a.append(dict(险=risk,另援=aid,可退=esc,深缘=imp,已许=yes,结局=x))
    to_csv('rescue',a)
    b=[]
    for willing,owner,origin,seen,believe,release in product(range(2),repeat=6):
        # 再任需本地已认可、本人愿意。回赠另查，非重新掌库。
        grant=bool(owner and willing)
        power=bool(origin and seen and believe and release)
        assert not (power and not seen)
        b.append(dict(现主愿赠=willing,可处分=owner,开山=origin,已认=seen,当地认可=believe,愿复掌=release,实赠=int(grant),复掌=int(power)))
    to_csv('return-rights',b)
    # 每层一次，域奖按越过时阶位，与读取批数无关
    rows=[]
    for v in (0,25,12):
        for n in range(1,76):
            k=(n-1)//15
            for f,kit in product(('御剑','千蛊'),(0,15,30,45,60)):
                rows.append(abyss(n,0 if not v else k,f,kit,v))
    to_csv('abyss',rows)
    for v in (0,25,12):
        print(v,[(g,sum(r['胜'] for r in rows if r['版']==v and r['准备']==g)) for g in (0,15,30,45,60)])
    def bonus(start,last,rank):
        return sum((8*(100+15*rank))//100 for n in range(start+1,last+1) if not n%15)+3*(start==0 and last>0)
    b=0;src=0;log=[]
    for n in list(range(1,76))+list(range(1,76)):
        paid=bonus(b,max(n,b),(n-1)//15)
        src+=paid
        b=max(b,n)
        log.append(dict(层=n,已胜=b,新得=paid,总得=src))
    assert src==sum(bonus(i*15,(i+1)*15,i) for i in range(5))
    assert all(x['新得']==0 for x in log[75:])
    to_csv('abyss-ledger',log)
    print(src)
if __name__=='__main__':test()
