"""静态完整性与结果交叉核对。在交付目录内写一份摘要。"""
import re,csv,hashlib,json,collections
from urllib.parse import unquote
from pathlib import Path
from functools import lru_cache
root=Path(__file__).resolve().parents[1]
out=root/'model/results'
def read(name):return (root/name).read_text(encoding='utf8')
def rows(name):
    with open(root/name,encoding='utf-8-sig') as f:return list(csv.DictReader(f))
def data(key):return rows(out/(key+'.csv'))
files=sorted(root.rglob('*.md'))
bad=[];checked=0;remote=0
@lru_cache(None)
def anchors(p):
    s=read(p)
    ids=re.findall(r'<a\s+id="([^"]+)"',s)
    assert len(set(ids))==len(ids),str(p)
    for t in re.findall(r'^#+ (.+)$',s,re.M):
        ids.append(re.sub(r'[^\w\s-]','',t.strip().lower()).replace(' ','-'))
    return ids
for p in files:
    anchors(p)
    for i,line in enumerate(read(p).splitlines(),1):
        for raw in re.findall(r'\]\(([^)\n]+)\)',line):
            url,_,anchor=unquote(raw).partition('#')
            if url.startswith(('https://','http://','mailto:')):
                remote+=1;continue
            dest=(p.parent/url).resolve() if url else p
            checked+=1
            if not dest.exists() or (anchor and dest.suffix=='.md' and anchor not in anchors(dest)):
                bad.append([str(p.relative_to(root)),i,raw])
c=re.findall(r'^\| (\d\d\.\d+) [^|\n]*\| (采用|合并|替代|延期|排除) \|',read('coverage.md'),re.M)
counts=collections.Counter(v for _,v in c)
print('links',checked,'issues',len(bad),bad[:20],'coverage',counts)
assert len(set(x[:2] for x,y in c))==48 and len(set(x for x,y in c))==len(c)==233
assert len(rows('checks/fields.csv'))==217 and len(rows('checks/current.csv'))==1382
assert len(list((root/'dao').glob('*.md')))==7
table=data('encounters')
assert [int(r['层']) for r in table]==list(range(1,1001)) and len(set(x['域'] for x in table))==14
assert len(data('life'))==180 and len(data('direct-raw'))==200 and all(int(r['解数']) for r in data('proof'))
assert len(data('migration'))==80 and len(data('shock'))==81
events=json.loads(read('prototype/events.js').split('=',1)[1].strip().rstrip(';'))
assert events==[[float(r['秒']),r['动'],r['所遇'],float(r['量']),float(r['王余']),float(r['身余'])] for r in data('frost-events') if r['案']=='单改迟归']
ui=json.loads(read('checks/screens/inspection.json'))
assert not ui['errors'] and len(ui['rows'])==104 and len(events)==18
log=json.loads(read('checks/replay.json'))
for n,h in log['hashes'].items():assert hashlib.sha256((out/n).read_bytes()).hexdigest()==h,n
assert set(log['hashes'])==set(p.name for p in out.iterdir() if p.is_file())
index=read('README.md')
assert re.findall(r'^\|(\d\d) ',index,re.M)==[f'{n:02}' for n in range(1,15)]
assert all(p.name in index for p in root.glob('[0-9][0-9]-*.md'))
assert all('dao/'+p.name in index for p in (root/'dao').glob('*.md'))
for p in out.glob('*.csv'):
    with p.open(encoding='utf-8-sig',newline='') as f:
        t=csv.reader(f); cols=len(next(t));assert all(len(r)==cols for r in t),p
standard=data('life')[0]
assert standard['策略']=='标准' and standard['种']=='17'
for key,precision in [('筑基分',2),('已安置并留目标分',2),('丹时',3),('首可转时',3),('转时',3),('实复时差',2),('回访见时差',2),('首飞时',3)]:
    assert format(float(standard[key]),'.%df'%precision) in index,key
assert len(data('proof'))==64 and len(data('variants'))==288
assert len(data('gate'))==32
for row in data('gate'):
    t=float(row['首胜秒']);left=max(0,28800-t)
    assert int(row['独立续守寒髓'])==int(left//300)
    assert int(row['限借寒髓'])==int(min(left,float(row['借力余秒']))//300)
    assert int(row['八时常业'])==90*8
assert '11.6s / focus / archive OK' in read('checks/play.txt')
report=dict(deliverables=14,markdown=len(files),local=checked,remote_unchecked=remote,missing=bad,coverage=counts,results=len(log['hashes']),changed=log['changed'],programs=len(log['steps']),screens=len(ui['rows']),hits=len(events))
(root/'checks/verification.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
assert not bad and not log['changed']
print(report)
