import gzip,json,sys
from pathlib import Path
from difflib import SequenceMatcher
d=Path(sys.argv[1])
def get(branch,kind):return json.load(gzip.open(d/branch/(kind+'.json.gz')))
def diff(left,right):
 a,b=[get(x,'native-ledger') for x in [left,right]]
 def semantic(e):return {k:e[k] for k in ['event','source','worldMs','activeMs','life','stage','floor','delta','requested','setup','won','sourceId','id','cost','ok','reason','masterId'] if k in e}
 first=next((i for i,(x,y) in enumerate(zip(a,b)) if semantic(x)!=semantic(y)),min(len(a),len(b)))
 rows=list(SequenceMatcher(None,[e['event'] for e in a],[e['event'] for e in b],autojunk=False).get_opcodes())
 return {'left':left,'right':right,'count':[len(a),len(b)],'first':first,'windowBefore':[semantic(e) for e in a[max(0,first-2):first+5]],'windowAfter':[semantic(e) for e in b[max(0,first-2):first+5]],'eventEdits':[{'kind':k,'before':[x['event'] for x in a[i:j]][:12],'after':[x['event'] for x in b[m:n]][:12]} for k,i,j,m,n in rows if k!='equal'][:12],'sameEndSave':get(left,'row')['terminal']==get(right,'row')['terminal']}
m=[diff('baseline','hunt-only'),diff('hunt-only','shared')];(d/'diagnosis.json').write_text(json.dumps(m)+'\n');print([(x['left'],x['right'],x['first'],x['count'],x['sameEndSave']) for x in m])
