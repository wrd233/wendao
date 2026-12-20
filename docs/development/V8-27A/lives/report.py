"""Read-only ledger accounting. --check rejects missing trajectories or invented original/benefit witnesses."""
import argparse,csv,gzip,json,hashlib,math,itertools
from pathlib import Path
P=argparse.ArgumentParser();P.add_argument('evidence',type=Path);P.add_argument('--out',type=Path);P.add_argument('--check',action='store_true');a=P.parse_args();assert a.check or a.out
def file(p):return json.load(gzip.open(p,'rt') if p.suffix=='.gz' else p.open())
def key(r):return r['mode'],r['seed'],r['pace'],r['policy']
def per(arr):
    arr=sorted(x for x in arr if x is not None)
    return {'observed':len(arr),'p50':arr[math.ceil(.5*len(arr))-1] if arr else None,'p90':arr[math.ceil(.9*len(arr))-1] if arr else None,'p95':arr[math.ceil(.95*len(arr))-1] if arr else None,'max':max(arr,default=None)}
def tail(field,rows,species='relic_venom_gourd'):
    vals=[r['acquisition'].get(species,{}).get(field,{}).get('world') for r in rows]
    out=per(vals);out['censored']=len(rows)-out['observed']
    observed=sorted(v for v in vals if v is not None)
    out['unconditionalP90']=observed[math.ceil(.9*len(rows))-1] if len(observed)>=math.ceil(.9*len(rows)) else None
    return out
def retry(r):
    # Frontier adapter already annotates same-floor loss retries. Chosen hunts are issued by a
    # separate native tracker; count a new attempt only when the preceding same-life duel lost.
    previous={};extra=0
    for e in r['sourceBattles']:
        if e['name']!='revisit':continue
        key=(e['life'],e['n'])
        if previous.get(key) is False:extra+=1
        previous[key]=e['win']
    return r['rework']+extra
def label(r):return '/'.join(map(str,key(r)))
rs={arm:[file(p) for p in sorted((a.evidence/arm).glob('*/row.json.gz'))] for arm in ['base','candidate']}
# If exploratory raw rows are also retained, only replace the 64 mislabeled default-on layer
# controls with independently rerun true-sequential rows; no merging, editing or relabeling bytes.
for arm,rows in rs.items():
    override={key(x):x for p in sorted((a.evidence/(arm+'-layer')).glob('*/row.json.gz')) if (x:=file(p))}
    if override:
        assert all(r['mode']=='pair' and r['pace']=='layer' and r['layerControl']=='explicit-native-off' for r in override.values())
        merged={key(r):r for r in rows};merged.update(override);rs[arm]=list(merged.values())
for arm,rows in rs.items():
    assert len(set(map(key,rows)))==len(rows)
    for r in rows:
        ref=label(r)
        assert r['arm']==arm
        assert all(r['early'][str(t)]['now']==t*60000 for t in [5,15,30,60]), 'early.clock:'+ref
        if a.check and r['mode']=='pair' and r['pace']=='layer':assert r.get('layerControl')=='explicit-native-off' and r['passiveWindowsChecked']>0,'layer.native-default-not-disabled:'+ref
        if r['mode']=='pair':assert r['clock']['world']==8*86400000,'cohort.horizon:'+ref
        if a.check and r['mode']=='long' and r['policy'] in ['dedicated','switch']:assert r.get('lateHunt')=='real-upper-gate','late.artificial-cutoff:'+ref
        if r['mode']=='long':assert r['clock']['world']==30*86400000,'long.horizon:'+ref
        for k,v in r['acquisition'].items():
            if v.get('used'):assert v.get('acquired') and v['used']['world']>=v['acquired']['world'],'original.used_without_body:'+ref
            if v.get('benefit'):
                probe=next((e for e in r['sourceBattles'] if e['name']=='wear-and-rematch' and e['species']==k and e['better'] and e['verifiedUse'] and e['same']),None)
                assert probe is not None and probe['before']!=probe['after'] and probe['enemy']==v['benefit']['enemy'],'benefit.same_enemy_evidence:'+ref
                actual=probe['actual'];after=probe['after'];before=probe['before']
                assert actual and all(actual[z]==after[z] for z in ['won','ticks','hp']),'benefit.real_rematch:'+ref
                assert after['won'] and not before['won'] or after['won']==before['won'] and (after['hp']>before['hp'] or after['won'] and after['ticks']<before['ticks'] or after['enemy'] is not None and before['enemy'] is not None and after['enemy']<before['enemy']),'benefit.no_paid_difference:'+ref
                assert v['benefit']['comparison']==[before,after] and probe['id']==v['benefit']['id'],'benefit.wrong_original:'+ref
    if a.check:
        for mode,n in [('cross',6),('pair',256),('long',70)]:assert sum(r['mode']==mode for r in rows)==n,f'{arm}.{mode}.count'
bases={key(r):r for r in rs['base']}; cand={key(r):r for r in rs['candidate']}
if a.check:
    assert set(bases)==set(cand),'base.candidate.keys'
    reference=[17,42,73,103,137,211,19,31,47,53,67,79,83,97,107,113,127,149,163,181,197,223,241,269,1301,2539,2903,3607,4001,4567,5501,6503]
    expected={('pair',n,k,p) for n in reference for k in ['layer','mix','entrust','away'] for p in ['natural','dedicated']}
    expected.update(('cross',n,'mix','dedicated') for n in reference[:6])
    expected.update(('long',n,'away' if p=='idle' else 'mix',p) for n in reference[:6]+reference[-8:] for p in ['natural','dedicated','switch','old','idle'])
    assert set(cand)==expected,'predeclared.population'
    for arm,rows in rs.items():
        for r in rows:
            if r['mode']=='pair' and r['pace']=='layer':
                assert set(range(1,1+min(100,r['tail']['floor']))).issubset(set(r['sequentialFloorWins'])),'sequential.floors:'+label(r)
            if r['mode']=='cross':
                assert r['upper']==['upper1','upper2'] and r['tail']['life']==2 and r['tail']['realm']==11,'cross.second_true_flight:'+label(r)
    for name in ['shortcut.json','paid.json.gz']:
        assert (a.evidence/name).is_file(),'pressure.missing:'+name
matrix=[];timed=[];missing=[];report={};control=[]
targets=[4,6,10,11];sought='relic_venom_gourd'
for k,r in sorted(cand.items()):
    if k not in bases:continue
    b=bases[k];assert b['opening']==r['opening'],'paired.opening:'+label(r)
    if k[0]=='pair':
      # A same-start, same-pace legal sibling is a constructive reach witness; lack of one is not impossibility.
      sibling=cand.get((k[0],k[1],k[2],'dedicated' if k[3]=='natural' else 'natural'))
      for stage in targets:
        t=r['completed'][str(stage)]['reached'];other=sibling['completed'][str(stage)]['reached'] if sibling else None
        matrix.append({'mode':k[0],'seed':k[1],'pace':k[2],'policy':k[3],'stage':stage,'reachable':int(t is not None or other is not None),'performed':int(t is not None),'t_ms':t,'alternative_ms':other,'terminal_realm':r['tail']['realm'],'terminal_floor':r['tail']['floor']})
        if t is None:missing.append({'route':label(r),'target':stage,'terminal':r['tail'],'nextGateMissing':r['blockers'],'visits':r['clock']['visits'],'scheduledVisitIntervalHours':{'layer':4,'mix':8,'entrust':6,'away':24}[r['pace']],'lastObservedVisitDay':r['daily'][-1]['day'],'diagnosis':'observed-native-gate-shortfall' if r['blockers'] else 'time-window-ended-without-this-milestone; no narrower blocker established','samePaceOtherArmReached':other})
      for m in [5,15,30,60]:
        v=r['early'][str(m)];when=r['acquisition'].get(sought,{}).get('acquired',{}).get('world')
        timed.append({'seed':k[1],'pace':k[2],'policy':k[3],'minute':m,'realm':v['realm'],'floor':v['floor'],'stones':v['stones'],'canChallengeOrAlreadyHeld':int(23 in v['visible']),'bodyAlreadyEarned':int(when is not None and when<=m*60000)})
      if k[3]=='natural':
        control.append({'seed':k[1],'pace':k[2],'v21Identical':b['terminal']==r['terminal'],'terminalValuesEqual':b['tail']==r['tail'],'milestonesEqual':b['completed']==r['completed'],'activeMsChange':r['clock']['active']-b['clock']['active'],'floorChange':r['tail']['floor']-b['tail']['floor'],'realmChange':r['tail']['realm']-b['tail']['realm'],'lossChange':r['losses']-b['losses'],'stonesChange':r['tail']['stones']-b['tail']['stones'],'essenceChange':r['tail']['essence']-b['tail']['essence'],**{f'stage{stage}DelayMs':r['completed'][str(stage)]['reached']-b['completed'][str(stage)]['reached'] if r['completed'][str(stage)]['reached'] is not None and b['completed'][str(stage)]['reached'] is not None else None for stage in targets}})
summary={}
for arm,rows in rs.items():
    R={};summary[arm]=R
    R['counts']={k:sum(r['mode']==k for r in rows) for k in ['pair','long','cross']}
    R['paired']={}
    for pace in ['layer','mix','entrust','away']:
        for policy in ['natural','dedicated']:
            group=[r for r in rows if r['mode']=='pair' and r['policy']==policy and r['pace']==pace]
            if not group:continue
            R['paired'][pace+'/'+policy]={'paths':len(group),'gourd':{k:tail(k,group) for k in ['seen','acquired','used','benefit']},'reached':{i:sum(r['completed'][str(i)]['reached'] is not None for r in group) for i in targets}}
    R['days30']={}
    for policy in ['natural','dedicated','switch','old','idle']:
        group=[r for r in rows if r['mode']=='long' and r['policy']==policy]
        if not group:continue
        gaps=[(r['clock']['world'] if 'acquired' not in q else q['acquired']['world'])-q['seen']['world'] for r in group if 'seen' in (q:=r['acquisition'].get(sought,{}))]
        R['days30'][policy]={'n':len(group),'target':{k:tail(k,group) for k in ['seen','acquired','used','benefit']},
          'activeMs':per([r['clock']['active'] for r in group]),'retries':per([retry(r) for r in group]),'frontierRetries':per([r['rework'] for r in group]),'huntRetries':per([retry(r)-r['rework'] for r in group]),'losses':per([r['losses'] for r in group]),'actions':per([r['actions'] for r in group]),
          'longestObservedDryMs':max(gaps,default=None),'dryIncludesCensoredRecords':True,'sourcesAcquired':{s:sum('acquired' in r['acquisition'].get(s,{}) for r in group) for s in ['relic_venom_gourd','relic_earth_seal','relic_jiuxiao_armor','relic_water_mirror']},
          'net':{s:per([r['tail'][s]-r['initial'][old] for r in group]) for s,old in [('stones','stones'),('essence','essence'),('vines','vine'),('ginseng','ginseng')]},
          'ascension':per([r['completed']['11']['reached'] for r in group])}
    R['cross']=[{'seed':r['seed'],'life':r['tail']['life'],'realm':r['tail']['realm'],'upper':r['upper'],'time':r['clock']['world'],'blockers':r['blockers'],'savesRelative':label(r)} for r in rows if r['mode']=='cross']
report={'units':'world and active in integer game milliseconds; conditional percentiles nearest rank. null unconditional P90 = not reached by at least 90%, not zero','summary':summary,'nonhunters':{'n':len(control),'sameTerminalSave':sum(r['v21Identical'] for r in control),'sameEndValues':sum(r['terminalValuesEqual'] for r in control),'sameMilestones':sum(r['milestonesEqual'] for r in control),'different':[r for r in control if not r['v21Identical']]},'milestones':{str(i):{'reachable':sum(r['reachable'] for r in matrix if r['stage']==i),'performed':sum(r['performed'] for r in matrix if r['stage']==i)} for i in targets},'early':{str(t):{'floorAccessible':sum(r['canChallengeOrAlreadyHeld'] for r in timed if r['minute']==t),'bodyAcquired':sum(r['bodyAlreadyEarned'] for r in timed if r['minute']==t)} for t in [5,15,30,60]}}
def range_summary(values):
    rows=[v for v in values if v is not None]
    return {'n':len(rows),'min':min(rows,default=None),'median':per(rows)['p50'],'max':max(rows,default=None),'negative':sum(v<0 for v in rows),'zero':sum(v==0 for v in rows),'positive':sum(v>0 for v in rows)}
report['nonhunters']['deltas']={k:range_summary([r[k] for r in control]) for k in ['stage4DelayMs','stage6DelayMs','stage10DelayMs','stage11DelayMs','realmChange','floorChange','lossChange','stonesChange','essenceChange','activeMsChange']}
reserved={1301,2539,2903,3607,4001,4567,5501,6503}
report['heldOut']={};report['allFour30Day']={}
for arm,rows in rs.items():
    rr=[r for r in rows if r['mode']=='pair' and r['seed'] in reserved]
    report['heldOut'][arm]={'count':len(rr),'pairedWorlds':len(set((r['seed'],r['pace']) for r in rr)),
      'byPace':{pace:{pol:{'n':len(g),'acquired':sum('acquired' in r['acquisition'].get(sought,{}) for r in g),'benefit':sum('benefit' in r['acquisition'].get(sought,{}) for r in g),'ascended':sum(r['completed']['11']['reached'] is not None for r in g)}
        for pol in ['natural','dedicated'] if (g:=[r for r in rr if r['pace']==pace and r['policy']==pol])} for pace in ['layer','mix','entrust','away']}}
    report['allFour30Day'][arm]={s:{pol:{k:tail(k,g,s) for k in ['seen','acquired','used','benefit']}
      for pol in ['natural','dedicated','switch','old','idle'] if (g:=[r for r in rows if r['mode']=='long' and r['policy']==pol])}
      for s in [sought,'relic_earth_seal','relic_jiuxiao_armor','relic_water_mirror']}
for policy in ['dedicated','switch','old','idle']:
    pairs=[(r,cand.get(('long',r['seed'],'mix','natural'))) for r in cand.values() if r['mode']=='long' and r['policy']==policy]
    pairs=[(r,b) for r,b in pairs if b and r['completed']['11']['reached'] is not None and b['completed']['11']['reached'] is not None]
    if policy in summary['candidate']['days30']:summary['candidate']['days30'][policy]['ascensionDelayVsNaturalMs']=per([r['completed']['11']['reached']-b['completed']['11']['reached'] for r,b in pairs])
for arm in ['base','first','candidate']:
    p=a.evidence/(arm+'-old.json')
    if p.exists():
        v=file(p);assert len(v)==72 and len({(x['seed'],x['route'],x['floor']) for x in v})==72
        assert all(not x['second']['grants'] and not x['first']['doubleSettle'] for x in v)
        assert all(x['stored']==(x['status']=='recoverable' and x['first']['win']) for x in v)
        if arm=='candidate' and a.check:assert sum(x['stored'] for x in v)==72,'candidate.old.ground_truth_18x4'
        report[arm+'Old']={'forks':len(v),'wins':sum(x['first']['win'] for x in v),'eligible':sum(x['status']=='recoverable' for x in v),'actuallyGranted':sum(x['stored'] for x in v),'duplicate':sum(len(x['second']['grants']) for x in v)}
    elif a.check:raise AssertionError('missing '+str(p))
if (a.evidence/'shortcut.json').exists():
    controls=file(a.evidence/'shortcut.json');assert len(controls)==6
    for x in controls:
        if a.check:
            assert x['exactTraitSequence'] and x['noPaidRollOmitted'],'paid.shortest-counterexample'
            n=x['arms']['native-field']; h=x['arms']['encounter-field']
            assert n['bodies']==h['bodies']>0 and n['fightTicks']==0<h['fightTicks'],'paid.shortest-comparator'
        for v in x['arms'].values():
            assert v['stoneCost']==40*v['bodies'] and v['unitCost']==v['bodies'],'paid.roll-without-cost'
            assert all(z.get('replay') in ['old-receipt-no-write','refused-no-write'] for z in v['history'][:-1]),'paid.replay'
    report['shortestPaidPath']=[{k:v for k,v in x.items() if k!='arms'}|{'arms':{k:{z:v[z] for z in ['bodies','fightTicks','stoneCost','unitCost']} for k,v in x['arms'].items()}} for x in controls]
if (a.evidence/'paid.json.gz').exists():
    monthly=file(a.evidence/'paid.json.gz')
    if a.check:assert {(x['seed'],x['policy']) for x in monthly}>= {(17,'directed'),(17,'switch')},'pressure.30day_policies'
    for x in monthly:
        if a.check and x['seed']==17 and x['policy'] in ['directed','switch']:assert x['paid'],'premium.monthly-vacuous'
        assert x['wall']==30*86400000 and all(y['duplicateReason'] and y['serial']==y['before']['smithSerial']+1 for y in x['paid']),'premium.monthly-signed'
    report['monthlyPaid']=[{'seed':x['seed'],'policy':x['policy'],'paid':len(x['paid']),'active':x['active'],'declined':sum(y['e'].startswith('declin') for y in x['tries']),'stones':sum(y['cost']['stones'] for y in x['paid']),'units':sum(y['cost']['units'] for y in x['paid'])} for x in monthly]
if a.out:
    a.out.mkdir(parents=True,exist_ok=True)
    for fname,rows in [('milestones.csv',matrix),('openings.csv',timed),('nonhunters.csv',control),('inventory.csv',[{**{x:r[x] for x in ['arm','mode','seed','pace','policy']},**x} for rr in rs.values() for r in rr if r['mode']=='long' for x in r['daily']+[{'day':30,'world':r['clock']['world'],'active':r['clock']['active'],**r['tail']} ]])]:
        if rows:
            with (a.out/fname).open('w',newline='') as f:w=csv.DictWriter(f,rows[0].keys());w.writeheader();w.writerows(rows)
    (a.out/'metrics.json').write_text(json.dumps(report,sort_keys=True,indent=1)+'\n')
    (a.out/'unreached.json').write_text(json.dumps(missing,separators=(',',':'))+'\n')
print(json.dumps({k:v['counts'] for k,v in summary.items()}),flush=True)
