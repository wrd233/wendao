import { TermText } from '../glossary/TermText';
import { RichRuleText } from '../glossary/RichRuleText';
import { changedEffects, gearEffects, relativeChange } from '../../engine/gearComparison';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { COMBAT_FORMS } from '../../engine/combat/combatForm';
import type { GameState } from '../../types/game';
import type { DerivedStats } from '../../types/modifiers';

const readings = [
  ['swordDamage', '剑伤'], ['swordCount', '飞剑'], ['swordAttackSpeed', '攻速'],
  ['critChance', '暴击率'], ['critMultiplier', '暴击伤害'], ['qiPerSec', '每秒聚气'],
  ['spiritPerSec', '每秒凝神'], ['caveLaserDps', '每秒阵伤'], ['furnaceSpeed', '炉速'],
  ['ultimateDamageMultiplier', '神通伤害'], ['dropRateMultiplier', '掉落'],
  ['thunderDamageMultiplier', '雷伤'], ['poisonDamageMultiplier', '毒伤'],
  ['spiritMax', '神识'], ['swordTrueFraction', '无视护甲'], ['herbGrowthSpeed', '灵草生长'],
  ['alchemyQualityBonus', '炼丹加成'], ['breakthroughSuccessBonus', '破境加成'],
  ['playerHealthMultiplier', '气血'], ['playerDamageReduction', '减伤'],
] as const;

type Reading = typeof readings[number][0];
const number = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 });
function show(key: Reading, value: number) {
  if (key === 'critChance' || key === 'swordTrueFraction' || key.endsWith('Bonus') || key === 'playerDamageReduction')
    return number.format(100 * value) + '%';
  const factor = key.endsWith('Multiplier') || key === 'furnaceSpeed' || key === 'herbGrowthSpeed';
  return (factor ? '×' : '') + number.format(value);
}

// Compare the actual outfits, never the stat text printed on the two weapons.
// A small decrease still gets its own red arrow even if both numbers round alike.
function changedReadings(before: DerivedStats, after: DerivedStats) {
  return readings.filter(([key]) => before[key] !== after[key]);
}

export function GearReadings({ current, preview }: { current: DerivedStats; preview?: DerivedStats }) {
  const changes = preview && changedReadings(current, preview);
  const shown = (changes ?? readings).slice(0, 3);
  if (!shown.length) return null;
  if (changes && preview) {
    // When the first three point the same way, always show the trade-off.
    const rises = ([key]: typeof readings[number]) => preview[key] > current[key];
    const first = rises(shown[0]);
    const opposite = changes.find(item => rises(item) !== first);
    if (opposite && !shown.includes(opposite)) shown[shown.length - 1] = opposite;
  }
  return <dl className="gf-readings num-tabular" aria-label={preview ? '试换后' : '当前属性'}>
    {shown.map(([key, name]) => {
      const value = (preview ?? current)[key];
      const up = value > current[key];
      return <div key={key}>
        <dt>{name}</dt>
        <dd><RichRuleText tone={!preview ? 'number' : up ? 'gain' : 'cost'}>
          {show(key, value)}{preview && (up ? ' ↑' : ' ↓')}
        </RichRuleText></dd>
      </div>;
    })}
  </dl>;
}

export function BuildChanges({ state, patch, brief, current, preview }: {
  brief?: boolean; state: GameState; patch: Partial<GameState>; current?: DerivedStats; preview?: DerivedStats;
}) {
  const before = current ?? computeDerivedStats(state);
  const proposed = { ...state, ...patch };
  const after = preview ?? computeDerivedStats(proposed);
  const effects = patch.equippedBySlot && changedEffects(gearEffects(state,before), gearEffects(proposed,after));
  const form = before.combatForm.id;
  const next = after.combatForm.id;
  const changes = changedReadings(before, after);
  if (brief) {
    const losses = changes.filter(([key]) => after[key] < before[key]);
    const gains = changes.filter(([key]) => after[key] > before[key]);
    const names = (entries: [string,string][]) => entries.map(([,text]) => text.split('　')[0]).join('、');
    return <div className="swap-brief num-tabular">
      {effects?.lost.length ? <div className="loss">失去 {names(effects.lost)}</div> : null}
      {form !== next && <div>{COMBAT_FORMS[form].name} → {COMBAT_FORMS[next].name}</div>}
      {effects?.gained.length ? <div>获得 {names(effects.gained)}</div> : null}
      <div>{[...gains.slice(0,2), ...losses].map(([key,label]) =>
        <span key={key}>{label} <RichRuleText tone={after[key] > before[key] ? 'gain' : 'cost'}>{relativeChange(before[key],after[key])}</RichRuleText></span>)}</div>
    </div>;
  }
  return <div className="build-diff num-tabular">
    {effects?.lost.map(([id, text]) => <span key={id} className="loss">失去 · <TermText text={text}/></span>)}
    {effects?.gained.map(([id, text]) => <span key={id} className="gain">获得 · <TermText text={text}/></span>)}
    <strong><TermText text="兵形"/> · {COMBAT_FORMS[form].name}{form !== next && <> → {COMBAT_FORMS[next].name}</>}</strong>
    {changes.sort(([a],[b]) => Number(after[b] < before[b]) - Number(after[a] < before[a])).map(([key, name]) => {
      const a = show(key, before[key]), b = show(key, after[key]);
      const up = after[key] > before[key];
      return <span key={key} className="gf-reading-change">
        <TermText text={name}/> {a} → <b className={up ? 'gain' : 'loss'}>
          <RichRuleText tone={up ? 'gain' : 'cost'}>{b} {a === b ? relativeChange(before[key],after[key]) : up ? '↑' : '↓'}</RichRuleText>
        </b>
      </span>;
    })}
  </div>;
}
