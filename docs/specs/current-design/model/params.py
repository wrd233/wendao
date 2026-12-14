"""归口 D1/E2/M1。所有离线动作使用 common 的整数时间。候选而非线上配置。"""
from common import *
# 下标完全沿用旧 realmIndex；门槛含境内两重，第一行另有六穴共 90 气。
Q=(150,1800,34560,237600,712800,2419200,1728000,6048000,12787200,20736000,25574400,0)
BASE100=(150,225,300,500,900,1400,2400,3000,4800,7200,9600,12000) # 百分之气每秒
NEED=(0,120,0,720,1850,3600,0,9600,14800,21800,32400,0)
SPCAP=(80,300,560,1100,2400,4800,8000,12500,19000,28000,41000,52000)
SP100=(30,30,32,44,60,80,120,140,200,280,400,520)
GREAT=(1,3,4,5,7,8,9,10)
STONES=(60,60,90,100,150,210,290,320,420,560,720,900)
EXTERNAL=(0,0,16,16,20,24,26,26,30,32,36,40)
RETRACE=(4,4,20,20,28,36,44,52,60,72,84,1)
# 灵气，单位为满效下每秒基础值的百分比。熟路及境内的临界支出不在此叠加。
def steps(r):
    if r in GREAT: return (Q[r]//5, Q[r]*3//10,Q[r]//2)
    return (Q[r],)

def memory_pct(rank):
    return (0,2,4,6,7,8,9,10,11,12,13)[max(0,min(10,rank))]

def qi10000(r, mode=0, technique=0, memory=0, supply=0, **kw):
    """返回万分之气/秒，不直接取整灵气。先合并内因/外供，再应用 E2 的有限熟路。"""
    own=min(32,mode+technique+memory_pct(memory))
    if r<2: own=0
    return BASE100[r]*(100+own+min(EXTERNAL[r],supply))

def export():
    arr=[]
    for r in range(12):
        arr.append(dict(阶位=r,名字=REALMS[r],每秒气=BASE100[r]/100,本阶总气=Q[r],
                 各段=' + '.join(map(str,steps(r))) if r<11 else '—',
                 基础工时h=round(Q[r]/36/BASE100[r],6),需神识=NEED[r],每秒识=SP100[r]/100,
                 识容量=SPCAP[r],外供上限百分比=EXTERNAL[r],满效时=P_HOURS[r],
                 熟路倍率=RETRACE[r],常业石每小时=STONES[r]))
    to_csv('params',arr)
    return arr

if __name__=='__main__': export()

