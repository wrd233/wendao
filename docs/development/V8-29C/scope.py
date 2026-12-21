import subprocess as sp
base="b199ac637d4c5f19385d112fa47acbbd77385e2e"
allowed=[
"src/App.tsx",
"src/components/**",
"src/styles/**",
"src/data/lore.ts",
"src/engine/sceneIntroProgress.ts",
"src/engine/sceneIntroProgress.test.ts",
"src/assets/v8-28c/**",
"docs/development/V8-29C/**",
"src/data/itemArt.ts",
"src/assets/v8-29c/**"
]
sp.check_call(['git','merge-base','--is-ancestor',base,'HEAD'])
def names(*args):
    return set(sp.check_output(['git',*args,'-z']).decode().split(chr(0)))-{''}
paths=names('diff','--name-only','--no-renames',base,'HEAD')|names('diff','--name-only','--no-renames',base)|names('diff','--cached','--name-only','--no-renames',base)|names('ls-files','--others','--exclude-standard')
bad=sorted(x for x in paths if not any(x.startswith(p[:-2]) if p.endswith('/**') else x==p for p in allowed))
if bad:raise SystemExit('OUT OF SCOPE '+str(bad))
print('PASS',len(paths))
