"""Collect only observed and verified browser contexts; preserve failures as separate diagnostics.

Usage: python3 browser-package.py --runs PATH [PATH ...] --inputs DIR --cold DIR --zip NEW.zip
Pass raw run directories explicitly (later successful duplicate context replaces earlier for that stage).
No writes to source. All files in this archive are synthetic.
"""
import argparse, hashlib, json, pathlib, re, zipfile

def digest(data): return hashlib.sha256(data).hexdigest()
def json_bytes(value): return (json.dumps(value,ensure_ascii=False,indent=2)+'\n').encode()
def safe(s):
    if not re.fullmatch('[A-Za-z0-9.-]+',s): raise ValueError('unsafe filename: '+s)
    return s
def clean_error(msg):
    msg=re.sub(r'\x1b\[[0-9;]*m','',msg)
    msg=re.sub(r'(?:file://)?/workspace/[^\s]+?(?=(?:docs|src)/)', '',msg)
    return re.sub(r'/tmp/[\w./\-]+','<temporary path>',msg)
p=argparse.ArgumentParser()
p.add_argument('--runs',nargs='+',required=True,type=pathlib.Path);p.add_argument('--inputs',required=True,type=pathlib.Path)
p.add_argument('--cold',required=True,type=pathlib.Path);p.add_argument('--zip',required=True,type=pathlib.Path)
a=p.parse_args()
if a.zip.exists(): raise ValueError('Output archive must be new')
accepted={};diagnostics=[];diagnostic_bodies={};trees={}
for run_dir in a.runs:
    r=json.loads((run_dir/'run.json').read_bytes());audit='hostSha' in r
    phase=r['phase'];scope='receipt-host' if audit else 'game'
    if phase not in ('baseline','round1','round2'): raise ValueError(phase)
    artifact=r.get('hostSha') if audit else r['productTree']
    for prof in r['profiles']:
        name=safe(prof['label'])
        local_errors=[e for e in r['errors'] if isinstance(e,list) and e[0]==name]
        if not prof.get('pass') or local_errors:
            body=run_dir/(name+'-failure.txt'); body_path=None
            if body.is_file():
                body_path='diagnostics/'+str(len(diagnostics)+1)+'-'+phase+'-'+safe(name)+'-body.txt'
                diagnostic_bodies[body_path]=clean_error(body.read_text()).encode()
            diagnostics.append({'phase':phase,'scope':scope,'label':name,'errors':[clean_error(str(e)) for e in local_errors],
             'actions':prof.get('activations',0),'productOrHarnessSha':artifact,'failureText':body_path});continue
        if not prof.get('shots') or name.startswith('phone')!=(prof['width']==390):raise ValueError('invalid viewport')
        accepted[(phase,scope,name)]=(r,prof,run_dir)
for phase in ('baseline','round1','round2'):
    for side in ('desktop','phone'):
        required=['natural','arena','return','chapter','dry']+(['late312','defeat'] if phase!='baseline' else [])
        for lane in required:
            if (phase,'game',side+'-'+lane) not in accepted:raise ValueError('missing '+phase+' '+side+' '+lane)
        if phase!='baseline' and (phase,'receipt-host',side) not in accepted:raise ValueError('missing receipt '+phase+' '+side)
index={'scope':'raw synthetic observations in successful contexts only; failures listed separately',
       'contexts':[],'files':[],'summary':{}}
payload={}
def record(path,data):
    if path in payload:raise ValueError('duplicate '+path)
    payload[path]=data;index['files'].append({'path':path,'bytes':len(data),'sha256':digest(data)})
for (phase,scope,name),(r,prof,source) in sorted(accepted.items()):
    prefix=f'{phase}/{scope}/{name}'
    reports=r.get('productTree',r.get('hostSha'));group=phase+'/'+scope
    if group in trees and trees[group]!=reports:raise ValueError('inconsistent builds for '+group)
    trees[group]=reports
    names={s['name']:s for s in prof['shots']}
    for n,shot in names.items():
        data=(source/safe(n)).read_bytes()
        if digest(data)!=shot['sha256'] or (shot['width'], shot['height'])!=(prof['width'],prof['height']):raise ValueError(n)
        record(prefix+'/'+n,data)
    for path in sorted(source.glob(name+'-*.json')):
        record(prefix+'/'+safe(path.name),path.read_bytes())
    record(prefix+'/timeline.json',json_bytes(prof))
    warn=[clean_error(str(w)) for w in r.get('warnings',[])];record(prefix+'/console.json',json_bytes({'pageOrResponseErrors':[],'batchWarnings':warn}))
    index['contexts'].append({'phase':phase,'scope':scope,'label':name,'viewport':[prof['width'],prof['height']],
       'input':prof['input'],'shots':len(names),'activations':prof['activations'],'swipes':prof['swipes'],'timeline':prefix+'/timeline.json',
       'chromium':r['chromium'],'buildSha256':reports})
for src in sorted(a.inputs.glob('*.json')):record('inputs/'+safe(src.name),src.read_bytes())
for phase in ('baseline','round1','round2'):
    src=a.cold/('cold-'+phase+'.json');r=json.loads(src.read_bytes())
    if len(r['results'])!=2 or any(len(x['requests'])!=x['assets'] for x in r['results']):raise ValueError(src)
    record('cold/'+src.name,json_bytes(r))
    net=a.cold/('all-requests-'+phase+'.json');n=json.loads(net.read_bytes())
    if not n.get('complete') or [(x['width'],x['height']) for x in n['views']]!=[(1280,800),(390,844)]:raise ValueError(net)
    if any(x['additions'] or x['faults'] or x['allRequests']!=len(x['rows']) for x in n['views']):raise ValueError('network failed '+str(net))
    record('cold/'+net.name,json_bytes(n))
index['summary']={group:{'contexts':len(rows:= [x for x in index['contexts'] if x['phase']+'/'+x['scope']==group]),
     'shots':sum(x['shots'] for x in rows),'activations':sum(x['activations'] for x in rows),'swipes':sum(x['swipes'] for x in rows),
     'buildSha256':tree} for group,tree in trees.items()}
with zipfile.ZipFile(a.zip,'x',compression=zipfile.ZIP_DEFLATED,compresslevel=6) as archive:
    archive.writestr('INDEX.json',json_bytes(index))
    archive.writestr('FAILED_CHECKS.json',json_bytes(diagnostics))
    for path,data in sorted(diagnostic_bodies.items()):archive.writestr(path,data)
    for path,data in sorted(payload.items()):archive.writestr(path,data,compress_type=zipfile.ZIP_STORED if path.endswith('.jpg') else zipfile.ZIP_DEFLATED)
with zipfile.ZipFile(a.zip) as z:
    if z.testzip():raise ValueError('corrupt ZIP')
print(json.dumps({'archive':a.zip.name,'bytes':a.zip.stat().st_size,'sha256':digest(a.zip.read_bytes()),'index':index['summary'],'failedContextsExcluded':len(diagnostics)},ensure_ascii=False))
