"""Package external raw evidence in independently extractable ZIPs <= 18 MiB; no personal files."""
import argparse,hashlib,json,pathlib,zipfile,shutil,os
p=argparse.ArgumentParser()
p.add_argument('--browser',type=pathlib.Path,required=True)
p.add_argument('--bridge',type=pathlib.Path,required=True)
p.add_argument('--failures',type=pathlib.Path)
p.add_argument('--out',type=pathlib.Path,required=True)
a=p.parse_args()
assert a.out.is_absolute() and not a.out.exists()
cap=18*1024*1024
routes=[('browser',a.browser),('bridge',a.bridge)]+([('failed-attempts',a.failures)] if a.failures else [])
objects=[]
for label,root in routes:
    assert root.is_absolute() and root.is_dir() and not root.is_symlink()
    for f in sorted(root.rglob('*')):
        assert not f.is_symlink()
        if f.is_file():
            assert f.suffix.lower() in {'.webm','.png','.jpg','.json','.jsonl','.log','.txt','.md','.sha256','.patch'}
            if f.stat().st_size>cap-16384: raise SystemExit('single member too large; keep whole file and deliver with the SHA list: '+f.name)
            key=label+'/'+f.relative_to(root).as_posix()
            objects.append((key,f))
assert objects and len(set(k for k,_ in objects))==len(objects)
a.out.mkdir()
def digest(f):
    with f.open('rb') as inp:return hashlib.file_digest(inp,'sha256').hexdigest()
parts=[]; unpack=[]
def close(z):
    z.close(); f=pathlib.Path(z.filename); assert f.stat().st_size<=cap
    with zipfile.ZipFile(f) as r:
        assert r.testzip() is None
        for n in r.namelist():
            with r.open(n) as input_:
                assert hashlib.file_digest(input_,'sha256').hexdigest()==dict(unpack)[n]
    parts.append((f.name,digest(f),f.stat().st_size))
z=None;count=0
for key,f in objects:
    # STORE makes the size bound predictable. Video and screenshots already have their codecs.
    budget=f.stat().st_size+2*len(key.encode())+200
    if z is None or count+budget>cap:
        if z:close(z)
        z=zipfile.ZipFile(a.out/f'V8-27A-browser-bridge-{len(parts)+1:02d}.zip','x',compression=zipfile.ZIP_STORED,allowZip64=True)
        count=128
    z.write(f,key);count+=budget;unpack.append((key,digest(f)))
close(z)
(a.out/'V8-27A-browser-bridge-SHA256.txt').write_text('ZIP files (verify before extracting):\n'+'\n'.join(f'{h}  {n}' for n,h,_ in parts)+'\n\nExtract all ZIPs to one fresh folder. Raw files:\n'+'\n'.join(f'{h}  {n}' for n,h in unpack)+'\n')
print(json.dumps({'archives':len(parts),'sourceFiles':len(unpack),'bytes':sum(v for _,_,v in parts),'parts':parts},ensure_ascii=False))
