"""Apply the original independent 28B whitelist to every commit and local path."""
from pathlib import Path
import subprocess as sp,sys
base="7b56af1abd1c46eb0532b5cd1229b96af355169a"
branch="codex/v8-28b-heirloom"
root=Path(__file__).resolve().parents[3]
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
  "docs/development/V8-28B/**",
  "src/engine/treasures27/**",
  "src/data/treasures27/**"
]
def git(*args):return sp.check_output(["git",*args],cwd=root)
def paths(*args):return set(git(*args,"-z").decode().split(chr(0)))-{""}
assert git("branch","--show-current").decode().strip()==branch,"wrong branch"
git("merge-base","--is-ancestor",base,"HEAD")
changed=paths("diff","--name-only","--no-renames",base)|paths("diff","--cached","--name-only","--no-renames",base)|paths("ls-files","--others","--exclude-standard")
for line in git("rev-list","--parents",base+"..HEAD").decode().splitlines():
    ids=line.split()
    assert len(ids)==2,"merge in dedicated B lane"
    changed|=paths("diff","--name-only","--no-renames",ids[1],ids[0])
    git("diff","--check",ids[1],ids[0])
bad=sorted(x for x in changed if not any(x.startswith(p[:-2]) if p.endswith("/**") else x==p for p in allowed))
assert not bad,"OUT OF SCOPE "+str(bad)
git("diff","--check",base)
if "--clean" in sys.argv:assert not git("status","--porcelain"),"dirty tree"
if "--paths" in sys.argv:print(*sorted(changed),sep="\n")
print("PASS",len(changed))
