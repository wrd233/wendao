import { changedEffects, gearEffects } from '../../engine/gearComparison';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { COMBAT_FORMS } from '../../engine/combat/combatForm';
import type { GameState } from '../../types/game';

const readings = [
  ['swordDamage', '剑伤'], ['swordCount', '飞剑'], ['swordAttackSpeed', '攻速'],
  ['critChance', '暴击'], ['critMultiplier', '暴伤'], ['qiPerSec', '聚气/秒'],
  ['spiritPerSec', '凝神/秒'], ['caveLaserDps', '阵伤/秒'], ['furnaceSpeed', '炉速'],
  ['ultimateDamageMultiplier', '神通倍率'], ['dropRateMultiplier', '掉落倍率'],
  ['thunderDamageMultiplier', '雷伤倍率'], ['poisonDamageMultiplier', '毒伤倍率'],
] as const;

export function BuildChanges({ state, patch }: { state: GameState; patch: Partial<GameState> }) {
  const before = computeDerivedStats(state);
  const proposed = { ...state, ...patch };
  const after = computeDerivedStats(proposed);
  const effects = patch.equippedBySlot && changedEffects(gearEffects(state,before), gearEffects(proposed,after));
  const form = before.combatForm.id;
  const next = after.combatForm.id;
  return <div className="build-diff num-tabular">
    {effects?.lost.map(([id, text]) => <span key={id} className="loss">失去 · {text}</span>)}
    {effects?.gained.map(([id, text]) => <span key={id} className="gain">获得 · {text}</span>)}
    <strong>兵形 · {COMBAT_FORMS[form].name}{form !== next && <> → {COMBAT_FORMS[next].name}</>}</strong>
    {[...readings].sort(([a],[b]) => Number(after[b] < before[b]) - Number(after[a] < before[a])).map(([key, name]) => {
      const show = (v: number) => key === 'critChance' ? (100 * v).toFixed(1) + '%' :
        v.toLocaleString('zh-CN', { maximumFractionDigits: 2 });
      const a = show(before[key]), b = show(after[key]);
      return a !== b && <span key={key}>{name} {a} → <b className={after[key] > before[key] ? 'gain' : 'loss'}>{b}</b></span>;
    })}
  </div>;
}
