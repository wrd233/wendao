"""极处的两种取证。一个临场之变有实际反例，或在只有一次修正机会时保住全局。
所有盲排均为策略实验，不表示真实胜率。穷举仅用作独立验算。
"""
from common import *
from proof import ACTIONS,SITUATIONS,PATHS,grid,search
from random import Random
from functools import lru_cache
from itertools import combinations,product

ENUM={'宗':(0,1,3),'星':(0,1),'商':(2,),'脉':(3,)}
def line(a):
    return ''.join(map(str,a))

def units(dao,a,b):
    return sum(int(x!=y) if i in ENUM.get(dao,()) else abs(x-y)
            for i,(x,y) in enumerate(zip(a,b)))

@lru_cache(None)
def winners(d,n):
    return tuple(a for a,out in grid(d,SITUATIONS[n]).items() if all(out))

@lru_cache(None)
def witness(d,n,j):
    """只变一个当下条件。有在对照处成立却在这里失效的方法，表明此处的变化动了真约束。"""
    return next((a for a in winners(d,n^(4>>j)) if a not in winners(d,n)),None)

def scope(d,axes):
    if len(axes)==1:n=4
    elif d=='剑':n=5 # 逆流变顺，不能再盲增剑势
    else:n=(6 if len(axes)==2 else 7)
    assert all(witness(d,n,j) is not None for j in axes)
    return n

@lru_cache(None)
def policy(d,n,stance):
    # 只差一个选择或一档力。保留其它可用支路供手选。
    return tuple(sorted((x for x in winners(d,n) if units(d,stance,x)<=1),
                      key=lambda a:(units(d,stance,a),a)))

@lru_cache(None)
def root(d,stance):
    return tuple(i for i in range(8) if policy(d,i,stance))

@lru_cache(None)
def viable(d):
    return tuple(a for a in ACTIONS if len(root(d,a))==8)

def propose(d,seed,how):
    """四种解题方法。证伪后能排除什么？一次探索返回真正检视过的设法。
    0 每次只取眼下能用之法 1 盲排 2 用已知反例排除在该处也必败的方案 3 同时看两处。
    评价以现有势与备选的九宫为准，可用已知环境排演，未知实际来势不参与试序。
    """
    rng=Random(seedkey(d,seed,'排案'))
    todo=list(ACTIONS)
    rng.shuffle(todo)
    if how==0:todo=[x for x in todo if x in winners(d,0)]
    signals=list(range(8));rng.shuffle(signals)
    checks=[]
    while todo:
        a=todo.pop(0)
        failed=[i for i in signals if i not in root(d,a)]
        checks.append((a,failed[:max(1,how-1)]))
        if not failed:return checks,True
        if how>=2:todo=[x for x in todo if all(i in root(d,x) for i in failed[:how-1])]
    return checks,False

@lru_cache(None)
def most_held(d,limit):
    # 以自己所熟的一处为锚看单调调参的上限。未覆盖某种就不能说都能救。
    return max(len(root(d,a)) for a in winners(d,limit))

def build(d,seed,how=2):
    checks,ok=propose(d,seed,how)
    if not ok:return checks,{}
    a=checks[-1][0]
    table={i:policy(d,i,a)[0] for i in range(8)}
    assert all(units(d,a,v)<=1 and v in winners(d,i) for i,v in table.items())
    return checks,table

def checks(samples=128):
    rows=[];cases=[];strategies=[];evidence=[]
    for d in PATHS:
        roots=viable(d)
        assert 0<len(roots)<len(ACTIONS)
        fixed=set.intersection(*(set(winners(d,i)) for i in range(8)))
        assert not fixed
        # 逐个检查所有普通解与备选，只显示一个推荐。入微另验唯一。
        ok={i:sum(a in winners(d,i) for a in roots) for i in range(8)}
        all_choices=[]
        for a in roots:
            branches=[policy(d,i,a) for i in range(8)]
            for i,b in enumerate(branches):
                assert b
                assert all(v in winners(d,i) and units(d,a,v)<=1 for v in b)
            all_choices.append(math.prod(map(len,branches)))
        rows.append(dict(路径=d,定死不变能守八况=len(fixed),可作起势=len(roots),
                        起势总数=len(ACTIONS),名义局能过=len(winners(d,0)),
                        只从名义胜局挑起势能通盘=ok[0],完整应变表数=sum(all_choices),
                        一张有解的起势=line(roots[0])))
        for i in range(8):
            b=policy(d,i,roots[0])
            cases.append(dict(路径=d,起势=line(roots[0]),处境=line(SITUATIONS[i]),
                         终局选择=line(b[0]),修正量=units(d,roots[0],b[0]),可选数=len(b)))
        for m in (1,2,3):
            axes=tuple(range(m));n=scope(d,axes)
            for j in axes:
                a=witness(d,n,j);old=n^(4>>j)
                assert a in winners(d,old) and a not in winners(d,n)
                evidence.append(dict(路径=d,合看=m,所变='身地时'[j],旧=line(SITUATIONS[old]),今=line(SITUATIONS[n]),
                                   旧可今不可=line(a),今可=line(winners(d,n)[0])))
        for mode,k in enumerate(('沿用名义胜解起势','未经对照','每次查一处反例','同时对照两处')):
            attempts=[]
            for seed in range(samples):
                steps,table=build(d,seed,mode)
                if table:assert steps[-1][0] in roots
                attempts.append(len(steps) if table else None)
            strategies.append(dict(道=d,策略=k,**dist(attempts)))
    to_csv('reach',rows)
    to_csv('policy',cases)
    to_csv('counter',evidence)
    to_csv('method',strategies)
    return rows,strategies

if __name__=='__main__': checks()
