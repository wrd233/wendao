"""Non-destructive evidence packaging. All media is the unmodified Chromium capture."""
import argparse, hashlib, json, math, pathlib, zipfile
P=pathlib.Path
parser=argparse.ArgumentParser();parser.add_argument('raw');parser.add_argument('new_output');args=parser.parse_args()
root=P(args.raw).resolve();out=P(args.new_output).resolve();out.mkdir(parents=True,exist_ok=False)
limit=19*1024*1024; margin=128*1024
READ='请将全部 ZIP 解压到同一空目录。目录只含隔离合成档。完整验真见 README 和文件内校验清单；连续 WebM 为原始录制。\n'
def digest(b):return hashlib.sha256(b).hexdigest()
parts=[];files=[];size=0;manifest={};split={}
def flush():
 global files,size
 if files:parts.append(files)
 files=[];size=0
phases=['baseline','round1','round2']
for phase in phases:
 for f in sorted((root/phase).rglob('*')):
  if not f.is_file():continue
  name=f.relative_to(root).as_posix()
  if f.suffix.lower() not in ('.jpg','.png','.webm','.json','.txt','.md'):raise SystemExit('unknown evidence file: '+name)
  if f.suffix=='.webm' and f.name!='journey.webm':raise SystemExit('unfinalized video: '+name)
  b=f.read_bytes();manifest[name]=digest(b)
  if len(b)>limit-margin:
   # Rare: preserve every byte; do not recompress, resize or trim the original.
   split[name]=[]; chunks=[b[i:i+limit-2*margin] for i in range(0,len(b),limit-2*margin)]
   entries=[]
   for i,chunk in enumerate(chunks):
    n=name+'.part%03d'%(i+1);split[name].append(n);entries.append((n,chunk))
  else:entries=[(name,b)]
  for n,chunk in entries:
   if files and size+len(chunk)+len(n)*2+300>limit-margin:flush()
   files.append((n,chunk));size+=len(chunk)+len(n)*2+300
flush()
for i,entries in enumerate(parts):
 f=out/('V8-26A-Chromium-%02d-of-%02d.zip'%(i+1,len(parts)))
 with zipfile.ZipFile(f,'x',compression=zipfile.ZIP_DEFLATED,compresslevel=6) as z:
  for n,b in entries:z.writestr(n,b)
  z.writestr('part-index-%02d.txt'%(i+1),READ+'\n'+'\n'.join(digest(b)+'  '+n for n,b in entries)+'\n')
  if i==0:
   z.writestr('CHROMIUM-SHA256SUMS.txt','\n'.join(v+'  '+n for n,v in manifest.items())+'\n')
   z.writestr('BROWSER-README.txt',READ+'在仓库执行 node docs/development/V8-26A/browser-audit.mjs --check <解包目录>。检查所有原始字节：在解包目录执行 sha256sum -c CHROMIUM-SHA256SUMS.txt。\n若有大影片分段，先在解包目录执行 python3 join-large-videos.py。\n')
   if split:
    z.writestr('join-large-videos.py','from pathlib import Path\nimport hashlib,json\nfiles='+repr(split)+'\nhashes='+repr({k:manifest[k] for k in split})+'\nfor n,pieces in files.items():\n b=b"".join(Path(p).read_bytes() for p in pieces);assert hashlib.sha256(b).hexdigest()==hashes[n];Path(n).write_bytes(b)\n')
 assert f.stat().st_size<=limit,(f,f.stat().st_size)
 with zipfile.ZipFile(f) as z:assert z.testzip() is None
 print(f.name,f.stat().st_size,digest(f.read_bytes()))
