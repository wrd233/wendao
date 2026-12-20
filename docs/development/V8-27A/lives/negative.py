"""Mutate only a disposable external copy. The paired physical proof must reject a 1-tick lie."""
import json,gzip,subprocess,sys,tempfile
from pathlib import Path
src=Path(sys.argv[1]);r=json.loads(gzip.decompress(src.read_bytes()))
row=next(e for e in r['sourceBattles'] if e['name']=='wear-and-rematch' and e['same'] and e['better'] and e['verifiedUse'])
old=row['actual']['ticks'];row['actual']['ticks']+=1
with tempfile.TemporaryDirectory() as tmp:
 d=Path(tmp);o=d/'candidate'/'tampered';o.mkdir(parents=True);(o/'row.json.gz').write_bytes(gzip.compress(json.dumps(r).encode()))
 p=subprocess.run([sys.executable,str(Path(__file__).with_name('report.py')),str(d),'--out',str(d/'summary')],capture_output=True,text=True)
 assert p.returncode!=0 and 'benefit.real_rematch:' in p.stderr,p.stderr
 print(json.dumps({'failure':'benefit.real_rematch','tampered':old+1,'original':old,'exit':p.returncode,'originalRetained':True}))
