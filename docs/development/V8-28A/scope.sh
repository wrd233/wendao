#!/usr/bin/env bash
# Exact release boundary from V8-28A-journey.md.
set -eu
test "$(git branch --show-current)" = "codex/v8-28a-journey"
python3 - <<'PYTHON'
import subprocess as sp
base="7b56af1abd1c46eb0532b5cd1229b96af355169a"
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
  "docs/development/V8-28A/**",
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
sp.check_call(['git','merge-base','--is-ancestor',base,'HEAD'])
def names(*args):
 return set(sp.check_output(['git',*args,'-z']).decode().split(chr(0)))-{''}
paths=names('diff','--name-only','--no-renames',base,'HEAD')|names('diff','--name-only','--no-renames',base)|names('diff','--cached','--name-only','--no-renames',base)|names('ls-files','--others','--exclude-standard')
bad=sorted(x for x in paths if not any(x.startswith(p[:-2]) if p.endswith('/**') else x==p for p in allowed))
if bad:raise SystemExit('OUT OF SCOPE '+str(bad))
print('PASS',len(paths))
PYTHON
git diff --check "7b56af1abd1c46eb0532b5cd1229b96af355169a"
