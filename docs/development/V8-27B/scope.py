import subprocess as sp
base='4bf127b3cf09f86664a554ac1fdfc987b624c88b'
allowed=[
  "src/engine/natalCraft/**",
  "src/engine/equipmentJourney/**",
  "src/engine/itemProvenance/**",
  "src/engine/towerInk/**",
  "src/data/natalCraft/**",
  "src/store/natalCraft/**",
  "src/engine/equipmentCollection.ts",
  "src/engine/gachaEngine.ts",
  "src/engine/gearSetEngine.ts",
  "src/engine/gearComparison.ts",
  "src/engine/gearDepthEngine.ts",
  "src/engine/gearMechanisms.ts",
  "src/engine/loadoutPreview.ts",
  "src/engine/loadoutPreview.test.ts",
  "src/engine/itemAvailability.ts",
  "src/engine/itemAvailability.test.ts",
  "src/engine/itemCatalog.ts",
  "src/engine/itemCatalog.test.ts",
  "src/engine/modifierEngine.ts",
  "src/engine/modifierEngine.test.ts",
  "src/engine/progressionEngine.ts",
  "src/engine/refiningEngine.ts",
  "src/engine/refiningEngine.test.ts",
  "src/engine/phantomEngine.ts",
  "src/engine/trialEngine.ts",
  "src/engine/trialEngine.test.ts",
  "src/engine/tribulationEngine.ts",
  "src/engine/tribulationEngine.test.ts",
  "src/engine/prestigeEngine.ts",
  "src/engine/prestigeEngine.test.ts",
  "src/engine/ascensionEngine.ts",
  "src/engine/ascensionEngine.test.ts",
  "src/engine/sectLegacyEngine.ts",
  "src/engine/saveEngine.ts",
  "src/engine/saveEngine.test.ts",
  "src/engine/historicalSave.ts",
  "src/engine/historicalSave.test.ts",
  "src/engine/towerFusion.ts",
  "src/engine/towerFusion.test.ts",
  "src/engine/towerInkState.ts",
  "src/engine/combat/gearBattle.ts",
  "src/engine/combat/DuelEngine.ts",
  "src/engine/combat/combatForm.ts",
  "src/engine/chronicle/lives.ts",
  "src/engine/chronicle/lives.test.ts",
  "src/engine/chronicle/livesCarry.ts",
  "src/engine/chronicle/livesTypes.ts",
  "src/engine/chronicle/livesRead.ts",
  "src/engine/chronicle/livesScenes.ts",
  "src/engine/v54GearAlchemy.test.ts",
  "src/engine/v62GearSets.test.ts",
  "src/engine/v7Reincarnation.test.ts",
  "src/data/relicsAndTechniques.ts",
  "src/data/gearSets.ts",
  "src/data/gearDepth.ts",
  "src/data/refining.ts",
  "src/types/game.ts",
  "src/types/combat.ts",
  "src/types/longLife.ts",
  "src/types/modifiers.ts",
  "src/types/market.ts",
  "docs/development/V8-27B/**",
  "src/engine/treasures27/**",
  "src/data/treasures27/**"
]
def git(*args):return sp.check_output(['git',*args])
assert git('branch','--show-current').decode().strip()=='codex/v8-27b-treasures'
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
