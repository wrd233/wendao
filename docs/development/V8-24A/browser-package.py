"""Select completed contexts, verify each screenshot hash, and keep failures separately.
All inputs must be fresh synthetic evidence from browser-journey, the frozen V8-23A
integration/network runner. Run: python3 browser-package.py EVIDENCE_ROOT NEW.zip.
The full matrix is required for rounds one and two; refuses mixed production trees."""
import json, re, zipfile, hashlib, sys
from pathlib import Path

root, target = map(Path, sys.argv[1:])
if target.exists(): raise ValueError('Archive must be new.')
def data(x): return (json.dumps(x, ensure_ascii=False, sort_keys=True, separators=(',',':'))+'\n').encode()
def digest(x): return hashlib.sha256(x).hexdigest()
def jpeg_size(b):
    if not b.startswith(bytes.fromhex('ffd8')): raise ValueError('JPEG signature')
    pos=2
    while pos<len(b) and b[pos]==255:
        while b[pos]==255: pos+=1
        code=b[pos];pos+=1
        if code in [0xc0,0xc1,0xc2,0xc3]:
            return (int.from_bytes(b[pos+5:pos+7],'big'),int.from_bytes(b[pos+3:pos+5],'big'))
        length=int.from_bytes(b[pos:pos+2],'big')
        if length<2 or code in [0xda,0xd9]: break
        pos+=length
    raise ValueError('JPEG frame size missing')
def checked(label):
    if not re.fullmatch(r'[a-zA-Z0-9_.-]+',label) or '..' in label: raise ValueError(label)
    return label
def clean(e):
    x=re.sub(r'\x1b\[[0-9;]*m','',str(e))
    return re.sub(r'/(?:tmp|workspace)/[^\s\'"]+', '<temporary-path>',x)
entries={}; summaries={}; negatives=[]
powers=['rich','eco','still']
expected={f'{v}-{l}-{s}' for v in ['desktop','phone'] for l in ['tower','power','opening','old','return','memory','rollback','mixed'] for s in ([17,42,73] if l in ['tower','power'] else [17])}|{'desktop','phone'}
for phase in ['baseline','round1','round2']:
    seen={}; snapshots={}; arena=None
    src=root/phase
    for report in sorted(src.glob('*/run.json'),key=lambda p:p.stat().st_mtime_ns):
        d=json.loads(report.read_bytes()); tree=d.get('tree'); key=d.get('indexSha256')
        if not tree and not key: continue
        if key: arena=key
        for profile in d['profiles']:
            name=checked(profile['label']); issues=[e for e in d['errors'] if isinstance(e,list) and e[0]==name]
            if not profile.get('pass') or issues:
                negatives.append({'phase':phase,'label':name,'tree':tree,'issues':[clean(x[1:]) for x in issues] or ['run interrupted'],'actions':profile.get('activations',0)})
                fail=report.parent/(name+'-failure.jpg')
                if fail.is_file():
                    evidence=f'diagnostics/{len(negatives):02d}-{phase}-{name}.jpg'
                    entries[evidence]=fail.read_bytes();negatives[-1]['capture']=evidence
                continue
            if 'power-' in name and not any('reopened original seed17' in x.get('input','') for x in profile.get('steps',[])): continue
            if ('desktop'==name or 'phone'==name) and not key: raise ValueError('arena receipt missing')
            seen[name]=(report,profile,tree)
    active=set(seen)
    mandatory=expected
    if not mandatory<=active: raise ValueError(f'{phase} missing {sorted(mandatory-active)}')
    trees={t for _,_,t in seen.values() if t}
    if len(trees)!=1: raise ValueError(f'{phase} mixed production trees: {trees}')
    actions=shots=0;samples=[]; browser_versions=set(); warnings=set()
    for name,(report,profile,_) in sorted(seen.items()):
        directory=report.parent; prefix=phase+'/'+name+'/'; observed=json.loads(report.read_bytes());browser_versions.add(observed['chromium']);warnings.update(clean(w) for w in observed.get('warnings',[]))
        expected_size=(390,844) if name.startswith('phone') else (1280,800)
        if (profile['width'],profile['height'])!=expected_size: raise ValueError(name+' viewport')
        for shot in profile['shots']:
            file=checked(shot['name']);b=(directory/file).read_bytes()
            if digest(b)!=shot['sha256'] or jpeg_size(b)!=expected_size: raise ValueError(name+' image hash/size: '+file)
            entries[prefix+file]=b;shots+=1
        for f in directory.glob(name+'-*.json'):
            checked(f.name);entries[prefix+f.name]=f.read_bytes()
        entries[prefix+'profile.json']=data(profile);actions+=profile['activations']
        for step in profile['steps']:
            if step['id'] in {'opening-snapshots','clock-rollback-reopen','observed','resumed-once','power-proof','old-evidence','reported','counterfactual','mixed-source','verified-victory-reload-rematch'}:
                samples.append({'context':name,**step})
    source_files={'old-no-personal-meditation.v21.json':'f7c44f2c5ee24791bc7e362002b282a12f8386f518dfaab26845f932b5fc0775','fixture-gold.json':'6722951d3ae40e2136a6bd9b57b745757cda6819c08f21ac53733462f67c00d5'}
    for name,sha in source_files.items():
        candidates=list(src.glob('*/'+name))
        if not candidates or any(digest(f.read_bytes())!=sha for f in candidates): raise ValueError(phase+' differing fixture: '+name)
        entries['inputs/'+name]=candidates[0].read_bytes()
    network=sorted(src.glob('network-*/all-requests.json'),key=lambda p:p.stat().st_mtime_ns)
    if not network: raise ValueError('No observed cold requests')
    net=json.loads(network[-1].read_bytes())
    if not net.get('complete') or any(v['faults'] for v in net['views']): raise ValueError('Cold browser network errors')
    entries[phase+'/network.json']=data(net)
    summaries[phase]={'treeSha256':trees.pop(),'arenaHtmlSha256':arena,'chromium':sorted(browser_versions),
        'acceptedContexts':len(seen),'acceptedPageErrors':0,'consoleWarnings':sorted(warnings),'actions':actions,'screenshots':shots,'observedRequests':[v['allRequests'] for v in net['views']],'samples':samples}
# Verify opposing observations, not just the number of screenshots. In a pre-fix
# build the V21 deliberately drops the modal object, but live DOM + spent qi reveal it.
def step_for(phase,name,event):
    rows=[x for x in summaries[phase]['samples'] if x['context']==name and x['id']==event]
    if len(rows)!=1: raise ValueError(phase+'/'+name+': missing or repeated '+event)
    return rows[0]
for view in ['desktop','phone']:
    for phase in ['baseline','round1','round2']:
        fixed=phase=='round2'
        m=step_for(phase,view+'-mixed-17','mixed-source')
        actual=set(m['actualOffers'])
        wanted={'relic_iron_cleaver','relic_silk_sword'} if fixed else {'relic_iron_cleaver'}
        if actual!=wanted or not m['fromBlank'] or not m['noSilkAfterTick'] or (m['stoppedAt'],m['tickAdvancedTo'])!=(3,4): raise ValueError(phase+' mixed.ordinary-fourth-before-fifth')
        if fixed and 'missed-fourth' not in (m['restoredSource'] or ''): raise ValueError('mixed.missing-origin')
        if m['repeatIds']!=[r['id'] for r in m['rights']]: raise ValueError(phase+' mixed.replay-originals')
        r=step_for(phase,view+'-rollback-17','clock-rollback-reopen')
        if fixed:
            if r['highWater']!=r['end'] or r['duplicateSeconds']!=0 or r['repeatedReceipt'] or r['qAgain']-r['qBefore']>5000: raise ValueError('rollback.post.visible')
        elif r['highWater']!=r['end']-3_600_000 or r['duplicateSeconds']!=3600 or not r['repeatedReceipt'] or r['qAgain']-r['qBefore']<500000:
            raise ValueError(phase+' rollback.before.visible')
        for n in [17,42,73]:
            p=step_for(phase,view+f'-power-{n}','power-proof')
            if p['result']['ticks']!=1014 or p['result']['result']!='win' or p['drawsWhileHidden']!=0 or p['hiddenMs']<1000 or not p['positiveBefore'] or not p['positiveAfter']:
                raise ValueError(phase+' display.observe-fixed-fifth')
sealed=root/'round2'/'accepted-product.json'
if sealed.is_file():
    m=json.loads(sealed.read_bytes()); fs=m['files']
    manifest_hash=digest(json.dumps(fs,ensure_ascii=False,separators=(',',':')).encode())
    checked_tree=digest(('\n'.join(x['path']+'\0'+x['sha256'] for x in fs)+'\n').encode())
    if manifest_hash!=m['treeSha256'] or checked_tree!=summaries['round2']['treeSha256']: raise ValueError('final.browser-tree.mismatch')
    if next(x['sha256'] for x in fs if x['path']=='index.html')!=summaries['round2']['arenaHtmlSha256']: raise ValueError('final.browser-html.mismatch')
    entries['round2/accepted-product.json']=sealed.read_bytes()
raw=entries['baseline/desktop-tower-17/desktop-tower-17-failed.json']
if digest(raw)!='6b83c1540e1140cc7783803cf5c69fad7093414f62d96fa3d51be9bf52618eaf': raise ValueError('same-input power seed changed')
entries['inputs/first-defeat-seed17.v21.json']=raw
supplement={}
optional_dirs=[root/'optional-baseline',root/'optional-round2']
if any(x.is_dir() for x in optional_dirs):
    for directory in optional_dirs:
        results=sorted(directory.glob('*/results.json'),key=lambda p:p.stat().st_mtime_ns)
        if not results: raise ValueError(directory.name+' missing supplementary results')
        file=results[-1];r=json.loads(file.read_bytes());rows=r['rows']
        if len(rows)!=6 or r['errors'] or any(x['account']!=rows[0]['account'] for x in rows): raise ValueError(directory.name+' offline economic divergence')
        phase=directory.name.removeprefix('optional-')
        if r['html']!=summaries[phase]['arenaHtmlSha256']: raise ValueError(directory.name+' differing production entry')
        keys=set()
        for row in rows:
            name=checked(row['label']);keys.add(name); rawfile=name+'-first-write.v21.json'; code=(file.parent/rawfile).read_bytes()
            if digest(code)!=row['rawSha256']: raise ValueError(name+' first paid bytes')
            entries['power-return/'+phase+'/'+rawfile]=code
            for sh in row['proof']['shots']:
                shot=checked(sh['name']);b=(file.parent/shot).read_bytes()
                if digest(b)!=sh['sha256'] or jpeg_size(b)!=(sh['width'],sh['height']): raise ValueError(name+' offline screenshot')
                entries['power-return/'+phase+'/'+shot]=b
        if keys!={f'{v}-{mode}' for v in ['desktop','phone'] for mode in powers}: raise ValueError('power-return incomplete input matrix')
        entries['power-return/'+phase+'/results.json']=file.read_bytes()
        supplement[phase]={'contexts':len(rows),'actions':sum(q['proof']['activations'] for q in rows),'photos':sum(len(q['proof']['shots']) for q in rows),'distinctCompleteSaveHashes':sorted({q['rawSha256'] for q in rows})}
entries['summary.json']=data(summaries);entries['power-return/index.json']=data(supplement);entries['diagnostics/attempts.json']=data(negatives)
intro=['《问鼎长生录》V8-24A · 双端实拍与可复查存档','',
       'baseline：指定基点；round1：首次候选；round2：冷门槛和全仓通过后的精修构建。',
       '每场均为游戏正式生产页面。desktop 为鼠标 1280×800，phone 为 Chromium 触摸 390×844；不是实体手机。',
       '每个目录的 profile.json 有输入、操作、照片哈希和结算前后；同目录 V21 均为合成或从空档真实成长的测试角色。',
       '先看 round1/phone-mixed-17 与 round2/phone-mixed-17 的 actual-mixed-receipt，再对照 phone-rollback-17 中离开一小时的第二封简报。',
       '三个种子的自然失利与选择在 tower-17、42、73；memory 首败后换上真品仍输，免费调整后才胜，次日仍保留同一原物。',
       'power-return 用各档第一笔落盘核对 8 小时收益；主角游戏画布的受控隐藏测量与实体 OS 切出并非一回事。','']
for phase,sm in summaries.items():
    intro.append(f'{phase}: {sm["acceptedContexts"]} 个通过档案，{sm["actions"]} 次操作，{sm["screenshots"]} 张照片；观察到的冷请求 {sm["observedRequests"]}。')
intro+=['','解包后运行 sha256sum -c SHA256SUMS.txt 验原始字节。完整复跑从仓库 docs/development/V8-24A/BROWSER.md 起步，以交付分支代码和原锁构建。失败尝试单列在 diagnostics，不计作完成。']
entries['先读.txt']=('\n'.join(intro)+'\n').encode()
entries['SHA256SUMS.txt']=''.join(f'{digest(b)}  {k}\n' for k,b in sorted(entries.items())).encode()
with zipfile.ZipFile(target,'x',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
    for k,b in sorted(entries.items()):
        entry=zipfile.ZipInfo(k,date_time=(2026,12,18,0,0,0))
        entry.compress_type=zipfile.ZIP_DEFLATED
        z.writestr(entry,b,compresslevel=6)
print(json.dumps({'output':target.name,'bytes':target.stat().st_size,'sha256':digest(target.read_bytes()),
    'contexts':{k:v['acceptedContexts'] for k,v in summaries.items()},'actions':{k:v['actions'] for k,v in summaries.items()},
    'screenshots':{k:v['screenshots'] for k,v in summaries.items()},'supplement':supplement,'diagnostics':len(negatives),'files':len(entries)},ensure_ascii=False))
