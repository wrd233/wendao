import { useEffect, useState, type ComponentType } from 'react';
import { ASCENSION_RITE } from '../../data/ascension';
import { ascensionSpiritCost } from '../../engine/ascensionEngine';
import { TRIBULATION_GUARD_WINDOW } from '../../engine/tribulationEngine';
import { useWorldStore } from '../../store/worldStore';
import { Action, RiteStamp } from '../system';
import { LightningRitual } from './LightningRitual';

// The normal path arrives here with PrestigePanel already loaded. A reload
// during a live trial must still accept guards before the scenery can load.
let ready: ComponentType | undefined;
export async function prepareSky() {
  try { ready = (await import('../panels/PrestigePanel')).SkyRite; }
  catch { /* Keep the local, playable surface even on a failed request. */ }
}

export function AscensionModal() {
  const [Rite, setRite] = useState(() => ready);
  // Never move a guard target under a player's finger during an open beat.
  const hold = useWorldStore(({ ascensionTrial: t }) =>
    !!t && !t.guard && t.strikeTimeLeft <= TRIBULATION_GUARD_WINDOW);
  useEffect(() => {
    if (Rite || hold) return;
    let mounted = true;
    void prepareSky().then(() => { if (mounted && ready) setRite(() => ready); });
    return () => { mounted = false; };
  }, [Rite, hold]);
  return Rite ? <Rite /> : <ImmediateRite />;
}

function ImmediateRite() {
  const s = useWorldStore();
  const t = s.ascensionTrial;
  const guard = s.defendAscension;
  if (t) return (
    <LightningRitual title={ASCENSION_RITE.name} eyebrow="飞升上界" trial={t} maxHp={t.maxHp}
      spirit={s.spirit} spiritCost={ascensionSpiritCost(s)} onGuard={guard} hint="雷眼亮时，择一道护法。"
      ascension={{ phases: ASCENSION_RITE.phases, lawCharges: t.lawCharges, onLawGuard: () => guard('law') }} />
  );
  const result = s.ascensionResult;
  return result && (
    <RiteStamp
      modal
      outcome={result.success ? 'breakthrough' : 'loss'}
      sealText={result.success ? '飞升' : '未成'}
      title={result.success ? '太初真仙' : '仙门暂闭'}
      evidence={result.success ? `仙源 +${result.source}` : '灵气折损。调息后再来。'}
      onClose={s.dismissAscensionResult}
      next={<Action tone="rite" size="compact" verb="收卷" onIntent={s.dismissAscensionResult} />}
    />
  );
}
