"""Compact synthetic raw lives for independent review, and small replay tools, without bundled game code, dependencies or host logs.
Usage: python3 journey-package.py BASE_RUN FINAL_RUN COMPARE_DIR PACE_DIR NEW_ZIP [EXPERT_CONTROLS]
"""
import hashlib, json, pathlib, sys, zipfile
base, final, compared, paced, target = map(pathlib.Path, sys.argv[1:6])
controls = pathlib.Path(sys.argv[6]) if len(sys.argv) == 7 else None
def digest(b):
    return hashlib.sha256(b).hexdigest()
def files(directory, glob):
    return sorted(p for p in directory.glob(glob) if p.is_file() and not p.is_symlink())
source = pathlib.Path(__file__).resolve().parent
records={}
with zipfile.ZipFile(target, mode='x',compression=zipfile.ZIP_DEFLATED,compresslevel=8) as archive:
    def add(name,data):
        if name in records or name.startswith('/') or '..' in name.split('/'):
            raise ValueError(name)
        entry=zipfile.ZipInfo(name, date_time=(2020,1,1,0,0,0))
        entry.create_system=3
        entry.external_attr=0o100644 << 16
        archive.writestr(entry,data,compress_type=zipfile.ZIP_DEFLATED,compresslevel=8)
        records[name]=digest(data)
    for label,root in [('baseline',base),('final',final)]:
        for name in ['manifest.json','summary.json','rows.jsonl']:
            add(label+'/'+name,(root/name).read_bytes())
        for p in files(root/'runs','*/*.json')+files(root/'reentry','*/*.json'):
            add(label+'/'+str(p.relative_to(root)),p.read_bytes())
    for p in files(compared,'*.csv')+files(compared,'*.json'):
        add('comparison/'+p.name,p.read_bytes())
    if controls:
        for p in files(controls,'*.json')+files(controls,'*/*.json'):
            add('fixed-kit-control/'+str(p.relative_to(controls)),p.read_bytes())
    add('consumer.json',(paced/'consumer.json').read_bytes())
    for tool in files(source,'journey-*.mjs')+[source/'journey-package.py']:
        add('replay-tools/'+tool.name,tool.read_bytes())
    add('journey-results.json',(source/'journey-results.json').read_bytes())
    add('README.md',(source/'JOURNEY.md').read_bytes())
    add('SHA256SUMS.txt',''.join(f'{v}  {k}\n' for k,v in sorted(records.items())).encode())
with zipfile.ZipFile(target) as z:
    assert z.testzip() is None
    for k,v in records.items():
        assert digest(z.read(k))==v
    assert len(z.namelist())==len(records)
print(json.dumps(dict(name=target.name,files=len(records),bytes=target.stat().st_size,sha256=digest(target.read_bytes()))))
