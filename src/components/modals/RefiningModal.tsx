import { INSCRIPTION_MAP, REFINING_TIER_MAP } from '../../data/refining';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { refiningCosts } from '../../engine/refiningEngine';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import { InkDialog } from './InkDialog';
import { LightningRitual } from './LightningRitual';

export function RefiningModal() {
  const trial = useGameStore((state) => state.refiningTrial);
  const result = useGameStore((state) => state.refiningResult);
  const spirit = useGameStore((state) => state.spirit);
  const activeDestinyId = useGameStore((state) => state.activeDestinyId);
  const activeSchoolId = useGameStore((state) => state.activeSchoolId);
  const unlockedTalents = useGameStore((state) => state.unlockedTalents);
  const guard = useGameStore((state) => state.defendRefinement);
  const dismiss = useGameStore((state) => state.dismissRefinementResult);

  if (trial) {
    const tier = REFINING_TIER_MAP[trial.tierId];
    return <LightningRitual eyebrow={trial.daoExam ? "剑道 · 限定承雷" : `引雷台 · ${tier.name}`} title={`淬炼 · ${RELIC_MAP[trial.relicId].name}`}
      trial={trial} maxHp={trial.maxHp} spirit={spirit} guardWindow={trial.daoExam?.guardWindow} spiritCost={trial.daoExam?.guardCost ?? refiningCosts({ activeDestinyId, activeSchoolId, unlockedTalents }, tier).guardCost} onGuard={guard}
      hint={trial.daoExam ? "亲手布下护法并挺过九雷，领取承雷凭证。" : "朱砂亮起时布下护法。九道均亲手护持成铭可证九雷圆满。"} />;
  }
  if (!result) return null;
  const affix = result.inscription ? INSCRIPTION_MAP[result.inscription.id] : null;

  return (
    <InkDialog eyebrow="引雷台" title={result.daoProof ? "承雷凭证已得" : affix ? '天劫成铭' : '雷火暂歇'} onClose={dismiss}>
      <div className={affix ? 'tribulation-scene tribulation-cleared' : 'tribulation-scene'} aria-hidden="true">
        <div className="tribulation-halo" />
        <div className="tribulation-seal">{affix ? '铭' : '歇'}</div>
      </div>
      <div className="ink-dialog-body space-y-3">
        {result.daoProof ? <p>承雷凭证已刻入剑道阶碑。</p> : affix ? <>
          <p className="text-sm text-[#f1d49b]">{RELIC_MAP[result.relicId].name} · {affix.name}</p>
          <p className="text-sm text-[#c1b69d]">{affix.description}</p>
        </> : <p className="text-sm text-[#c1b69d]">法宝已收回，原有词条照常生效。</p>}
        <button className="ink-primary" onClick={dismiss}>收回法宝</button>
      </div>
    </InkDialog>
  );
}
