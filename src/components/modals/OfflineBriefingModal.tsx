import './offlineBriefing.css';
import { useState, type CSSProperties } from 'react';
import { ArrowUpRight, ChevronDown, Gift } from 'lucide-react';
import { RETREAT_INTENTS } from '../../data/balance';
import { HERB_MAP } from '../../data/herbs';
import { CHEST_FOCUS } from '../../data/longevity';
import { PILL_MAP } from '../../data/pills';
import { totalLongevityChests } from '../../engine/glossaryEngine';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import type { ChestFocus, OfflineSummary, SystemId } from '../../types/game';
import { formatDuration, formatNumber } from '../../utils/format';
import { InkSheet } from './InkSheet';

function highlightTone(label: string): 'gold' | 'jade' | 'violet' | 'teal' {
  if (label.includes('古宝')) return 'gold';
  if (label.includes('剑意')) return 'jade';
  if (label.includes('星辉') || label.includes('传讯')) return 'violet';
  return 'teal';
}

export function OfflineBriefingModal({ onNavigate, summary, dismiss }: {
  summary: OfflineSummary;
  dismiss: () => void;
  onNavigate: (system: SystemId, anchor?: string, wave?: number) => void;
}) {
  const chests = useGameStore((state) => state.longevityChests);
  const openChests = useGameStore((state) => state.openLongevityChest);
  const [focus, setFocus] = useState<ChestFocus>('balanced');
  const [opened, setOpened] = useState(0);
  const [ledgerOpen, setLedgerOpen] = useState(false);


  const { diagnosis, garden } = summary;
  const pills = Object.entries(summary.pillsCrafted)
    .reduce((sum, [id, n]) => sum + (PILL_MAP[id]?.isWaste ? 0 : n), 0);
  const hours = summary.elapsedSec / 3600;
  const duration = Number.isInteger(hours) ? hours + ' 小时' : formatDuration(summary.elapsedSec);
  const poem = hours >= 24 ? '云过千峰，山中岁长' : hours >= 6 ? '一夜山雨，满庭新绿' : '松风入户，炉火犹温';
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
    ['循迹寻宝', income.sweep, `${summary.sweepRuns} 轮`],
    ['塔中历练', income.towerAuto, `探至 ${summary.towerAutoToWave} 层`],
    ['洞府丹房', income.cave, ''],
    ['分身与宗门', income.clones + income.sect, cloneSectParts],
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
    <InkSheet id="shell:offline" title="出关简报" eyebrow={`${RETREAT_INTENTS[summary.retreatIntentApplied].name} · 闭关 ${duration}`} onClose={dismiss}>
      <div className="return-briefing mountain-letter">
        <section className="letter-landscape" aria-label="闭关所得">
          <svg viewBox="0 0 340 100" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
            <circle cx="281" cy="35" r="21" fill="#f4cc80" />
            <path d="M158 81 216 42 236 53 269 29 315 58 340 44V100H140Z" fill="#447266" />
            <path d="M99 94 193 63 230 76Q244 71 286 43L308 58 340 23V100H99Z" fill="#28534b" />
            <path d="M198 93 268 63 296 76 340 52V100H143Z" fill="#172f2e" />
            <path d="M212 47q33-9 76-6m-57 15q42-8 77-4m-136 23q42-11 99-8" stroke="#d4e5c5" opacity=".34" fill="none" />
          </svg>
          <h3>{poem}</h3>
          <dl className="letter-gains num-tabular">
            {figures.filter(([, value]) => Math.abs(value) >= .05).map(([label, value]) => (
              <div key={label}><dt>{label}</dt><dd>{value > 0 && '+'}{formatNumber(value)}</dd></div>
            ))}
          </dl>
        </section>
        {garden && <section className="letter-garden" aria-label="田与炉">
          <dl className="num-tabular">
            <div><dt>灵田收草</dt><dd>{garden.picked}<small>株</small></dd></div>
            <div><dt>投药入炉</dt><dd>{garden.used}<small>株</small></dd></div>
            <div><dt>成丹入囊</dt><dd>{pills}<small>枚</small></dd></div>
          </dl>
          <p>{garden.remainingSec !== undefined
            ? '炉中尚有一剂，再候 ' + formatDuration(Math.ceil(garden.remainingSec))
            : garden.stopped ?? '草木得时，随取随用'}<span>诸草共 {garden.stored} 株</span></p>
        </section>}
        {!!summary.overflowSec && <p>另有 {formatDuration(summary.overflowSec)} 凝作岁华{summary.longevityChestsGained > 0 && '，得 ' + summary.longevityChestsGained + ' 匣'}，余时留至下次。</p>}
        <section className="return-verdict" aria-label="此刻可往">
          <header><h3>{diagnosis.headline}</h3>{diagnosis.subline !== diagnosis.primaryAction.label && <p>{diagnosis.subline}</p>}</header>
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
          <div className="letter-actions">
            <button type="button" className="ink-primary return-main" onClick={() => action(diagnosis.primaryAction)}>
              {diagnosis.primaryAction.label}{diagnosis.primaryAction.targetSystem && <ArrowUpRight size={16} aria-hidden="true" />}
            </button>
            {diagnosis.secondaryActions.slice(0, 1).map(entry => (
              <button type="button" className="ink-action" key={entry.label} onClick={() => action(entry)}>
                {entry.label}
              </button>
            ))}
          </div>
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

        <section className={`return-ledger ${ledgerOpen ? 'is-open' : ''}`} aria-label="山中拾遗">
          <button
            type="button"
            className="return-ledger-toggle"
            aria-expanded={ledgerOpen}
            aria-controls="return-ledger-rows"
            onClick={() => setLedgerOpen((prev) => !prev)}
          >
            <strong>山中拾遗</strong>
            <span>
              {ledgerOpen ? '收起所得' : '展开所得'}
              <ChevronDown size={15} aria-hidden="true" className="return-ledger-chevron" />
            </span>
          </button>
          {ledgerOpen && (
            <div id="return-ledger-rows" className="return-ledger-rows">
              {!!summary.sweepRuns && <div><span>循迹寻宝</span><strong>从第 {summary.sweepBasisWave} 层起 · {summary.sweepRuns} 轮</strong></div>}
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
              {!!summary.sweepRelicRemnants && <div><span>寻宝拾得残魂</span><strong className="num-tabular">{summary.sweepRelicRemnants} 份</strong></div>}
              {Object.entries(summary.herbsHarvested).filter(([, amount]) => amount > 0).map(([id, amount]) => (
                <div key={id}><span>{HERB_MAP[id].name}</span><strong className="num-tabular">+{amount}</strong></div>
              ))}
              {Object.entries(summary.pillsCrafted).filter(([, amount]) => amount > 0).map(([id, amount]) => (
                <div key={id}><span>{PILL_MAP[id].name}</span><strong className="num-tabular">+{amount}</strong></div>
              ))}
            </div>
          )}
        </section>

      </div>
    </InkSheet>
  );
}
