"""候选转接只读内存样本。账目、稀缺检验和归档成本不是生产读档器。"""
from common import *
from itertools import product
import zlib
from copy import deepcopy
refund=(('daoUpgrades','dao_auto_meridian','daoFruits',36),('daoUpgrades','dao_cave_blueprint','daoFruits',48),
         ('immortalTalents','primordial_memory','immortalSource',14),('immortalTalents','everlasting_chart','immortalSource',16))
def convert(src):
    s=deepcopy(src)
    if s['schemaVersion']=='设计22':return s
    assert s['schemaVersion']==21
    book=s.setdefault('retired',{})
    for group,key,wallet,n in refund:
        if s[group].pop(key,0)==1 and key not in book:
            book[key]=n;s[wallet]+=n
    floor=s['bestTowerWave']
    s['凡']=floor if s['realmIndex']<11 and 0<=floor<=100 else None
    s['渊']=max(0,s['abyssBestWave']-100) if s['ascensionCount'] else 0
    s['schemaVersion']='设计22'
    return s
def migrate():
    result=[]
    for flags in product((0,1), repeat=4):
        for r,b,a,count in [(5,73,0,0),(11,100,0,1),(11,145,145,1),(3,22,145,1),(6,120,120,0)]:
            s=dict(schemaVersion=21,daoUpgrades={},immortalTalents={},daoFruits=7,immortalSource=5,bestTowerWave=b,
                   realmIndex=r,abyssBestWave=a,ascensionCount=count,pendingDestinyChoices=['甲','乙','丙'])
            for i,(g,k,_,_) in enumerate(refund):s[g][k]=flags[i]
            t=convert(s)
            assert convert(t)==t and convert(s)==t and t['pendingDestinyChoices']==s['pendingDestinyChoices']
            assert t['daoFruits']==7+36*flags[0]+48*flags[1] and t['immortalSource']==5+14*flags[2]+16*flags[3]
            assert t['渊']==(45 if a==145 else 0)
            assert t['凡']==(b if r!=11 and b<=100 else None)
            result.append(dict(购='购'+''.join(map(str,flags)),旧阶=r,旧峰=b,旧渊=a,纪元=count,果=t['daoFruits'],源=t['immortalSource'],凡=t['凡'],渊=t['渊']))
    to_csv('migration',result)
def generations():
    log=[]
    for case in ['照旧','逐项','极限']:
        total=0
        for n in range(1,101):
            if case=='照旧':value=43
            elif case=='逐项':
                value=([28,39,48,56,63,70,78][min(n,7)-1]+4*min(n,40)+2*max(0,min(40,n-40))
                   +3*min(n*2,103)+[2,4,7,10][min(n,4)-1]+3*min(n,9))
            else:value=78+40*6+(14+40+9+40)*3+10+27
            assert total<=value<=664
            log.append(dict(案=case,世=n,新增=value-total,累计=value));total=value
        assert total==(43 if case=='照旧' else 664)
    to_csv('century',log)
    cost=[]
    for key,(_,_,n,_) in DESTINY.items():
        old=[fruit_price(key,i,False) for i in range(n)]
        new=[fruit_price(key,i) for i in range(n)]
        assert sum(new)<=664 and all(v>0 for v in new)
        cost.append(dict(格=key,旧总=sum(old),新总=sum(new),旧阶=old,新阶=new,全得后剩=664-sum(new)))
    to_csv('fruit-cost',cost)
def district():
    # 西山封闭，退休储户或持续有常业的巨富先到。容量响应以6h为一步。不模拟政治与全图贸易。
    rows=[]
    for mint,sink,quota,policy in product([0,60,720],[0,25,100],[0,8,32],[0,8,16]):
        buyer=10000;cash=10000;producer=10000
        need=16;stock=32;plants=16;paid=served=held=made=0
        for h in range(12000):
            buyer+=mint*(100-sink)//100
            stock+=plants;made+=plants
            wages=min(producer,240);producer-=wages;cash+=wages
            reserve=min(stock,policy,cash//15) if h>=2 and served<h*need else 0
            stock-=reserve;cash-=reserve*15;producer+=reserve*15;served+=reserve;paid+=reserve*15
            for first in [True,False]:
                price=19 if stock<16 else 13 if stock>48 else 15
                n=min(stock,quota if first else need-reserve,(buyer if first else cash)//price)
                stock-=n;producer+=n*price
                if first:held+=n;buyer-=n*price
                else:paid+=n*price;served+=n;cash-=n*price
            if h%6==5:plants=max(1,min(32,plants+int(stock<16)-int(stock>32)))
        assert 32+made==stock+served+held and cash+buyer+producer==30000+12000*mint*(100-sink)//100
        rows.append(dict(先约=policy,毛铸=mint,销比=sink,先买上限=quota,居民满足率=round(served/1920,3),实付=paid,囤货=held,买者余石=buyer,总钱=cash+buyer+producer))
    to_csv('shock',rows)
def archives():
    rows=[]
    for n in (100,1000,10000,100000):
        facts=[(i,120*i,seedkey('人',i)%300,'芦津渡',i%97,'委托交接',seedkey('交接',i)%1000000) for i in range(n)]
        b=json.dumps(facts,ensure_ascii=False,separators=(',',':')).encode()
        c=zlib.compress(b,6)
        assert len(json.loads(zlib.decompress(c)))==n
        rows.append(dict(独立事实=n,原字节=len(b),压后=len(c),按千条分块=(n+999)//1000))
    to_csv('storage',rows)
if __name__=='__main__':
    migrate();generations();district();archives()
