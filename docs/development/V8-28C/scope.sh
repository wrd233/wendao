set -eu
test "$(git branch --show-current)" = "codex/v8-28c-relic-ui"
python3 - <<'PYTHON'
import subprocess as sp
base="7b56af1abd1c46eb0532b5cd1229b96af355169a"
allowed=[
  "src/App.tsx",
  "src/components/**",
  "src/styles/**",
  "src/data/lore.ts",
  "src/engine/sceneIntroProgress.ts",
  "src/engine/sceneIntroProgress.test.ts",
  "src/assets/v8-28c/**",
  "docs/development/V8-28C/**",
  "src/data/itemArt.ts"
]
sp.check_call(['git','merge-base','--is-ancestor',base,'HEAD'])
def names(*args):
 return set(sp.check_output(['git',*args,'-z']).decode().split(chr(0)))-{''}
paths=names('diff','--name-only','--no-renames',base,'HEAD')|names('diff','--name-only','--no-renames',base)|names('diff','--cached','--name-only','--no-renames',base)|names('ls-files','--others','--exclude-standard')
bad=sorted(x for x in paths if not any(x.startswith(p[:-2]) if p.endswith('/**') else x==p for p in allowed))
if bad:raise SystemExit('OUT OF SCOPE '+str(bad))
print('PASS',len(paths))
PYTHON
git diff --check "7b56af1abd1c46eb0532b5cd1229b96af355169a"
