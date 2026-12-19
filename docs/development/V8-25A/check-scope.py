import os,subprocess as sp
base='2aa5b7a2642f356beebad39e4a5ac1768a948130'
data={'branch': 'codex/v8-25a-journey', 'line': 'V8-25A', 'tree': '84ba2e6c6645c14bf892b8e5c2cb36ebc4824e6a'}
rules={'V8-25A':"""src/engine/firstJourney/**
src/engine/battleRewards/**
src/engine/journeyGuidance/**
src/engine/returnLedger/**
src/data/firstJourney/**
src/store/firstJourney/**
src/engine/nextAction.ts
src/engine/nextAction.test.ts
src/engine/onboardingProgress.ts
src/engine/onboardingProgress.test.ts
src/engine/attentionEngine.ts
src/engine/attentionEngine.test.ts
src/engine/questEngine.ts
src/engine/questEngine.test.ts
src/engine/questProgressFacts.ts
src/engine/chapterRewards.ts
src/engine/chapterRewards.test.ts
src/engine/progressionUnlocks.ts
src/engine/cultivationDisclosure.ts
src/engine/cultivationDisclosure.test.ts
src/engine/craftDisclosure.ts
src/engine/craftDisclosure.test.ts
src/engine/offlineEngine.ts
src/engine/offlineEngine.test.ts
src/engine/offlineReturnEngine.ts
src/engine/offlineReturnEngine.test.ts
src/engine/towerAutoEngine.ts
src/engine/towerProgress.ts
src/engine/towerProgress.test.ts
src/engine/towerSuppression.ts
src/engine/arenaRules.ts
src/engine/arenaEngine.ts
src/engine/curatedPickEngine.ts
src/engine/treasurePreview.ts
src/engine/treasurePreview.test.ts
src/engine/lootReceipt.ts
src/engine/lootReceipt.test.ts
src/engine/cloneEngine.ts
src/engine/cloneEngine.test.ts
src/engine/daoLadderEngine.ts
src/engine/pocketCosmosEngine.ts
src/engine/pocketCosmosEngine.test.ts
src/engine/bazaarEngine.ts
src/engine/balanceAudit.test.ts
src/engine/v13Experience.test.ts
src/engine/v52Progression.test.ts
src/engine/v64StoryWorld.test.ts
src/engine/market.test.ts
src/store/worldStore.ts
src/store/worldStore.test.ts
src/store/gameFlow.test.ts
src/store/questActions.test.ts
src/data/mainQuest.ts
src/data/sideQuests.ts
src/data/arena.ts
src/data/towerMilestones.ts
src/data/systems.ts
src/data/realms.ts
docs/development/V8-25A/**
src/store/saveSession.ts
src/store/saveSession.test.ts""".splitlines()}
def git(*a):return sp.check_output(['git',*a])
def paths(*a):return {os.fsdecode(p) for p in git(*a).split(b'\0') if p}
def covers(r,p):return p.startswith(r[:-2]) if r.endswith('/**') else r==p
def check(ok,msg):
 if not ok:raise SystemExit(msg)
check(git('branch','--show-current').decode().strip()==data['branch'],'wrong branch')
check(git('rev-parse',base+'^{tree}').decode().strip()==data['tree'],'wrong base')
git('merge-base','--is-ancestor',base,'HEAD')
def diff(*args):return paths('diff','--no-renames','--name-only','-z',*args)
changed=diff(base,'HEAD')|diff('--cached')|diff()|paths('ls-files','-z','--others','--exclude-standard')
for sha in git('rev-list',base+'..HEAD').decode().split():
 changed |= paths('diff-tree','-m','-r','--no-renames','--no-commit-id','--name-only','-z',sha)
bad=[p for p in changed if not any(covers(r,p) for r in rules[data['line']])]
check(not bad,'out of scope '+repr(sorted(bad)))
print('Checked paths',len(changed))
