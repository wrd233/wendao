"""问道星盘。源名和前置来自固定的 V21 数据快照。新数不可导回旧引擎。
星宫七支是天赋分组，和修士所立的七道无一一对应关系。检查列出一种可行连接，不宣称花点最少。
"""
from common import *
from itertools import product
from fractions import Fraction
SNAP=json.loads((HERE.parent/'checks'/'stars.json').read_text(encoding='utf8'))
NODES={n['id']:n for n in SNAP['nodes']}
PAL=tuple(c['palace'] for c in SNAP['cores'] if 'palace' in c)
LIGHTS={c['id']:c for c in SNAP['stars']}
CORES=set(c['id'] for c in SNAP['cores'])
CAP=96
BASIC={
'path_breath':'气2 剑3',
'path_foundation':'回识4 血3',
'path_core':'气2 通5',
'path_soul':'回识4 材5',
'path_deity':'剑3 轨3 雷3 毒3',
'path_void':'气3 回识4',
'path_concord':'轨5 雷5',
'path_heaven':'剑4 通4 血4',
'path_immortal':'回识5 通6',
'cave_mason':'营造升级的石和气各省8%（分别上取整支付）',
'cave_eye':'当前格地眼的额外收益提高20%',
'cave_resonance':'不同实开阵每种给普通矿与草2，最多8',
'cave_ray':'每4点实得外供给轨2，最多12',
'cave_body':'每个有效洞府阵给血2、轨2，各最多8',
'cave_source':'气4',
'cave_garden':'草15 田异变率+3点',
'cave_battle':'第一束星轨另得0.4式，后每满6战秒重复',
'sword_pair':'增一柄，可分两路',
'sword_warmth':'剑池温养工速+18%',
'sword_break':'原发剑暴的22%转红暴并使该击无视30%甲',
'sword_streak':'每连斩给剑2，全层共用5秒续斩，上限6层',
'sword_infinite':'原发剑暴触雷0.15式并存1意，满8意放剑雨0.8式，原发剑暴30%鸣0.2式',
'sword_return':'剑9',
'sword_many':'增三柄，速10',
'sword_great':'聚为一柄，单目标式量+20%，无视20%甲，间隔加长15%',
'alchemy_fire':'合格常方双丹率+6点',
'alchemy_herbs':'每足6份主药留1份，异变率+2点',
'alchemy_stars':'装备升星带来的量另加12%',
'alchemy_waste':'每3份未用废丹直接精炼1份，消耗原物，余份随批留',
'alchemy_bane':'可用体内丹毒与心魔印转煞，毒爆回1%血，首爆落雷0.3式',
'alchemy_lotus':'上品率+5点',
'alchemy_plague':'剑中附毒0.06式，毒爆半径加一圈',
'alchemy_gold':'常规与战备药效+15%，本次添毒-20%',
'fortune_reroll':'付费换货少10%，上取整',
'fortune_lock':'多留1格',
'fortune_pity':'玄品保底8 天品保底40',
'fortune_luck':'寻访时有效线索率+6点',
'fortune_embodied':'每有25点气运指数给暴率1点、暴伤3点、品升1点，最多五档',
'fortune_bounty':'材10',
'fortune_broker':'坊买普通物便宜6%，多留2格，奇货相对权重+15%',
'fortune_weapon':'暴率+3点 寻宝升品率+2点',
'spirit_deduce':'每亲燃5次另得1推演，余次留至本世终',
'spirit_echo':'分身工速+12%，完整扫荡或游历每6趟多1寻仙令',
'spirit_infusion':'以指点续旧灌顶，经法示范时本人耗气-20%',
'spirit_faith':'自然香火+10% 合击伤害+8%',
'spirit_unified':'每存足识上限25%给攻2、分身工速2、门产2，各至四档',
'spirit_tide':'回识10',
'spirit_clones':'分身与门人普通事务工速各+12%',
'spirit_strike':'对妖王或论道对手首击伤害加当前识满度×30%',
'body_root':'血5',
'body_recover':'斩敌回1.5%血，每2战秒至多一次',
'body_guard':'来伤减少4%',
'body_blood':'每25点根骨指数给剑2，最多10',
'body_avatar':'通7',
'body_indestructible':'血10',
'body_reflect':'每受击或成功闪避反震0.2式，每1.5战秒至多一次',
'body_rage':'血×0.75，暴伤+45点，吸血+4点',
'thunder_seed':'雷7',
'thunder_eye':'每原发暴击20%落雷0.25式',
'thunder_flow':'神通积蓄+8%',
'thunder_ward':'普通护雷与引雷护法识价降10%（上取整，九劫不减）',
'thunder_burst':'通8',
'thunder_sky':'雷12',
'thunder_chain':'每三次原发暴击落两次各0.25式雷',
'thunder_nova':'单发神通+35%，神通积蓄-15%',
'fusion_venom':'剑6 毒8',
'fusion_cave':'草8 材8',
'fusion_body':'血6 雷8',
'fusion_sword':'增一柄 速7',
'fusion_alchemy':'毒10 斩敌回1%血（2战秒一次）',
'fusion_spirit':'回识8 材8',
'fusion_storm':'轨8 雷8',
'fusion_iron':'真8',
'fusion_elixir':'识容8 上品率+4点',
'fusion_luck':'材7 通7',
'outer_east':'草5',
'outer_south':'通4',
'outer_west':'剑4',
'outer_north':'回识4'}
TARGET={'qiPerSec':'气','swordDamage':'剑','swordAttackSpeed':'速','caveLaserDps':'轨',
        'herbGrowthSpeed':'草','dropRateMultiplier':'材','poisonDamageMultiplier':'毒',
        'spiritPerSec':'回识','spiritMax':'识容','swordTrueFraction':'真',
        'thunderDamageMultiplier':'雷','ultimateDamageMultiplier':'通'}
APEX={
'cave':'星轨可折至第二敌，另给原段35%',
'sword':'剑意逢五成雨替代逢八，论道每五原发剑追加0.4式',
'alchemy':'废丹改二换一，原发剑附毒0.08式',
'fortune':'坊奇货相对权重+25%，普通物再便宜4%',
'spirit':'分身工速+10%，亲传护法实效+15%',
'body':'每场一次倒地前保住30%血，九劫无效',
'thunder':'每满6战秒落雷0.4式，原发6击另落0.3式'}
DEPTH=dict(upper=2,lower=2,focus=4,zenith=7,nadir=7,orbit=2,vault=2,apex=8)

def target(n):
    k=n['id']
    if k in BASIC:return BASIC[k]
    p,t=k.split('_')
    assert p in PAL and len(n['mods'])==1
    s=TARGET[n['mods'][0][0]]
    v=DEPTH[t]
    if s in ('真','气'):v=(v+1)//2
    return s+str(v)+('，'+APEX[p] if t=='apex' else '')


def ps(ranks,p):
    return sum(x for k,x in ranks.items() if NODES[k]['branch']==p)

def price(ranks):
    return sum(x*NODES[k]['cost'] for k,x in ranks.items())

def validate(ranks,realm=8,earned=96,lit=(),active=(),owned=(),cores=(),borrow=(),past=False,
             ascended=False):
    """验证一个完整新方案。星宿亲和只在点亮时查。这里借单星须另外验证其阵端。"""
    def unique(a):return len(set(a))==len(a)
    if any(k not in NODES or type(x)!=int or not 1<=x<=NODES[k]['maxRank'] for k,x in ranks.items()):return '位'
    if not unique(lit) or set(lit)-LIGHTS.keys() or not unique(active) or set(active)-set(lit):return '宿'
    if len(active)>3+int(realm==11 and ascended)+past or not unique(borrow) or set(borrow)-set(active):return '席'
    slots=[c for c in cores if c]
    if set(slots)-set(owned) or set(slots)-CORES or not unique(slots) or len(cores)>6:return '核'
    if any(c and realm<r for c,r in zip(cores,SNAP['sockets'])):return '孔'
    if (ranks or active or slots) and realm<5:return '启'
    if not 0<=earned<=CAP+12*past or price(ranks)+2*len(lit)>earned:return '点'
    used=set()
    bypass=0
    for k in ranks:
        n=NODES[k]
        if realm<n['minRealm']:return '境'
        group=n.get('exclusiveGroup')
        if group and group in used:return '斥'
        if group:used.add(group)
        if any(ps(ranks,p)<5 for p in n.get('hybridBranches',[])):return '融'
        if n.get('requiresEarlierFork') and not any(NODES[t].get('exclusiveGroup')==n['requiresEarlierFork'] for t in ranks):return '早'
        if (n['requires'] and n['requires'] not in ranks or
           n.get('requiresAny') and not any(x in ranks for x in n['requiresAny'])):
            if n.get('apex'):return '极'
            bypass+=1
    if bypass>int('boundary_core' in slots):return '连'
    return '可'

def make(k):
    deck={}
    def add(k):
        if k in deck:return
        n=NODES[k]
        if n['requires']:add(n['requires'])
        if n.get('requiresAny'):add(n['requiresAny'][0])
        if n.get('requiresEarlierFork'):add(next(t for t,u in NODES.items() if u.get('exclusiveGroup')==n['requiresEarlierFork']))
        for p in n.get('hybridBranches',[]):
            for t,u in NODES.items():
                if u['branch']==p and ps(deck,p)<5:add(t)
        deck[k]=1
    add(k)
    return deck

def grant(r=8,secs=0,wave=0,earned=0,acts=0,conversions=0,more=0,past=False):
    """一段定境，首次恢复到该境内。独立演示，跨境实装保留工时份额，不重发。"""
    assert 5<=r<=11 and earned==0 and 0<=acts<=6 and 0<=conversions<=6
    late=CAP+12*past
    base=6+(r-5)*2
    interval=1800-(r-5)*60
    before=min(late,base+acts+conversions+wave//5+more)
    room=min(r*2,late-before)
    idle=min(room,secs//interval)
    extra=max(0,secs-idle*interval)//(7200-180*(r-5)) if idle==room else 0
    natural=before+idle
    bought=min(late-natural,extra//3)
    return natural,bought,extra-3*bought

def verify():
    rows=[];counts={}
    for k,n in NODES.items():
        d=make(k)
        rs=max([5]+[NODES[i]['minRealm'] for i in d])
        assert validate(d,rs)=='可'
        for nr in range(1,n['maxRank']+1):
            d[k]=nr
            assert validate(d,rs,price(d))=='可'
            assert validate(d,rs,price(d)-1)=='点'
        d[k]=1
        counts[n['branch']]=max(counts.get(n['branch'],0),price(d))
        rows.append(dict(原号=k,名=n['name'],支=n['branch'],原境=n['minRealm'],不借核示例境=rs,
                  起点合计例=price(d),每重价=n['cost'],上限=n['maxRank'],
                  必须=n['requires'],择一=' '.join(n.get('requiresAny',[])),
                  须早枝=n.get('requiresEarlierFork',''),互斥=n.get('exclusiveGroup',''),旧择宝位=int(n['keystone']),
                  各需五重=' '.join(n.get('hybridBranches',[])),原说明=n['description'],
                  本案每重=target(n),一例不借核=' '.join(d)))
    assert len(rows)==135 and len(BASIC)==79
    to_csv('stars',rows)
    # 不用专属核，任选两组分岔，实际可到七宫顶。逐个移去早枝、真前置或互斥。
    ap=[]
    for p in PAL:
        f=[k for k,n in NODES.items() if n.get('exclusiveGroup')==p]
        g=[k for k,n in NODES.items() if n.get('exclusiveGroup')==p+'_late']
        k=p+'_apex'
        base={i:v for i,v in make(k).items() if i not in f+g}
        for a,b in product(f,g):
            d={**base,a:1,b:1}
            assert validate(d)=='可' and validate({**base,b:1})=='早'
            assert validate({**base,a:1,b:1,f[1-f.index(a)]:1})=='斥'
            assert validate({**base,a:1},owned=['boundary_core'],cores=['boundary_core'])=='极'
            ap.append(dict(宫=p,起枝=a,后枝=b,点=price(d),实重=ps(d,p)))
    assert len(ap)==28
    to_csv('apex',ap)
    # 接线绕一道，卸下后连带停。相邻已占错则整案不受理。
    bypass={'owned':['boundary_core'],'cores':['boundary_core']}
    d={'path_void':1,'path_heaven':1}
    assert validate(d,10,**bypass)=='可' and validate(d,10)=='连'
    assert validate({**d,'sword_break':1},10,**bypass)=='连'
    assert validate({'fusion_iron':1},10,**bypass)=='融'
    assert validate({},8,12,owned=['boundary_core'],cores=['boundary_core']*2)=='核'
    assert validate({},8,12,owned=['boundary_core'],cores=[None]*5+['boundary_core'])=='孔'
    # 证明逐宿有合法投入，点亮时确有亲和；无须七道证、前世专属物。
    grants=[]
    for k,c in LIGHTS.items():
        p=c['palaces'][0]
        d={}
        for i,n in NODES.items():
            if n['branch']==p and ps(d,p)<c['affinity']:
                d.update(make(i))
        assert sum(ps(d,x) for x in c['palaces'])>=c['affinity']
        assert validate(d,8,price(d)+2,[k],[k])=='可'
        grants.append(dict(宿=k,名=c['name'],两宫='+'.join(c['palaces']),亲和=c['affinity'],原效=c['description'],
                           含点亮价=price(d)+2,示例=' '.join(d)))
    assert len(grants)==12
    to_csv('lights',grants)
    # 旧四证的实重与主宿。装好的星宿允许重排前置。
    anchors={'sword':'pojun','alchemy':'zhuque','cave':'tianfu','fortune':'tianji',
             'spirit':'gouchen','body':'xuanwu','thunder':'qinglong'}
    # 只用旧宿所需的一次非战洗盘来闭合雷宫。
    for p,k in anchors.items():
        full=make(p+'_apex')
        for i,n in NODES.items():
            if n['branch']==p and not n.get('exclusiveGroup'):
                full[i]=n['maxRank']
        assert ps(full,p)>=18
        assert validate(full,9,48,[k],[k],[p+'_core'],[p+'_core'])=='可'
    assert grant(5,7200,1000)==(96,0,1)
    # 先达 r，未用过任何点，历时 h 均在本境满效（拆多次续工，不改画像）。只演示来源边界。
    rows=[]
    for r,h,wave in product((5,6,8,10,11),(0,4,8,24,72,240,600),(0,50,200,1000)):
        src,alt,dust=grant(r,h*3600,wave)
        rows.append(dict(境=r,定境满效小时=h,塔=wave,自动含塔=src,自选余悟换点=alt,换后余悟=dust,
                      可用总点=src+alt,无核七宫各自能到顶=sum(src+alt>=x['点'] and r>=8 for x in ap[::4])))
    assert grant(8,8*3600,0)[0]>=max(x['点'] for x in ap)
    assert grant(8,600*3600,0)[0]+grant(8,600*3600,0)[1]==96
    to_csv('stargain',rows)
    print('星图',len(NODES),'逐个投入上界例',counts,'顶宫',sorted(set(x['点'] for x in ap)),
          '元婴8小时、炼虚8小时、炼虚600小时',*[grant(r,h*3600) for r,h in [(5,8),(8,8),(8,600)]])
if __name__=='__main__':verify()

