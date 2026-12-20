"""Isolate all native Store globals per run. Externally seeded. Existing completed rows may resume only for an identical binary and host."""
import argparse, gzip, hashlib,json,sys,subprocess, tempfile, os, shutil
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
p=argparse.ArgumentParser();p.add_argument('source',type=Path);p.add_argument('binary',type=Path);p.add_argument('output',type=Path);p.add_argument('arm',choices=['base','candidate']);p.add_argument('--mode',choices=['pair','long','cross','all'],default='all');p.add_argument('--set',choices=['train','held','all'],default='all');p.add_argument('--pace',choices=['layer','mix','entrust','away']);p.add_argument('--reuse-base-rows',type=Path,nargs='*',default=[]);p.add_argument('--admit-only',action='store_true');p.add_argument('--workers',type=int,default=2);a=p.parse_args()
for k in ['source','binary','output']:setattr(a,k,getattr(a,k).resolve())
here=Path(__file__).resolve().parent
assert not a.output.is_relative_to(a.source)
assert not a.reuse_base_rows or a.arm=='base','candidate must execute against final binary'
a.output.mkdir(parents=True,exist_ok=True)
stable=json.loads(subprocess.check_output(['node','--input-type=module','-e',f'import * as x from {json.dumps((here/"design.mjs").as_uri())};console.log(JSON.stringify(x))']))
seeds=stable['seeds'];held=stable['holdout'];paces=list(stable['paces']);cross=stable['cross'];strats=stable['strategies']
jobs=[]
for mode in ['cross','long','pair']:
    if a.mode not in ['all',mode]: continue
    for seed in (cross if mode=='cross' else (cross+held if mode=='long' else seeds)):
        if a.set=='train' and seed in held or a.set=='held' and seed not in held:continue
        combos=[('mix','dedicated')] if mode=='cross' else [(('away' if s=='idle' else 'mix'),s) for s in strats] if mode=='long' else [(pace,s) for pace in paces for s in ['natural','dedicated']]
        for pace,policy in combos:
            if a.pace and a.pace!=pace:continue
            jobs.append(dict(mode=mode,seed=seed,pace=pace,policy=policy,arm=a.arm))
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
key={'host':{p.name:sha(p) for p in [here/'world.mjs',here/'design.mjs']},'engine':json.loads(Path(str(a.binary)+'.json').read_text())}
def one(job):
    slug='{mode}-{seed}-{pace}-{policy}'.format(**job); d=a.output/slug; d.mkdir(exist_ok=True); marker=d/'inputs.json'
    signature={**job,**key}
    if marker.exists():
        raw=json.loads(marker.read_text())
        if raw!=signature:
            # Earlier input manifests named host digests 'policy'; preserve that original and
            # verify the independent job path and, if present, the embedded raw-row policy.
            assert isinstance(raw.get('policy'),dict) and raw['policy']==key['host'] and raw['engine']==key['engine'] and all(raw.get(k)==v for k,v in job.items() if k!='policy'),'changed inputs, use clean output: '+slug
            if (d/'row.json.gz').exists():
                with gzip.open(d/'row.json.gz','rt') as f:assert json.load(f)['policy']==job['policy']
            (d/'original-header.json').write_text(json.dumps(raw));marker.write_text(json.dumps(signature))
    else:marker.write_text(json.dumps(signature))
    # Optional restart admission: non-layer paths did not execute the changed default-on control.
    # Preserve previous raw bytes AND their original hash labels; never present borrowed rows as reruns.
    if not (d/'row.json.gz').exists():
        for older in a.reuse_base_rows:
            od=older/slug; om=od/'inputs.json'; trace=od/'row.json.gz'
            if not om.exists() or not trace.exists():continue
            prev=json.loads(om.read_text())
            host=prev.get('host',prev.get('policy'));assert isinstance(host,dict)
            if any(prev.get(k)!=v for k,v in job.items() if k!='policy') or ('host' in prev and prev.get('policy')!=job['policy']) or prev['engine']!=key['engine'] or host['design.mjs']!=key['host']['design.mjs']:continue
            if host['world.mjs'] not in {key['host']['world.mjs'],'623b3272e4ce41cf1dbe739300190f374ae4da6abe9805c9b72c0335f01d4f22','3205866725622c5c981643835bcc8ecd991b867ea1b8ed5deef8f8f93d25c58a'}:continue
            with gzip.open(trace,'rt') as f:r=json.load(f)
            if any(r.get(k)!=v for k,v in job.items()):continue
            if r['pace']=='layer' and r.get('layerControl')!='explicit-native-off':continue
            if r['pace']=='layer' and host['world.mjs'] not in {key['host']['world.mjs'],'623b3272e4ce41cf1dbe739300190f374ae4da6abe9805c9b72c0335f01d4f22'}:continue
            if r['mode']=='long' and r['policy'] in ['dedicated','switch'] and r.get('lateHunt')!='real-upper-gate':continue
            for p in od.glob('*.gz'):shutil.copyfile(p,d/p.name)
            (d/'original-inputs.json').write_text(json.dumps(prev))
            (d/'provenance.json').write_text(json.dumps({'source':'retained exact fixed-base measurement','sourceDirectory':older.name,'rowSHA256':sha(trace),'hostChangedOnlyOutsideExecutedPolicy':host!=key['host']}))
            break
    if (d/'row.json.gz').exists():
        with gzip.open(d/'row.json.gz','rt') as f:r=json.load(f)
        assert all(r[k]==v for k,v in job.items())
        return
    if a.admit_only:return
    args={**job,'source':str(a.source),'binary':str(a.binary),'out':str(d),'layerControl':'off','lateHunt':'continue'}
    b=subprocess.run(['node',str(here/'world.mjs'),json.dumps(args)],cwd=a.source,capture_output=True,text=True)
    if b.returncode:
        (d/'failure.txt').write_text(b.stderr);raise RuntimeError(slug+': '+b.stderr[-1500:])
    print(b.stdout.strip(),flush=True)
assert 1<=a.workers<=6
with ThreadPoolExecutor(max_workers=a.workers) as pool: list(pool.map(one,jobs))
print(json.dumps(dict(arm=a.arm,set=a.set,planned=len(jobs),completed=sum((a.output/('{mode}-{seed}-{pace}-{policy}'.format(**j))/'row.json.gz').is_file() for j in jobs))),flush=True)
