"""Compare signed, normalized *and full raw* independently generated recordings.
Usage: crosscheck.py CANONICAL_RAW CLOUD_BASE CLOUD_FINAL DEST
Cloud copies may be partial; missing and superseded work is not promoted to a pass.
"""
import hashlib,json,gzip,sys
from pathlib import Path
canonical,ctrl,final,out=map(Path,sys.argv[1:5])
H=lambda b:hashlib.sha256(b).hexdigest()
tables={}
for name,cloud in [('base',ctrl),('candidate',final)]:
 if (canonical/name/'world.mjs.json').read_bytes()!=(cloud/'world.mjs.json').read_bytes():raise ValueError('different-engine')
 for k,n in [('short',128),('long',32)]:
  checked=[];miss=0;stale=0;diff=[]
  for i in range(n):
   for p in ['main','hunter','wander','idle']:
    suffix=Path(k)/(str(17+43*i)+'-'+p);ref=canonical/name/suffix;raw=cloud/suffix
    if not (raw/'row.json.gz').exists():miss+=1;continue
    b=gzip.decompress((raw/'row.json.gz').read_bytes());j=json.loads(b)
    if (p=='hunter'and j.get('smithAuthority')!='native-price-v2') or any('launch'not in v for v in j['fights']):stale+=1;continue
    a=gzip.decompress((ref/'row.json.gz').read_bytes())
    if a!=b:diff.append({'seed':j['seed'],'policy':p,'canonical':H(a),'cloud':H(b)});continue
    d=0
    for sf in j['snapshots']:
     if gzip.decompress((raw/sf['file']).read_bytes())!=gzip.decompress((ref/sf['file']).read_bytes()):raise ValueError('different-snapshot-uncompressed-bytes')
     d+=1
    checked.append([j['seed'],p,H(a),d])
  tables[name+'/'+k]={'n':n*4,'wholeRawMatch':len(checked),'matchingSaves':sum(r[3] for r in checked),'missingOnCloud':miss,'supersededCloudExcluded':stale,'diff':diff,'wholeRawMatches':checked}
  # Not every world must be generated twice, but any claimed independent matching execution must match on all fields.
  if diff:raise ValueError('cross-platform-native-byte-difference '+str(diff[:3]))
meta={'method':'original JSON bytes after gzip decompression; V21 day receipts compared separately','primary':'all 1,280 routes on Mac Node 24.19.0, dot-model-free numerical shell only','independent':'Linux x64 Node 24.24.0 independently compiled sealed closures and actual campaigns','rows':tables}
out.write_text(json.dumps(meta,separators=(',',':'))+'\n')
for k,v in tables.items():print(k,v['wholeRawMatch'],v['matchingSaves'],v['supersededCloudExcluded'])
