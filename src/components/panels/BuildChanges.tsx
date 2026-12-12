import { TermText } from '../glossary/TermText';
import { changedEffects, gearEffects, relativeChange } from '../../engine/gearComparison';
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

export function BuildChanges({ state, patch, brief }: { brief?: boolean; state: GameState; patch: Partial<GameState> }) {
  const before = computeDerivedStats(state);
  const proposed = { ...state, ...patch };
  const after = computeDerivedStats(proposed);
  const effects = patch.equippedBySlot && changedEffects(gearEffects(state,before), gearEffects(proposed,after));
  const form = before.combatForm.id;
  const next = after.combatForm.id;
  if (brief) {
    const changes = readings.filter(([key]) => before[key] !== after[key]);
    const losses = changes.filter(([key]) => after[key] < before[key]);
    const gains = changes.filter(([key]) => after[key] > before[key]);
    const names = (entries: [string,string][]) => entries.map(([,text]) => text.split('　')[0]).join('、');
    return <div className="swap-brief num-tabular">
      {effects?.lost.length ? <div className="loss">失去 {names(effects.lost)}</div> : null}
      {form !== next && <div>{COMBAT_FORMS[form].name} → {COMBAT_FORMS[next].name}</div>}
      {effects?.gained.length ? <div>获得 {names(effects.gained)}</div> : null}
      <div>{[...gains.slice(0,2), ...losses].map(([key,label]) =>
        <span key={key}>{label} {relativeChange(before[key],after[key])}</span>)}</div>
    </div>;
  }
  return <div className="build-diff num-tabular">
    {effects?.lost.map(([id, text]) => <span key={id} className="loss">失去 · <TermText text={text}/></span>)}
    {effects?.gained.map(([id, text]) => <span key={id} className="gain">获得 · <TermText text={text}/></span>)}
    <strong><TermText text="兵形"/> · {COMBAT_FORMS[form].name}{form !== next && <> → {COMBAT_FORMS[next].name}</>}</strong>
    {[...readings].sort(([a],[b]) => Number(after[b] < before[b]) - Number(after[a] < before[a])).map(([key, name]) => {
      const show = (v: number) => key === 'critChance' ? (100 * v).toFixed(1) + '%' :
        v.toLocaleString('zh-CN', { maximumFractionDigits: 2 });
      const a = show(before[key]), b = show(after[key]);
      return before[key] !== after[key] && <span key={key}><TermText text={name}/> {a} → <b className={after[key] > before[key] ? 'gain' : 'loss'}>{b}{a === b && ' ' + relativeChange(before[key],after[key])}</b></span>;
    })}
  </div>;
}
