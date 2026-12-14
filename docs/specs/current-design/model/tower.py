"""乘势与实际阻挡。只对冻结兵形和同一居中守位做差。"""
from fight import *
def journey(wait,rate=4,limit=1800,parts=1):
    # 已于32层。前28次临时增幅，61起还原筑基初。
    left=0
    def go(start,end):
        nonlocal left
        elapsed=0
        for w in range(start,end+1):
            a=480 if w<=60 else 280
            b=fight(w,style=1,atk=a,body=a)[0]
            road=30 if w%5 else 60
            used=min(left,road)
            left-=used
            elapsed+=road-used+round(b['秒']*10)/10
            if b['结果']=='败':return elapsed,w-1
        return elapsed,end
    gate=round(go(33,49)[0]*10)
    assert gate>0
    for i in range(parts):
        left=min(limit,rate*(wait*(i+1)//parts))
    after,last=go(51,80)
    assert last==62
    win=fight(style=1)[0]['秒']
    # 有另一份可续供给为独立采样；只有一次借势时，按实际失去它的60层结算点截止。
    elapsed=0;credit=min(limit,rate*wait)
    for w in range(51,61):
        road=30 if w%5 else 60
        used=min(credit,road);credit-=used
        elapsed+=10*(road-used)+round(fight(w,style=1,atk=480,body=480)[0]['秒']*10)
    assert fight(50,style=1,atk=280,body=280)[0]['结果']=='败'
    active=max(0,288000-gate-wait*10-round(win*10))
    return dict(等秒=wait,倍=rate,限=limit,抵路秒=min(limit,rate*wait)-left,余=left,
       到关秒=gate/10,首胜秒=round(gate/10+wait+win,1),再走至败秒=round(after,1),已过=last,
       独立续守寒髓=active//3000,限借寒髓=min(active,elapsed)//3000,借力余秒=elapsed/10,八时常业=720)
def compare():
    rows=[]
    for h in (0,60,120,600,3600,14400,28800,86400):
        for r in (0,1,4,8):
            a=journey(h,r)
            assert a==journey(h,r,parts=137)
            rows.append(a)
    to_csv('gate',rows)
    out=[]
    for w in END:
        for pc in (70,85,100,115,130,150):
            a=pressure(w)*pc//100
            for f in FORMS:
                for k in range(2):
                    b=fight(w,f,k,atk=a,body=a)[0]
                    out.append(dict(层=w,形=f,势=k,相对=pc,胜=int(b['结果']=='胜')))
    to_csv('estimate',out)
    for p in (100,115,130,150):
        print(p,sum(i['相对']>=p and not i['胜'] for i in out),sum(i['相对']<p and i['胜'] for i in out))
    for x in rows:
        if x['倍']==4:print(x)
if __name__=='__main__':compare()
