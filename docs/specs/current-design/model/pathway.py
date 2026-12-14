"""向前推求境界与一理的材料，不给无来源的条件初值。
目录 F1..4 与分篇。表里是开一件事所需的最低可得条件，不替代生命程序的计时。
"""
from common import *
from life import GATE,ORDINARY,ordinary
from params import NEED,SPCAP,Q,BASE100,SP100
from thunder import solve,known,simulate
from mastery import PATHS,SITUATIONS,viable,policy,scope,witness,winners,line
from dataclasses import dataclass

CAP=(0,0,1,1,2,3,4,4,5,7,9,10)
HEIGHT=(1,1,2,2,3,4,4,4,5,6,7,7)
# 任何路径都不依赖买卖、有宗主、弟子、前世原物、高阶图、塔、稀有出身。项为可承续取得的手段。
FREE={
 '剑':('竹枝与悬结','两船得渡','试剑石','归一','回转护结','枯藤自束'),
 '丹':('公灶与泉草','护渡口人','冷热两味','逆转','先护后补','一草两味'),
 '阵':('自家泉田石','双口回水','一尺泉眼','咫尺','二泽供水','两掌自布'),
 '宗':('渡口愿学者','两人互接','内景讲堂','相续','三人合力','两样留意'),
 '商':('岸边草与药篓','调给异处','一间茶室','咫尺','各有所用','苦叶两用'),
 '星':('山顶水纹风铃','预警守桥','一幅星图','虚实','微兆知浪','潭与掌影'),
 '脉':('呼吸与旧衣','外接枯根','一丝内景','生生','一脉守神','一吸一呼'),
 '通':('官渡试符泉石','荒泉复流','一尺空界','归一','药符相接','本身两息')}
OLD=('前世原物','掌门','高级阵图','经商','自身塔胜','指定人物','购买旧法','外援','本命')
def slots(r,talent=False):
    return min(4,r-7+int(talent and r>=10)) if r>=9 else 0

@dataclass(frozen=True)
class Use:
    key:str
    kind:str
    dao:str=''
    level:int=0
    known:bool=True
    target:str=''
    channel:str=''
    amount:int=1
    sealed:bool=False

def audit(r,main,tiers,uses,anchor=True,talent=False):
    # 确认时，对所有使用中和申请中的独立效用一并检查。相同定义按最高价归并。
    issues=set();claims={};laws=set();formula={};charges={};capacity={}
    for u in uses:
        if not u.known and not (u.kind=='权柄' and main==u.dao and anchor and r>=5):
            issues.add('无权开新')
        if u.level>min(HEIGHT[r],tiers.get(u.dao,0)):issues.add('过阶')
        if u.kind in {'法','立法'}:
            laws.add(u.key)
            if u.channel:
                other=formula.setdefault(u.channel,u.key)
                if other!=u.key:issues.add('同力两改')
        if u.kind in {'定法','普法'} and not u.sealed and u.level>=3:
            issues.add('仍须本人')
        if u.kind=='借':
            if claims.setdefault(u.channel,u.target)!=u.target:issues.add('借位相争')
        if u.kind=='原位':capacity[u.channel]=True
        cost={'法':2,'立法':3,'权柄':2,'双处':3,'定法':0,'普法':0,
              '轻改':1,'借':1,'印':1,'原位':0,'通余':1}[u.kind]
        used=(u.key,u.target)
        charges[used]=max(charges.get(used,0),cost)
    if set(capacity)&set(claims):issues.add('一位两用')
    if len(laws)>slots(r,talent):issues.add('律满')
    if sum(charges.values())>CAP[r]:issues.add('超身')
    return sum(charges.values()),len(laws),'·'.join(sorted(issues)) or '可用'

def tests():
    sword=Use('渡口回锋','权柄','剑',4,True,'渡口')
    other=Use('冰墙创锋','权柄','剑',4,False,'冰墙')
    array=Use('牵水','权柄','阵',4,True,'故岸')
    new=Use('牵水','权柄','阵',4,False,'冰墙')
    star=Use('借宿','借','星',2,True,'回锋','斗')
    home=Use('斗位','原位','星',2,True,'原护','斗')
    law=Use('归一','法',channel='回锋')
    close=Use('咫尺','法',channel='回锋')
    signal=Use('咫尺','法',channel='回报')
    fire=Use('逆转','法',channel='火')
    flag=Use('自主旧旗','定法','阵',2,True,'故岸',sealed=True)
    seq=[]
    def case(r,m,a,expect,anchor=True):
        t,k,h=audit(r,m,dict.fromkeys(PATHS,5),a,anchor)
        assert h==expect,(r,m,a,h,expect)
        seq.append(dict(境=r,主=m,实锚=int(anchor),使用='·'.join(u.key+'→'+(u.channel or u.target) for u in a),承载=t,律=k,判断=h))
    case(8,'剑',[sword,array,star],'可用')
    case(8,'剑',[sword,new,star],'无权开新')
    case(8,'剑',[other,array,star],'可用')
    case(8,'阵',[other,array,star],'无权开新')
    case(8,'阵',[sword,new,star],'可用')
    case(8,'阵',[sword,new,star],'无权开新',False)
    case(8,'剑',[sword,array,star,home],'一位两用')
    case(8,'剑',[sword,array,star,law],'律满·超身')
    case(9,'剑',[sword,array,star,law],'可用')
    case(9,'剑',[sword,array,star,law,signal],'超身')
    case(9,'剑',[sword,flag,star,law,close],'同力两改')
    case(9,'剑',[sword,flag,star,law,signal],'可用')
    case(9,'剑',[star,law,signal,fire],'律满')
    case(9,'商',[law,signal,Use('离身一律','定法','剑',4)],'仍须本人')
    case(4,'剑',[sword],'过阶')
    case(5,'通',[Use('两技相接','通余'),flag,sword],'可用')
    to_csv('capacity',seq)
    return seq


def rules(dao):
    acc=[]
    def make(name,r,*needs):acc.append((name,r,needs))
    a,b,c,law,d,back=FREE[dao]
    make(a,0,'山中与官渡')
    source={'剑':'藤与山径','丹':'野草与手温','阵':'原身','宗':'前人合谱与分歧','商':'山径茶叶','星':'山潭','脉':'原身','通':'原身'}[dao]
    make(back,0,source)
    make('可试',0,a)
    make('可试',0,back)
    make('本命可试',0,'本命')
    make('可试',0,'本命可试')
    make('取旧法',0,'前世原物')
    make('周天',1,'原身','自动冲六穴')
    make('两异可辨',1,'可试','周天')
    make('合流',3,'两异可辨','择先后')
    make('根基与对照',3,'合流','对照有效')
    make('分念',4,'根基与对照','分流实成')
    make('压力失效改法',4,'根基与对照','变故实解')
    make('立道或综合',5,'根基与对照','亲选本生')
    make('离人可达',5,'荒泉或新辟门','外界需用')
    make(b,5,'离人可达','压力失效改法','立道或综合',a)
    make('入世',5,b)
    make('入世',5,'离人可达','压力失效改法','立道或综合',back)
    make('入世',5,'外界需用','压力失效改法','掌门','经商','指定人物')
    make('脱离原凭',6,'入世','另择原凭')
    make('立界',7,'脱离原凭','分念','一把土')
    make('立界',7,'高级阵图','脱离原凭','分念')
    make(c,8,'立界','周天','空辟')
    make(law,8,c,'换物重现')
    make('初境',8,c,law)
    make('入法',9,'初境','真施及撤法',law)
    make('入法',9,'初境','购买旧法','真施及撤法')
    make(d,10,'入法','已验极题','脱离原凭')
    make('明证',10,d)
    make('九劫',10,'明证','本人九次已过')
    return acc

def chain(d,drop=(),plus=()):
    inv={'原身','山中与官渡','自动冲六穴','择先后','对照有效','分流实成','变故实解',
         '藤与山径','野草与手温','前人合谱与分歧','山径茶叶','山潭',
         '亲选本生','荒泉或新辟门','外界需用','另择原凭','一把土','空辟','换物重现','真施及撤法'}
    # 8×144 题均有解且可保留一手，旧解失效真实影响每种变化。取合证时按各自的反例。
    w=viable(d)[0]
    j=scope(d,(0,1,2))
    for axis in range(3):
        assert witness(d,j,axis) not in winners(d,j) and witness(d,j,axis) is not None
    if all(policy(d,n,w) for n in range(8)):
        inv.add('已验极题')
    # 用三变均实解这条路线，不额外赠入微，基础值、9 份识，无支援。普通雷按 D2。
    m=known({0,1,2})
    v=solve(m,0,0,44,9)
    if v['passed']:
        replay=simulate(v['best'][3],m,0,0,44,9)
        if len(replay)==9 and min(replay[-1][k] for k in '身地时')>0:inv.add('本人九次已过')
    inv.update(plus);inv.difference_update(drop)
    hist=[];deps=rules(d)
    required=(0,0,0,0,0,2,0,2,2,2,2)
    tiers=(0,1,1,2,3,3,4,4,5,6,7)
    for r in range(11):
        # 没有真实主持人就不可凭能力代做；有来源的外物也须能接到。
        added={}
        while True:
            old=len(inv)
            for key,req,inputs in deps:
                if key not in inv and key not in drop and r>=req and set(inputs).issubset(inv):
                    inv.add(key);added[key]=inputs
            if len(inv)==old:break
        want=GATE.get(r,'')
        if want and want not in inv:return r,want,hist
        if r==10 and '九劫' not in inv:return r,'九劫',hist
        cost=32400 if r==10 else ORDINARY.get(r,0)
        assert BASE100[r]>0 and SP100[r]>0 and Q[r]>0 and max(cost,NEED[r])<=SPCAP[r]
        assert HEIGHT[r]>=tiers[r] and CAP[r]>=required[r]
        hist.append(dict(道=d,从境=r,至境=r+1,关=want or '随气',所用气=Q[r]+90*(r==1),
            所需识=NEED[r],护识=cost,普通雷余=ordinary(r) if r in ORDINARY else '',
            九劫次序=v['best'][3] if r==10 else '',证到=tiers[r],同时承=required[r],可承=CAP[r],
            此段新有='；'.join(k+'←'+'+'.join(items) for k,items in added.items())))
    return 11,'已达',hist

def checks():
    all_rows=[];fails=[]
    for d in PATHS:
        a,b,c,law,w,spare=FREE[d]
        for op,drop,expected in (
            ('有可选物',(),11),('去九项',OLD,11),('再去顺手之物',OLD+(a,),11),
            ('无此门两种试法',OLD+(a,spare),3),('无外界实变',OLD+('外界需用',),5),
            ('无法成立一界',OLD+('一把土',),7),('无空辟无旧界',OLD+('空辟',),8),
            ('只知不能施',OLD+('真施及撤法',),9),('只照抄常题',OLD+('已验极题',),10),
            ('九劫全托管',OLD+('本人九次已过',),10)):
            r,msg,rows=chain(d,drop,OLD)
            assert r==expected,(d,drop,r,msg)
            fails.append(dict(道=d,情形=op,实际止境=r,首缺=msg))
            if op=='去九项':all_rows+=rows
    to_csv('routes',all_rows)
    to_csv('missing',fails)
    return len(all_rows),len(fails),len(tests())
if __name__=='__main__':print(checks())

