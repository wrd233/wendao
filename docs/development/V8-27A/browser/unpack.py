"""Verify every downloaded ZIP and raw record; optionally extract atomically into a new folder."""
import argparse
import hashlib
from pathlib import Path, PurePosixPath
import re
import shutil
import stat
import tempfile
import zipfile

parser = argparse.ArgumentParser()
parser.add_argument('downloads', type=Path, help='directory containing the ZIPs and their SHA256 list')
parser.add_argument('destination', type=Path, nargs='?', help='new directory; omit to verify without extracting')
args = parser.parse_args()
parts = {}
raw = {}
section = parts
for line in (args.downloads / 'V8-27A-browser-bridge-SHA256.txt').read_text().splitlines():
    if line == 'Extract all ZIPs to one fresh folder. Raw files:':
        section = raw
        continue
    if line in ('', 'ZIP files (verify before extracting):'):
        continue
    match = re.fullmatch(r'([a-f0-9]{64})  (.+)', line)
    if not match:
        raise ValueError('invalid checksum manifest line')
    digest, name = match.groups()
    if name in section:
        raise ValueError('duplicate checksum: ' + name)
    if section is parts:
        if not re.fullmatch(r'V8-27A-browser-bridge-[0-9]+\.zip', name):
            raise ValueError('unexpected archive name: ' + name)
    else:
        posix = PurePosixPath(name)
        if (len(posix.parts) < 2 or posix.parts[0] not in {'browser', 'bridge', 'failed-attempts'}
                or '..' in posix.parts or name != str(posix) or '\\' in name):
            raise ValueError('unexpected raw path: ' + name)
    section[name] = digest
if not raw or not parts:
    raise ValueError('empty checksum manifest')
for name, expected in parts.items():
    with (args.downloads / name).open('rb') as source:
        if hashlib.file_digest(source, 'sha256').hexdigest() != expected:
            raise ValueError('archive checksum: ' + name)
if args.destination and args.destination.exists():
    raise FileExistsError(args.destination)
staging = Path(tempfile.mkdtemp(dir=args.destination.parent)) if args.destination else None
seen = set()
try:
    for name in parts:
        with zipfile.ZipFile(args.downloads / name) as archive:
            for item in archive.infolist():
                member = item.filename
                if member in seen or member not in raw or item.is_dir() or stat.S_ISLNK(item.external_attr >> 16):
                    raise ValueError('duplicate or unexpected ZIP member: ' + member)
                seen.add(member)
                digest = hashlib.sha256()
                output = None
                try:
                    if staging:
                        target = staging / member
                        target.parent.mkdir(parents=True, exist_ok=True)
                        output = target.open('xb')
                    with archive.open(item) as source:
                        for block in iter(lambda: source.read(256 * 1024), b''):
                            digest.update(block)
                            if output:
                                output.write(block)
                finally:
                    if output:
                        output.close()
                if digest.hexdigest() != raw[member]:
                    raise ValueError('raw checksum: ' + member)
    if seen != set(raw):
        raise ValueError('missing raw records: ' + ', '.join(sorted(set(raw) - seen)[:3]))
    if staging:
        staging.rename(args.destination)
        staging = None
finally:
    if staging:
        shutil.rmtree(staging)
print(f'Verified {len(parts)} ZIPs / {len(raw)} files.' + (' No files extracted.' if not args.destination else ''))
