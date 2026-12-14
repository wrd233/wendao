"""九霄的筹备与逐次应对。给定已看透当前来势的前提，穷举用力分配。
输入考验了什么和付了多少，不推断玩家能不能读出招、愿不愿出手。"""
import itertools
from functools import lru_cache
from common import *

FORCE=(17,19,21,24,26,29,33,38,46)
# 三处承受，依次为身、地、时。每项适应法是一次在真实情形中解决过的变化。
TARGET=(0,1,2,2,0,1,1,2,0)
CHANGE=(0,1,2,1,2,0,2,0,1)
SIGN=(1,-1,1,-1,1,-1,-1,1,-1)
NAMES='身地时'
OPS='承引消'
PATCHES=((70,50,7),(68,45,7),(68,40,7))
CHARGE=3600   # 正常一份所用库存神识

def points(mask, i):
    return bool(mask & 1<<i)

def discharge(i, method, mask, perfect, covered, failed=False,patch=2):
    """对应的识份、三路剩余冲击、可用余雷。方法从已知条件推演。"""
    ordinary,learned,guard=PATCHES[patch]
    a=TARGET[i]; sign=SIGN[i]
    b=(a+sign)%3
    incoming=FORCE[i]
    solved=points(mask,i)
    cost=0
    x=[0,0,0]
    if method==0:
        x[a]=incoming
    if method==1:
        # 将整股余势疏到邻路。命中抵销量的另一半只能给正在使用的同一件作品。
        cost=1
        x[b]=ceildiv(incoming*(learned if solved else ordinary),100)
    if method==2:
        cost=1 if points(perfect,i) else 3 if solved else 4
    if failed:
        x=[0,0,0]
        x[a]=incoming
    # 预先备置、实有的护持，即使主动判断失准仍可保全。不能用外力代为署证。
    if points(covered,i):
        x=[max(0,v-guard) for v in x]
    spare=0 if method!=1 or failed else (incoming-ceildiv(incoming*(learned if solved else ordinary),100))//2
    return cost,tuple(x),spare

def options(mask=0,perfect=0,covered=0,patch=2):
    return [[discharge(i,m,mask,perfect,covered,patch=patch) for m in range(3)] for i in range(9)]

@lru_cache(maxsize=1024)
def solve(mask=0,perfect=0,covered=0,hp=44,budget=9,patch=2):
    """精确枚举已识别的三种施法。任何一路不能降到 0，首要目标为胜，次为共同余量、剩识。"""
    opts=options(mask,perfect,covered,patch)
    best=None
    count=[0,0]
    def go(i,s,h,plays):
        nonlocal best
        if i==9:
            count[0]+=1
            if min(h)<=0:return
            count[1]+=1
            score=(min(h),s,sum(h),plays,h)
            if best is None or score>best: best=score
            return
        for m,(c,d,_) in enumerate(opts[i]):
            if c<=s: go(i+1,s-c,(h[0]-d[0],h[1]-d[1],h[2]-d[2]),plays+OPS[m])
    go(0,budget,(hp,hp,hp),'')
    return dict(legal=count[0],passed=count[1],best=best)


def known(axes):
    return sum(1<<i for i in range(9) if CHANGE[i] in axes)

def simulate(plays,mask,perfect,covered,hp,budget,errors=0,unit=CHARGE):
    left=[hp]*3
    out=[]
    for i,op in enumerate(plays):
        cost,x,spare=discharge(i,OPS.index(op),mask,perfect,covered,points(errors,i))
        if cost>budget: break
        budget-=cost
        left=[u-v for u,v in zip(left,x)]
        out.append(dict(劫=i+1,雷=FORCE[i],来处=NAMES[TARGET[i]],变=NAMES[CHANGE[i]],
                        应=op,付识=cost*unit,身=left[0],地=left[1],时=left[2],余份=budget,
                        余雷=spare,是否本人解=not points(errors,i)))
        if min(left)<=0: break
    return out

def checks():
    # 主循环、只看眼前、完全不准备与一理登峰。所有支持向量都有明确含义。
    configs={'普通不足':(0,0,0,44,9),'知变但最低根基':(511,0,0,44,9),
             '只易身':(known({0}),0,0,48,10),
             '身地二变':(known({0,1}),0,7,48,10),
             '三变三助':(511,0,7,48,10),
             '临时外援铺满':(0,0,511,48,10),
             '一理极致':(511,511,0,44,9),
             '两变合用':(511,known({0}),7,48,10)}
    rows=[]
    for name,cfg in configs.items():
        for patch,p in enumerate(PATCHES):
            result=solve(*cfg,patch=patch)
            b=result['best']
            rows.append(dict(案=name,版本=patch,引未熟=p[0],引熟=p[1],几处有据=cfg[0].bit_count() if hasattr(int,'bit_count') else bin(cfg[0]).count('1'),
                         耐受=cfg[3],可调=cfg[4],可付序列=result['legal'],可过=result['passed'],
                         最稳=b[3] if b else '',最弱余量=b[0] if b else '—'))
    assert all(len({(TARGET[i],CHANGE[i]) for i in range(9)})==9 for _ in [0])
    assert not solve(511,patch=0)['best'] and not solve(511,patch=1)['best']
    assert solve(511)['passed']==8
    assert not solve(0)['best']
    walk=[]
    for key in ['知变但最低根基','三变三助','一理极致','两变合用']:
        cfg=configs[key]
        b=solve(*cfg)['best'];assert b
        run=simulate(b[3],*cfg)
        assert tuple(run[-1][k] for k in NAMES)==b[4]
        walk.extend([dict(案=key,**r) for r in run])
    perfect=simulate('消'*9,511,511,0,44,9)
    assert len(perfect)==9 and all(p['身']==44 and p['地']==44 and p['时']==44 and not p['余雷'] for p in perfect)
    # 同样存活，少了一次本人判断仍不应登仙
    err=simulate('消'*9,511,511,0,44,9,errors=1)
    assert len(err)==9 and err[0]['身']>0 and not err[0]['是否本人解']
    to_csv('thunder',rows)
    to_csv('thunder-trace',walk)
    return rows

if __name__=='__main__':
    checks()


@lru_cache(maxsize=4096)
def audition(mask=0,perfect=0,covered=0,hp=44,budget=9,keep=2):
    """有限排演。每一步留下 keep 条余地大的分支，不能看未来，选错可全败。
    同一余量与份数只留一条。记实际需要比较的候选数，代替把穷举最优当真人。"""
    opts=options(mask,perfect,covered)
    states={((hp,hp,hp),budget):''}
    visited=0
    for i in range(9):
        alt={}
        for (h,s),prev in states.items():
            for m,(c,d,_) in enumerate(opts[i]):
                if c>s: continue
                left=tuple(a-b for a,b in zip(h,d))
                visited+=1
                if min(left)<=0:continue
                alt.setdefault((left,s-c),prev+OPS[m])
        if not alt: return '',i+1,visited
        def value(k):
            h,s=k
            # 看最薄处、总体与余识。第九劫没有再留份的必要。
            return (sum(h)+min(h)+(0 if i==8 else 14)*s,min(h),s)
        states={k:alt[k] for k in sorted(alt,key=value,reverse=True)[:keep]}
    return next(iter(states.values())),9,visited

