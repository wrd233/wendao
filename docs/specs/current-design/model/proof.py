"""八个可独立求解的极题。按真实物性或处境的限制输出三个证据与一项联合结果。
返回顺序为易身、易地、易时、确实救成或重现。布尔用于复核，文本不要求玩家看真值表。
四个旋钮 a,b∈0..3，c,d∈0..2，三处外因 x,y,z∈0..1，具体意义依题各异。"""
from common import *
from itertools import product
from functools import lru_cache
from random import Random

PATHS='剑丹阵宗商星脉通'
ACTIONS=tuple(product(range(4),range(4),range(3),range(3)))
SITUATIONS=tuple(product(range(2),repeat=3))

def sword(x,y,z,a,b,c,d):
    # 两船，绳结在风中摆动，须在相撞前只断结不伤人。
    # x 湿绳加强；y 下游逆流；z 浮桥早开。a 起剑点 b 出力 c 剑弧 d 收势。
    force=3+b-c
    reach=4+b+d
    arrival=a+c+1
    after=reach-d+c
    return (4+x<=force<=5+x, 6+y<=reach<=7+y, 3-2*z<=arrival<=4-2*z,
            after<=6+y and d>=1 and c+d<=3 and force+d>=6)

def alchemy(x,y,z,a,b,c,d):
    # 体质偏寒、炉底冷、病势急。护味 a+1，补味 b+1，火 c+1，护味提前 d 拍。
    # 早护比强补重要，失药不能凭最后加火补救。
    shield=2+a+c-y
    boost=1+b+int(c==1)
    onset=3+y+z-c-d
    return (4+x<=shield<=5+x, 2+y<=c+d<=3+y, 0<=onset<=1,
            boost>=3+x and shield+boost<=9+2*x and a+b+c<=6+x and d>=1)

def array(x,y,z,a,b,c,d):
    # 片区需水、另一眼泉变弱、低潮早到。给田 a+1，补堤 b+1，储 c，低潮时取 d。
    pool=9-y
    field=1+a
    bank=1+b
    return (3+x<=field<=4+x, field+bank+c<=pool and bank>=3-y, d>=1+z and d<=c,
            bank+d>=4-y+z and field+c>=4+x and field+bank<=7-y+x)

def sect(x,y,z,a,b,c,d):
    # 弟子愿意与否、传音有阻、换哨提前。a 前手，b 后手，c 交接，d 指引方式。
    # 0 药师；1 船工；2 守灯人；3 客卿。只有实际愿意的人才会接。
    hearing=(0,2,1,2)
    first=(2,3,2,3); next_=(3,2,3,2)
    willing=((0,1,3),(1,2,3))[x]
    return (a!=b and a in willing and b in willing and (d!=2 or (a,b)==(3,2)), hearing[a]+hearing[b]+int(d==1)>=2+y,
            first[a]>=c+1 and next_[b]>=3+z-c,
            d==(2 if (a,b)==(3,2) else int(hearing[b]<=1 and y)) and first[a]+next_[b]>=5+z)

def trade(x,y,z,a,b,c,d):
    # 两岸用药。a 本地可替品、b 旧库存调出、c 船、d 到岸后的用法。
    # x 受药者不耐浓；y 绕路；z 提早封航。卖不卖无关，仅认对岸真受用与此岸余量。
    converted=(a+1)*(1+d)
    local=converted-b
    aboard=b+1
    capacity=(2,4,3)[c]
    delay=(1,3,2)[c]+y
    return (1<=d<=2-x and converted<=8-x, local>=2+y and aboard<=capacity,
            delay<=4-z and aboard>=2,
            aboard*(1+d)>=7-2*x and converted+aboard<=10 and b<=2+y)


def star(x,y,z,a,b,c,d):
    # 废井作预报，a 观测点 b 假说 c 对照长度 d 提前量。x 浪高，y 分汊改道，z 风提前。
    # 判据来自事前可见的两种迹象，验证时以河床真相验收，不让后见进入猜测。
    signals=(0,1+x,2-y,2)
    delay=(0,1,2,0)
    predicts=(1,1+x,2-y,0)
    real=1+x
    return (signals[a]>=real and b!=3, a!=y and c+1>=2+y,
            d==1+z and delay[a]+d<=3+z,
            predicts[b]==real and a!=b and c+d<=4 and c>delay[b]-1)

def vein(x,y,z,a,b,c,d):
    # 守到第八日，前四日保神，后三日寒潮。a 自用 b 旁支 c 缓释 d 止损。
    # x 旧伤加重；y 外气少；z 早一日来寒。
    front=4+a-c+int(d==0)
    tail=2+b+c+int(d==1)
    return (front>=4+x and tail==5+x, a+b<=5-y and b<=3-y,
            c>=z and d>=z, front+tail>=10+x and a+b+c+d<=7 and d<2 and abs(front-tail)<=1)

def general(x,y,z,a,b,c,d):
    # 同船有两位客。a 手边气量 b 备符 c 先放药 d 引到后段，渡心要有一人能移交。
    # x 两人承载不同，y 潮中断供，z 航行延长。
    first=1+a+c
    last=1+b+d
    return (3+x<=first<=4+x and 3<=last<=4-x,
            a+b+c+d<=6-y and d>=y,
            b+c>=2+z and a+d>=2,
            a>=1 and b>=1 and first+last>=7 and c<=1+z)
FUNS=dict(zip(PATHS,(sword,alchemy,array,sect,trade,star,vein,general)))

if __name__=='__main__':
    for name,f in FUNS.items():
        print(name, [sum(all(f(*s,*action)) for action in ACTIONS) for s in SITUATIONS])


@lru_cache(maxsize=64)
def grid(dao,env):
    return {k:FUNS[dao](*env,*k) for k in ACTIONS}

def preview(dao,env,action):
    # 后验事实不能拿来筛选。商道能在发船前计算对岸剂量和本批总数；药性是否适合、船到不到另判。
    x,y,z=env
    a,b,c,d=action
    if dao=='商':
        return (b+1)*(1+d)>=7-2*x and (a+1)*(1+d)+b+1<=10
    if dao=='丹':return a+b+c<=6+x # 已备药材份额
    return True

def search(dao,env,seed,facts=(),smart=True,visible=True):
    """把已经解决过的同类机制用于排除。失败后沿真正看清的那一类再查。
    返回真实试案数，仅为策略对比，既非实际点击量也不是玩家胜率。
    """
    g=grid(dao,env)
    remaining=[a for a in ACTIONS if not smart or not visible or preview(dao,env,a)]
    Random(seedkey(seed,dao,'极题试序')).shuffle(remaining)
    known=set(facts)
    tried=[]
    while True:
        eligible=[a for a in remaining if all(g[a][j] for j in known)]
        if not eligible: raise AssertionError((dao,env,facts))
        a=eligible[0]
        tried.append(a);remaining.remove(a)
        if all(g[a]):return tried
        if smart:
            fail=next(j for j in range(4) if not g[a][j])
            if fail<3:known.add(fail) # 学会判断，并不替玩家选满足联合条件的办法。

def checks(samples=16):
    rows=[];comp=[]
    for dao,f in FUNS.items():
        good=[]
        for n,env in enumerate(SITUATIONS):
            g=grid(dao,env)
            win={k for k in g if all(g[k])};good.append(win)
            assert len(win)>0,(dao,env)
            near=min(((sum(abs(l-r) for l,r in zip(a,b)),a,b)
                for a in win for b in ACTIONS if not all(g[b])))
            rows.append(dict(道=dao,处境=''.join(map(str,env)),解数=len(win),候选=len(g),
                     可行='·'.join(map(str,near[1])),一处改错='·'.join(map(str,near[2])),
                     未达=''.join(c for c,v in zip('身地时合',g[near[2]]) if not v)))
        assert not set.intersection(*good),dao
        assert all(preview(dao,s,a) for s,w in zip(SITUATIONS,good) for a in w)
        for tag,k,smart,visible in [('盲试',(),False,False),('原对照',(),True,False),('原三变',(0,1,2),True,False),('凭失败对照',(),True,True),('知身地',(0,1),True,True),('三变有据',(0,1,2),True,True)]:
            ds=[len(search(dao,env,s,k,smart,visible)) for env in SITUATIONS for s in range(samples)]
            comp.append(dict(道=dao,策略=tag,**dist(ds)))
    to_csv('proof',rows);to_csv('proof-search',comp)
    return rows,comp

