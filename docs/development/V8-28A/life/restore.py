"""Restore the three downloadable experiment parts into a *new* audit directory, without installing or running anything."""
import hashlib, json, re, sys, zipfile
from pathlib import Path
if len(sys.argv)!=5: raise SystemExit('usage: python3 restore.py BASE_MATCHED.zip FINAL_MATCHED.zip SUPPORT.zip NEW_DIR')
dst=Path(sys.argv[4]).resolve()
if dst.exists() and any(dst.iterdir()): raise SystemExit('refusing a nonempty destination')
dst.mkdir(parents=True,exist_ok=True)
def expand(source,prefix,mode):
    total=0
    with zipfile.ZipFile(source) as z:
        seen=set()
        for entry in z.infolist():
            name=entry.filename;p=Path(name)
            if entry.is_dir():continue
            if p.is_absolute() or '..' in p.parts or '\\' in name or name in seen or (entry.external_attr>>16)&0o170000==0o120000:raise ValueError('unsafe-entry')
            seen.add(name)
            if mode=='cohort' and not (name=='world.mjs.json' or re.fullmatch(r'(?:short|long)/[0-9]+-(?:main|hunter|wander|idle)/(?:row\.json\.gz|day-(?:1|3|7|14|30)\.v21\.json\.gz)',name)):raise ValueError('unexpected-cohort-path')
            if mode=='support' and p.parts[0] not in ('base','candidate','historical','crown','ignore-fields','diagnostics.json','metrics.json','manifest.json'):raise ValueError('unexpected-support-path')
            total+=entry.file_size
            if total>100*1024**2 or entry.file_size>5*1024**2:raise ValueError('unreasonable-evidence-size')
            out=dst/prefix/p;out.parent.mkdir(parents=True,exist_ok=True);raw=z.read(entry)
            if out.exists() and raw!=out.read_bytes():raise ValueError('conflicting-evidence')
            out.write_bytes(raw)
    if mode=='cohort' and len(seen)!=1281:raise ValueError('missing-cohort-files')
for p,side in zip(sys.argv[1:3],('base','candidate')):expand(p,side,'cohort')
expand(sys.argv[3],'','support')
print('Restored. Run: node docs/development/V8-28A/life/verify.mjs --check',dst)
