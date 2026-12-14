"""H / L 的实物下界。五件白坯，平常功法，实付洗练，铭文同阶，总预算相同，主动触发均关。"""
from loadout import *
from itertools import combinations,combinations_with_replacement

# 顺序：攻、类、通、血、频率、暴、减、盾。各件至多两条不同，第三次以上同条是否有效为对照。
AFF={'诛强':(9,0,0,0,0,0,0,0),'剑芒':(0,0,0,0,0,6,0,0),
     '归元':(0,0,0,16,0,0,0,0),'镇心':(0,0,0,0,0,0,6,0),
     '行云':(0,0,0,0,6,0,0,0),'专劲':(0,10,0,0,0,0,0,0)}
INK={'太阳':(0,0,15,0,0,0,0,0),'太阴':(0,0,0,0,10,0,0,0),
     '回元':(0,0,0,0,0,0,0,0)}
def add(*rows):
    return tuple(map(sum,zip(*rows)))
def build(affs,ink,limit=5,ward=False):
    assert len(affs)==10 and max(Counter(affs).values())<=5 and len(ink)==5
    # 十阶匣，五件五星十淬，主副副三本练至登峰，命门与120淬。
    total=add((15,0,0,20,0,0,0,0),(30,40,0,40,0,0,0,0),(10,20,10,15,0,0,0,0),(0,0,0,15,0,0,0,0))
    for bag,rule in [(Counter(affs),AFF),(Counter(ink),INK)]:
        for name,n in bag.items():
            total=add(total,[x*min(n,limit) for x in rule[name]])
    return add(total,(0,0,0,0,0,0,0,27*int(ward)))
def test_slots(f):
    # 可行的逐件分组。最高重复五次，按序折半对合，不会同一件双同词。
    k=sorted(f)
    assert all(k[i]!=k[i+5] for i in range(5))
    return ' '.join(k[i]+'·'+k[i+5] for i in range(5))
def presets():
    mix=[
        ('锋锐',[5,5,0,0,0,0],5),
        ('厚守',[0,0,5,5,0,0],0),
        ('镇妖',[4,0,2,4,0,0],4),
        ('持衡',[3,2,1,3,0,1],3),
        ('偏锋',[2,0,0,5,1,2],4),
        ('速攻',[3,1,0,1,3,2],5),
        ('摧心',[2,2,0,3,1,2],3),
        ('不借速',[4,0,2,2,0,2],0),
    ]
    a=[]
    for name,items,z in mix:
        f=[k for n,k in zip(items,AFF) for j in range(n)]
        a.append((name,f,['太阴']*z+['太阳']*(5-z)))
    return a

def trials(limit=5,parry=0):
    out=[]
    for name,q,z in presets():
        for ward in (False,True):
            x=build(q,z,limit,ward)
            args=spec(10,2,x)
            for w in (850,1000):
                for f in FORMS:
                    r=[fight(w,f,s,**args,seed=n,parry=parry)[0] for s in range(2) for n in range(16)]
                    out.append(dict(方案=name,五器=test_slots(q),太阴数=z.count('太阴'),攻类通血速暴减护=' '.join(map(str,x)),
                         护=int(ward),化=parry,层=w,形=f,**args,胜=sum(a['结果']=='胜' for a in r),局=len(r),
                         甲胜=sum(a['结果']=='胜' for a in r[:16]),乙胜=sum(a['结果']=='胜' for a in r[16:]),
                         中秒胜=median([a['秒'] for a in r if a['结果']=='胜'] or [None])))
    return out
def short(a):
    for w in (850,1000):
        print('层',w)
        for name,q,z in presets():
            print(name,*[x['胜'] for x in a if x['方案']==name and x['层']==w])
def test():
    full=sum((trials(parry=k) for k in [0,1,2,40]),[])
    # 40 是120秒截面内每次提示都接。这里不生成额外胜率。
    to_csv('kits',full)
    summary=[]
    for name,q,z in presets():
        for w in (850,1000):
            for ward in (0,1):
                for n in (0,1,2,40):
                    x=[r for r in full if r['方案']==name and r['层']==w and r['护']==ward and r['化']==n]
                    assert len(x)==5
                    summary.append(dict(方案=name,王=w,护=ward,化=n,局=sum(i['局'] for i in x),
                       胜=sum(i['胜'] for i in x),**{r['形']:r['胜'] for r in x}))
    to_csv('kits-summary',summary)
    for w in (850,1000):
        for ward in (0,1):
            print(w,ward,[sum(x['胜'] for x in summary if x['王']==w and x['护']==ward and x['化']==n) for n in (0,1,2,40)])
    assert all(sum(x[f] for x in summary if x['王']==1000 and not x['护'] and x['化']==2)>0 for f in FORMS)
    assert all(max(Counter(l).values())<=5 for _,l,_ in presets())
    ramp=[]
    for w in (850,*CLIMB,1000):
        for e in (0,2):
            for name,q,z in presets():
                args=spec(10,2,build(q,z))
                tests=[fight(w,f,s,**args,seed=n,parry=e)[0] for f in FORMS for s in range(2) for n in range(16)]
                ramp.append(dict(层=w,方案=name,化=e,势压=pressure(w),血百份=floor_data(w)[2],局=len(tests),
                   胜=sum(v['结果']=='胜' for v in tests)))
    to_csv('ramp',ramp)
    print('六峰无护',[(w,sum(x['胜'] for x in ramp if x['层']==w and not x['化']),sum(x['胜'] for x in ramp if x['层']==w and x['化'])) for w in (850,*CLIMB,1000)])
    return summary
if __name__=='__main__': test()

