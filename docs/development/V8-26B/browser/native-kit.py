"""Prepare the exact read-only distribution/anonymous V21 used by the separate native Chrome runner."""
from pathlib import Path
import sys,zipfile,hashlib
checkout,dist,fixture,out=map(lambda s:Path(s).resolve(),sys.argv[1:5]);assert not out.exists()
src=checkout/'docs/development/V8-25B/browser/native-hidden.cjs';assert src.is_file() and (dist/'index.html').is_file() and fixture.is_file()
with zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED,compresslevel=4) as z:
 z.write(src,'native-hidden.cjs');z.write(fixture,'payload/fifth.json')
 for f in sorted(dist.rglob('*')):
  assert not f.is_symlink()
  if f.is_file():z.write(f,'payload/dist/'+f.relative_to(dist).as_posix())
print(out,out.stat().st_size,hashlib.sha256(out.read_bytes()).hexdigest())
