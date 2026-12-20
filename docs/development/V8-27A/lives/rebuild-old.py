"""Regenerate earned V21 Mahayana states independently from the immutable shared base."""
import argparse, gzip, json, os, subprocess, tempfile, shutil
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
P=argparse.ArgumentParser(); P.add_argument('source',type=Path); P.add_argument('out',type=Path); P.add_argument('--workers',type=int,default=1); a=P.parse_args()
a.out.mkdir(parents=True,exist_ok=True)
def run(pair):
    seed,route=pair; dest=a.out/f'{seed}-{route}.json.gz'
    if dest.exists():
        with gzip.open(dest,'rt') as f: old=json.load(f)
        assert old['seed']==seed and json.loads(old['bytes'])['realmIndex']==10
        return
    with tempfile.TemporaryDirectory(prefix='v827-life-') as tmp:
        p=Path(tmp)/'world'; subprocess.run(['node',str(a.source/'docs/development/V8-26B/routes.mjs'),'--seed',str(seed),'--route',route,'--source',str(a.source),'--out',str(p)],cwd=a.source,check=True,stdout=subprocess.DEVNULL)
        raw=(p/'checkpoint-realm-10.json').read_bytes(); saved=json.loads(raw); assert json.loads(saved['bytes'])['realmIndex']==10
        tmpdest=dest.with_suffix('.tmp'); tmpdest.write_bytes(gzip.compress(raw,mtime=0)); tmpdest.replace(dest)
        print(seed,route,'ok',flush=True)
with ThreadPoolExecutor(max_workers=a.workers) as ex: list(ex.map(run,[(s,r) for s in [17,42,73,103,137,211] for r in ['traditional','free','adaptive']]))
