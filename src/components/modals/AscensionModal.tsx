import { ASCENSION_RITE } from '../../data/ascension';
import { ascensionSpiritCost } from '../../engine/ascensionEngine';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import { formatNumber } from '../../utils/format';
import { InkSheet } from './InkSheet';
import { InkDialog } from './InkDialog';
import { LightningRitual } from './LightningRitual';

export function AscensionModal() {
  const trial = useGameStore((state) => state.ascensionTrial);
  const celebration = useGameStore((state) => state.realmCelebration);
  const swordAuthority = useGameStore((state) => state.daoTiers.gear_soul === 7);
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

  if (result.success) return (
    <InkSheet id="prestige:ascension:result" title="破云成境" eyebrow={`第 ${result.era} 纪元`} onClose={dismiss}>
      <div className="realm-celebration">
        <h3>太初真仙</h3>
        <p>九雷俱寂，万里天开</p>
        {swordAuthority && <p className="ink-tag ink-tag-gold">真仙权柄 · 万兵归宗</p>}
        {celebration && <p className="num-tabular">战力 {formatNumber(celebration.before)} → {formatNumber(celebration.after)}</p>}
        <p>仙源 +{result.source}{result.inheritance ? ` · ${result.inheritance}随身` : ''}</p>
        <button className="ink-primary" onClick={dismiss}>收卷</button>
      </div>
    </InkSheet>
  );

  return (
    <InkDialog title="仙门暂闭" eyebrow={ASCENSION_RITE.name} sheetId="prestige:ascension:result" onClose={dismiss}>
      <div className="tribulation-scene ascension-ritual" aria-hidden="true">
        <div className="tribulation-halo" /><div className="tribulation-seal">雷</div>
      </div>
      <div className="ink-dialog-body sheet-body">
        <p>仙劫散去，灵气折损。补足底蕴后可再叩仙门。</p>
        <button className="ink-primary justify-self-start" onClick={dismiss}>调息再战</button>
      </div>
    </InkDialog>
  );
}
