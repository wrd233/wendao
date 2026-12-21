"""Preserve only completed replay units (no machine profile, real save, .git, modules, or partial directory)."""
import sys, json, gzip, zipfile, subprocess, hashlib, os, pathlib, datetime
P=pathlib.Path
raw,output=map(lambda x:P(x).resolve(),sys.argv[1:3])
home=P(__file__).resolve().parent; repo=home.parents[3]
H=lambda data:hashlib.sha256(data).hexdigest()
selected=sys.argv[3] if len(sys.argv)>3 else 'both'
assert selected in ('base','candidate','both')
data={}; counts={}; instamp={}
def put(name,path):
 assert path.is_file() and not path.is_symlink() and '..' not in P(name).parts and not name.startswith('/')
 data[name]=path.read_bytes()
for script in sorted(home.glob('*')):
 if script.is_file() and (script.suffix in ('.mjs','.py','.md') or script.name=='LIFE_ACCEPTANCE.json') and not script.is_symlink():put('repo/docs/development/V8-28B/life/'+script.name,script)
for v in [('base','candidate'),(selected,)][selected!='both']:
 p=raw/v
 if not (p/'inputs.json').exists():continue
 for f in ['inputs.json']:put('raw/'+v+'/'+f,p/f)
 meta=raw/'bin'/(v+'.mjs.json');put('raw/bin/'+meta.name,meta);instamp[v]=json.loads(meta.read_bytes())['closure']
 count=0
 for proof in sorted(p.glob('*/events.json.gz')):
  try:
   e=json.loads(gzip.decompress(proof.read_bytes()));assert e['version']==v and e['v']==2
   d=proof.parent;assert d.name==str(e['seed'])+'-'+e['policy']
   files=[proof];assert e['snapshots'][-1]['label']=='terminal'
   for snap in e['snapshots']:
    name=snap['file'];assert name==snap['label']+'.v21.json.gz' and '/' not in name;part=d/name
    assert H(gzip.decompress(part.read_bytes()))==snap['sha'];files.append(part)
   for f in files:put('raw/'+v+'/'+d.name+'/'+f.name,f)
   count+=1
  except (EOFError,OSError,json.JSONDecodeError):continue
 counts[v]=count
 for leaf,terminator in [('pressure','pressure.json.gz'),('stance',None)]:
  arena=raw/leaf/v
  if not arena.exists(): continue
  if terminator:
   for done in arena.glob('*/'+terminator):
    for f in done.parent.glob('*.gz'):put('raw/'+str(f.relative_to(raw)),f)
  else:
   for f in arena.glob('*.json.gz'):put('raw/'+str(f.relative_to(raw)),f)
 for f in sorted((raw/'cap-control'/v).glob('*.json.gz')):put('raw/'+str(f.relative_to(raw)),f)
 for f in sorted((raw/'supply'/v).glob('*')):
  if f.is_file() and (f.name=='proof.json' or f.name.endswith('.v21.json.gz')):put('raw/'+str(f.relative_to(raw)),f)
if selected in ('candidate','both') and (raw/'repeat'/'inputs.json').exists():
 for f in sorted((raw/'repeat').glob('**/*')):
  if f.is_file() and (f.name=='inputs.json' or f.name=='events.json.gz' or f.name.endswith('.v21.json.gz')):put('raw/'+str(f.relative_to(raw)),f)
for f in ('smoke-summary.json','life-summary.json','loop.json','negative.json','repeat.json','LIFE_REPORT.md','LIFE_ACCEPTANCE.json'):
 if (raw/f).is_file():put('raw/'+f,raw/f)
full=(len(counts)==(2 if selected=='both' else 1)) and all(n==176 for n in counts.values()) and 'raw/life-summary.json' in data and 'raw/negative.json' in data
if full:
 summary=json.loads(data['raw/life-summary.json']);neg=json.loads(data['raw/negative.json'])
 full=(summary.get('classification')=='native-policy-pair-all-prespecified'
   and all(summary.get('baselineAndCandidate',{}).get(ver,{}).get('routes')==176 for ver in ('base','candidate'))
   and all(summary.get('independentBuilds',{}).get(ver,{}).get('closure')==summary['baselineAndCandidate'][ver]['sourceClosure'] for ver in ('base','candidate'))
   and neg.get('sourceClosure')==summary['baselineAndCandidate']['candidate']['sourceClosure']
   and len({i['name'] for i in neg.get('accepted',[])})==9)
now=datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%SZ')
meta=dict(classification='complete-only-after-separate-clean-check' if full else 'RECOVERY CHECKPOINT: NOT A COMPLETE COHORT',snapshotUTC=now,contains=selected,
         runBase='7b56af1abd1c46eb0532b5cd1229b96af355169a',repositoryHeadAtSnapshot=subprocess.check_output(['git','-C',str(repo),'rev-parse','HEAD'],text=True).strip(),
         prescribed={'perVersion':176,'independentWorlds':44,'short':32,'long':12,'policies':4,'pressureForksPerVersion':12},counts=counts,productionClosure=instamp,
         sha256={k:H(v) for k,v in data.items()})
output.mkdir(parents=True,exist_ok=True);file=output/('V8-28B-life-'+('full' if full else 'checkpoint')+'-'+selected+'-'+now+'.zip')
with zipfile.ZipFile(file,'x',compression=zipfile.ZIP_DEFLATED,compresslevel=5) as z:
 for k,v in sorted(data.items()):z.writestr(k,v)
 z.writestr('RECOVERY.json',json.dumps(meta,ensure_ascii=False,indent=2))
print(json.dumps({'path':str(file),'bytes':file.stat().st_size,'sha256':H(file.read_bytes()),'counts':counts,'complete':full}))
