"""全人生候选模型。事件到点推进，预算内作决定。只读本目录的表。
以 40,000,000 为一气/一识，收支用连续当量；局部生产交割另用 order/market 对照。
See 21-balance.md. r,s 均沿用现版下标。时间用自新档开始的真实毫秒。
"""
from dataclasses import dataclass,replace
from common import *
from params import *
from thunder import known,solve,simulate,OPS,CHARGE,discharge
import mastery
from proof import PATHS,SITUATIONS,search,grid

ONE = 40000000
COIN = 400*H
INF = 10**17
GATE = {1:'周天',3:'合流',4:'分念',5:'入世',7:'立界',8:'初境',9:'入法',10:'明证'}
MILE = (5,6,7,8,9,10,11)
SCORE = (0,0,0,0,0,28,39,48,56,63,70,78)
ORDINARY = {1:0,3:0,4:19*2,5:22*3,7:28*5,8:31*6,9:34*7}
TARGETS = ((5,1),(7,0),(8,2),(9,2))
TESTED=(17,29,41,47,73)

@dataclass(frozen=True)
class Player:
    name:str='标准'
    first:int=36
    daily:int=30
    hours:tuple=(0,8,16)
    interval:int=1
    turn:tuple=TARGETS
    dao:str='通'
    time_cost:float=1.0
    insight:int=1    # 0按熟法、1对照、2深研
    fire:int=8       # 外供可选：0/8/12
    flow:int=8
    field:int=8
    income:int=100   # 常业百分比
    slow:int=0       # 本人主动留到第几小时才考虑首次转世，仅用于历史排班比较
    retrace:bool=True
    pretrade:bool=False
    learn:bool=True
    adapt:bool=True
    booster:float=1.0
    memory:bool=True
    search_cap:int=0 # 0不限，非0：达到对照预算后不再补证，用于保留受阻样本
    stop_after:int=0 # 归来前长离线天数
    cultivate:int=100
    gate_pct:int=100
    cap_pct:int=100
    q_scale_first:int=100
    broad:bool=False
    past_only:bool=False
    direct_old:bool=False  # 原案，单一常题误算极处
    compact:bool=False        # 愿意略去试第二件/回看/送信
    drop_study:bool=False     # 原分支，未试完就抢过关
    plain_choices:bool=False   # 旧分支，手续结束才挑命格
    expected:bool=True        # 携石袋；关闭时带着本命而无石
    starts:tuple=()           # 额外的短返实验，不改变 C 排班

def plan(p,n):
    yield (0,p.first*60000)
    start=max(p.interval,p.stop_after)
    for day in range(start,n,p.interval):
        for j,h in enumerate(p.hours):
            k=((day-start)//p.interval)*len(p.hours)+j
            yield (day*DAY+h*H, p.starts[k]*60000 if k<len(p.starts) else p.daily*60000//len(p.hours))

def show(t,scale=H):
    return '' if t is None else round(t/scale,5)

def transport(w):
    return 4800*w//(7200+w)

# 全程以角色在同一刻接受的旧证和新决定为准。
class Body:
    def __init__(self,player,seed,save=False):
        self.p=player
        self.seed=seed
        self.save=save
        self.t=self.last=0
        self.generation=0
        self.peak=(0,0)
        self.hist=set()
        self.fresh=set()
        self.memory=0
        self.fruits=self.rewarded=0
        self.solved=set()
        self.law=None
        self.events=[]
        self.balance=[]
        self.reads=[]
        self.tickets=[]
        self.seen={}
        self.first={}
        self.firstgate={}
        self.phys={}
        self.eligible={}
        self.issued={}
        self.gap=0
        self.active=0
        self.engaged=False
        self.reset()

    def reset(self,carry=0):
        self.generation+=1
        self.r=self.s=0
        self.q=20*ONE
        self.sp=10*ONE
        self.lock=0
        self.cash=(75+carry)*COIN
        self.extra=0
        self.cost=0
        self.origin_cash=self.cash
        self.used=0
        self.temper=0
        self.train=0
        self.total=0
        self.opening=0
        self.cultivated=0
        self.gross=0
        self.spent=0
        self.outflow=0
        self.started_at=self.t
        self.step_start=(self.t,self.q,self.sp,self.cash)
        self.step_sum=[0]*6
        self.step_spent=0
        self.intake=0
        self.ordinary=0
        self.changed=False
        self.pending=self.generation>1
        self.target=None
        self.home=False
        self.burn=False
        self.focus=0
        self.trade=False
        self.life_peak=(0,0)
        self.holes=True
        self.archive=set()
        self.in_consent=False
        self.restoring=False
        self.reached()

    def key(self):
        return (self.r,self.s)
    def info(self,k,extra=''):
        if self.save:
            self.events.append(dict(时=show(self.t),毫秒=self.t,累计必要操作或研究分=show(self.active,60000),
                世=self.generation,r=self.r,s=self.s,事件=k,说明=extra,本重已凝=round(self.q/ONE,3),
                可用识=round(self.sp/ONE,3),熟路护识=round(self.lock/ONE,3),石当量=round(self.cash/COIN,4),
                已证=''.join(sorted(self.hist)),累计淬数=self.temper))
    def reached(self):
        self.peak=max(self.peak,self.key())
        self.life_peak=max(self.life_peak,self.key())
        self.first.setdefault(self.r,self.t)
        self.info('入境' if self.s==0 else '凝入下一重', REALMS[self.r])
        if self.tickets:
            row=self.tickets[-1]
            if self.key()>=row['peak'] and row['back'] is None:
                row['back']=self.t
                self.info('实复旧阶','/'.join(map(str,row['peak'])))
        if self.target and self.key()>=self.target:
            self.info('熟路到约定阶位')
            self.target=None
            self.restoring=False
            self.lock=0
    def looked(self):
        self.last=self.t
        self.seen.setdefault(self.r,self.t)
        for k in self.first:
            self.seen.setdefault(k,self.t)
        if self.tickets:
            row=self.tickets[-1]
            if row['back'] is not None and row['seen'] is None: row['seen']=self.t

    def hill(self):
        return 0 if self.r<2 or not self.home else self.p.field

    def rates(self):
        # f=4 对应满效。年岁与收入不乘熟路。
        p,r=self.p,self.r
        cap=P_HOURS[r]*H*p.cap_pct//100
        f,cut=decay4(self.t-self.last,cap)
        boost=max(0,min(p.fire, EXTERNAL[r]-self.hill())) if self.burn and r>=2 else 0
        # 连续燃石等效量按档位线性缩小。分批锁石与亏损另试。
        spending=(25 if p.fire==8 else 75)*boost//p.fire if p.fire else 0
        expertise=(12 if '入世' in self.hist else 8 if '合流' in self.hist else 4 if '初悟' in self.hist else 0)
        qi=qi10000(r,self.focus,expertise,self.memory,self.hill()+boost)
        if self.holes and r==1:qi=BASE100[0]*100
        qi=qi*p.cultivate//100 if r>=2 else qi
        sp=SP100[r]*100
        qback=sback=0
        if self.restoring:
            k=sum((i,0)<=self.peak for i in (6,8,9,10))
            mult=round((RETRACE[r]*(1+0.45*k)-1)*100*p.booster)
            qback=(BASE100[0] if self.holes and r==1 else BASE100[r])*mult
            sback=SP100[r]*mult
        # 做买卖的比较组有额外正常毛收入与成本，成交只由区域模型验证。
        income=STONES[r]*(p.income+(100 if self.trade else 0))
        charge=STONES[r]*(spending+(38 if self.trade else 0))
        assert charge<=income,(charge,income)
        return (f*qi,f*sp,f*qback,f*sback,income*f,charge*f,cut+self.last)

    def at_door(self):
        return self.r in GREAT and self.s==2

    def price(self):
        if self.r==1 and self.holes: return 90*ONE
        if self.r>=11:return INF*ONE
        pct=self.p.q_scale_first if self.r==1 else self.p.gate_pct if self.r>=2 else 100
        return steps(self.r)[self.s]*ONE*pct//100

    def stage(self):
        return self.generation,self.r

    def limit(self):
        return self.price()+(min(Q[self.r]//4,Q[self.r+1]//5)*ONE if self.at_door() else 0)

    def physical(self):
        return self.at_door() and self.q>=self.price() and self.sp+self.lock>=NEED[self.r]*ONE

    def legal(self):
        return self.physical() and (not self.pending or self.restoring) and GATE[self.r] in self.hist

    def flow(self,dt,rates):
        a,b,acc,mem,gross,cost,_=rates
        assert dt>=0
        # 存基础与加速的分账，最后一个毫秒的熟路只补至线
        old=self.q
        ordinary=min(a*dt,max(0,self.limit()-self.q))
        self.q+=ordinary
        bonus=min(dt*acc,max(0,self.price()-self.q))
        self.q+=bonus
        self.ordinary+=ordinary
        self.total+=ordinary+bonus
        self.extra+=bonus
        extra_open=max(0,a*dt-ordinary)
        self.outflow+=extra_open
        # 自然淬炼只认正常修满本段的那一笔，不重复转溢出
        self.train+=min(ordinary,max(0,self.price()-old))
        quant=BASE100[self.r]*24*ONE
        add=min(max(0,24-self.cultivated),self.train//quant)
        self.temper+=add; self.cultivated+=add; self.train-=add*quant
        self.intake+=min(SPCAP[self.r]*ONE-self.sp,dt*b)
        self.sp=min(SPCAP[self.r]*ONE,self.sp+dt*b)
        if self.restoring:
            self.lock=min(max(0,NEED[self.r]*ONE-self.sp),self.lock+dt*mem)
        self.gross+=dt*gross
        self.spent+=dt*cost
        self.cash+=dt*(gross-cost)
        self.step_sum=[x+y for x,y in zip(self.step_sum,(ordinary,bonus,extra_open,b*dt,dt*gross,dt*cost))]
        if self.engaged:self.active+=dt
        self.t+=dt
        self.gap=max(self.gap,self.t-self.last)

    def next_time(self,rates):
        a,b,acc,mem,_,_,cut=rates
        k=cut
        if a+acc and self.q<self.price():
            k=min(k,self.t+ceildiv(self.price()-self.q,a+acc))
        if self.at_door() and b+mem and self.sp+self.lock<NEED[self.r]*ONE:
            k=min(k,self.t+ceildiv(NEED[self.r]*ONE-self.sp-self.lock,b+mem))
        return k


    def pay_spirit(self,amount):
        assert self.sp>=amount*ONE
        self.sp-=amount*ONE
        self.step_spent+=amount*ONE
        self.used+=amount*ONE

    def ledger(self,cost,cause):
        # 每个阶段都结平，包含临转世没有越阶的半段。
        t,q,sp,w=self.step_start
        ordinary,extra,waste,regen,income,spent=self.step_sum
        assert self.q==q+ordinary+extra-cost
        assert self.cash==w+income-spent and self.cash>=0
        assert self.sp==sp+self.intake-self.step_spent and self.sp>=0
        assert regen>=self.intake
        self.cost+=cost
        assert self.cash==self.origin_cash+self.gross-self.spent
        assert 20*ONE+self.ordinary+self.extra==self.q+self.cost
        if self.save:
            fmt=lambda n: round(n/ONE,5)
            cash=lambda n: round(n/COIN,5)
            self.balance.append(dict(世=self.generation,所在=REALMS[self.r],
                 段='六穴' if self.r==1 and self.holes else self.s,结项=cause,
                 始时=show(t),末时=show(self.t),起气=fmt(q),正常入=fmt(ordinary),熟路=fmt(extra),
                 另溢出=fmt(waste),凝入=fmt(cost),余气=fmt(self.q),起识=fmt(sp),净回识=fmt(self.intake),
                 超出容量=fmt(regen-self.intake),已耗识=fmt(self.step_spent),余识=fmt(self.sp),
                 起石=cash(w),常业含贸易=cash(income),实付当量=cash(spent),余石=cash(self.cash)))
        self.step_start=(self.t,self.q,self.sp,self.cash)
        self.step_sum=[0]*6
        self.step_spent=self.intake=0

    def cross(self,label,guard=0,ascend=False):
        assert self.q>=self.price()
        if self.at_door():
            if not ascend:assert self.legal()
            assert self.r!=10 or ascend
            self.issued[self.stage()]=self.t
            self.firstgate.setdefault(self.r,self.t)
        self.pay_spirit(guard)
        cost=self.price()
        self.q-=cost
        self.ledger(cost,label)
        through=self.r==1 and self.holes
        if through:
            self.holes=False
            self.hist.add('周天')
            self.info('合百会','六穴完成')
            return
        if self.r in GREAT and self.s<2:
            self.s+=1
        else:
            self.r+=1;self.s=0
            self.lock=0
            self.train=self.cultivated=0
        self.reached()

    def settle(self):
        # r11 留给上界。受理与实际付款之间若逐雷消耗识，不重新赶出同一笔。
        while self.r<11:
            if self.q<self.price(): break
            if not self.at_door():
                self.cross('自动小关' if not self.holes or self.r!=1 else '贯通')
                continue
            if self.physical() and self.stage() not in self.phys:
                self.phys[self.stage()]=self.t
                self.info('气识已齐')
            if self.legal():
                if self.stage() not in self.eligible:
                    self.eligible[self.stage()]=self.t
                    self.info('关口合格')
                if self.restoring and self.r<10 and self.key()<self.target:
                    self.cross('授权重修')
                    continue
            break

    def advance(self,end,interactive=False,split=0):
        # interactive 只决定是否能观察到当刻。是否算有效参与由会话另行指定。
        assert end>=self.t
        self.settle()
        while self.t<end and self.r<11:
            rates=self.rates()
            k=min(end,self.next_time(rates))
            if split: k=min(k,self.t+split)
            assert k>self.t,(self.t,k,rates)
            self.flow(k-self.t,rates)
            self.settle()
            if interactive:self.looked()
        if interactive:self.looked()


# 玩家动作的时间是假设用时，不是必须等满的倒计时。可跨会话接续。
from thunder import audition

LESSONS=(
 ('取名看气',53),('择穴定向',60),('见百会与三器',62),('借剑',52),('换另两器',66),('领器题名',48),
 ('第一层或静守',71),('改收式',116),('观蟒蓄力再试',102),('访水边',128),('比护法',93))
AFTER=(('旧敌或试碑',113),('泉田初置',174),('分水留苗',165),('讲学或试种',205),('留量与目标',146),('看长卷或另图',168))
EFFORT={'剑':22,'丹':31,'阵':33,'宗':35,'商':25,'星':32,'脉':30,'通':26}
WORK={'合流':148,'分念':196,'入世':268,'立界':206,'初境':275,'入法':353}
TRIALS={1:66,3:121,4:127,5:151,7:162,8:184,9:192}
THUNDER={1:(5,6,7,8,9,10,11,13,15),3:(6,7,8,9,10,11,12,14,17),
   4:(7,8,9,9,10,11,13,14,17),5:(7,8,9,10,11,12,13,14,18),
   7:(11,12,13,14,15,16,17,19,24),8:(13,14,15,17,18,20,22,25,31),9:(16,18,20,23,24,26,28,32,37)}

def ordinary(r):
    waves=THUNDER[r]
    c=4+3*(r+1)
    n=ORDINARY[r]//c
    blocked=sum(ceildiv(x*68,100) for x in sorted(waves,reverse=True)[:n])
    assert n*c==ORDINARY[r] and 100-sum(waves)+blocked>0
    return 100-sum(waves)+blocked

def mark(s):
    return ''.join('身地时'[i] for i in sorted(s))

def effort(kind):
    # 记录真能做的决定，展示每层已付的推演步骤，不当作正式代码。
    if kind=='合流':
        supply=[3,1,4];store=0
        for v in supply:
            assert v+store>=2
            store=min(1,v+store-2)
        return '头留1给中，末余2'
    if kind=='分念':
        give=[(4,0),(0,3),(0,1)]
        assert all(sum(x)<=y for x,y in zip(give,[4,3,2]))
        assert all(sum(k)>=4 for k in zip(*give)) and not give[0][1] and not give[-1][0]
        return '前4，后3与1，余1'
    if kind=='入世':
        before=(5,1)
        after=(before[0]-2,before[1]+2)
        assert sum(before)==sum(after) and min(after)>=3>min(before)
        return '荒泉改2股，下湾实受3'
    if kind=='立界':
        assert 4+2==6 and 4>=1
        return '纳4留2，收门后一息不枯'
    if kind=='初境':
        src=[(1,1),(2,2)]
        assert all((a+b)//2==a for a,b in src)
        return '空辟，两个同相弱流合束，换石重现'
    if kind=='入法':
        # 两束各强 2，门需 3。归一时损 1，收起后分开，单次至多 2。
        assert max(2,2)<3<=2+2-1
        return '两束合一开闸，撤法后单束不够'
    raise KeyError(kind)

class Campaign(Body):
    def __init__(self,player,seed,save=False):
        super().__init__(player,seed,save)
        self.task=None
        self.before=self.after=0
        self.end_first=None
        self.goal_set=None
        self.intent=None
        self.offer=None
        self.idle=0
        self.kit=None
        self.mirror=[]
        self.done=set()
        self.study=None
        self.tries=0
        self.compared=0
        self.deepest=0
        self.stuck=''
        self.answer=None
        self.proposed=None
        self.diary=[]
        self.facts=[]
        self.asked={}
        self.received={}
        self.hand_log={}
        self.arrivals={}
        self.visits=0
        self.active_research=0
        self.appointments=[]
        self.time_in_choice=0
        self.extra_work=0
        self.prepares=0
        self.policy=None
        self.supports=[]

    def current_target(self):
        if self.generation<=len(self.p.turn):
            return self.p.turn[self.generation-1]
        return None

    def can_turn(self):
        goal=self.current_target()
        return goal and self.key()>=goal and self.r>=5 and not self.pending and not self.restoring and (
            self.generation>1 or self.t>=self.p.slow*H)

    def appeared(self):
        self.looked()
        for k in self.eligible:
            self.arrivals.setdefault(k,self.t)
        for k in self.issued:
            self.received.setdefault(k,self.t)
            self.hand_log.setdefault(k,self.active)

    def assign(self,k,sec,payload=None):
        assert self.task is None
        dt=round(sec*MS*self.p.time_cost)+(5000 if self.p.time_cost>1.4 else 0)
        self.task=(k,dt,payload)
        if k in ('过关','封存现有准备'):
            self.asked[self.stage()]=self.t
        if self.save:self.appointments.append(k)
        return True

    def queue(self):
        p=self.p
        if self.task:return True
        if self.stuck:return False
        if self.pending:return self.assign('选命',28)
        if self.generation>1 and '初改' not in self.archive:
            return self.assign('新身初改',74)
        if self.answer is not None:
            k=len(self.kit['done'])
            if k<9:return self.assign('亲应第'+str(k+1)+'雷',30 if k<3 else 39 if k<6 else 46,self.answer[k])
            return self.assign('决定登临',55)
        if self.study and not p.drop_study:
            return self.request_study(self.study[0])
        if self.r>=5 and '留走' not in self.archive and not self.restoring:
            return self.assign('比较留下与新局',86 if self.generation==1 else 41)
        if self.can_turn():
            return self.assign('移交与兵解',116 if self.generation==1 else 74,self.life_peak)
        if self.restoring:
            return False
        if self.r<2 and self.generation==1:
            if p.compact:
                while self.before in (4,7,8): self.before+=1
            if not self.legal() and self.before<len(LESSONS):
                k,sec=LESSONS[self.before]
                return self.assign('初识',sec,k)
        if self.r in (8,9) and self.r in self.firstgate and self.r not in self.archive:
            return self.assign('确认本身有界或法',64,self.r)
        if self.legal() and self.r<10:
            return self.assign('过关',TRIALS[self.r],self.r)
        if self.r>=2 and p.compact and self.generation==1:
            if self.after==0:self.after=1
            if self.after==3:self.after=4
        if self.r>=2 and not self.home:
            if self.generation==1 and self.after<len(AFTER):
                a,b=AFTER[self.after];return self.assign('山居',b,a)
            return self.assign('再安水路',50)
        if self.generation==1 and self.r>=2 and self.after<len(AFTER):
            a,b=AFTER[self.after];return self.assign('山居',b,a)
        if self.r>=2 and p.pretrade and not self.trade:
            return self.assign('先做生意',237)
        if self.r>=3 and self.r in GATE and self.r!=10 and GATE[self.r] not in self.hist:
            k=GATE[self.r];return self.assign(k,WORK[k])
        real_tried=self.generation>1 and self.tickets[-1]['back'] is not None
        # 内容策略：在旧阶处试法面临的真实改变。没有操作，光靠换世不会得到证据。
        if self.r>=5 and p.adapt and real_tried and '旧法' not in self.archive and len(self.solved)<3:
            return self.request_study('旧法')
        if p.broad and len(self.solved)<3 and self.r>=(5,7,9)[len(self.solved)]:
            if len(self.supports)==len(self.solved):
                return self.assign('另立真条件',(588,706,836)[len(self.solved)],len(self.solved))
            return self.request_study('博采')
        if self.r>=10:
            if '明证' not in self.hist:
                if len(self.solved)==3 and self.deepest>=2 and '入世' in self.hist:
                    return self.assign('合读实证',64)
                return self.request_study('极题') if p.direct_old else self.master()
            if self.legal():return self.queue_thunder()
        return False

    def request_study(self,kind):
        if self.study is None:
            missing=[i for i in range(3) if i not in self.solved]
            if kind in ('旧法','博采'):
                axes=tuple(sorted(self.solved|{missing[0]}))
                env=SITUATIONS[mastery.scope(self.p.dao,axes)]
            elif kind=='迁法':
                env=next(s for i,s in enumerate(SITUATIONS) if mastery.witness(self.p.dao,i,missing[0]))
            else:
                # 全部八种处境都保留，包括没有外因改变的高难本题
                env=SITUATIONS[seedkey(self.seed,'考境')%8]
            prior=tuple(sorted(self.solved))
            order=search(self.p.dao,env,self.seed+len(self.done),prior,self.p.learn)
            self.study=(kind,env,order)
            self.info('依旧法查题',f'{kind} {env}，可凭{mark(prior) or "无"}')
        kind,env,order=self.study
        if self.p.search_cap and self.tries>=self.p.search_cap:
            self.stuck='达到自定试案限额'
            return False
        k=EFFORT[self.p.dao]
        if not self.p.insight:k=round(k*1.2)
        elif self.p.insight>=2:k=round(k*.8)
        return self.assign('改法对照',k,(kind,env,order[0]))


    def master(self):
        p=self.p
        if self.policy is None:
            mode=0 if p.past_only else 1 if not p.learn else 3 if p.insight==2 else 2
            tries,branches=mastery.build(p.dao,self.seed,mode)
            self.policy=dict(tries=tries,seq=branches,hands={},base=None)
        plan=self.policy
        if plan['tries']:
            if p.search_cap and self.tries>=p.search_cap:
                self.stuck='达到自定试案限额'
                return False
            return self.assign('择起势',45+EFFORT[p.dao],plan['tries'][0])
        if not plan['seq']:
            self.stuck='只从旧胜局起手，无适用案'
            return False
        # 这是一理极题的单一待验方案，八况可合写。这里只为估算主动投入逐一计工。
        left=[i for i in plan['seq'] if i not in plan['hands']]
        if left:
            i=left[0];act=plan['seq'][i]
            return self.assign('留后手',(
                 23 if act==plan['base'] else 51+EFFORT[p.dao]),(i,act))
        # 封存后方能知道世界实际取哪一种来势
        return self.assign('亲验一理',282)

    def queue_thunder(self):
        hp=44+min(8,self.temper//24)
        budget=min(11,self.sp//(ONE*CHARGE))
        mask=known(self.solved)
        cfg=(mask,0,0,hp,budget)
        if self.proposed is None or cfg!=self.proposed[0]:
            keep=(1,2,4)[self.p.insight]
            plays,depth,tried=audition(*cfg,keep)
            self.proposed=(cfg,plays,keep)
            self.compared+=tried
            self.info('试雷势',f'{mark(self.solved)} 耐{hp} 份{budget} 并看{keep}案 试至{depth}')
            return self.assign('排演九劫',max(36,tried*2),plays)
        cfg,plays,keep=self.proposed
        if plays:return self.assign('封存现有准备',56,(cfg,plays))
        if not self.p.adapt:
            self.stuck='未解且不再调整'
            return False
        if len(self.solved)<3:
            return self.request_study('迁法')
        # 都弄懂了却只留一案，须作更多人工比较，不能改为直接读最优序列。
        if keep<16:
            keep*=2
            plays,depth,tried=audition(*cfg,keep)
            self.compared+=tried
            self.proposed=(cfg,plays,keep)
            return self.assign('排演九劫',max(36,tried*2),plays)
        self.stuck='排演范围内无解'
        return False

    def reward(self):
        # 仅认这次轨迹真经过的条件，不虚计塔、门人等未接入的成就。
        delta=max(0,SCORE[self.r]-self.rewarded)
        self.rewarded=max(self.rewarded,SCORE[self.r])
        additions=self.fresh-self.done
        self.done|=self.fresh
        return delta+sum(cost for k,cost in additions),delta,sorted(additions)

    def transfer(self):
        peak=self.life_peak
        gain,base,extra=self.reward()
        self.fruits+=gain
        if self.p.memory:
            while self.memory<10:
                price=fruit_price('引灵',self.memory)
                if self.fruits<price:break
                self.fruits-=price
                self.memory+=1
        carry=transport(self.cash//COIN) if self.p.expected else 0
        self.ledger(0,'兵解')
        self.info('兵解',f'道果+{gain} 其中阶{base} 新{extra} 引灵{self.memory} 石{carry}')
        self.tickets.append(dict(t=self.t,peak=peak,choice=None,new=None,back=None,seen=None,
             gain=gain,base=base,carry=carry,memory=self.memory))
        self.proposed=self.answer=self.kit=self.study=None
        self.reset(carry)
        if self.p.retrace and not self.p.plain_choices:
            self.target=peak;self.restoring=True
            self.info('启用已签纯修','不预设命格和任何外物')

    def allow_route(self):
        if not self.home:self.home=True
        self.focus=self.p.flow
        self.burn=self.p.fire>0
        self.hist.add('初悟')

    def performed(self,k,data):
        p=self.p
        if k=='初识':self.before+=1
        if k=='山居':
            self.after+=1
            if self.after==2:
                self.allow_route()
                self.focus=p.flow
                # 首局新例沿 B1，不先燃石。回访有目标再由本人签。
                self.burn=False
            if self.after==len(AFTER)-1:self.goal_set=self.t
            if self.after==len(AFTER):self.end_first=self.t
        if k=='再安水路':
            self.allow_route()
        if k=='先做生意':self.trade=True
        if k in WORK:
            data=effort(k)
            self.hist.add(k)
            if k in ('合流','分念','入世','入法'):
                self.fresh.add((k,4))
            if k=='入世': self.fresh.add(('泉的改道',3))
            if k=='合流': self.fresh.add(('一地',2))
        if k=='过关':
            assert data==self.r and self.legal()
            self.info(k,f'按末段护持，余{ordinary(self.r)}，付识{ORDINARY[self.r]}')
            if self.r in (8,9): self.archive.add(self.r)
            if self.r==3 and self.home:self.burn=p.fire>0
            self.cross('亲自过关',ORDINARY[data])
            return
        if k=='确认本身有界或法':self.archive.add(data)
        if k=='比较留下与新局':
            self.archive.add('留走')
            if self.intent is None:self.intent=self.t
            self.mirror.append((self.t,self.key(),self.current_target()))
        if k=='移交与兵解':
            if data!=self.life_peak:
                self.info('止境有变，返回预览')
                return
            self.transfer()
            return
        if k=='选命':
            self.pending=False
            row=self.tickets[-1];row['choice']=self.t
            if p.retrace and p.plain_choices and self.key()<row['peak']:
                self.target=row['peak'];self.restoring=True
            data=('沿旧证至'+str(self.target)) if self.restoring else ('已履约' if row['back'] else '平修')
        if k=='新身初改':
            self.archive.add('初改')
            self.tickets[-1]['new']=self.t
            self.allow_route() # 重配方向，到筑基才生效
            data='上世用水处改供或改收势'
        if k=='改法对照':
            kind,env,act=data
            self.tries+=1
            self.study[2].pop(0)
            verdict=grid(p.dao,env)[act]
            if all(verdict):
                assert not self.study[2]
                # 此刻仅有成案。另花一次本人在场、作用成立、验收所需的时间。
                self.assign('实地生效',146 if kind!='极题' else 282,data)
            else:
                data=f'{kind}{env} {act} 未达'+''.join(n for n,b in zip('身地时合',verdict) if not b)
        if k=='实地生效':
            kind,env,act=data
            assert all(grid(p.dao,env)[act])
            self.facts.append((self.t,p.dao,kind,env,act))
            self.study=None
            if kind in ('旧法','博采'):
                self.solved.add(min({0,1,2}-self.solved))
                assert all(mastery.witness(p.dao,SITUATIONS.index(env),i) for i in self.solved)
                depth=len(self.solved)
            elif kind=='迁法':
                j=min({0,1,2}-self.solved)
                assert mastery.witness(p.dao,SITUATIONS.index(env),j)
                self.solved.add(j)
                depth=1
            else:
                self.solved.update(i for i,f in enumerate(env) if f)
                depth=sum(env)
            self.deepest=max(self.deepest,depth)
            if kind=='旧法':self.archive.add('旧法')
            if kind=='极题':self.hist.add('明证')
            self.fresh.add(('渡口本法',4))
            if depth>=1:self.fresh.add(('换处',2))
            if depth>=2:self.fresh.add(('并变',3))
        if k=='另立真条件':
            self.supports.append(data)
            data=('自铸护具给不同气路者，试用并改一处','先改泉炉供给再开外供试口','在不同来势下真用归一留一手')[data]
        if k=='择起势':
            a,miss=self.policy['tries'].pop(0)
            self.tries+=1
            if not miss:self.policy['base']=a
        if k=='留后手':
            i,act=data
            assert mastery.units(p.dao,self.policy['base'],act)<=1
            assert act in mastery.winners(p.dao,i)
            self.policy['hands'][i]=act
        if k=='亲验一理':
            plan=self.policy
            assert len(plan['hands'])==8
            i=seedkey(self.seed,'考境')%8
            env=SITUATIONS[i];act=plan['hands'][i]
            assert all(grid(p.dao,env)[act])
            self.facts.append((self.t,p.dao,k,env,act))
            self.hist.add('明证')
            # 实际只证此次起效的变化。前期证据也在，不能由演算凭空补齐其它实历。
            self.solved.update(j for j in range(3) if mastery.witness(p.dao,i,j))
            self.fresh.add(('极处',4))
            data=f'{env} 落在{act}，本人生效'
        if k=='合读实证':
            assert self.solved=={0,1,2} and self.deepest>=2 and '入世' in self.hist
            self.hist.add('明证')
        if k=='封存现有准备':
            cfg,plays=data
            assert self.legal() and cfg[-1]*CHARGE*ONE<=self.sp
            self.kit=dict(cfg=cfg,done='',paid=0,hp=[cfg[-2]]*3)
            self.answer=plays
        if k.startswith('亲应第'):
            kit=self.kit
            m,pf,cov,h,b=kit['cfg']
            c,x,_=discharge(len(kit['done']),OPS.index(data),m,pf,cov)
            kit['hp']=[v-w for v,w in zip(kit['hp'],x)]
            kit['done']+=data
            kit['paid']+=c
            assert min(kit['hp'])>0 and kit['paid']<=b
            self.pay_spirit(c*CHARGE)
            data=f'{data} 付{c}份 余{kit["hp"]}'
        if k=='决定登临':
            assert len(self.kit['done'])==9
            self.cross('飞升',ascend=True)
            return
        self.info(k,'' if data is None else str(data))

    def session(self,start,budget,split=0):
        assert start>=self.t
        self.advance(start,split=split)
        self.visits+=1
        self.appeared()
        begin=self.active
        self.appointments=[]
        self.info('归山',f'第{self.visits}次到访')
        pin=self.key()
        end=start+budget
        while self.t<end and self.r<11:
            if not self.queue():
                k=min(self.next_time(self.rates()),end)
                self.idle+=k-self.t
                self.advance(k,True,split)
            else:
                k,rem,payload=self.task
                dt=min(rem,end-self.t)
                self.engaged=True
                if k in ('改法对照','实地生效','排演九劫','合读实证','另立真条件','择起势','留后手','亲验一理'):self.active_research+=dt
                if k=='选命':self.time_in_choice+=dt
                self.advance(self.t+dt,True,split)
                self.engaged=False
                if rem>dt:
                    self.task=(k,rem-dt,payload)
                else:
                    self.task=None
                    self.performed(k,payload)
                    self.settle()
            self.appeared()
        assert self.active-begin<=budget
        if self.save:
            self.diary.append(dict(第几次=self.visits,天=start//DAY+1,归来时=show(start),离开时=show(self.t),
                入时='.'.join(map(str,pin)),末世=self.generation,末位='.'.join(map(str,self.key())),
                给定分钟=show(budget,60000),本次主动=show(self.active-begin,60000),
                可自由安排=show(self.t-start-(self.active-begin),60000),
                本次开始的主要行动='、'.join(self.appointments),接续中=self.task[0] if self.task else ''))
    def run(self,days=30,split=0):
        for start,budget in plan(self.p,days):
            self.session(start,budget,split)
            if self.r>=11 or self.stuck:break
        self.ledger(0,'截面')
        return self

