"""G4 统一预算与上界检验。各列按百分点，非特定旧档或引擎。"""
from fight import *
from params import *
from itertools import product

# 攻、类伤、神通、血、频率、暴率、减伤、护层
# 软折先以千分之一百分点计，整实效只有派生到动作时舍尾
REFS={'素手':(0,0,0,0,0,0,0,0),
  '平常':(20,12,0,32,4,3,6,0),'专长':(41,48,8,66,14,13,14,0),
  '护阵':(45,46,18,151,5,8,33,27),'疾势':(73,72,20,56,44,27,9,0),
  '破关':(96,110,47,126,33,27,28,27),'极攻换命':(130,138,82,39,65,48,7,0),
  '全满假物':(99999,)*8}
def soft(x,c):
    assert x>=0 and c>0
    return x if x<=c else roundDown(c+c*(x-c)/(x+c))
def roundDown(v):
    return math.floor(v*1000)/1000
def spec(r,s,row):
    a,m,g,b,z,k,h,l=row
    p=BASE[r]*(100+8*s)//100
    total=int(100000+round(soft(a,85)*1000))
    def power(x,c):return p*total*(100000+round(1000*soft(x,c)))//(100000**2)
    return dict(atk=power(m,65),ultimate=power(g,65),body=p*(100000+round(1000*soft(b,115)))//100000,
          speed=100+int(soft(z,38)),crit=min(60,int(soft(k,36))),guard=min(48,int(soft(h,32))),shield=min(60,l))
def full():
    out=[]
    for r in (2,3,4,5,6,7,8,9,10,11):
        for s in ((0,2) if r in GREAT else (0,)):
            for name,row in REFS.items():
                build=spec(r,s,row)
                for f in FORMS:
                    # 逐域准入，实败才停，不用境界放行。中路无移动。
                    results=[]
                    for seed in range(16):
                        top=0
                        for w in END:
                            if any(fight(w,f,i,seed=seed,**build)[0]['结果']=='胜' for i in range(2)):
                                top=w
                            else:break
                        results.append(top)
                    out.append(dict(境=r,重=s,组=name,兵=f,**build,**dist(results)))
    to_csv('loadout',out)
    return out
def challenges():
    milestones=[]
    for r in (3,8,10):
        for f in FORMS:
            for name,row in REFS.items():
                a=spec(r,2,row)
                for level in ((50,105,160) if r==3 else (430,520,615) if r==8 else (720,850,1000)):
                    hits=[fight(level,f,style,seed=n,**a)[0] for style in (0,1) for n in range(32)]
                    milestones.append(dict(境=r,兵=f,组=name,王=level,局=len(hits),
                        胜=sum(v['结果']=='胜' for v in hits),**dist([v['秒'] if v['结果']=='胜' else None for v in hits])))
    to_csv('loadout-attack',milestones)
    return milestones

def test():
    for c in (85,65,115,38,36,32):
        assert all(soft(i,c)<=soft(i+1,c)<2*c for i in range(2000))
    a=full();b=challenges()
    for name,row in REFS.items():
        print(name,spec(10,2,row),[x['胜'] for x in b if x['王']==1000 and x['组']==name])
    print(len(a),len(b))
if __name__=='__main__':test()

