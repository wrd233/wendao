"""固定档期的生命史、同排班回放、故障对照与曲线压力试验。控制表见 profiles。"""
from contextlib import contextmanager
import life, params
from life import *

def profiles():
    p=Player()
    once=((5,0),)
    out=[p,replace(p,name='每日两访',hours=(0,12)),
         replace(p,name='A五分',first=5,daily=5,hours=(0,),insight=0),
         replace(p,name='B十五分',first=15,daily=15,hours=(0,12),insight=0),
         replace(p,name='C合格即转一次',turn=once),
         replace(p,name='D活跃',first=45,daily=60,hours=(0,5,10,15),fire=12),
         replace(p,name='E深研',first=45,daily=120,hours=(0,4,8,12,16,20),fire=12,insight=2),
         replace(p,name='隔日',first=30,daily=30,hours=(0,),interval=2),
         replace(p,name='留世',turn=()),replace(p,name='留世博采',turn=(),broad=True),
         replace(p,name='连转五次',turn=once*5),replace(p,name='满72再转',turn=once,slow=72),
         replace(p,name='满168再转',turn=once,slow=168),
         replace(p,name='上手慢',time_cost=1.55),
         replace(p,name='上手慢择简',time_cost=1.55,compact=True),
         replace(p,name='短返三次',starts=(1,1,1)),
         replace(p,name='每次一分钟',daily=3),
         replace(p,name='拒绝熟路',retrace=False),replace(p,name='仅留物不带石',expected=False),
         replace(p,name='七天后归',stop_after=7),replace(p,name='三十天后归',stop_after=30),
         replace(p,name='不购引灵',memory=False),replace(p,name='无外物',fire=0,field=0,memory=False,expected=False),
         replace(p,name='不聚气',flow=0),replace(p,name='不燃石',fire=0),
         replace(p,name='先商后修',pretrade=True),replace(p,name='不对照',learn=False,insight=0,search_cap=32),
         replace(p,name='不转只抄旧案',turn=(),past_only=True,adapt=False),
         replace(p,name='大乘圆满才回',turn=((10,2),))]
    for d in PATHS[:-1]:
        out.append(replace(p,name='偏'+d,dao=d))
    return out

def replay(p,seed=17,days=30,save=False,split=0):
    return Campaign(p,seed,save).run(days,split)

def result(x):
    p=x.p
    t=x.tickets[0] if x.tickets else None
    def get(q):return show(t[q]) if t else ''
    def back(q):return show(t[q]-t['t']) if t and t[q] is not None else ''
    return dict(策略=p.name,种=x.seed,截止时=show(x.t),实际访问=x.visits,
          已用分=show(x.active,60000),其中深研分=show(x.active_research,60000),
          其余可安排分=show(x.idle,60000),筑基分=show(x.first.get(2),60000),首局线末分=show(x.end_first,60000),已安置并留目标分=show(x.goal_set,60000),
          丹时=show(x.first.get(4)),首可转时=show(x.first.get(5)),镜前比较时=show(x.intent),转时=get('t'),
          原峰='.'.join(map(str,t['peak'])) if t else '',到新决定时差=back('new'),实复时差=back('back'),
          回访见时差=back('seen'),化神时=show(x.first.get(6)),炼虚时=show(x.first.get(8)),
          合体时=show(x.first.get(9)),大乘时=show(x.first.get(10)),首飞时=show(x.first.get(11)),
          第几天=x.first[11]//DAY+1 if 11 in x.first else '',转数=len(x.tickets),最末眼前='%s.%s'%x.key(),
          本人试案=x.tries,排雷比较=x.compared,所得之证=mark(x.solved) or '无',
          末识=round(x.sp/ONE,2),当世石=round(x.cash/COIN,2),余果=x.fruits,引灵=x.memory,
          止因=x.stuck or ('登临' if x.r==11 else '到观察末次'))

def turns(x):
    return [dict(策略=x.p.name,种=x.seed,兵解次=i+1,兵解时=show(t['t']),原峰='.'.join(map(str,t['peak'])),
          选命时=show(t['choice']),新决定时=show(t['new']),实复时=show(t['back']),看到实复时=show(t['seen']),
          实复用时=show(t['back']-t['t']) if t['back'] else '',看到用时=show(t['seen']-t['t']) if t['seen'] else '',
          道果=t['gain'],其中阶位=t['base'],携石=t['carry'],引灵=t['memory'])
       for i,t in enumerate(x.tickets)]

def gates(x):
    return [dict(世=k[0],过关前=REALMS[k[1]],气识首次足=show(v),实证也齐=show(x.eligible.get(k)),
            见资格=show(x.arrivals.get(k)),本次本人接受=show(x.asked.get(k)),实际过关=show(x.issued.get(k)),
            看见结果=show(x.received.get(k)),看到时累计操作分=show(x.hand_log.get(k),60000),
            方式='本人' if k in x.asked else '熟路或尚未入关')
            for k,v in x.phys.items()]

def get_stat(name,field,rows):
    a=[r[field] if isinstance(r[field],(float,int)) else None for r in rows]
    return dict(策略=name,口径=field,**{k:dist(a).get(k,'') for k in ('n','k','mean','p0','p10','p50','p90','p100')})

@contextmanager
def old_table():
    previous=(150,1800,34560,237600,712800,2419200,1382400,4968000,11059200,17625600,30412800,0)
    q=params.Q
    try:
        params.Q=life.Q=previous
        yield
    finally:params.Q=life.Q=q

def revisions():
    rows=[]
    for p in (Player(),Player(name='两访',hours=(0,12)),Player(name='首转一次',turn=((5,0),)),
              Player(name='留世',turn=()),Player(name='一分钟',daily=3)):
        for patch in range(4):
            q=replace(p,plain_choices=patch<2,drop_study=patch<3,direct_old=patch==0)
            if patch==0:
                with old_table(): x=replay(q,days=90)
            else:x=replay(q,days=90)
            t=turns(x)
            rows.append(dict(策略=p.name,次序=patch,飞升时=show(x.first.get(11)),
                  各次实复=' / '.join(str(r['实复用时']) for r in t),
                  试案=x.tries,操作分=show(x.active,60000),深研分=show(x.active_research,60000)))
    to_csv('changes',rows)
    return rows

def restorations():
    # 只为测各止境，不是主样本。假定真实已证、指定旧相与空辟、无额外装备和引灵。
    out=[]
    for r in range(5,11):
        for s in range(len(steps(r))):
            for boost in (0,1):
                x=Body(Player(booster=boost,fire=0,flow=0,field=0,memory=False),17)
                x.peak=(r,s)
                x.hist.update(GATE[j] for j in GATE if j<r)
                x.tickets=[dict(peak=(r,s),t=0,back=None,seen=None)]
                x.reset();x.target=x.peak;x.restoring=True
                x.advance(3*H)
                back=x.tickets[0]['back']
                if boost:
                    assert 1*H<back<3*H and not x.target
                    assert all(k[1]<r for k in x.issued)
                else:assert back is None
                out.append(dict(原峰=f'{r}.{s}',加快=boost,复时=show(back),三小时末='%s.%s'%x.key(),
                     回填气=round(x.extra/ONE,2),本来气=round(x.ordinary/ONE,2),余实识=round(x.sp/ONE,2),
                     未解护识=round(x.lock/ONE,2),淬数=x.temper,石=round(x.cash/COIN,2)))
    to_csv('restore',out)
    return out

def compare_segments():
    # 不安排新事。比较以同一时点为起点一次算和反复保存，顺便查正常自动与临界给气。
    pairs=[]
    for p in [Player(),Player(fire=0,field=0),Player(time_cost=1.55),Player(stop_after=7),Player(turn=())]:
        x=replay(p,save=True)
        y=replay(p,save=True,split=417391)
        for attr in ('events','diary','tickets','balance','facts','issued','ordinary','extra','sp','cash','temper'):
            assert getattr(x,attr)==getattr(y,attr), (p.name,p.turn,attr)
        pairs.append(dict(首飞时=show(x.first.get(11)),分段毫秒=417391,阶账数=len(x.balance),
                   事件数=len(x.events),相同=True))
    # 截至该刻还没再开游戏。加载不可算主动参与
    for t in (24,48,72,168,720):
        diff=[]
        for split in [0,701009,49037]:
            b=Body(Player(),17);b.advance(t*H,split=split)
            diff.append((b.q,b.sp,b.cash,b.outflow,b.temper))
        assert len(set(diff))==1
        pairs.append(dict(闭关小时=t,同主动基点=True,气=diff[0][0]/ONE,石=diff[0][2]/COIN,
                   溢出=diff[0][3]/ONE,相同=True))
    to_json('segments',pairs)
    return pairs

def sensitivity():
    rows=[]
    for k,values in [('q_scale_first',(70,85,100,115,130)),('gate_pct',(80,90,95,99,100,101,105,110,120)),
                     ('booster',(0,.50,.75,.9,1,1.1,1.25,1.5,2)),('cap_pct',(25,50,100,200)),('fire',(0,8,12)),
                     ('field',(0,4,8)),('cultivate',(80,90,95,100,105,110,120)),('time_cost',(.65,.85,1,1.2,1.55,2,3))]:
        for v in values:
            x=replay(replace(Player(),**{k:v}))
            rows.append(dict(变数=k,设定=v,**result(x)))
    to_csv('sensitivity',rows)
    return rows

def thresholds():
    # 对照末段投入对不同回访的影响。每次改一项，其他不动。
    q=params.Q
    rows=[]
    try:
        for t in range(69,77):
            params.Q=life.Q=q[:10]+(36*BASE100[10]*t,0)
            for slots in ((0,12),(0,8,16)):
                for field,fire in ((4,0),(8,0),(4,8),(8,8),(8,12)):
                    x=replay(Player(hours=slots,field=field,fire=fire))
                    rows.append(dict(大乘基础工时=t,回访=len(slots),环境=field,额外燃=fire,
                           进入大乘=show(x.first.get(10)),全额具足=show(x.phys.get((5,10))),
                           升天=show(x.first.get(11))))
    finally:params.Q=life.Q=q
    to_csv('last-stage',rows)

def checks():
    ps=profiles()
    rows=[];rr=[];long=[];all_turns=[];stat=[]
    for p in ps:
        for seed in TESTED:
            x=replay(p,seed,30,p==ps[0] and seed==17)
            rows.append(result(x))
            if x.save:
                to_csv('standard-events',x.events)
                to_csv('standard-ledger',x.balance)
                to_csv('standard-agenda',x.diary)
                to_csv('standard-gates',gates(x))
                assert all(row['累计必要操作或研究分']<=round(row['毫秒']/60000,5) for row in x.events)
                assert 15<=x.first[2]/60000<=20
                assert 30<=x.end_first/60000<=45
                assert 24*H<=x.first[5]<=x.intent<=x.tickets[0]['t']<72*H
                assert all(H<=t['back']-t['t']<=3*H for t in x.tickets)
                assert 13*DAY<=x.first[11]<14*DAY
            if p.name=='每日两访':assert 13*DAY<=x.first[11]<14*DAY
            if seed==17:
                rr.append(result(x))
                all_turns.extend(turns(x))
                if x.r!=11 and not x.stuck:long.append(result(replay(p,seed,90)))
        for field in ('筑基分','首局线末分','已安置并留目标分','首可转时','镜前比较时','转时','实复时差','回访见时差','首飞时','已用分','本人试案'):
            stat.append(get_stat(p.name,field,rows[-len(TESTED):]))
    to_csv('life',rows);to_csv('timeline',rr)
    to_csv('turns',all_turns);to_csv('life-stat',stat);to_csv('beyond',long)
    to_json('players',[vars(p) for p in ps])
    revisions();restorations();compare_segments();sensitivity();thresholds()
    return rows

if __name__=='__main__':checks()
