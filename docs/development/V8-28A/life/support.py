"""Package small non-cohort raw artifacts AFTER --check. No Git history, Node modules or private files are copied."""
import sys
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
src,dst=map(Path,sys.argv[1:])
rel=['manifest.json','metrics.json','historical/results.json','ignore-fields/summary.json']
if (src/'diagnostics.json').is_file():rel.append('diagnostics.json')  # optional independent second computer
for side in ['base','candidate']:
 rel.extend(f'{side}/{p}' for p in ('world.mjs','world.mjs.json','proofs/results.json','proofs/first-use.capture.json','proofs/first-defeat.capture.json','proofs/retry-after.v21.json.gz'))
for arm in ['natural','dedicated']:
 rel.extend('historical/'+arm+'/'+p for p in ['row.json.gz','terminal.v21.json.gz'])
for f in (src/'crown').iterdir():rel.append(f.relative_to(src).as_posix())
for f in (src/'ignore-fields').glob('*/*.gz'):rel.append(f.relative_to(src).as_posix())
with ZipFile(dst,'w',ZIP_DEFLATED,compresslevel=8) as z:
 for p in sorted(set(rel)):z.write(src/p,p)
print(dst, dst.stat().st_size)
