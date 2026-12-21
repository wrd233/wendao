#!/usr/bin/env python3
"""Reconstruct the exact first-polish source into a NEW directory. Never switches a user's checkout."""
import argparse
import hashlib
import io
from pathlib import Path, PurePosixPath
import subprocess
import tarfile

BASE = "7b56af1abd1c46eb0532b5cd1229b96af355169a"
SHA = "d25e78783a20d0e0b18a26d6cb61c79525f6f6c0adcde1032a1b6a66c4390fab"
SUBS = ("src/engine/natalCraft/", "src/store/natalCraft/")
OTHER = {"src/engine/gachaEngine.ts", "src/engine/gearSetEngine.ts"}
P = argparse.ArgumentParser(description=__doc__)
P.add_argument("--verify-overlay", action="store_true")
P.add_argument("--from-repo", type=Path)
P.add_argument("--into-new", type=Path)
args = P.parse_args()


def safe(member):
    p = PurePosixPath(member.name)
    if not p.parts or p.is_absolute() or any(c in ("..", ".git") for c in p.parts):
        raise ValueError(f"unsafe member {member.name}")
    if not (member.isfile() or member.isdir()):
        raise ValueError(f"not a regular file or directory: {member.name}")
    return p


raw = (Path(__file__).resolve().parent / "fixtures" / "r1-source.tar.gz").read_bytes()
if hashlib.sha256(raw).hexdigest() != SHA:
    raise ValueError("R1 overlay digest mismatch")
with tarfile.open(fileobj=io.BytesIO(raw)) as t:
    records = {}
    for m in t:
        p = str(safe(m))
        assert m.isfile() and (p.startswith(SUBS) or p in OTHER) and p not in records
        records[p] = t.extractfile(m).read()
    assert len(records) == 18, "incomplete R1 source"
if args.verify_overlay:
    assert args.from_repo is None and args.into_new is None
    print(f"R1: {len(records)} changed files; SHA-256 {SHA}")
else:
    if args.from_repo is None or args.into_new is None:
        P.error("supply --verify-overlay or --from-repo ABS --into-new ABS")
    src, dest = args.from_repo.resolve(strict=True), args.into_new
    if not dest.is_absolute() or dest.exists() or dest.parent.resolve(strict=True) != dest.parent:
        P.error("--into-new must be a nonexistent absolute path in a real existing directory")
    if dest == src or src in dest.parents:
        P.error("do not export test data into the source checkout")
    subprocess.run(["git","-C",str(src),"cat-file","-e",BASE+"^{commit}"],check=True)
    dest.mkdir()
    # Stream confirmed objects; no branch checkout, local changes, node_modules or actual saves are copied.
    with subprocess.Popen(["git","-C",str(src),"archive","--format=tar",BASE],stdout=subprocess.PIPE) as p:
        with tarfile.open(fileobj=p.stdout, mode="r|") as t:
            for m in t:
                f=dest / safe(m)
                if m.isdir():
                    f.mkdir(parents=True, exist_ok=True)
                else:
                    f.parent.mkdir(parents=True,exist_ok=True)
                    with f.open("xb") as w:
                        reader=t.extractfile(m)
                        while True:
                            chunk=reader.read(131072)
                            if not chunk: break
                            w.write(chunk)
                    if m.mode & 0o111: f.chmod(0o755)
        if p.wait():raise RuntimeError("baseline export failed; do not use its output directory")
    for name,data in records.items():
        f=dest / name
        f.parent.mkdir(parents=True,exist_ok=True)
        f.write_bytes(data)
        assert f.read_bytes()==data
    print(f"Restored detached source export {dest}; {BASE} baseline + {len(records)} R1 files")
