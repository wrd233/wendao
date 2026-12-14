"""G2/G3 按同一对局结个人名次、场内丹与连斩。验证拆单等价和首赏。"""
from common import *
from itertools import permutations,product
from collections import Counter

def purse(tier,beaten,crown,best,need=True):
    # 每名对手的可兑现总额，与通关顺序无关
    fund=(48,90,180,300)[tier]
    full=beaten and (not need or crown)
    return (fund*int(full)+fund*2//5*int(beaten and not full)+fund*best//5,
            (tier+1)*int(full)+best,2*best,int(full))

def crowncheck():
    out=[]
    for t,required in product(range(4),range(2)):
        for order in permutations(range(5)):
            past=0; win=crown=False; prev=(0,0,0,0)
            for i,level in enumerate(order):
                win=True;crown=crown or level>0;past=max(past,level)
                cash=purse(t,win,crown,past,required)
                gain=tuple(b-a for a,b in zip(prev,cash))
                assert min(gain)>=0
                if t==2 and required and order in ((0,1,2,3,4),(4,0,2,1,3)):
                    out.append(dict(顺=''.join(map(str,order)),局=i+1,约=level,实得石=gain[0],
                        令=gain[1],洗=gain[2],完整首礼=gain[3],已取石=cash[0]))
                prev=cash
            assert prev==purse(t,1,1,4,required)
    return out

def bounty(n,m):
    # 不随境界抬升。m=历世单链最长，n=历世符合真实挑战的胜轮
    return (min(n,20)*6+(45 if m>=5 else 0)+(60 if m>=10 else 0)+(90 if m>=20 else 0),
            min(n,20)//4+(2 if m>=5 else 0)+(3 if m>=10 else 0)+(4 if m>=20 else 0),
            min(n,20)//2+int(m>=5)+2*int(m>=10)+3*int(m>=20))

def run(g):
    n=m=0;ret=[0,0,0]
    for a in g:
        old=bounty(n,m)
        n+=a;m=max(m,a)
        now=bounty(n,m)
        ret=[x+y-z for x,y,z in zip(ret,now,old)]
    return dict(段='+'.join(map(str,g)),总胜=n,最多=m,石=ret[0],令=ret[1],洗=ret[2])
def ways(n=20):
    # 所有切法的可达 (总胜,最长) 状态。逐边检查差额与合段。
    w=Counter({(0,0):1})
    for i in range(n):
        for s in range(i+1):
            if (i,s) not in w:continue
            for j in range(1,n-i+1):
                z=max(s,j);g=bounty(i+j,z)
                assert all(a>=b>=c for a,b,c in zip(bounty(i+j,i+j),g,bounty(i,s)))
                w[(i+j,z)]+=w[(i,s)]
    assert sum(w[(n,i)] for i in range(n+1))==2**(n-1)
    return [dict(总胜=n,最长=m,不同切法=w[n,m],石=bounty(n,m)[0],令=bounty(n,m)[1],洗=bounty(n,m)[2]) for m in range(1,n+1)]

def pills(pair,consent,blocked,dead):
    # (group,u,owned)；空位亦可
    used={}; candidates={}
    for slot,(k,u,n) in enumerate(pair):
        if blocked or not consent or not k or not n:continue
        if k not in candidates or u>candidates[k][1]:candidates[k]=(slot,u)
    for k,(slot,u) in candidates.items():
        if k!='玉露' or dead:used[k]=slot
    return len(candidates),tuple(sorted(used.values()))

def test():
    cases=crowncheck();to_csv('vows',cases)
    checked=ways();to_csv('bounties',checked)
    p=[run(t) for t in ([4]*5,[5]*4,[1]*20,[3,1,2,3,7,4],[10,10],[20],[20,0,20])]
    assert p[-1]['石']==p[-2]['石']
    to_csv('chains',p)
    options=(('',0,0),('燃血',1,2),('燃血',1.25,1),('御风',1,1),('玉露',1,1),('玉露',1,0))
    n=0
    for pair in product(options,repeat=2):
        for c,b,d in product((0,1),repeat=3):
            n+=1
            locked,spent=pills(pair,c,b,d)
            assert len({pair[i][0] for i in spent})==len(spent)<=locked
            if not c or b:assert not locked
            if not d:assert not any(pair[i][0]=='玉露' for i in spent)
    assert pills([options[1],options[2]],1,0,1)==(1,(1,))
    print('榜单',4*2*math.factorial(5),'连斩切法',sum(x['不同切法'] for x in checked),'药',n)
if __name__=='__main__':test()

