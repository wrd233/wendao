import { towerOutlook } from '../../engine/practice';
import { TermText } from '../glossary/TermText';
import { useState, type CSSProperties } from 'react';
import { ArrowUpRight, ChevronDown, Gift } from 'lucide-react';
import { RETREAT_INTENTS } from '../../data/balance';
import { HERB_MAP } from '../../data/herbs';
import { CHEST_FOCUS } from '../../data/longevity';
import { PILL_MAP } from '../../data/pills';
import { totalLongevityChests } from '../../engine/glossaryEngine';
import { useGameStore } from '../../store/useGameStore';
import type { ChestFocus, OfflineSummary, SystemId } from '../../types/game';
import { formatDuration, formatNumber } from '../../utils/format';
import { InkSheet } from './InkSheet';

function highlightTone(label: string): 'gold' | 'jade' | 'violet' | 'teal' {
  if (label.includes('古宝')) return 'gold';
  if (label.includes('剑意')) return 'jade';
  if (label.includes('星辉') || label.includes('传讯')) return 'violet';
  return 'teal';
}

export function isQuietReturn(summary: OfflineSummary | null) {
  return summary?.diagnosis.primaryAction.kind === 'steady_claim' && !summary.longevityChestsGained &&
    !summary.diagnosis.highlights.length && !summary.refining;
}

export function OfflineBriefingModal({ onNavigate, summary, dismiss }: {
  summary: OfflineSummary;
  dismiss: () => void;
  onNavigate: (system: SystemId, anchor?: string, wave?: number) => void;
}) {
  const outlook = useGameStore(towerOutlook);
  const chests = useGameStore((state) => state.longevityChests);
  const openChests = useGameStore((state) => state.openLongevityChest);
  const [focus, setFocus] = useState<ChestFocus>('balanced');
  const [opened, setOpened] = useState(0);
  const [ledgerOpen, setLedgerOpen] = useState(false);


  const { diagnosis } = summary;
  const count = totalLongevityChests(chests);
  const choices = CHEST_FOCUS.filter(([id]) => id !== 'dao' || Object.entries(chests).some(([realm, amount]) => Number(realm) >= 8 && !!amount));
  const action = (entry: typeof diagnosis.secondaryActions[number]) => {
    dismiss();
    if (entry.targetSystem) onNavigate(entry.targetSystem, entry.guideTarget, entry.towerWave);
  };
  const income = summary.spiritStonesBreakdown;
  const figures = [
    ['灵气', summary.qiGained], ['灵石', summary.spiritStonesGained],
    ['器魄', summary.relicEssenceGained], ['神识', summary.spiritGained],
  ] as const;

  const cloneSectParts = [
    income.clones > 0 ? `分身 ${formatNumber(income.clones)}` : '',
    income.sect > 0 ? `宗门 ${formatNumber(income.sect)}` : '',
  ].filter(Boolean).join(' · ');

  const ledger = ([
    [`拓印 ${summary.sweepBasisWave} 层`, income.sweep, `${summary.sweepRuns} 轮`],
    ['后台锁妖塔', income.towerAuto, `探至 ${summary.towerAutoToWave} 层`],
    ['洞府丹房', income.cave, ''],
    ['分身宗门', income.clones + income.sect, cloneSectParts],
  ] as const).filter(([, stones]) => stones > 0);

  const delta = diagnosis.goalDelta && diagnosis.goalDelta.beforePct !== diagnosis.goalDelta.afterPct
    ? diagnosis.goalDelta
    : null;
  const deltaExceeded = !!delta && delta.afterPct >= 100;
  const deltaScale = delta
    ? (delta.afterPct <= 100 ? 100 : Math.max(125, delta.afterPct))
    : 100;
  const beforeWidth = delta ? Math.min(100, Math.max(0, (delta.beforePct / deltaScale) * 100)) : 0;
  const afterWidth = delta ? Math.min(100, Math.max(beforeWidth, (delta.afterPct / deltaScale) * 100)) : 0;
  const markPosition = Math.max(12, Math.min(100, (100 / deltaScale) * 100));

  return (
    <InkSheet id="shell:offline" title="出关简报 · 收益已到账" eyebrow={`${formatDuration(summary.effectiveSec)} 满效 · ${RETREAT_INTENTS[summary.retreatIntentApplied].name}`} onClose={dismiss}>
      <div className="return-briefing">
        {!!summary.overflowSec && <p>超出满效 {formatDuration(summary.overflowSec)} · 岁华匣 +{summary.longevityChestsGained}，余时留至下次</p>}
        <section className="return-verdict" aria-label="出关定论">
          <header><span>出关定论</span><h3>{diagnosis.headline}</h3><p>{diagnosis.subline}</p></header>
          {delta && (
            <div className="return-delta-block">
              <div className="return-delta num-tabular">
                <span>{delta.label}</span>
                <strong className={deltaExceeded ? 'is-exceeded' : undefined}>
                  {delta.beforePct}% → {delta.afterPct}%
                </strong>
              </div>
              <div
                className={`return-delta-bar ${deltaExceeded ? 'is-exceeded' : ''}`}
                role="progressbar"
                aria-label={`${delta.label}，由 ${delta.beforePct}% 增至 ${delta.afterPct}%`}
                aria-valuenow={delta.afterPct}
                aria-valuemin={0}
                aria-valuemax={deltaScale}
                style={{ '--mark-pos': `${markPosition}%` } as CSSProperties}
              >
                <span className="return-delta-before" style={{ width: `${beforeWidth}%` }} />
                <span className="return-delta-gain" style={{ left: `${beforeWidth}%`, width: `${afterWidth - beforeWidth}%` }} />
                <i className="return-delta-mark" aria-hidden="true" />
              </div>
            </div>
          )}
          <button type="button" className="ink-primary return-main" onClick={() => action(diagnosis.primaryAction)}>
            {diagnosis.primaryAction.label}{diagnosis.primaryAction.targetSystem && <ArrowUpRight size={16} aria-hidden="true" />}
          </button>
        </section>

        {diagnosis.highlights.length > 0 && <ul className="return-highlights" aria-label="闭关亮点" data-local-scroll>
          {diagnosis.highlights.map(({ label, value }) => (
            <li key={label} data-tone={highlightTone(label)}>
              <small>{label}</small>
              <strong>{value}</strong>
            </li>
          ))}
        </ul>}

        {count > 0 && <section className="return-chests" aria-label="岁华匣">
          <h3><Gift size={15} aria-hidden="true" /> 岁华匣 <span>待开 {count} 匣</span></h3>
          <div className="return-chest-row">
            <div className="return-chest-choices" role="group" aria-label="开匣倾向">
              {choices.map(([id, label]) => (
                <button key={id} type="button" className="ink-action" aria-pressed={focus === id} onClick={() => setFocus(id)}>
                  {label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="ink-action return-chest-open"
              onClick={() => {
                const reward = openChests(true, focus);
                if (reward) { setOpened(opened + reward.count); setFocus('balanced'); }
              }}
            >
              全部开启
            </button>
          </div>
        </section>}
        {!!opened && <p className="ink-caption" role="status">已开 {opened} 匣 · 所得已入行囊</p>}

        <details className="practice-note">
          <summary>离开后 · <span>{outlook.split(' · ')[0]}</span></summary>
          <p>本次探塔 {summary.towerAutoFromWave} → {summary.towerAutoToWave} 层 · {summary.sweepBasisWave ? `按第 ${summary.sweepBasisWave} 层扫荡 ${summary.sweepRuns} 轮` : '离开时尚未拓印'}</p>
          <p><TermText text={'下次 · ' + outlook + '。首次拓印后自动跟进新纪录。'}/></p>
        </details>
        <section className={`return-ledger ${ledgerOpen ? 'is-open' : ''}`} aria-label="闭关明细">
          <button
            type="button"
            className="return-ledger-toggle"
            aria-expanded={ledgerOpen}
            aria-controls="return-ledger-rows"
            onClick={() => setLedgerOpen((prev) => !prev)}
          >
            <strong>闭关明细</strong>
            <span>
              {ledgerOpen ? '收起账本' : '展开账本'}
              <ChevronDown size={15} aria-hidden="true" className="return-ledger-chevron" />
            </span>
          </button>
          {ledgerOpen && (
            <div id="return-ledger-rows" className="return-ledger-rows">
              {ledger.map(([label, stones, trace]) => (
                <div key={label}>
                  <span>{label}{trace && <small>{trace}</small>}</span>
                  <strong className="num-tabular">灵石 +{formatNumber(stones)}</strong>
                </div>
              ))}
              {!!summary.bodyTemperGained && <div><span>溢灵淬体</span><strong className="num-tabular">+{formatNumber(summary.bodyTemperGained)}</strong></div>}
              {!!summary.timeDewGained && <div><span>岁月凝露</span><strong className="num-tabular">+{formatNumber(summary.timeDewGained)}</strong></div>}
              {!!summary.daoEssenceGained && <div><span>道韵</span><strong className="num-tabular">+{formatNumber(summary.daoEssenceGained)}</strong></div>}
              {!!summary.immortalSeekTokensGained && <div><span>寻仙令</span><strong className="num-tabular">+{formatNumber(summary.immortalSeekTokensGained)}</strong></div>}
              {!!summary.starPointsGained && <div><span>观星</span><strong className="num-tabular">悟道点 +{summary.starPointsGained}</strong></div>}
              {!!summary.starDustGained && <div><span>星辉余悟</span><strong className="num-tabular">星辉 +{summary.starDustGained}</strong></div>}
              {!!summary.travelMemoirsGained && <div><span>游历见闻</span><strong className="num-tabular">见闻 +{summary.travelMemoirsGained}</strong></div>}
              {!!summary.sweepRelicRemnants && <div><span>古宝保底折残魂</span><strong className="num-tabular">{summary.sweepRelicRemnants} 份</strong></div>}
              {Object.entries(summary.herbsHarvested).filter(([, amount]) => amount > 0).map(([id, amount]) => (
                <div key={id}><span>{HERB_MAP[id].name}</span><strong className="num-tabular">+{amount}</strong></div>
              ))}
              {Object.entries(summary.pillsCrafted).filter(([, amount]) => amount > 0).map(([id, amount]) => (
                <div key={id}><span>{PILL_MAP[id].name}</span><strong className="num-tabular">+{amount}</strong></div>
              ))}
            </div>
          )}
        </section>

        <div className="return-figures num-tabular">
          {figures.map(([label, value]) => <span key={label}>{label} <strong>{value >= 0 ? '+' : ''}{formatNumber(value)}</strong></span>)}
        </div>

        {diagnosis.secondaryActions.length > 0 && <div className="sheet-actions return-secondary">
          {diagnosis.secondaryActions.map((entry) => (
            <button type="button" className="ink-action" key={entry.label} onClick={() => action(entry)}>
              {entry.label}
            </button>
          ))}
        </div>}
      </div>
    </InkSheet>
  );
}
