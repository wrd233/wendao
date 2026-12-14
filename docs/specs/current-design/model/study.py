"""七道的日常局部校验，串回 F3 的极题。量纲与文字见 dao 各篇。
真实处境按证据与物料判。此处只问规则是否按约改变结果。
"""
from common import *
from mastery import PATHS,winners,viable,policy,line,SITUATIONS,witness,scope,units
from proof import FUNS
from itertools import product
from fractions import Fraction

def sword():
    rows=[]
    for q,h in product(range(3),repeat=2):
        for place,dist,pre in [('近',1,0),('远',4,0),('先备',4,2),('咫尺',1,0)]:
            t=4-q+dist-pre
            after=max(0,1+q-2*h)
            can=q+h<=3
            rows.append(dict(试=place,抢先=q,收势=h,可行=int(can),到时=t,余程=after,叶重上限=5-h,
                         能及三重叶且止=int(can and t<=6 and after==0 and 5-h>=3)))
    def good(k):return [r for r in rows if r['试']==k and r['能及三重叶且止']]
    assert not good('远') and all(good(k) for k in ('近','先备','咫尺'))
    assert 12*2-18==6
    to_csv('leaves',rows)
    return len(rows)

def peak():
    # 对照每道分篇中的一组可读起势、失败一招及其余合法解。全部 8 个处境。
    rows=[]
    for d in PATHS:
        stance=viable(d)[0]
        for i,s in enumerate(SITUATIONS):
            p=policy(d,i,stance)
            assert p
            a=p[0]
            assert all(FUNS[d](*s,*a))
            failed=[k for k in product(range(4),range(4),range(3),range(3)) if units(d,k,a)==1 and k not in winners(d,i)]
            neg=failed[0]
            fail=''.join(l for l,b in zip('身地时合',FUNS[d](*s,*neg)) if not b)
            assert fail
            rows.append(dict(道=d,况=line(s),起=line(stance),应=line(a),另可=' '.join(map(line,p[1:])),
                             一处误=line(neg),未成=fail,总解=len(winners(d,i))))
    to_csv('responses',rows)
    return len(rows)


def alchemy():
    rows=[]
    # 护显 g，持续 l，补 p，炉温 0/1 一冷则 p+1；
    # 加引延长 1，自调凭叶背，亲封上限延 2，判准针对眼前一人的需要。
    for cold in (0,1,2):
        for k,g,t,p in [('急',0,2,1),('绵',1,4,4),('先下',0,2,2),('顺火',1,2,2),
                       ('加引',1,3,2),('自调',1+cold,2,2),('亲封',min(2,1+cold),2,2)]:
            p+=cold
            in_place=g<=p<g+t
            alive=k!='自调' or cold<2
            b=min(4,2+2*int(in_place)) if alive else 0
            ok=int(b>=4 and p in (2,3))
            rows.append(dict(炉冷=cold,法=k,护从=g,护至前=g+t,补在=p,
                时长=0 if not alive else 90 if k=='自调' else 60,可受=b,及时足量=ok))
    def good(i):return set(r['法'] for r in rows if r['炉冷']==i and r['及时足量'])
    assert good(0)=={'顺火','加引','自调','亲封'} and good(1)=={'加引','自调','亲封'} and not good(2)
    def winter(water,fire,reserve=False):
        delta=max(0,min((water-8)//2,fire-4))
        store=min(6,3*delta)
        protect=reserve and max(0,fire-4)*3>=2
        for i in range(3):
            if i!=1 or not protect:store=max(0,store-1)
        return store
    assert [winter(12,6),winter(12,6,True),winter(8,4)]==[3,4,0]
    to_csv('timing',rows)
    return len(rows)


def array():
    rows=[]
    # 阵1 一块田一炉、一泉与古木。百分之半点为最小工作速率，整数比保留余数。
    # 引水不借位 1 股传至远田。旗引 2 股。星同时视作一跳，自然相生与实供各计一次。
    for site,has_earth in [('溪上药坡',1),('平地',0)]:
        # 本地 1 处特供预算 4，另有 2 股专供修行不在表中。古木要 2。
        for label,earth,near,spend,got,star,stump in [
            ('原图',1,0,0,0,1,1),('移田',0,1,2,2,1,1),
            ('引渠',1,0,2,1,1,1),('阵旗',1,0,2,2,1,1),
            ('借玄武',1,1,2,2,0,1),('挪走古木再借星',1,1,2,2,0,0)]:
            water=spend+2*stump
            assert water<=4 and got<=spend
            rate8=8+2*earth*has_earth+2*near+got
            dur=120 if stump else 180
            def at(i):return ceildiv(300*8*1000*i,rate8)
            def num(ms):return ms*rate8//(300*8*1000)
            # 两株一炉、无起始库存，常温、稳方，一台炉，不用翻倍。
            history=[];end=0
            for n in range(2,num(4*H)+1,2):
                end=max(at(n),end)+dur*1000
                history.append(end)
            assert num(at(2))==2 and num(at(2)-1)==1
            rows.append(dict(地=site,图=label,出水=water,余供=4-water,原星可用=star,
                     每小时草=rate8*1.5,每炉秒=dur,首丹秒=history[0]/1000,
                     八分钟成丹=sum(t<=480000 for t in history),四小时收草=num(4*H),
                     四小时成丹=sum(t<=4*H for t in history)))
    assert [r['首丹秒'] for r in rows[:6]]==[600,520,556.364,520,462.858,522.858]
    assert rows[7]['首丹秒']==rows[10]['首丹秒']
    # 旧田用 100 秒后将星还去，之后只享药坡。工时不追溯。
    assert 100*14+100*10==300*8
    to_csv('alignment',rows)
    return len(rows)


def sect():
    rows=[]
    for seed,start,produce,loss,other in [('越俎',False,12,0,0),('模仿',False,12,0,0),
                  ('自决',True,8,4,0),('有意照旧',True,12,0,0),('外寒',True,4,4,4)]:
        assert 12-produce==loss+other and loss<=4
        for reserve in (0,2):
            rows.append(dict(园=seed,实收=produce,约内损失=loss,另损=other,储备=reserve,本人有判断=int(start),
                实交=min(6,produce+reserve),尚缺=max(0,6-produce-reserve)))
    def groups(*g):
        # 每种愿指向不同事。每一数字是本次同愿的人数。
        return [min(24,math.isqrt(4*n)) for n in g]
    assert groups(16,9)==[8,6] and groups(16+9)==[10]
    assert 8-6/.8==.5
    def relay(root,share):
        return min(50,share*5//4) if root else 0
    x=relay(True,32)
    assert (x*4//5,50-x,relay(False,32))==(32,10,0)
    say=FUNS['宗']
    assert all(say(1,1,1,3,2,1,2)) and not all(say(1,1,1,3,2,1,1))
    assert all(say(1,1,1,1,2,1,1))
    to_csv('orchard',rows)
    return len(rows)


def carry(r,t,k,d,w,old=False):
    """商2 通物。为一次交付收同一笔实际神识，不能拆运省。"""
    from params import SPCAP,SP100
    from pathway import HEIGHT
    assert r>=5 and t>=3 and 1<=d<=3 and 0<=k<=4 and w>0
    if k==0:return 0,0
    t=min(HEIGHT[r],t)
    cap=2*t*(k+1)//d
    cost=ceildiv(15*SPCAP[r],1000)+w*ceildiv(SPCAP[r]*d,100*(k+1))
    if old:return cap,cost
    value=Fraction(90*SP100[r],100)+w*Fraction(180*SP100[r]*d,100*min(t,6)*(k+1))
    assert (value*1000000).denominator==1
    return cap,value

def trade():
    from params import SP100,SPCAP,NEED
    rows=[];prior={}
    for r,t in [(5,3),(6,4),(8,5),(9,6),(10,7)]:
        for k,d in product(range(1,5),range(1,4)):
            cap=carry(r,t,k,d,1)[0]
            cost=carry(r,t,k,d,cap)[1]
            if k>1:
                assert carry(r,t,k-1,d,1)[0]<=cap and carry(r,t,k-1,d,1)[1]>=carry(r,t,k,d,1)[1]
            if cap>1:
                assert all(carry(r,t,k,d,i)[1]+carry(r,t,k,d,cap-i)[1]>=cost for i in range(1,cap))
            old=carry(r,t,k,d,cap,True)[1]
            now=36*SP100[r]*cap/cost
            assert now>=prior.get((k,d),0),(r,t,k,d,now,prior)
            prior[k,d]=now
            rows.append(dict(原识=old,原时载=round(36*SP100[r]*cap/old,3),境=r,实际高度=t,联系=k,距离=d,单次重=cap,满载识=float(cost),
                  不动关前识可连发=(SPCAP[r]-NEED[r])//cost,
                  满载回识秒=round(float(cost*100/SP100[r]),3),
                  仅靠正常回识每时满载上界=round(float(now),3)))
    assert carry(5,3,1,3,4)==(4,360)
    from pathway import HEIGHT
    regress=[]
    for r in range(5,11):
        for t in range(3,HEIGHT[r]+1):
            for k,d in product(range(1,5),range(1,4)):
                def hour(i,rule):
                    c=carry(i,t,k,d,1)[0];s=SP100[i]
                    cost=carry(i,t,k,d,c)[1] if rule else ceildiv(90*s,100)+c*ceildiv(180*s*d,100*min(t,6)*(k+1))
                    return Fraction(36*s*c,cost)
                assert hour(r+1,1)==hour(r,1)
                regress.append(dict(从境=r,至境=r+1,高度=t,联系=k,距离=d,
                    逐件取整前时载=round(float(hour(r,0)),4),
                    逐件取整后时载=round(float(hour(r+1,0)),4),
                    同高度前后共值=round(float(hour(r,1)),4),原倒挂=int(hour(r+1,0)<hour(r,0))))
    to_csv('carry-precision',regress)
    to_csv('carry',rows)
    return len(rows)


def sky():
    # 古井四次记录与一场断脉。月相可作兆，月华并非必要；不等于已证因果。
    rows=[]
    for full,light,link in [(0,0,1),(0,0,1),(1,1,1),(1,0,1),(1,1,0)]:
        tide=1+full
        actual=max(0,tide-1)*link
        rows.append(dict(潮=tide,相=full,华=light,通=link,井=actual,
                         月必需反例=int(not light and actual),
                         只看相成=int(full==actual),花早=light))
    assert [r['井'] for r in rows]==[0,0,1,1,0]
    to_csv('well',rows)
    # 取同一万个等距分位，不做第二次随机。无路时权重不得凭引变复生。
    out=[]
    for p,g,defend,storm in product((0,5,20,50,90,100),(1,2,3),(0,1),(1,3)):
        def hit(i,k):
            return (2*i+1)*(100-p+k*p)<20000*k*p
        triggered=[i for i in range(10000) if hit(i,g)]
        kept=len(triggered)*int(storm<=1+defend)
        assert len(triggered)>=p*100
        if not p:assert kept==0
        if p==20 and g==2:assert len(triggered)==3333
        out.append(dict(可达权重=p,引变倍数=g,护定=defend,扰动=storm,
                 原来会动=p*100,引后动=len(triggered),受扰后=kept))
    to_csv('tides',out)
    # 以井房为落点，借三股，每40年归一。断脉后只从预定替源出，没替源按缺口降水位。
    rows=[]
    for cut,other in product((0,45,200),('山河','己器')):
        remaining=3;normal=device=dry=0
        for age in (40,80,120):
            if cut>age:normal+=1
            elif other=='己器':device+=1
            else:dry+=1
            remaining-=1
            assert remaining+normal+device+dry==3
            rows.append(dict(断在=cut,承者=other,第几年=age,已少下游=normal,器中实付=device,
                         失水痕=dry,未到期=remaining))
    to_csv('borrow-year',rows)
    assert 7+3==10 and math.floor(4*.8)+3==6
    # 观者三种真实反例和唯一应法，各能独证。不是同一次三份。
    for j,(s,k,p) in enumerate([('110','2121','3121'),('010','2011','2021'),('000','1012','1011')]):
        n=int(s,2);u=tuple(map(int,k));v=tuple(map(int,p))
        assert u in winners('星',n^(4>>j))
        assert not FUNS['星'](*SITUATIONS[n],*u)[j] and policy('星',n,u)==(v,)
    return len(out)+len(rows)+5


def breath():
    # 每一轮已有六股，蛰龙息只引其中三股，余留体内不使用，不可炼物。
    rows=[]
    for cold,blocked,hurt in product((0,1),repeat=3):
        for mode in ('常行','照旧放缓','预案','本能守识','本能先愈','只静上身'):
            pool=6 if mode=='常行' else 5 if mode=='只静上身' else 3
            legs=2 if pool>=5 else 0
            intact=not blocked
            mind=2*int(intact) if mode=='常行' else (1+cold)*int(intact)
            if mode=='预案':mind=2*int(intact)
            if mode.startswith('本能') or mode=='只静上身':mind=1 if hurt and mode=='本能先愈' else 2
            left=pool-legs-mind-1
            heal=min(int(hurt),left)
            assert 0<=mind and left>=0 and mind+legs+heal+1<=pool
            rows.append(dict(地寒=cold,主路阻=blocked,需愈=hurt,法=mode,供=pool,识路=mind,
                             可醒=int(mind==2),能迅避=int(legs==2),愈=heal,
                             血引受量百分比={3:50,5:75,6:100}[pool]))
    assert [u['可醒'] for u in rows if u['法']=='照旧放缓']==[0,0,0,0,1,1,0,0]
    to_csv('breath',rows)
    # 一日只能触发一股存息，早放散失，晚放已断，两次间中断也不算全稳。
    pulse=[]
    for cold in (1,2,3):
        for spend in (0,1,2,3):
            flow=[2-int(j==cold)+int(j==spend) for j in (1,2,3)]
            pulse.append(dict(断在=cold,补在=spend,三刻=''.join(map(str,flow)),整段保持=int(min(flow)>=2)))
        assert sum(r['整段保持'] for r in pulse[-4:])==1
    to_csv('pulse',pulse)
    # 以可用时段实际记可延续年，停止不删除年龄。受护无强制转世或效率扣减。
    years=[]
    for interruption in (0,10,100,4800):
        age=4798;extended=0
        for period in range(10000):
            alive=period<interruption
            if alive:extended+=1
            age+=1
            if period in (0,1,9,99,9999):
                years.append(dict(维系年=interruption,历龄=age,新限=4800+extended,
                              需录护持=int(age>=4800+extended),常修百分比=100))
        assert age==14798 and age-(4800+extended)==9998-interruption
    assert all(FUNS['脉'](1,1,1,2,2,1,1))
    assert not all(FUNS['脉'](1,1,1,2,1,1,1))
    to_csv('longlife',years)
    return len(rows)+len(pulse)+len(years)

def checks():
    res={f.__name__:f() for f in (sword,alchemy,array,sect,trade,sky,breath,peak)}
    print('各道对照组',res)
if __name__=='__main__':checks()

