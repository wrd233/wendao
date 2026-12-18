"""Join raw browser URLs to REAL callers. Input an audit.py candidate folder, write a CSV + JSON."""
from pathlib import Path
from collections import defaultdict,Counter
import json,csv,sys
r=Path(sys.argv[1]);out=Path(sys.argv[2]);out.mkdir(exist_ok=True,parents=True)
rd=lambda name:json.loads((r/name).read_text())
source={x['path']:x for x in rd('source-art.json')};samples=rd('desktop-geometry.json');refs=defaultdict(set)
for x in rd('desktop-catalog.json'):
 for n,plate,layer,url,basis,family in x['a']:refs[url].add(('catalog',x['kind']+':'+x['id'],str(n)))
for i,n,p,u in rd('desktop-explicit.json'):refs[u].add(('explicit',i,str(n)))
rows=[]
for x in samples:
 path=x['path'].lstrip('/');hits=sorted(refs[x['url']]);cats=sorted({k for t,k,n in hits if t=='catalog'});explicit=sorted({k for t,k,n in hits if t=='explicit'})
 if not cats and not explicit:
  why='source kept; superseded for current reader' if 'v8-22b-natal/' in path else 'inspection-only/unwired'
 else:why='reachable via submitted resolver'
 rows.append({'source':path,'sha256':source[path]['sha256'],'file_bytes':source[path]['bytes'],'V8_23B_Catalog_ref_count':len(cats),'explicit_ref_count':len(explicit),'catalog_references':','.join(cats),'explicit_references':','.join(explicit),'actual_CSS_sizes':';'.join(sorted({n for _,_,n in hits},key=int)),'production_shell':'not imported','reason':why})
with (out/'source-to-callers.csv').open('w') as f:
 w=csv.DictWriter(f,fieldnames=rows[0]);w.writeheader();w.writerows(rows)
def subset(term):
 arr=[x for x in rows if term in x['source']]
 return {'total':len(arr),'bytes':sum(x['file_bytes'] for x in arr),'catalog_or_sold_item':sum(bool(x['V8_23B_Catalog_ref_count']) for x in arr),'explicit_only':sum(not x['V8_23B_Catalog_ref_count'] and bool(x['explicit_ref_count']) for x in arr),'unselected':sum(not x['V8_23B_Catalog_ref_count'] and not x['explicit_ref_count'] for x in arr)}
report={'V8-22B':subset('v8-22b-natal'),'V8-23B':subset('v8-23b-relics'),'URL_aliases':{k:v for k,v in Counter(x['url'] for x in samples).items() if v>1},'method':'decoded browser URL matched to current catalogue or explicit object/study API; an identical URL can mean identical source bytes. Old loader retains superseded 22B files. Nothing implies observed product UI usage.'}
(out/'mapping-summary.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n')
print(json.dumps(report,ensure_ascii=False))
