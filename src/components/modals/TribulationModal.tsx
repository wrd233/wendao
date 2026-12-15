import { REALMS } from '../../data/realms';
import { spiritGuardCost } from '../../engine/tribulationEngine';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import { LightningRitual } from './LightningRitual';
import { InkDialog } from './InkDialog';

export function TribulationModal() {
  const talents = useGameStore((state) => state.unlockedTalents);
  const trial = useGameStore((state) => state.tribulation);
  const result = useGameStore((state) => state.tribulationResult);
  const spirit = useGameStore((state) => state.spirit);
  const coreGrade = useGameStore((state) => state.goldenCoreGrade);
  const guardTribulation = useGameStore((state) => state.guardTribulation);
  const dismiss = useGameStore((state) => state.dismissTribulationResult);
  if (!trial && !result) return null;
  const realm = REALMS[(trial ?? result)!.targetRealmIndex];

  if (result) {
    return (
      <InkDialog eyebrow="九霄渡劫" title={result.success ? `破云 · ${realm.name}` : '雷劫未渡'} onClose={dismiss}>
        <div className={result.success ? 'tribulation-scene tribulation-cleared' : 'tribulation-scene'} aria-hidden="true">
          <div className="tribulation-halo" />
          <div className="tribulation-seal">{result.success ? '成' : '劫'}</div>
        </div>
        <div className="ink-dialog-body space-y-3">
          {result.success ? (
            <>
              <p className="text-sm text-[#eae3d2]">{realm.tribulation?.unlockHint}</p>
              <p className="text-sm text-[#e5b95c] num-tabular">
                {realm.id === 'golden_core_1' && `凝成${coreGrade}品金丹 · `}
                渡劫底蕴 +{result.foundationGain}
              </p>
            </>
          ) : (
            <p className="text-sm text-[#eae3d2]">护体气血耗尽，损失一成破境所需灵气。回满神识后，可在落雷前祭宝或护持。</p>
          )}
          <button className="ink-primary" onClick={dismiss}>{result.success ? '收功出关' : '调息回元'}</button>
        </div>
      </InkDialog>
    );
  }

  if (!trial) return null;
  return <LightningRitual eyebrow="九霄渡劫" title={`引雷 · ${realm.name}`} trial={trial} spirit={spirit} maxHp={100}
    spiritCost={spiritGuardCost(trial.targetRealmIndex, { unlockedTalents: talents })} onGuard={guardTribulation}
    hint="朱砂亮起时可护持。化去天雷可积攒渡劫底蕴。" />;
}
