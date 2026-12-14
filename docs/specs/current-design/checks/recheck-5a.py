"""按原研究方法复跑现版。需要本地 5A 研究根目录与已安装依赖的 wendao。
python3 checks/recheck-5a.py /path/to/5a-lifecycle/wendao > /tmp/recheck.csv
旧研究代码来自该仓库的独立工作树，校对摘要后只在临时副本编译。"""
import csv, gzip, hashlib, json, os, pathlib, subprocess, sys, tempfile, shutil

def digest(data):
    return hashlib.sha256(data).hexdigest()

def compare(old, new, path=()):
    if old == new:
        return
    if isinstance(old, dict) and isinstance(new, dict) and old.keys()==new.keys():
        for key in old:
            yield from compare(old[key], new[key], path+(key,))
    elif isinstance(old, list) and isinstance(new, list) and len(old)==len(new):
        for i, pair in enumerate(zip(old,new)):
            yield from compare(*pair, path+(i,))
    elif all(isinstance(a,(float,int)) for a in (old,new)):
        yield (path, abs(old-new)/max(abs(old),abs(new),1))
    else:
        yield (path, float('inf'))

def report(work,study):
    writer=csv.writer(sys.stdout)
    sys.stdout.write('\ufeff')
    writer.writerow(['旧策略','种子','筑基分','金丹时','元婴时','兵解时','复原realmIndex间隔时','炼虚时','合体时','飞升天','飞升累计主动分','末境','末仙阶','末缺','会话数','首局主动秒','解压JSON的SHA256'])
    for p in sorted((work/'raw').glob('recheck-*.json.gz')):
        data=gzip.decompress(p.read_bytes())
        x=json.loads(data)
        a=x['marks']
        def f(k,d):
            return round(a[k][0]/d,4) if k in a else ''
        writer.writerow([x['p'],x['seed'],f('r2',60),f('r4',3600),f('r5',3600),f('reset',3600),
           round((a['returnRealm'][0]-a['reset'][0])/3600,4) if 'reset' in a and 'returnRealm' in a else '',
           f('r8',3600),f('r9',3600),f('r11',86400),round(a['r11'][2]/60,3) if 'r11' in a else '',
           x['end']['r'],x['end']['rank'],' '.join(x['end']['miss']),len(x['vis']),x['vis'][0][1],digest(data)])
        ref=study/'raw'/p.name.replace('recheck','base')
        if ref.is_file():
            diffs=list(compare(json.loads(gzip.decompress(ref.read_bytes())),x))
            print(p.name,'原记录差项',len(diffs),'字段尾',sorted({str(t[-1]) for t,d in diffs}),
                  '最大相对差',max((d for t,d in diffs),default=0),file=sys.stderr)
        if x['p']=='never':
            print(p.name,'炼虚搜货',sum(e[1]==8 and e[4]=='seek' for e in x['events']),
                  '第7天石',x['cuts']['7']['stones'],
                  [(round(e[0]/3600,2),e[4],e[5]) for e in x['events'] if e[4] in ['rescue','buyRare','seal','install'] and e[1]<11],file=sys.stderr)

def main():
    study=pathlib.Path(sys.argv[1]).resolve()/'research/5a'
    project=pathlib.Path(__file__).resolve().parents[4]
    hashes={'sim.ts':'29168323d75f2a6b424015b470878322c1b33bc92c0c701423d0b56b79832f66',
            'probes.ts':'d5e58a80d0fe74f7267242d1564090bab52c018945243f9505081a414269a741'}
    with tempfile.TemporaryDirectory(prefix='life-5a-') as d:
        root=pathlib.Path(d)
        work=root/'research/5a'
        (work/'raw').mkdir(parents=True)
        for name,checksum in hashes.items():
            b=(study/name).read_bytes()
            if digest(b)!=checksum:
                raise ValueError('研究脚本和本报告版本不同 '+name)
            (work/name).write_bytes(b)
        shutil.copytree(project/'src',root/'src')
        for name in ('package.json','tsconfig.json','tsconfig.app.json','tsconfig.node.json'):
            shutil.copy(project/name,root/name)
        (root/'node_modules').symlink_to(project/'node_modules',target_is_directory=True)
        base={k:v for k,v in os.environ.items() if k not in ('CAPTURE','DEBUG','PROBE','BUILD_ONLY','DAYS','PRICES','CONTROL')}
        subprocess.run(['../../node_modules/.bin/esbuild','sim.ts','--bundle','--platform=node','--format=esm',
                        '--define:import.meta.env.DEV=false','--outfile=./sim.mjs'],cwd=work,check=True,env=base,stdout=sys.stderr)
        for plays,seeds in [('C','17,29,41,47,73,101'),('never,alchemy,body,novice','47,73,101')]:
            subprocess.run(['node','sim.mjs'],cwd=work,check=True,stdout=sys.stderr,env=dict(base,RUN='recheck',PLAY=plays,SEEDS=seeds))
        report(work,study)
if __name__=='__main__':
    main()
