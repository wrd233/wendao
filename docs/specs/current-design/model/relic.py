"""H 物权、换装和一条可实作的材料路径。合成 ID 仅用于候选测试。"""
from gear import *
from itertools import product
from dataclasses import dataclass,replace
@dataclass(frozen=True)
class Item:
    key:str='候潮.1'
    typ:str='竹'
    owner:str='沈砚'
    location:str='包'
    grant:str=''
    vow:bool=False
    saga:str='五层留鳞'
    mutable:bool=False
    bound:bool=False
    stage:int=4
    grade:int=1
    stars:int=1
    plus:int=0
    reserved:str=''
    echo:bool=False

def check(i,act,consent=False):
    if i.owner!='沈砚' or i.grant or i.echo:return False
    if i.reserved and i.reserved!=act:return False
    if i.location!='包':return False
    if act in ('赠','销','改','留','入囊') and i.vow:return False
    if act in ('赠','销','改') and i.bound:return False
    if act=='销' and (i.saga or i.mutable) and not consent:return False
    return True

def plan(i,act,ok=False):
    return replace(i,reserved=act) if check(i,act,ok) else i

def deliver(i,act,ok=False):
    if not check(i,act,ok) or i.reserved!=act:return i
    if act=='赠':return replace(i,owner='清玄',reserved='')
    if act=='改':return replace(i,typ='炉',reserved='',saga=i.saga+'·铸炉')
    if act=='入囊':return replace(i,location='行囊',reserved='')
    if act=='销':return replace(i,location='已销',reserved='')
    if act=='借':return replace(i,location='清玄处',grant='借予',reserved='')
    return i

def effective(i,trained,coffer):
    # 只助换用，不改物上实际数
    a,d=trained
    z=max(i.stars,min(a,1+coffer//3))
    n=max(i.plus, min(d,max(0,coffer-4))) if a>=5 and z>=4 else i.plus
    return z,n

def budget():
    line=[]
    def add(action,num,money,ess=0,stone=0,ore=0,grass=0,sp=0,karma=0,work=0):
        line.append(dict(事=action,份=num,石=money*num,魄=ess*num,洗练石=stone*num,精矿=ore*num,
                      木枝=grass*num,识=sp*num,业砂=karma*num,工秒=work*num))
    add('兵匣十阶',1,12*55,8*55)
    add('按型作素胚',5,18,ore=2,grass=1,work=120)
    add('二至五星',5,12*14,3*14)
    add('一至十淬',5,4*55+50,2*55+40)
    add('定两条天洗',5,360,stone=18,sp=720,work=900)
    add('清霆择一',5,180,karma=10,sp=9*28,work=300)
    add('炼魄',175,0,-8,ore=1,grass=1,work=300)
    add('凝砂代寻',50,0,ore=1,grass=1,karma=-1,work=180)
    add('制洗练石',90,0,stone=-1,ore=2,work=240)
    total={k:sum(row[k] for row in line) for k in list(line[0])[2:]}
    assert total['洗练石']==total['魄']==total['业砂']==0
    line.append(dict(事='全数自制合计',份=1,**total))
    return line

def custody():
    out=[]
    for act,second in product(('赠','入囊','借','销','改'),repeat=2):
        i=Item()
        first=plan(i,act,True)
        attempted=plan(first,second,True)
        assert attempted==first
        p=deliver(first,act,True)
        assert p!=first and deliver(p,second,True)==p
        q=replace(first,reserved='')
        assert deliver(q,act,True)==q
        out.append(dict(先定=act,再选=second,生效后主=p.owner,位置=p.location,当前型=p.typ,历史=p.saga,取消后旧令='拒绝'))
    for reserved,vow,loc,grant,owner,stage in product(('', '赠'),(0,1),('包','行囊','战'),('','借予'),('沈砚','清玄'),range(1,5)):
        i=Item(reserved=reserved,vow=vow,location=loc,grant=grant,owner=owner,stage=stage,echo=stage<4)
        if reserved or vow or loc!='包' or grant or owner!='沈砚' or stage<4:assert not check(i,'入囊')
        assert not check(i,'销')
    return out
def test():
    a=budget();b=custody()
    assert effective(Item(),(5,10),10)==(4,6)
    assert effective(Item(stars=5,plus=10),(5,10),10)==(5,10)
    to_csv('relic-cost',a);to_csv('custody',b)
    print(a[-1],len(b))
if __name__=='__main__':test()

