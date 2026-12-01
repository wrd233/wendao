import { ASCENSION_RITE } from "../../data/ascension";
import { ascensionSpiritCost } from '../../engine/ascensionEngine';
import { useGameStore } from '../../store/useGameStore';
import type { SystemId } from '../../types/game';
import { InkDialog } from './InkDialog';
import { LightningRitual } from './LightningRitual';

export function AscensionModal({ onNavigate }: { onNavigate: (system: SystemId) => void }) {
  const trial = useGameStore((state) => state.ascensionTrial);
  const result = useGameStore((state) => state.ascensionResult);
  const unlockedTalents = useGameStore((state) => state.unlockedTalents);
  const spirit = useGameStore((state) => state.spirit);
  const guard = useGameStore((state) => state.defendAscension);
  const dismiss = useGameStore((state) => state.dismissAscensionResult);
  if (trial) return (
    <LightningRitual title={ASCENSION_RITE.name} eyebrow="飞升上界" trial={trial} maxHp={trial.maxHp}
      spirit={spirit} spiritCost={ascensionSpiritCost({ unlockedTalents })} onGuard={guard}
      hint="九雷三重。雷眼明亮时，可动用神识、法宝或已织法则。"
      ascension={{ phases: ASCENSION_RITE.phases, lawCharges: trial.lawCharges, onLawGuard: () => guard('law') }} />
  );
  if (!result) return null;

  return (
    <InkDialog title={result.success ? '太初真仙' : '仙门暂闭'} eyebrow={result.success ? `第 ${result.era} 纪元` : ASCENSION_RITE.name}
      sheetId="prestige:ascension:result" onClose={dismiss}>
      <div className={`tribulation-scene ascension-ritual ${result.success ? 'tribulation-cleared' : ''}`} aria-hidden="true">
        <div className="tribulation-halo" /><div className="tribulation-seal">{result.success ? '升' : '雷'}</div>
      </div>
      <div className="ink-dialog-body sheet-body">
        {result.success ? <>
          <p>上界开门，获得 {result.source} 枚仙源。{result.inheritance ? `${result.inheritance}已随纪元传承。` : ''}</p>
          <div className="sheet-actions">
            <button className="ink-primary" onClick={dismiss}>踏入上界</button>
            <button className="ink-action" onClick={() => { dismiss(); onNavigate('combat'); }}>直入混沌深渊</button>
          </div>
        </> : <>
          <p>仙劫散去，灵气折损。补足底蕴后可再叩仙门。</p>
          <button className="ink-primary justify-self-start" onClick={dismiss}>调息再战</button>
        </>}
      </div>
    </InkDialog>
  );
}
