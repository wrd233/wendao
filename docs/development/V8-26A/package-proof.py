"""Package only verified synthetic raw evidence; volumes unpack into the same empty directory."""
import argparse
from hashlib import sha256
from json import load
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED, is_zipfile
from zlib import compressobj

def digest(path):
    h=sha256()
    with path.open('rb') as file:
        for chunk in iter(lambda:file.read(1<<20),b''): h.update(chunk)
    return h.hexdigest()

def size_on_disk(path, name):
    compressor=compressobj(6, wbits=-15)
    amount=0
    with path.open('rb') as f:
        for data in iter(lambda:f.read(1<<20),b''): amount+=len(compressor.compress(data))
    amount+=len(compressor.flush())
    return amount+2*len(name.encode())+120 # conservative ZIP local header and directory entry

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('evidence',type=Path);p.add_argument('out',type=Path)
    p.add_argument('--max-mib',type=int,default=18)
    args=p.parse_args(); folder=args.evidence.resolve(); out=args.out.resolve()
    repo=Path(__file__).resolve().parents[3]
    if out==repo or repo in out.parents or out==folder or folder in out.parents or out.exists():
        p.error('output must be new, outside checkout and outside source evidence')
    cap=args.max_mib*1024*1024
    if not 4<=args.max_mib<=20:p.error('choose 4..20 MiB')
    mf=folder/'manifest.json'
    with mf.open(encoding='utf8') as f: inventory=load(f)
    if inventory.get('version')!=1 or not inventory.get('files'):p.error('run verify.mjs --full or --seal first')
    rows=sorted(inventory['files'], key=lambda r:r['file'])
    names=['manifest.json'];metadata={}
    for row in rows:
        n=row['file'];source=folder/n
        if Path(n).is_absolute() or '..' in Path(n).parts or n in metadata or source.is_symlink() or source.resolve().parent!=folder and folder not in source.resolve().parents:
            p.error('nonlocal or duplicate source: '+n)
        if source.stat().st_size!=row['bytes'] or digest(source)!=row['sha256']:p.error('evidence no longer matches: '+n)
        metadata[n]=row;names.append(n)
    physical=set()
    for child in folder.rglob('*'):
        if child.is_symlink():p.error('unexpected link added after verification: '+str(child))
        if child.is_file():physical.add(child.relative_to(folder).as_posix())
    if physical!=set(names):p.error('evidence files added or removed after final verification')
    volumes=[];current=[];total=128
    for name in names:
        size=size_on_disk(folder/name,name)
        if size+128>cap:p.error('one compressed input exceeds the cap: '+name+'; increase --max-mib or use the documented locally reproducible corpus')
        if total+size>cap and current:volumes.append(current);current=[];total=128
        current.append(name);total+=size
    volumes.append(current);out.mkdir()
    sums=[];delivered=set()
    for index,group in enumerate(volumes,1):
        target=out/f'V8-26A-System-Evidence-{index:02d}-of-{len(volumes):02d}.zip'
        with ZipFile(target,'x',compression=ZIP_DEFLATED,compresslevel=6,strict_timestamps=False) as f:
            for name in group:f.write(folder/name,arcname=name)
        if target.stat().st_size>cap or not is_zipfile(target):raise ValueError(str(target))
        with ZipFile(target,'r') as f:
            if f.testzip() is not None or set(f.namelist())!=set(group):raise ValueError('ZIP validation failed')
            for name in group:
                old=metadata[name]['sha256'] if name in metadata else digest(mf)
                if sha256(f.read(name)).hexdigest()!=old:raise ValueError('roundtrip digest '+name)
                if name in delivered:raise ValueError('duplicate packaged name')
                delivered.add(name)
        sums.append(digest(target)+'  '+target.name)
    if delivered!=set(names):raise ValueError('missing names')
    (out/'V8-26A-System-SHA256SUMS.txt').write_text('\n'.join(sums)+'\n',encoding='utf8')
    print(f'{len(delivered)} files, {len(volumes)} complete ZIP volume(s), all payloads independently read back')
if __name__=='__main__':main()
