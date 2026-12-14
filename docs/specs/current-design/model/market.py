"""M 三地闭合交易与货路压力试验。只用标准库。"""
from measure import replay,Player,result,PATHS
from common import *
from itertools import product
from random import Random
from collections import Counter
def sweep(book,qty,limit=0,cash=10**9):
    q=s=0
    for row in book:
        left,p=row
        if p<limit:break
        n=min(left,qty-q,(cash-s)//p)
        row[0]-=n;q+=n;s+=p*n
    return q,s
def quotes():
    out=[]
    for m,b in product((0,20,25,31),(1,3,50,500)):
        book=[[30,30],[100,24],[150,18],[120,13]]
        q=s=0
        for i in range(0,500,b):
            a,c=sweep(book,min(500-i,b),m)
            q+=a;s+=c
        assert (q,s)=={0:(400,7560),20:(130,3300),25:(30,900),31:(0,0)}[m]
        out.append(dict(底=m,批=b,售=q,收=s,余=500-q))
    to_csv('quotes',out)
def town(townid,hours,seed,plants=1,lag=6,shock=True):
    # 2个账户，工资从生产方转回居民，等额矿源/燃耗在居民端。1篮=2草1枝1矿
    rng=Random(seed)
    base=(12,13,15)[townid]
    need=(20,24,16)[townid]
    stock=2*need
    capacity=need-2
    till=purse=5000
    cost=got=asked=made=spoiled=stop=0
    hist=Counter()
    for h in range(hours):
        hit=shock and h%240<12
        if h%lag==0 and h:
            capacity=max(1,min(2*need,capacity+(1 if stock<need else -1 if stock>2*need else 0)))
        q=capacity//2 if hit else capacity
        q=min(q,max(0,4*need-stock))
        made+=q;stock+=q
        wage=min(till,base*need)
        till-=wage;purse+=wage
        amount=need+rng.randint(-3,3);asked+=amount
        # 紧俏价按实库；每小时实际成交，不以玩家开关触发
        p=(base*(125 if stock<need else 85 if stock>3*need else 100)+50)//100
        qty=min(amount,purse//p,stock)
        got+=qty;cost+=p*qty
        stock-=qty
        till+=p*qty;purse-=p*qty
        hist[p]+=1;stop+=qty<amount
        assert stock+got==2*need+made and till+purse==10000 and min(till,purse,stock)>=0
    return dict(地='南北西'[townid],时=hours,种=seed,转产时=lag,断供=int(shock),均付=round(cost/got,3),
        缺时比=round(stop/hours,5),满足=round(got/asked,5),末库=stock,居民=purse,业者=till,价时=str(dict(sorted(hist.items()))))
def river():
    # 8株起，每小时1田，200秒一收，2株180秒一炉，15分钟整点发船，30分钟后交。
    out=[]
    for beds,heat,lag,floor,orders in product((1,2,10,100),(120,180),(1,2,8),(0,20),(True,False)):
        grass=8;dan=made=used=sold=earned=fee=sent=0
        due=Counter();boil=0;book=[];locked=0
        for t in range(1,86401):
            if t%200==0:grass+=beds
            if t==boil:made+=1;dan+=1;boil=0
            if t==1 or t%3600==0:
                book=[[4,24],[6,18]]
            if due[t]:
                n=due[t]
                if orders:earned+=n*24;sold+=n;locked-=n
                else:
                    q,v=sweep(book,n,floor);sold+=q;earned+=v
                    # 余在当地寄存，不再装作下批新货
            if not boil and grass>=2:
                grass-=2;used+=2;boil=t+heat
            if t%900==0:
                n=min(10,dan)
                if orders:
                    n=min(n,book[0][0]);book[0][0]-=n;locked+=n
                if n:
                    dan-=n;sent+=n;fee+=6;due[t+900*lag]+=n
        onway=sum(n for t,n in due.items() if t>86400)
        assert 8+432*beds==grass+used and made==dan+sent and used==2*(made+bool(boil))
        if orders:assert locked==onway and sold+locked==sent
        out.append(dict(田=beds,炉秒=heat,航刻=lag,底=floor,订=int(orders),余草=grass,成=made,余丹=dan,发=sent,在途=onway,在岸=sent-onway-sold,售=sold,货款=earned,运=fee,净=earned-fee))
    to_csv('supply',out)
def route():
    out=[]
    for d,trade,rich,seed in product('剑丹商',(0,1),('钱','器','界','赠','空'),(17,29,41,53,67)):
        p=Player(dao=d,pretrade=bool(trade),expected=rich=='钱')
        a=result(replay(p,seed))
        # 非复利检验，固定交接本金，回赠为可兑现情境，不是假设必有
        initial={'钱':2400,'器':0,'界':0,'赠':0,'空':0}[rich]
        later={'钱':0,'器':0,'界':240,'赠':7200,'空':0}[rich]
        out.append(dict(路=d,先商=trade,主传或他赠=rich,种=seed,首飞=a['首飞时'],主动=a['已用分'],实复=a['实复时差'],开局额外=initial,元婴新增上界例=later,初买田后=75+initial-24))
    to_csv('wealth',out)
    for d in '剑丹商':
        for t in (0,1):
            r=[x for x in out if x['路']==d and x['先商']==t]
            print(d,t,dist([x['首飞'] for x in r]),mean(x['主动'] for x in r))
def patrol():
    rows=[]
    for cap,period,speed in product((0,24,240),(1,2,4,12,24),(12,18)):
        pools=[0,0];q=0
        for h in range(240):
            z=h//period%2
            for i in range(2):
                a=min(12+pools[i],speed) if i==z else 0
                pools[i]=min(cap,pools[i]+12-a);q+=a
            assert q<=speed*(h+1)
        rows.append(dict(上限=cap,换岗时=period,采力=speed,总收=q,时均=q/240))
    to_csv('patrol',rows)
if __name__=='__main__':
    quotes();patrol();route();river()
    out=[town(i,h,s,lag=l,shock=b) for i,h,s,l,b in product(range(3),(720,120000),(17,29,41),(1,6,24),(False,True))]
    to_csv('town',out)
    for l in (1,6,24):
        for i in '南北西':
            a=[x for x in out if x['地']==i and x['时']==120000 and x['转产时']==l and x['断供']]
            print(i,l,[(x['均付'],x['满足']) for x in a])
