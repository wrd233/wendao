"""前世物全部移除；同排班改变可用线索、研究意愿与读字/场地。各组等权做压力试验。"""
from measure import *
from itertools import product

def paths():
    raw=[];table=[]
    for d in PATHS:
        clear=Player(dao=d,turn=(),fire=0,field=0,memory=False,expected=False)
        # 研究与勤修只改变可对照的案数、比较策略。计时器自始不变。
        variants=(('一案勤修',dict(insight=0)),('两案研习',dict(insight=1)),
                  ('四案对照',dict(insight=2)),('只守原案',dict(past_only=True,adapt=False,insight=0)),
                  ('盲查十六次',dict(learn=False,adapt=False,search_cap=16,insight=0)))
        for label,spec in variants:
            xs=[replay(replace(clear,name=label,**spec),seed) for seed in TESTED]
            raw.extend([dict(路=d,**result(x)) for x in xs])
            ok=[x for x in xs if x.r==11]
            limits=[solve(*x.kit['cfg']) for x in ok]
            if label in ('一案勤修','两案研习','四案对照'):
                assert len(ok)==len(xs),(d,label,[x.stuck for x in xs])
            for x in ok:
                assert x.kit and len(x.kit['done'])==9 and min(x.kit['hp'])>0
                assert x.generation==1 and not x.tickets
                assert not x.p.pretrade and x.solved<=set(range(3))
            def bounds(a):
                return f'{round(min(a),2)}–{round(max(a),2)}' if a else '—'
            table.append(dict(路=d,法=label,样本=len(xs),通过=len(ok),首飞时=bounds([x.first[11]/H for x in ok]),
                         主动总分=bounds([x.active/60000 for x in ok]),其中关键研究分=bounds([x.active_research/60000 for x in ok]),
                         试的起势=bounds([x.tries for x in xs]),精确可过比例百分数=bounds([100*a['passed']/a['legal'] for a in limits]),
                         一条雷解=ok[0].kit['done'] if ok else '—'))
    to_csv('direct',table);to_csv('direct-raw',raw)
    return table

def varies():
    rows=[];stats=[]
    for j,slots in enumerate(((0,8,16),(0,12))):
        for i,(d,cost,fire,field) in enumerate(product(PATHS,(.9,1.2,1.55),(0,8,12),(4,8))):
            p=Player(name=f'同排班{len(slots)}访',hours=slots,dao=d,time_cost=cost,
                     fire=fire,field=field,compact=(cost>=1.55))
            x=replay(p,TESTED[i%len(TESTED)])
            rows.append(dict(路=d,读时=cost,燃=fire,地=field,**result(x)))
        n=len(rows)//(j+1)
        for k in ('筑基分','首局线末分','已安置并留目标分','首可转时','转时','实复时差','回访见时差','首飞时','已用分','本人试案'):
            stats.append(get_stat(p.name,k,rows[-n:]))
    # 已落院、分水、留下一件真目标与看完原定延伸段分开。新增择简对照照跑，保留所有超档数据。
    alt=[]
    for v in (.9,1,1.1,1.2,1.3,1.4,1.55,2):
        for shorter in (True,False):
            x=replay(Player(time_cost=v,compact=shorter),17)
            alt.append(dict(动作估时倍数=v,愿先安家=shorter,**result(x)))
    to_csv('intro',alt)
    to_csv('variants',rows);to_csv('variants-stat',stats)
    return stats

def checks():
    return paths(),varies()

if __name__=='__main__':checks()
