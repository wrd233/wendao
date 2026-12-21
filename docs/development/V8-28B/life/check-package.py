"""Offline ZIP validation before restoring. It never extracts or executes archive contents."""
import argparse,gzip,hashlib,json,pathlib,re,stat,zipfile
ap=argparse.ArgumentParser();ap.add_argument("file",type=pathlib.Path);ap.add_argument("--sha256");ap.add_argument("--require-full",action="store_true");a=ap.parse_args()
H=lambda b:hashlib.sha256(b).hexdigest()
outer=H(a.file.read_bytes());assert not a.sha256 or outer==a.sha256,"outer SHA-256 mismatch"
with zipfile.ZipFile(a.file) as z:
 names=z.namelist();assert len(names)==len(set(names)) and "RECOVERY.json" in names,"missing or duplicate members"
 for item in z.infolist():
  path=pathlib.PurePosixPath(item.filename)
  assert not path.is_absolute() and not {"..","."}.intersection(path.parts) and str(path)==item.filename and not stat.S_ISLNK(item.external_attr>>16),"unsafe member"
 m=json.loads(z.read("RECOVERY.json"));nameset=set(names)-{"RECOVERY.json"};assert nameset==set(m["sha256"]),"manifest scope differs"
 for n,want in m["sha256"].items(): assert H(z.read(n))==want,n
 counts={k:0 for k in m["counts"]};files=0;routes={v:set() for v in counts}
 for n in sorted(nameset):
  match=re.fullmatch(r"raw/(base|candidate)/(\d+)-(old|swap|hunt|balance)/events\.json\.gz",n)
  if not match:continue
  v,s,p=match.groups();e=json.loads(gzip.decompress(z.read(n)));assert (e["version"],str(e["seed"]),e["policy"])==(v,s,p)
  assert e["snapshots"][-1]["label"]=="terminal" and len(e["snapshots"])==(5 if e["days"]==30 else 7);assert (s,p) not in routes[v];routes[v].add((s,p))
  for snap in e["snapshots"]:
   assert snap["file"]==snap["label"]+".v21.json.gz";loc=n.replace("events.json.gz",snap["file"])
   body=gzip.decompress(z.read(loc));assert len(body)==snap["bytes"] and H(body)==snap["sha"]
   assert json.loads(body)["schemaVersion"]==21;files+=1
  counts[v]+=1
 assert counts==m["counts"],(counts,m["counts"])
 if a.require_full:
  assert m["classification"]=="complete-only-after-separate-clean-check" and all(n==176 for n in counts.values())
  summary=json.loads(z.read("raw/life-summary.json"));neg=json.loads(z.read("raw/negative.json"))
  assert len(neg["accepted"])==9 and len(neg["accepted"])==len({c["name"] for c in neg["accepted"]})
  for v in counts:
   assert summary["baselineAndCandidate"][v]["routes"]==176
   assert summary["independentBuilds"][v]["closure"]==summary["baselineAndCandidate"][v]["sourceClosure"]==m["productionClosure"][v]
  assert len(summary["supports"]["base"]["pressure"])==12 and len(summary["supports"]["candidate"]["pressure"])==12
 print(json.dumps({"sha256":outer,"classification":m["classification"],"routes":counts,"snapshots":files,"verifiedFiles":len(nameset)},ensure_ascii=False))
