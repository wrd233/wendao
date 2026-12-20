"""Package only synthetic evidence; no build output, browser profile, or dependency directories."""
import argparse, hashlib, json, re
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
cli = argparse.ArgumentParser()
cli.add_argument("baseline", type=Path)
cli.add_argument("candidate", type=Path)
cli.add_argument("paired", type=Path)
cli.add_argument("output", type=Path)
a = cli.parse_args()
entries = []
for label, root in [("baseline", a.baseline), ("candidate", a.candidate)]:
    for n in ["manifest.json", "report.json"]:
        entries.append((root / n, label + "/" + n))
    for f in (root / "input").glob("*.mjs"):
        entries.append((f, label + "/input/" + f.name))
    cases = json.loads((root / "manifest.json").read_text())["queue"]
    for case in cases:
        name = "-".join(case[k] if isinstance(case[k],str) else str(case[k]) for k in ("scenario","role","seed"))
        assert re.fullmatch(r"[a-z]+-[a-z]+-\d+",name)
        for f in (root / name).glob("*.json"):
            entries.append((f,label + "/" + name + "/" + f.name))
for f in a.paired.iterdir():
    if f.suffix in [".csv",".json"]:
        entries.append((f,"paired/" + f.name))
for name in ['guided-intervention.json','law-stall-seed17.v21.json','law-before.json','law-after.json','law-holdouts.json']:
    entries.append((Path(__file__).resolve().with_name(name), 'same-state-guidance/'+name))
assert len({arc for _,arc in entries}) == len(entries)
with ZipFile(a.output,"x",compression=ZIP_DEFLATED,compresslevel=6) as z:
    hashes = []
    def put(name, data):
        f = ZipInfo(name, (1980,1,1,0,0,0))
        f.compress_type = ZIP_DEFLATED
        f.create_system = 3
        f.external_attr = 0o100644 << 16
        z.writestr(f, data, compress_type=ZIP_DEFLATED, compresslevel=6)
    for f, arc in sorted(entries,key=lambda p:p[1]):
        data = f.read_bytes()
        hashes.append(hashlib.sha256(data).hexdigest()+"  "+arc)
        put(arc,data)
    put("SHA256SUMS.txt","\n".join(hashes)+"\n")
with ZipFile(a.output) as z:
    assert z.testzip() is None
print(json.dumps({"entries":len(entries),"bytes":a.output.stat().st_size,"sha256":hashlib.sha256(a.output.read_bytes()).hexdigest()}))
