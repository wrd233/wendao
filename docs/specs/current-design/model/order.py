"""C1–C4 结算小世界。与正式存档隔离。时间整数毫秒，工时四分之一毫秒。
只考四草、投料、在途与销售、时刻撤令、钱袋、授权跨境、占脉、余量及随机命中。
故意每次存读都重建对象，从真正到事件的时间差推进。
"""
import json
from dataclasses import dataclass, field, asdict
from random import Random

from common import H, DAY, MS, P_HOURS, ceildiv, to_json, u01, work4, decay4

# 一次请求 (优先级 0 最高, 到达时刻, 授权号, 批号, 名称, 金额)
def spend(wallet, floor, locked, requests):
    assert min(wallet,floor,locked)>=0
    paid, blocked = [],[]
    for *_,name,cost in sorted(requests):
        assert cost >= 0
        if wallet-locked-floor>=cost:
            wallet -= cost
            paid.append(name)
        else: blocked.append(name)
    return wallet,paid,blocked

def auto_sale(stock, locked, soft, permissions=True):
    """locked 以实际原料批或用途编号去重，归属与在制在传入前已经排除。"""
    assert stock>=0 and soft>=0
    seen={}
    for ident,n in locked:
        assert n>=0 and seen.get(ident,n)==n
        seen[ident] = n
    return max(0,stock-sum(seen.values())-soft) if permissions else 0

@dataclass
class Valley:
    seed:int=2
    t:int=0
    last:int=0
    wallet:int=20
    cost:int=10
    floor:int=0
    herb:int=0
    stock:int=0
    started:int=0
    done:int=0
    production:int=0
    forge_at:int=0
    pot:int=0
    crop_delay:int=150*MS
    cook_delay:int=250*MS
    missing:str=''
    goals:bool=True
    sales:bool=False
    harvest:int=0
    rare:int=0
    sold:int=0
    ship:int=0
    arrival:int=0
    received:int=0
    promoted:int=0
    limit:int=0
    capture:int=0
    held:bool=False
    iron:int=0
    cancel:int=0
    log:list=field(default_factory=list)

    def push(self, what, n):
        self.log.append([self.t,what,n])

    def condition(self):
        return 1+self.held+self.promoted

    def advance(self,end):
        assert end>=self.t
        while self.t<end:
            # 当前分段恒速，时间切到下一个真实边界。外门采矿不按取样长度取整。
            f,cut=decay4(self.t-self.last,P_HOURS[self.promoted]*H)
            nxt=min(end,cut+self.last)
            if f:
                nxt=min(nxt,self.t+ceildiv(4*self.crop_delay-self.production,self.condition()*f))
            for boundary in (self.forge_at,self.arrival,self.limit,self.capture,self.cancel):
                if boundary>self.t: nxt=min(nxt,boundary)
            elapsed=nxt-self.t
            assert elapsed>0
            self.production += elapsed*f*self.condition()
            self.iron += elapsed*f*(7 if self.held else 3)
            self.t=nxt
            wake=False
            # 1 已成立的事。只有完成才写在库。
            if self.production>=4*self.crop_delay:
                self.production-=4*self.crop_delay
                self.harvest+=1
                self.rare+=int(u01(self.seed,'田甲','异草',self.harvest)<0.08)
                self.herb+=1
                self.push('收',1)
                wake=True
            if self.t==self.forge_at:
                self.forge_at=0
                self.pot=0
                self.done+=1
                self.stock+=1
                self.push('成',1)
                wake=True
            if self.t==self.arrival:
                self.wallet+=self.ship
                self.received+=self.ship
                self.push('收款',self.ship)
                self.arrival=self.ship=0
                wake=True
            # 2 土地在此时才生效；3 已经收到的撤令；4 已确认、全资源且最后一门到线的熟路。
            if self.t==self.capture:
                self.held=True
                self.capture=0
                self.push('占脉',1)
                wake=True
            if self.t==self.cancel:
                self.goals=False
                self.cancel=0
                self.push('撤',1)
                wake=True
            if self.t==self.limit:
                self.promoted=2
                self.limit=0
                self.push('入筑基',1)
                wake=True
            if not wake: continue   # 任意 UI 帧、读档或存档不能唤醒新的开工与托卖
            # 5 检查实有库存、余额和授权。
            f,_=decay4(self.t-self.last,P_HOURS[self.promoted]*H)
            self.missing=''
            if self.goals and not self.forge_at:
                if not f: self.missing='静养'
                elif self.herb<2: self.missing='缺草'
                elif self.wallet-self.floor<self.cost: self.missing='守底线'
                else:
                    self.herb-=2
                    self.pot=2
                    self.wallet-=self.cost
                    self.forge_at=self.t+ceildiv(self.cook_delay*4,f)
                    self.started+=1
                    self.push('投',2)
            # 专用夹具，卖的是丹，按 40 秒后收钱的已签运单结算。
            if self.sales and self.stock and not self.ship and f:
                self.ship=12*self.stock
                self.sold+=self.stock
                self.push('发',self.stock)
                self.stock=0
                self.arrival=self.t+40*MS
        return self

    def check(self,start=20):
        assert self.harvest==self.herb+self.pot+2*self.done
        assert self.started==self.done+int(self.forge_at!=0)
        assert self.done==self.stock+self.sold
        assert self.wallet==start+self.received-self.started*self.cost
        assert self.sold*12==self.received+self.ship
        assert min(self.wallet,self.stock,self.herb,self.done)>=0
        return self


def paths(end,seed):
    yield [end],False
    # 标称前台每 100 ms，长闭关另测不齐整断点
    if end<=8*H: yield range(100,end+1,100),False
    yield list(range(60000,end,60000))+[end],False
    yield sorted({max(1,t+d) for t in (150000,180000,300000,550000,590000,600000,24*H,72*H,168*H)
                  for d in (-1,0,1) if t+d<end}|{end}),True
    rng=Random(seed)
    yield sorted({rng.randint(1,end) for _ in range(38)}|{end}),True

def compare(sec, seed=42, **opts):
    end=sec*MS
    answer=None
    for times,reboot in paths(end,seed):
        state=Valley(seed=seed,**opts)
        for t in times:
            state.advance(t)
            if reboot: state=Valley(**json.loads(json.dumps(state.__dict__)))
        state.check(opts.get('wallet',20))
        if answer is not None: assert answer==state,(answer,state)
        answer=state
    return answer

def checks():
    valley=compare(600)
    assert [valley.harvest,valley.herb,valley.done,valley.pot,valley.forge_at]==[4,0,1,2,850000]
    assert not valley.wallet
    dry=compare(600,wallet=10)
    assert dry.done==1 and dry.herb==2 and dry.missing=='守底线'
    shipped=compare(600,wallet=10,sales=True)
    assert shipped.pot==2 and shipped.wallet==2 and shipped.sold==1
    midway=compare(589,wallet=10,sales=True)
    assert midway.wallet==0 and midway.arrival==590000
    cancel=compare(600,cancel=600000)
    assert cancel.pot==0 and cancel.herb==2 and cancel.wallet==10
    both=compare(600,capture=180000,limit=300000,sales=True)
    assert both.iron==4*(3*180000+7*420000)
    assert both.harvest==(180+120*2+300*4)//150
    for n in range(20):
        compare(1440,seed=n,crop_delay=43001+124*n,cook_delay=24007+100*n,
                sales=n%2==0,limit=333330+11*n,capture=58020+100*n)
    # 测满效与长离线的保留小数，生成长段少量真正交接，非跳过运行。
    long=[]
    for h in (2,8,24,72,168,720):
        x=compare(3600*h,crop_delay=1000*MS,cook_delay=1001*MS,sales=True)
        assert x.harvest*1000*4000+x.production==work4(h*H,24*H)
        long.append(dict(hours=h,effective=work4(h*H,24*H)/4/H,harvest=x.harvest,rare=x.rare,
                         done=x.done,herb=x.herb,ironRaw=x.iron,paid=x.received))
    early=compare(600,capture=60000)
    late=compare(600,capture=180000)
    assert early.iron-late.iron==120000*(7-3)*4
    A=[('炉',80),('草约',50)]
    B=[('炉',80),('炉',80)]
    sales=[auto_sale(300,A,100),auto_sale(300,B,100),auto_sale(220,[],100),
           auto_sale(170,[],100),auto_sale(220,[],100),auto_sale(70,[],100),
           auto_sale(300,A[1:],100),auto_sale(300,[],100,False)]
    assert sales==[70,120,120,70,120,0,150,0]
    assert auto_sale(300,[('炉1',20)]+[('炉%d'%i,20) for i in range(1,13)],0)==60
    Dan=(1,0,1,1,'丹',6000)
    Qi=(1,0,2,1,'器',8000)
    normal=spend(13000,3000,0,[Qi,Dan])
    assert normal==(7000,['丹'],['器'])
    assert spend(10999,3000,0,[Qi])[1]==[] and spend(11000,3000,0,[Qi])[1]==['器']
    assert spend(13000,3000,0,[Dan,(0,)+Qi[1:]])==(5000,['器'],['丹'])
    assert spend(2150,0,1850,[(1,0,1,1,'参悟',800)])==(2150,[],['参悟'])
    # 反例：把整段收成提前领，可多做一炉。按每回调舍余数会损失四株。
    naive={'先领全段_成丹':min(4//2,600//250),'先领全段_在制':0,
           '每秒弃余_草':600*(1//150),'占脉倒套_毛额':600*7,'按段_毛额':180*3+420*7}
    assert naive['先领全段_成丹']!=valley.done and naive['每秒弃余_草']!=valley.harvest
    assert naive['按段_毛额']==late.iron/4000 and naive['占脉倒套_毛额']!=naive['按段_毛额']
    out=dict(normal=asdict(valley),dry=asdict(dry),cancel=asdict(cancel),shipped=asdict(shipped),
             change_at_boundaries=asdict(both),long=long,grass=sales,priority=normal,mutations=naive,
             fuzzSeeds=list(range(20)))
    to_json('order',out)
    return out

if __name__=='__main__':
    print(checks()['long'])

