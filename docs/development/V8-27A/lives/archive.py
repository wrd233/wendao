"""Pack only conclusive generated evidence, not projects, node_modules, host paths or other workers' artifacts."""
import argparse,hashlib,json,zipfile,subprocess,sys,tempfile
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('evidence',type=Path);p.add_argument('zip',type=Path);a=p.parse_args();e=a.evidence.resolve();assert not a.zip.exists()
with tempfile.TemporaryDirectory(prefix='v827-report-') as work:
    report=Path(work)
    subprocess.run([sys.executable,str(Path(__file__).with_name('report.py')),str(e),'--check','--out',str(report)],check=True)
    files={}
    for folder in ['old','base','candidate','isolate']:
        for f in sorted((e/folder).rglob('*')):
            if not f.is_file() or f.suffix not in ['.gz','.json']:continue
            if f.name.startswith('probe-'):continue
            files[f.relative_to(e).as_posix()]=f
    for name in ['base-old.json','first-old.json','candidate-old.json','base-manifest.json','candidate-manifest.json','forge-manifest.json','paid.json.gz','shortcut.json','negative.json','replay.json']:
        assert (e/name).is_file(),'missing '+name;files[name]=e/name
    for name in ['late-gates.json','horizon-check.json']:
        assert (e/name).is_file(),'missing '+name;files[name]=e/name
    if (e/'clean-checkout.json').is_file():files['clean-checkout.json']=e/'clean-checkout.json'
    for name in ['LIVES.md','LIFE_RESULTS.md','LIFE_SUMMARY.json']:
        if (e/name).is_file():files['guide/'+name]=e/name
    for f in sorted((e/'calibration-controls').glob('*')):
        if f.is_file():files['calibration-controls/'+f.name]=f
    for f in report.iterdir():files['report/'+f.name]=f
    hashes=[]
    with zipfile.ZipFile(a.zip,'x',compression=zipfile.ZIP_DEFLATED,compresslevel=6) as z:
        for name,f in sorted(files.items()):
            data=f.read_bytes();sha=hashlib.sha256(data).hexdigest();hashes.append(sha+'  '+name)
            i=zipfile.ZipInfo(name,(2026,1,1,0,0,0));i.compress_type=zipfile.ZIP_DEFLATED;z.writestr(i,data)
        index=zipfile.ZipInfo('SHA256SUMS.txt',(2026,1,1,0,0,0));index.compress_type=zipfile.ZIP_DEFLATED;z.writestr(index,'\n'.join(hashes)+'\n')
    with zipfile.ZipFile(a.zip) as z:
        assert z.testzip() is None
        for line in z.read('SHA256SUMS.txt').decode().splitlines():
            h,n=line.split('  ',1);assert hashlib.sha256(z.read(n)).hexdigest()==h,n
    print(json.dumps({'file':a.zip.name,'bytes':a.zip.stat().st_size,'membersVerified':len(hashes),'sha256':hashlib.sha256(a.zip.read_bytes()).hexdigest()}))
