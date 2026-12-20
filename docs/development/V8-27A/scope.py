import subprocess as sp
base='4bf127b3cf09f86664a554ac1fdfc987b624c88b'
allowed=[
  "src/engine/firstJourney/**",
  "src/engine/battleRewards/**",
  "src/engine/journeyGuidance/**",
  "src/engine/returnLedger/**",
  "src/data/firstJourney/**",
  "src/store/firstJourney/**",
  "src/engine/nextAction.ts",
  "src/engine/nextAction.test.ts",
  "src/engine/onboardingProgress.ts",
  "src/engine/onboardingProgress.test.ts",
  "src/engine/attentionEngine.ts",
  "src/engine/attentionEngine.test.ts",
  "src/engine/questEngine.ts",
  "src/engine/questEngine.test.ts",
  "src/engine/questProgressFacts.ts",
  "src/engine/chapterRewards.ts",
  "src/engine/chapterRewards.test.ts",
  "src/engine/progressionUnlocks.ts",
  "src/engine/cultivationDisclosure.ts",
  "src/engine/cultivationDisclosure.test.ts",
  "src/engine/craftDisclosure.ts",
  "src/engine/craftDisclosure.test.ts",
  "src/engine/offlineEngine.ts",
  "src/engine/offlineEngine.test.ts",
  "src/engine/offlineReturnEngine.ts",
  "src/engine/offlineReturnEngine.test.ts",
  "src/engine/towerAutoEngine.ts",
  "src/engine/towerProgress.ts",
  "src/engine/towerProgress.test.ts",
  "src/engine/towerSuppression.ts",
  "src/engine/arenaRules.ts",
  "src/engine/arenaEngine.ts",
  "src/engine/curatedPickEngine.ts",
  "src/engine/treasurePreview.ts",
  "src/engine/treasurePreview.test.ts",
  "src/engine/lootReceipt.ts",
  "src/engine/lootReceipt.test.ts",
  "src/engine/cloneEngine.ts",
  "src/engine/cloneEngine.test.ts",
  "src/engine/daoLadderEngine.ts",
  "src/engine/pocketCosmosEngine.ts",
  "src/engine/pocketCosmosEngine.test.ts",
  "src/engine/bazaarEngine.ts",
  "src/engine/balanceAudit.test.ts",
  "src/engine/v13Experience.test.ts",
  "src/engine/v52Progression.test.ts",
  "src/engine/v64StoryWorld.test.ts",
  "src/engine/market.test.ts",
  "src/store/worldStore.ts",
  "src/store/worldStore.test.ts",
  "src/store/gameFlow.test.ts",
  "src/store/questActions.test.ts",
  "src/data/mainQuest.ts",
  "src/data/sideQuests.ts",
  "src/data/arena.ts",
  "src/data/towerMilestones.ts",
  "src/data/systems.ts",
  "src/data/realms.ts",
  "docs/development/V8-27A/**",
  "src/store/saveSession.ts",
  "src/store/saveSession.test.ts",
  "src/engine/towerClues.ts",
  "src/engine/towerClues.test.ts",
  "src/engine/towerPassage.ts",
  "src/engine/journey26/**",
  "src/data/journey26/**",
  "src/store/towerActions.ts",
  "src/store/towerActions.test.ts",
  "src/engine/hunt27/**",
  "src/data/hunt27/**",
  "src/store/hunt27/**"
]
def git(*args):return sp.check_output(['git',*args])
assert git('branch','--show-current').decode().strip()=='codex/v8-27a-hunt'
git('merge-base','--is-ancestor',base,'HEAD')
bad=set()
def inspect(data):
 for raw in data.split(b'\0'):
  if raw:
   path=raw.decode()
   if not any(path.startswith(x[:-2]) if x.endswith('/**') else path==x for x in allowed):bad.add(path)
for c in git('rev-list',base+'..HEAD').decode().split():
 assert len(git('rev-list','--parents','-1',c).split())==2,c
 inspect(git('diff','--no-renames','--name-only','-z',c+'^',c))
 git('diff','--check',c+'^',c)
inspect(git('diff','--no-renames','--name-only','-z',base))
inspect(git('ls-files','--others','--exclude-standard','-z'))
assert not bad,sorted(bad)
assert not git('status','--porcelain'), 'unclean'
print('scope OK',git('rev-parse','HEAD').decode().strip())
