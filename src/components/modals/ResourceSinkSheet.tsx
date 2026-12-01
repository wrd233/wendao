import { useState } from 'react';
import { ArrowUpRight, Droplets, Eye, Flame, Gift, Sparkles } from 'lucide-react';
import { inkSynth } from '../../audio/inkSynth';
import { DEDUCTION_SPIRIT_COST } from '../../data/attributes';
import { LONGEVITY_CHEST_INTERVAL_SEC } from '../../data/longevity';
import { getRealmByIndex } from '../../data/realms';
import { computeSixAttributes } from '../../engine/attributeEngine';
import { evaluateGameCave } from '../../engine/caveGrid';
import { overflowQiAmount, totalLongevityChests } from '../../engine/glossaryEngine';
import { myriadDeduce as previewDeduce, temperBody as previewTemper, type InvestmentFraction } from '../../engine/progressionEngine';
import { useGameStore } from '../../store/useGameStore';
import { formatDuration, formatNumber } from '../../utils/format';
import { TermText } from '../glossary/TermText';
import { useSceneUi } from '../layout/SceneUi';
import { InkSheet } from './InkSheet';

function formatDelta(value: number): string {
  if (value < 0.05) return '+0.0';
  return `+${value < 10 ? value.toFixed(1) : formatNumber(value)}`;
}

export function ResourceSinkSheet() {
  const state = useGameStore();
  const { openSheet } = useSceneUi();
  const [notice, setNotice] = useState<string | null>(null);

  const cave = evaluateGameCave(state);
  const currentAttrs = computeSixAttributes(state, cave);
  const realm = getRealmByIndex(state.realmIndex);
  const overflowQi = overflowQiAmount(state);
  const chests = totalLongevityChests(state.longevityChests);

  const temperDelta = (fraction: InvestmentFraction) => {
    const next = previewTemper(state, fraction);
    if (!next) return null;
    const after = computeSixAttributes({ ...state, ...next }, cave);
    return {
      spent: state.qi - next.qi,
      qiPower: after.qiPower.value - currentAttrs.qiPower.value,
      physique: after.physique.value - currentAttrs.physique.value,
    };
  };

  const deduceDelta = (fraction: InvestmentFraction) => {
    const next = previewDeduce(state, fraction);
    if (!next) return null;
    const after = computeSixAttributes({ ...state, ...next }, cave);
    return {
      spent: state.spirit - next.spirit,
      points: next.deductionPoints - state.deductionPoints,
      spiritSense: after.spiritSense.value - currentAttrs.spiritSense.value,
      fortune: after.fortune.value - currentAttrs.fortune.value,
    };
  };

  const temper25 = temperDelta(0.25);
  const temper100 = temperDelta(1);
  const deduce25 = deduceDelta(0.25);
  const deduce100 = deduceDelta(1);

  const handleTemper = (fraction: InvestmentFraction) => {
    const delta = fraction === 0.25 ? temper25 : temper100;
    if (!delta) return;
    if (state.temperBody(fraction)) {
      inkSynth.playChime(4);
      setNotice(`灵力淬体消耗 ${formatNumber(delta.spent)} 溢出灵气：灵力 ${formatDelta(delta.qiPower)} · 根骨 ${formatDelta(delta.physique)}`);
    }
  };

  const handleDeduce = (fraction: InvestmentFraction) => {
    const delta = fraction === 0.25 ? deduce25 : deduce100;
    if (!delta) return;
    if (state.myriadDeduce(fraction)) {
      inkSynth.playChime(5);
      setNotice(`万念推演消耗 ${formatNumber(delta.spent)} 神识储备：悟道筹码 +${delta.points.toFixed(1)} · 神识 ${formatDelta(delta.spiritSense)} · 气运 ${formatDelta(delta.fortune)}`);
    }
  };

  return (
    <InkSheet id="shell:temper" title="淬体与推演" eyebrow="无损资源转化" wide>
      {notice && (
        <p className="sink-feedback num-tabular" role="status">
          <Sparkles size={14} aria-hidden="true" />
          <span>{notice}</span>
        </p>
      )}

      <div className="sink-grid">
        <section className="sink-card" aria-label="灵力淬体">
          <header className="sink-card-head">
            <h3><Droplets size={16} aria-hidden="true" />灵力淬体</h3>
            <span className={`ink-tag ${overflowQi > 0 ? 'ink-tag-gold' : ''}`}>
              可投 {formatNumber(overflowQi)} 灵气
            </span>
          </header>
          <p className="sink-desc">
            <TermText text="突破参考线后的溢出灵气绝不浪费。投入灵力淬体可持续抬升本世灵力与根骨，采用平滑软上限。" />
          </p>
          <dl className="sheet-metrics num-tabular">
            <div><dt>本境参考线</dt><dd>{formatNumber(realm.qiCap)}</dd></div>
            <div><dt>本世已淬</dt><dd>{formatNumber(state.bodyTemperExp)}</dd></div>
            <div><dt>当前灵力 / 根骨</dt><dd>{Math.round(currentAttrs.qiPower.value)} / {Math.round(currentAttrs.physique.value)}</dd></div>
          </dl>
          {temper100 ? (
            <p className="sink-preview num-tabular">
              全部投入预计：灵力 <b>{formatDelta(temper100.qiPower)}</b> · 根骨 <b>{formatDelta(temper100.physique)}</b>
            </p>
          ) : (
            <p className="sink-empty">当前灵气尚未超过本境参考线（{formatNumber(realm.qiCap)}），继续吐纳即可积攒溢出灵气。</p>
          )}
          <div className="sheet-actions">
            <button type="button" className="ink-action" disabled={!temper25} onClick={() => handleTemper(0.25)}>
              <Flame size={14} aria-hidden="true" />投入 25%{temper25 ? ` (${formatNumber(temper25.spent)})` : ''}
            </button>
            <button type="button" className="ink-primary" disabled={!temper100} onClick={() => handleTemper(1)}>
              <Flame size={14} aria-hidden="true" />全部淬体
            </button>
          </div>
        </section>

        <section className="sink-card" aria-label="万念推演">
          <header className="sink-card-head">
            <h3><Eye size={16} aria-hidden="true" />万念推演</h3>
            <span className={`ink-tag ${state.spirit >= DEDUCTION_SPIRIT_COST ? 'ink-tag-gold' : ''}`}>
              储备 {formatNumber(state.spirit)} 神识
            </span>
          </header>
          <p className="sink-desc">
            <TermText text="神识储备无硬上限累积。以神识储备进行万念推演，每 100 神识换 1 悟道筹码，并即时抬升本世神识与气运。" />
          </p>
          <dl className="sheet-metrics num-tabular">
            <div><dt>悟道筹码</dt><dd>{state.deductionPoints.toFixed(1)}</dd></div>
            <div><dt>本世累计</dt><dd>{state.deductionPointsEarned.toFixed(1)}</dd></div>
            <div><dt>当前神识 / 气运</dt><dd>{Math.round(currentAttrs.spiritSense.value)} / {Math.round(currentAttrs.fortune.value)}</dd></div>
          </dl>
          {deduce100 ? (
            <p className="sink-preview num-tabular">
              全部投入预计：筹码 <b>+{deduce100.points.toFixed(1)}</b> · 神识 <b>{formatDelta(deduce100.spiritSense)}</b> · 气运 <b>{formatDelta(deduce100.fortune)}</b>
            </p>
          ) : (
            <p className="sink-empty">暂无可用神识储备，静候神识温养或丹药补充后再来推演。</p>
          )}
          <div className="sheet-actions">
            <button type="button" className="ink-action" disabled={!deduce25} onClick={() => handleDeduce(0.25)}>
              <Sparkles size={14} aria-hidden="true" />投入 25%{deduce25 ? ` (${formatNumber(deduce25.spent)})` : ''}
            </button>
            <button type="button" className="ink-primary" disabled={!deduce100} onClick={() => handleDeduce(1)}>
              <Sparkles size={14} aria-hidden="true" />全部推演
            </button>
          </div>
        </section>
      </div>

      <footer className="sink-footer">
        <div className="sink-chest-strip">
          <span>
            <Gift size={15} aria-hidden="true" />
            <strong>长生岁华匣</strong> · 待开 <b className="num-tabular">{chests}</b> 匣
            {state.longevityChestProgressSec > 0 && (
              <span className="ink-caption">
                （下匣 {formatDuration(state.longevityChestProgressSec)} / {formatDuration(LONGEVITY_CHEST_INTERVAL_SEC)}）
              </span>
            )}
          </span>
          <div className="sheet-actions">
            <button type="button" className={chests > 0 ? 'ink-primary' : 'ink-action'} onClick={() => openSheet('shell:chests')}>
              {chests > 0 ? `开启岁华匣 (${chests})` : '查看岁华匣'} <ArrowUpRight size={14} aria-hidden="true" />
            </button>
            <button type="button" className="ink-action" onClick={() => openSheet('shell:daobody')}>
              查看道体六维 <ArrowUpRight size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
      </footer>
    </InkSheet>
  );
}
