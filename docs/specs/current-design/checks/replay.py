"""从本目录内的冻结输入重放独立候选。按阶段串行，结果写回 model/results。"""
from pathlib import Path
import subprocess,hashlib,sys,json
root=Path(__file__).resolve().parents[1]
def digest():
    return {p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted((root/'model/results').iterdir()) if p.is_file()}
before=digest()
steps='params order thunder proof mastery measure cohort pathway study stars fight crowd vows gear relic loadout kits tower market legacy content audit'.split()
with (root/'checks/replay.txt').open('w') as stream:
    for name in steps:
        print(name,flush=True)
        print('---',name,file=stream,flush=True)
        subprocess.run([sys.executable,'-B','model/'+name+'.py'],stdout=stream,stderr=subprocess.STDOUT,check=True,cwd=root)
after=digest()
diff=[n for n in sorted(set(before)|set(after)) if before.get(n)!=after.get(n)]
print('差异',diff)
(root/'checks/replay.json').write_text(json.dumps(dict(Python=sys.version,steps=steps,changed=diff,hashes=after),indent=2,ensure_ascii=False)+'\n')
