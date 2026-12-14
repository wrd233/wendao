"""G / I 战场参考剖面。固定中路护一处，所有锁定都集中到本体。
不是实时碰撞模拟。整数拍=0.1s，数值万分之一，同拍玩家先。只在产生事件时推进。
"""
from common import *
from bisect import bisect_left
from collections import Counter
from functools import lru_cache
from statistics import median

BASE=(100,160,280,480,850,1440,2480,4200,7400,12900,22500,38000)
ZONES=('青冥妖林','赤焰火狱','玄冰寒潭','万毒沼泽','远古剑冢','九霄雷域','幽冥鬼蜮','虚空裂隙',
       '归潮海','沉舟城','缚日原','旧星河','逆生天','无名峰')
BOSSES=('青岚狼母','烬衣侯','玄冥妖尊','宿螟','问碑人','行雷使','引灯客','两间君',
        '负海鳌','溺城主','逐日夸父','观台遗影','倒年树','山外人')
END=(20,35,50,105,160,220,280,345,430,520,615,720,850,1000)
P=(245,343,480,875,1480,2400,3670,5500,8550,13900,22700,37000,58300,88500)
# 问题逐步变难。升阶从不校验玩家境界。
WANT=(50,160,280,430,615,720,850,1000)
EXTREME=721
CLIMB={875:1540,900:1700,925:1840,950:1960,975:2060,990:2140}
FORMS=('御剑','斩岳','引雷','千蛊','星轨')
# 每行是相对攻击百份，时刻为两秒一式中的拍数，削定以1/10计。
moves={
 '御剑':(((3,120,10,'去'),(9,80,10,'回')), ((3,70,8,'去'),(16,130,12,'回'))),
 '斩岳':(((4,70,14,'扫'),(12,120,22,'劈')), ((15,193,39,'劈'),)),
 '引雷':(((2,130,12,'霆'),(7,66,6,'余')), ((6,88,7,'霆'),(11,53,4,'余'),(16,61,5,'余'))),
 '千蛊':(((2,36,4,'蛊'),(7,36,4,'蛊'),(12,36,4,'蛊'),(17,97,5,'爆')),
           ((4,52,4,'蛊'),(10,52,4,'蛊'),(16,104,8,'爆'))),
 '星轨':(((1,44,4,'环'),(6,44,4,'环'),(11,44,4,'环'),(16,62,7,'束')),
           ((4,24,2,'环'),(9,24,2,'环'),(14,24,2,'环'),(19,130,11,'束')))}
NAMES=(('照水','迟归'),('分潮','听山'),('响雷','留云'),('行雾','抱丹'),('绕身','合曜'))
STYLE=dict(zip(FORMS,NAMES))
# 末期压力不低于域首直线，域交界处另设短暂释放。
def zone(w):
    assert 1<=w<=1000
    return bisect_left(END,w)

def pressure(w):
    d=zone(w)
    if w<5:return 96+10*w
    if w<20: a,b=5,146
    else: a,b=(END[d-1],P[d-1]) if d else (5,146)
    return b+(P[d]-b)*(w-a)//(END[d]-a)

def floor_data(w):
    d=zone(w);n=w-(0 if d==0 else END[d-1])
    rest= 75 if d and n<=3 else 87 if d and n<=5 else 100
    scale=pressure(w)*rest//100
    if w==END[d]: h=(1070,1180,1370,1420,1500,1560,1630,1540,1670,1760,1820,1880,1980,2220)[d]
    elif w in CLIMB: h=CLIMB[w]
    elif w==5: h=760
    elif w%5==0: h=1140 if w%10 else 1270
    else: h=360+(w*13%5)*60
    return d,scale,h

def table():
    a=[]
    for w in range(1,1001):
        d,p,h=floor_data(w)
        a.append(dict(层=w,域=ZONES[d],本层势压=p,原势压=pressure(w),总血百份=h,
                    首领=BOSSES[d] if w==END[d] else '玄鳞妖蟒' if w==5 else '峰影' if w in CLIMB else '巡王' if not w%5 else '群',
                    初遇需赴战=int(w in WANT),极境=int(w>=EXTREME)))
    return a

def phase(d,t,kind,c,ice=24):
    """基础命中系数。单点防守，未使用移动、支路破阵或二次引导。"""
    f=t%60; p=t%20; k=t%40
    if d==0:
        if f<12 and kind in '去霆余束':return 56,'遮'
        if 12<=f<18:return 125,'露'
    if d==1:
        if 12<=k<24 and kind in '蛊环扫':return 65,'焰'
        if 24<=k<30:return 130,'露'
    if d==2: # 玄冰
        if f<40 and 6<=p<14:return ice,'冰'
        if f<40 and 14<=p<19:return 132,'露'
    if d==3:
        if k>=26 and kind in '蛊爆':return 42,'濯'
        if k<11 and kind in '扫束劈霆':return 134,'群'
    if d==4:
        if f<40 and kind in '回劈束':return 58,'应'
        if f>=40 and kind in '回劈束':return 166,'露'
    if d==5:
        if k<12 and kind in '余回束':return 140,'渡'
        if 12<=k<24 and kind in '霆爆':return 60,'落'
    if d==6:
        if p<10 and kind not in '蛊爆环':return 52,'影'
        if p>=10 and kind not in '蛊爆环':return 121,'真'
    if d==7:
        if (t%30)<9 and kind in '束回余劈爆':return 40,'迁'
        if 9<=t%30<15:return 138,'露'
    if d==8:
        if p>=10 and kind in '劈环束扫':return 60,'逐'
        if p<10 and kind in '环束扫劈':return 136,'潮'
    if d==9:
        if k<24 and kind in '环余':return 145,'截'
        if 24<=k<32 and kind in '回劈霆':return 64,'舟'
    if d==10:
        if c<82 and f<40:return 65,'蔽'
        if c>=152:return 108,'破'
    if d==11:
        if 11<=p<17:return 140,'会'
        if p<5:return 72,'离'
    if d==12:
        if k<20:return (65,'退') if c>85 else (120,'幼')
        if c<=85:return 65,'退'
        return 121,'成'
    if d==13:
        # 每三式分别让缓急、聚散、去回的分配接受检验
        if f<20:return (55,'云') if p<10 else (122,'露')
        if f<40:return (58,'隙') if c>=110 else (125,'透')
        return (162,'返') if kind in '爆束回余劈' else (72,'落')
    return 100,'常'


@lru_cache(None)
def timeline(form,style,hold,delay,speed):
    """整拍测试。主动留一招时 hold 是第一发最早出手拍。"""
    times=[(24+20*i,5,'来',150,0) for i in range(59)]
    times.extend((max(29,hold)+i*100,1,'神',250,20) for i in range(12))
    step=2000
    for i in range(100):
        if i*step>(1200-delay)*speed: break
        for at,c,br,k in moves[form][style]:
            t=delay+ceildiv(i*step+100*at,speed)
            if t<=1200:times.append((t,0,k,c,br))
    return sorted(times)

@lru_cache(None)
def critroll(seed,idx):
    return u01('战',seed,idx)*100

def fight(w=50,form='御剑',style=0,hold=0,shield=0,atk=None,body=None,
          delay=0,speed=100,trace=False,ice=24,hp_pct=100,hit_pct=100,guard=0,crit=0,seed=0,
          crit_dmg=150,poise=100,weather=0,ver=3,fusion='',lost=-1,ultimate=None,parry=0):
    """atk,body,p同量纲。body×10=基础生命，shield,guard为百分数。delay延整套，hold只延神通。
    对照版0/1/2用于回验，正式候选ver=3。"""
    d,p,h=floor_data(w)
    if body is None:body=p
    if atk is None:atk=p
    hp=body*100000
    ward=hp*shield//100
    target=p*h*hp_pct
    origin=target
    beat=0; weak=-1; record=[];count=Counter()
    bank=0;touch=0;split=0
    cap=200 if w==50 else 172 if w in END or w in CLIMB else 128 if w%5==0 else 80
    if w==5:cap=90
    for idx,(t,_,k,c,b) in enumerate(timeline(form,style,hold,delay,speed)):
        if t>1200:break
        if k=='来':
            # 同一试题，守中央，主动移动、闪避、场外其他来势均未计入。
            v=c*p*hit_pct*(100-guard)//100
            if t<weak:v=v*3//4
            if count['来']%3==0 and count['化']<parry:
                # 每三次暴露一记可反，E 改来势，本段不再按命中。静态维度，非玩家反应分布。
                x,_=phase(d,t+weather,'返击',min(70,v//max(1,200*atk)),ice)
                target-=min(v//2,7000*atk)*x//100;v=0;count['化']+=1
                if t>=weak:
                    beat+=25*poise
                    if beat>=cap*100:
                        beat=0;weak=t+30;count['破定']+=1
            if form=='星轨' and style==0 and count['来']%3==2 and ver>=2:
                v=v*(80 if ver>=3 else 70)//100;count['截']+=1
            if form=='斩岳' and style==0 and count['来']%3==2 and ver>=2:
                v=v*(92 if ver>=3 else 85)//100;count['接']+=1
            if fusion=='周天' and bank>0 and v>0:
                # 前半迎击，后半至多按实际承受反还，无对方来力不反击
                absorbed=min(v,bank//2);v-=absorbed
                kick=min(bank-bank//2,absorbed)
                factor,_=phase(d,t+weather,'回',kick//max(1,atk*100),ice)
                target-=kick*factor//100; bank=0
                count['反']+=1
            m=min(v,ward);ward-=m;hp-=v-m
            state='护' if m else '中'
        else:
            if ver>=3 and form=='斩岳' and k in '扫劈':
                b={'扫':11,'劈':30 if style else 17}[k]
            if ver>=3 and form=='引雷' and k=='余' and (style==0 or c==61):
                c+=7
            if ver==0 and form=='斩岳' and k=='劈':c=c*78//100
            if ver==0 and form=='星轨' and k=='束':c=c*66//100
            if ver<=1 and form=='千蛊' and k=='爆':c+=20
            amount=0
            if fusion and k=='回':
                portion=c//4
                c-=portion;split+=portion
                if count['回']+1!=lost:
                    touch+=1;bank+=portion*atk*100
                    if fusion=='太乙' and touch==3:
                        amount=bank;touch=0;bank=0;count['合']+=1
                else:bank=touch=0
            strength,state=(100,'常') if w%5 or w==5 else phase(d,t+weather,k,c,ice)
            if t<weak:strength=strength*125//100
            critted=crit and critroll(seed,idx)<crit
            value=(ultimate if k=='神' and ultimate is not None else atk)
            v=int(value*c*strength*(crit_dmg if critted else 100)//100)
            if critted: count['暴']+=1
            if amount:
                g,_=phase(d,t+weather,'回',amount//max(1,atk*100),ice)
                v+=amount*g//100
            target-=v
            if t>=weak:
                beat+=b*poise
                if beat>=cap*100:
                    beat=0;weak=t+30;count['破定']+=1
                    if form=='斩岳' and k=='劈' and target>0 and ver>=2:
                        # 开口结算后追一次，不生二次破定或蓄力
                        extra=atk*(42 if ver>=3 else 52)*125;v+=extra;target-=extra;count['追']+=1
        count[k]+=1
        count[k+state]+=1
        if trace:
            record.append(dict(秒=t/10,动=k,所遇=state,量=round(v/10000,4),王余=round(max(target,0)/10000,4),
                              身余=round(max(0,hp)/10000,4),护余=round(ward/10000,4),削定=round(beat/1000,3),
                              空门至=weak/10 if t<weak else ''))
        if target<=0 or hp<=0:break
    return dict(层=w,兵=form,法=STYLE[form][style],首次神通=max(29,hold)/10,初护=shield,攻=atk,体=body,势压=p,
                结果='胜' if target<=0 else '败' if hp<=0 else '未完',秒=min(1200,t)/10,
                余血=round(max(0,hp)/10000,4),敌余=round(max(0,target)/10000,4),打掉百分比=round(min(100,100*(1-target/origin)),3),
                回=count['回'],撞冰=count['回冰'],趁隙=count['回露'],放招=count['神'],破定=count['破定'],
                暴=count['暴'],截=count['截'],追=count['追'],化=count['化'],分流=split,合=count['合'],反=count['反']),record

def icecases():
    out=[];steps=[]
    for n,v in [('原局',{}),('单改迟归',dict(style=1)),('只留一招',dict(hold=34)),
                ('护持',dict(shield=27)),('失时',dict(hold=33)),('早消散',dict(shield=3)),
                ('真修为',dict(atk=850,body=850)),('重访',dict(atk=22500,body=22500))]:
        a,b=fight(**v,trace=True)
        out.append(dict(案=n,**a))
        steps.extend(dict(案=n,**r) for r in b)
    to_csv('frost',out)
    to_csv('frost-events',steps)
    return out


def grid():
    agg=[];equal=[];robust=[];compar=[]
    for ver in range(4):
        for f in FORMS:
            for pct in (85,95,100,105,115,125):
                group=[];valid=Counter()
                for w in END:
                    for style in (0,1):
                        a,_=fight(w,f,style,atk=pressure(w)*pct//100,body=pressure(w)*pct//100,ver=ver)
                        valid[w]+=int(a['结果']=='胜');group.append(a)
                        if pct==100 and ver==3:equal.append(a)
                agg.append(dict(版=ver,形=f,攻体比=pct,局=len(group),胜=sum(valid.values()),
                    都胜=sum(z==2 for z in valid.values()),都不胜=sum(z==0 for z in valid.values()),
                    易势反转=sum(z==1 for z in valid.values()),
                    胜秒中位=median([x['秒'] for x in group if x['结果']=='胜'] or [None]),
                    伤均=round(mean(x['打掉百分比'] for x in group),2)))
    for w in END:
        for f in FORMS:
            v=[]
            for s in (0,1):
                # 避免把非单调的破定窗当作连续函数。逐点扫最低成功与其后失败数。
                wins=[]
                for pct in range(68,151):
                    v1=pressure(w)*pct//100
                    if fight(w,f,s,atk=v1,body=v1)[0]['结果']=='胜':wins.append(pct)
                assert wins
                v.append(min(wins))
                rr=[fight(w,f,s,weather=t,crit=10,seed=n)[0] for n in range(12) for t in (-3,0,3)]
                robust.append(dict(层=w,形=f,法=STYLE[f][s],最低攻体百分比=min(wins),其后失败数=151-min(wins)-len(wins),
                            移相暴击例=len(rr),胜=sum(x['结果']=='胜' for x in rr),耗时中位=median(a['秒'] for a in rr)))
            compar.append(dict(层=w,兵=f,甲=v[0],乙=v[1],较易=min(v),差=abs(v[0]-v[1])))
    to_csv('guards-versions',agg)
    to_csv('guards',equal)
    to_csv('guards-threshold',robust)
    to_csv('guards-compare',compar)
    return agg,compar

def sensitivity():
    out=[]
    for typ,vals in [('冰透',[16,20,24,28,32,40]),('兵速',[90,95,100,105,110,125]),('敌血',[90,95,100,105,110,115]),
                  ('所受',[85,90,95,100,105,110]),('首招',[25,29,31,33,34,35,37,39,44,48])]:
        for n in vals:
            opts={'冰透':dict(ice=n),'兵速':dict(speed=n),'敌血':dict(hp_pct=n),'所受':dict(hit_pct=n),'首招':dict(hold=n)}[typ]
            for name,x in [('原',{}),('迟',dict(style=1)),('留',dict(hold=34)),('护',dict(shield=27))]:
                if name=='留' and typ=='首招':continue
                a,_=fight(**opts,**x)
                out.append(dict(种=typ,值=n,案=name,**a))
    to_csv('frost-stress',out)
    assert fight(hold=33)[0]['结果']=='败' and fight(hold=34)[0]['结果']=='胜'
    return out

def test():
    t=table();to_csv('tower',t)
    assert len(t)==1000 and sum(r['初遇需赴战'] for r in t)==8
    assert all(pressure(w)>=pressure(w-1) for w in range(2,1001))
    a=icecases()
    assert (a[0]['回'],a[0]['撞冰'],a[0]['敌余'])==(7,5,163.2)
    assert ''.join(v['结果'] for v in a)=='败胜胜胜败败胜胜'
    comb=[dict(合式=f or '未改',失第=n,**fight(w,fusion=f,lost=n)[0]) for w in END
          for f in ('','太乙','周天') for n in ((-1,3) if f else (-1,))]
    assert comb[11]['合']==2 and comb[12]['合']<2 and comb[13]['反']==7
    to_csv('fusion',comb)
    b,c=grid()
    assert len(c)==70
    print('千层',len(t),'回锋',len(a),'敌情',len(c)*2,'变参',len(sensitivity()))
    for w in END:
        print(w,' '.join(str(v['较易']) for v in c if v['层']==w))
    for f in FORMS:
        print(f,' '.join(str(x['胜']) for x in b if x['版']==3 and x['形']==f))

if __name__=='__main__':test()

