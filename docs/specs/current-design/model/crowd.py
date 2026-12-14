"""G1 六傀同源阵列。只校验几何、整次产能和清场，不是完整敌 AI。"""
from fight import *
from math import hypot
SHAPES={
 '溪径':[(1,0),(2,.2),(3,.1),(4,-.1),(5,.1),(6,0)],
 '堆叠':[(1.3,1.4),(.9,1),(1.2,2),(2,2.3),(2.4,.4),(2.8,.8)],
 '合围':[(2.4,0),(1.2,2.1),(-1.2,2.1),(-2.4,0),(-1.2,-2.1),(1.2,-2.1)],
 '浮桥':[(2.5,.2),(4,1.5),(4,3),(5,3.3),(6,3),(7,1.6)],
 '林隙':[(1,0),(1,.4),(-1,0),(-2,-.5),(0,2.2),(0,2.9)],
 '四散':[(2.6,0),(-1,-2),(0,3),(-5,2),(0,-6),(6.5,0)],
}
def hit(form,style,targets,kind,swing=0,locked=None,ver=2):
    """定点试桩，术式一段一个落点集。身在 (0,0)，距离以步计。"""
    if not targets:return [],None
    ids=sorted(targets,key=lambda i:(hypot(*targets[i]),i))
    i=ids[0];x,y=targets[i];d=max(1e-9,hypot(x,y)); 
    if locked is not None:x,y,d=locked
    def sep(a,b):
        return math.dist(targets[a],targets[b])
    def dot(j):
        a,b=targets[j];return (a*x+b*y)/d
    def radius(j):
        return hypot(*targets[j])
    def strip(j):
        a,b=targets[j];return abs(a*y-b*x)/d
    if form=='御剑':
        line=[j for j in ids if 0<=dot(j)<=8 and strip(j)<=.65][:3]
        if kind=='回':line.reverse()
        return list(zip(line,[100,85,70])), (x,y,d)
    if form=='斩岳':
        if radius(i)>3.2:
            if ver==0:return [],None
            return [(i,64 if kind=='劈' else 54)],None
        arc=[j for j in ids if radius(j)<=3.2 and dot(j)>=-.258819*radius(j)]
        return list(zip(arc[:4],[100,88,80,70])),None
    if form=='引雷':
        hops=[i]
        for _ in range(2):
            valid=[j for j in ids if j not in hops and sep(hops[-1],j)<=2.8]
            if not valid:break
            hops.append(min(valid,key=lambda j:(sep(hops[-1],j),j)))
        # 链优先，余电分向其他目标；独处才全返原敌。
        if kind=='余' and len(hops)>1:return list(zip(hops[1:]+[i],[100,80,40])),None
        return list(zip(hops,[100,65,50])),None
    if form=='千蛊':
        local=[j for j in ids if radius(j)<=3.1][:4]
        if not local:
            if ver==0:return [],None
            # 将整片雾离身，只到最早可见的小片
            local=[j for j in ids if sep(i,j)<=1.35][:3]
            return list(zip(local,[57,44,39])),None
        return list(zip(local,[100,85,75,60] if kind=='爆' else [100,75,65,50])),None
    if form=='星轨':
        band=[j for j in ids if 1.8<=radius(j)<=3.2]
        if kind=='束':
            if band and not style:return list(zip(band,[100,70,55])),None
            return list(zip(ids,[100,55] if style else [86,54])),None
        if band:
            start=swing%len(band); order=band[start:]+band[:start]
            return list(zip(order,[100,75,58,45])),None
        if ver==0:return [],None
        return [(i,67)],None
    raise ValueError(form)

def wave(shape,form,style,blood=140,ver=2):
    targets=dict(enumerate(SHAPES[shape]))
    hp=[blood*100]*len(targets)
    lock=None; early=0; seq=0; first=0; empty=0
    for t,_,k,c,b in timeline(form,style,0,0,100):
        if t>600:break
        if k in '来神':continue
        if k=='余' and (c==61 or style==0):c+=7
        hits,lock=hit(form,style,targets,k,seq,lock if k=='回' else None,ver)
        if k=='环':seq+=1
        empty+=not hits
        for j,val in hits:
            hp[j]-=c*val
            if hp[j]<=0:
                if t<20:early+=1
                if not first:first=t
                del targets[j]
        if not targets:break
    return dict(阵=shape,气血=blood,兵=form,势=STYLE[form][style],试版=ver,第一轮击破=early,
                首破秒=first/10 if first else '-',六破秒=t/10 if not targets else '-',空段=empty,未破=len(targets))

def test():
    a=[wave(sh,f,s,h,v) for sh in SHAPES for f in FORMS for s in range(2) for h in [100,140,180] for v in (0,2)]
    for v in (0,2):
        print('版',v,sum(x['未破']>0 for x in a if x['试版']==v),'未完')
    assert all(not x['未破'] for x in a if x['试版']==2)
    for sh in SHAPES:
        print(sh,[x['六破秒'] for x in a if x['气血']==140 and x['阵']==sh and x['试版']==2])
    to_csv('crowd',a)
if __name__=='__main__': test()

