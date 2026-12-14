"""控制变量的成对战报汇总。运行 python3 .../tally-signs.py [输入 CSV]，结果至标准输出。"""
import csv,sys
from pathlib import Path
from statistics import median
from collections import Counter,defaultdict
src=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).with_name('signs.csv')
data=list(csv.DictReader(src.open(encoding='utf-8-sig')))
cases=defaultdict(dict)
for r in data:
    key=tuple(r[k] for k in ('档','换兵','形','组','层','种'))
    assert r['法'] not in cases[key]
    cases[key][r['法']]=r
assert all(set(v)==set('旧删接峰动') and len(set(r['抽出'] for r in v.values()))==1 for v in cases.values())
form=sorted({r['形'] for r in data})
def iterrows():
    for g in ['近','弱','界','强']:
        for f in ['原档','全换']+form:
            cond=lambda k:k[1]=='0' if f=='原档' else k[1]=='1' and (f=='全换' or k[2]==f)
            seq=[v for k,v in cases.items() if k[3]==g and cond(k)]
            if not seq:continue
            for a in '旧删接峰动':
                S=[u[a] for u in seq]
                assert all(sum(int(r[x]) for x in '赢 败 未完'.split())==1 for r in S)
                win=lambda r:int(r['赢'])
                def med(k,of=lambda r:True):
                    b=[float(r[k]) for r in S if of(r) and float(r[k])>=0]
                    return round(median(b),3) if b else '-'
                yield dict(组=g,形=f,法=a,场=len(S),放行=sum(int(r['放行']) for r in S),胜=sum(win(r) for r in S),
                        败=sum(int(r['败']) for r in S),未完=sum(int(r['未完']) for r in S),
                        阻却赢=sum(1 for r in S if win(r) and r['放行']=='0'),
                        放却败=sum(1 for r in S if int(r['败']) and int(r['放行'])),
                        旧胜现未胜=sum(1 for v in seq if win(v['旧']) and not win(v[a])),
                        裸未胜现胜=sum(1 for v in seq if not win(v['删']) and win(v[a])),
                        裸胜现未胜=sum(1 for v in seq if win(v['删']) and not win(v[a])),
                        见形=sum(float(r['兵形见证'])>=0 for r in S),毒爆=sum(float(r['毒爆'])>=0 for r in S),
                        雷=sum(float(r['雷'])>=0 for r in S),束=sum(float(r['束'])>=0 for r in S),
                        接手=sum(int(r['接手']) for r in S),首形中秒=med('兵形见证'),初伤中秒=med('初伤'),
                        胜局中秒=med('秒',win),余血中比=med('余血比'),神通中数=med('神通'),破定中数=med('破定'))
if __name__=='__main__':
    out=list(iterrows())
    w=csv.DictWriter(sys.stdout,fieldnames=list(out[0]),lineterminator='\n')
    w.writeheader();w.writerows(out)
    print('战局',len(data),'含重复条件；各列为指定分组内的成对计数。',file=sys.stderr)

