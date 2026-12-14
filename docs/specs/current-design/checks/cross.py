"""独立从导出明细和正文参数核算，不导入模拟逻辑。"""
import csv,json,math,re
from pathlib import Path
from decimal import Decimal as D
from collections import Counter
root=Path(__file__).resolve().parents[1]
def table(n):
    with (root/('model/results/'+n+'.csv')).open(encoding='utf-8-sig') as f:return list(csv.DictReader(f))
def hand():
    r=table('standard-events')
    baseline=(D(150+90-20)/D('1.5')+D(1800)/D('2.25')+66)/60
    gates=table('standard-gates')
    assert abs(D(gates[0]['实际过关'])*60-baseline)<D('.0004')
    turns=table('turns')[:4]
    balance=level=0
    for line,t in zip([q for q in r if q['事件']=='兵解'],turns):
        wallet=int(D(line['石当量']))
        assert int(t['携石'])==wallet*4800//(7200+wallet)
        balance+=int(t['道果'])
        for price in (5,9,16,29,32,32,32,32,32,32)[level:]:
            if balance<price:break
            balance-=price;level+=1
        assert int(t['引灵'])==level
    assert (level,balance)==(5,2)
    for row in table('standard-ledger'):
        for keys in [('起气','正常入','熟路','凝入','余气'),('起石','常业含贸易',None,'实付当量','余石')]:
            a,b,c,d,e=keys
            err=D(row[a])+D(row[b])+(D(row[c]) if c else 0)-D(row[d])-D(row[e])
            assert abs(err)<D('.00004'),(row,keys,err)
    s=[46]*3;cost=0
    for row,v,k,a in zip([x for x in r if x['事件'].startswith('亲应')],[17,19,21,24,26,29,33,38,46],[1,0,0,1,1,0,0,0,2],'引引引引引引消引引'):
        if a=='引':s[k]-=(2*v+4)//5
        cost+=3600*(3 if a=='消' else 1)
        assert row['说明'].startswith(a) and str(s) in row['说明'] and min(s)>0
    assert s==[1,18,27] and cost==39600
    for case in ['原局','单改迟归']:
        hp=657600;me=480000
        hits=[x for x in table('frost-events') if x['案']==case]
        for row in hits:
            at=int(D(row['秒'])*10)
            if row['动']=='来':me-=72000
            else:
                mult=100 if at%60>=40 else 24 if 6<=at%20<14 else 132 if 14<=at%20<19 else 100
                unit={'去':576 if case=='原局' else 336,'回':384 if case=='原局' else 624,'神':1200}[row['动']]
                hp-=unit*mult
            assert (max(0,hp),max(0,me))==(D(row['王余'])*100,D(row['身余'])*100),row
    counts=Counter(x['策略'] for x in table('variants') if 312<=float(x['首飞时'])<336)
    assert sorted(counts.values())==[48,96]
    direct={k:sum(int(x['通过']) for x in table('direct') if x['法']==k) for k in sorted(set(x['法'] for x in table('direct')))}
    assert sorted(direct.values())==[7,14,40,40,40]
    return dict(逐笔收支=len(table('standard-ledger')),逐击=len([x for x in table('frost-events') if x['案'] in ('原局','单改迟归')]),登天余量=s,付识=cost,引灵=level,余果=balance,首世=direct,第十四天=counts)
def batches():
    cases=[]
    for pot in ('原畦留母','母株已另留','第二株移盆'):
        for price in (120,180):
            for flow in (True,False):
                left=done=0;stock=0;arrivals=[]
                for t in range(1,1801):
                    if t==left:arrivals.append(t);done+=1
                    if t%200==0:
                        if t==400 and pot!="母株已另留":continue
                        if t>400 and pot=="原畦留母":continue
                        stock+=1
                    if stock>=2 and t>=left and done<3:
                        left=t+price;stock-=2
                        if not flow:left=10**6 # 点火后工位不可用至本次截止，在制保留
                cases.append(dict(留种=pot,炉=price,可持续=flow,成丹=arrivals,草=stock))
    assert cases[4]['成丹']==[520,920,1320] and cases[6]['成丹']==[580,980,1380]
    assert cases[8]["成丹"]==[720,1120,1520] and cases[10]["成丹"]==[780,1180,1580]
    assert all(not c['成丹'] for c in cases[:4])
    assert 300-80-50-100==70 and 300-80-100==120 and 170+50-100==120
    return cases
res=hand()
res['首两株留母与空盆']=batches()
print(res)
(root/'checks/cross.json').write_text(json.dumps(res,ensure_ascii=False,indent=2)+'\n')
