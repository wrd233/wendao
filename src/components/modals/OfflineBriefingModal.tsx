import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { readReturnLedger } from '../../engine/returnLedger';
import { readCofferEvolutionView } from '../../engine/cofferEvolutionEngine';
import { dismissSeenReturn } from '../../store/firstJourney/returned';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { HERB_MAP } from '../../data/herbs';
import { PILL_MAP } from '../../data/pills';
import { buildHomecomingSingleAction, useWorldStore as store } from '../../store/worldStore';
import type { OfflineSummary, SystemId } from '../../types/game';
import { formatDuration, formatNumber } from '../../utils/format';
import { InkDialog } from './InkDialog';
import { ItemMark } from '../ItemMark';
import { BreakthroughBoltIcon, CuratedStarIcon, QiOrbIcon, SpiritStoneIcon, SwordIcon, TimeDewIcon } from '../visuals/GameIcons';
import './offlineBriefing.css';

function GainIcon({ field }: { field: keyof typeof names }) {
  if (field === 'spiritStonesGained') return <SpiritStoneIcon size={16} />;
  if (field === 'relicEssenceGained') return <SwordIcon size={16} />;
  if (field === 'timeDewGained') return <TimeDewIcon size={15} />;
  if (field === 'daoEssenceGained') return <BreakthroughBoltIcon size={15} />;
  if (field === 'immortalSeekTokensGained' || field === 'starDustGained') return <CuratedStarIcon size={15} />;
  return <QiOrbIcon size={16} />;
}

type Action = ReturnType<typeof buildHomecomingSingleAction>;
const names = {qiGained:'灵气',spiritGained:'神识',spiritStonesGained:'灵石',relicEssenceGained:'器魄',
  timeDewGained:'凝露',daoEssenceGained:'道韵',immortalSeekTokensGained:'寻仙令',bodyTemperGained:'淬体',starDustGained:'星辉'};

function explain(action: Exclude<Action, {kind: 'wait'}>) {
  switch (action.kind) {
    case 'ascension': return '仙门已开，先看传承和应劫条件。';
    case 'breakthrough': return '所需积累已齐，去修行处核对条件，亲自决定何时突破。';
    case 'meridian': return '这处穴位需 ' + action.cost.toLocaleString('zh-CN') + ' 灵气，已备足。';
    case 'investment': return '留足破境所需的 ' + action.reserve.toLocaleString('zh-CN') + ' 灵石，仍够花 ' +
      action.cost.toLocaleString('zh-CN') + ' 灵石试升至 ' + action.to + ' 级。第 ' + action.floor +
      ' 关预计每秒伤害增加 ' + (action.gain * 100).toFixed(2) + '%。';
  }
}

export function OfflineBriefingModal({ onNavigate, summary, dismiss }: {
  summary: OfflineSummary;
  dismiss: () => void;
  onNavigate: (system: SystemId, anchor: string) => void;
}) {
  const epoch = store(s => s.saveEpoch);
  const replay = store(s => s.pendingOfflineSummary !== summary);
  const [revision, recheck] = useState(0);
  // A quotation belongs to one receipt. Do not re-run combat valuation on idle ticks.
  const { action, journal, starter, life } = useMemo(() => {
    const s = store.getState();
    return {
      action: replay ? null : buildHomecomingSingleAction(s, summary),
      journal: readReturnLedger(s, summary),
      starter: replay ? null : readCofferEvolutionView(s),
      life: s.reincarnationCount,
    };
  }, [summary, epoch, replay, revision]);
  const [ledgerOpen, setLedgerOpen] = useState(false);
  const ledgerButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const moved = useRef(false);
  useLayoutEffect(() => {
    if (ledgerOpen || moved.current) (ledgerOpen ? closeButton : ledgerButton).current?.focus();
    moved.current = ledgerOpen;
  }, [ledgerOpen]);

  function closeReceipt() {
    if (replay ? store.getState().saveEpoch !== epoch : !dismissSeenReturn({ epoch, receipt: summary }).ok) return false;
    dismiss();
    return true;
  }
  function resume() {
    if (!action || action.kind === 'wait') return;
    const s = store.getState();
    if (s.saveEpoch !== epoch || s.pendingOfflineSummary !== summary) return;
    const fresh = buildHomecomingSingleAction(s, summary);
    if (life !== s.reincarnationCount || JSON.stringify(fresh) !== JSON.stringify(action)) {
      recheck(n => n + 1);
      return;
    }
    if (closeReceipt()) onNavigate(action.kind === 'investment' ? 'gear' :
      action.kind === 'ascension' ? 'prestige' : 'meridian', action.guide);
  }
  const events = journal.important ?? [];
  const tower = events.find(e => e.kind === 'tower-record');
  const net = journal.net?.filter(row => row.delta !== 0) ?? [];
  const mainGains = net.slice().sort((a, b) => Number(b.field === 'spiritStonesGained') - Number(a.field === 'spiritStonesGained')).slice(0, 2);
  const { garden } = summary;
  const hours = summary.elapsedSec / 3600;
  const duration = Number.isInteger(hours) ? hours + ' 小时' : formatDuration(summary.elapsedSec);
  const income = summary.spiritStonesBreakdown;
  const cloneSectParts = !income ? "" : [
    income.clones > 0 ? `分身 ${formatNumber(income.clones)}` : '',
    income.sect > 0 ? `宗门 ${formatNumber(income.sect)}` : '',
  ].filter(Boolean).join(' · ');

  const ledger = !income ? [] : ([
    ['循迹寻宝', income.sweep, `${summary.sweepRuns} 轮`],
    ['塔中历练', income.towerAuto, `探至 ${summary.towerAutoToWave} 层`],
    ['洞府丹房', income.cave, ''],
    ['分身与宗门', income.clones + income.sect, cloneSectParts],
  ] as const).filter(([, stones]) => stones > 0);


  return (
    <InkDialog sheetId="shell:offline" title={ledgerOpen ? '收支明细' : replay ? '回看归山记录' : '归山'}
      eyebrow={'闭关 · ' + duration} onClose={ledgerOpen ? () => setLedgerOpen(false) : closeReceipt}>
      <div className="return-briefing mountain-letter">
        {!ledgerOpen ? <section data-testid={replay ? 'return-replay' : 'return-card'} className="v15-return">
          <div className="letter-landscape">
          <svg viewBox="0 0 340 100" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
            <circle cx="281" cy="35" r="21" fill="#f4cc80" />
            <path d="M158 81 216 42 236 53 269 29 315 58 340 44V100H140Z" fill="#447266" />
            <path d="M99 94 193 63 230 76Q244 71 286 43L308 58 340 23V100H99Z" fill="#28534b" />
            <path d="M198 93 268 63 296 76 340 52V100H143Z" fill="#172f2e" />
            <path d="M212 47q33-9 76-6m-57 15q42-8 77-4m-136 23q42-11 99-8" stroke="#d4e5c5" opacity=".34" fill="none" />
          </svg>
            <h3>本次所得已入账</h3>
            <dl className="letter-gains num-tabular">
              {mainGains.map(({field, delta}) => (
                <div key={field} className="v15-gain-tile">
                  <dt><GainIcon field={field} /><span>{names[field]}</span></dt>
                  <dd>{delta > 0 && '+'}{formatNumber(delta)}</dd>
                </div>
              ))}
            </dl>
          </div>
          {action && <section className="return-verdict">
            <p className="v15-verdict-kicker">今日可亲手兑现的一件事</p>
            {revision > 0 && <p role="status">条件有变，请再看一眼。</p>}
            {action.kind === 'wait' ? <p data-testid="return-wait-reason">{action.reason}</p> : <>
              <h3>{action.title}</h3>
              <p>{explain(action)}</p>
              <button type="button" data-testid="return-go" className="afk-btn-gem return-main" onClick={resume}>
                {action.kind === 'investment' ? '去看试算' : '去看看'} <ArrowUpRight size={16} aria-hidden="true" />
              </button>
            </>}
          </section>}
          {starter && (starter.starterEssence > 0 || starter.starterReforge > 0) && <small className="v15-starter-note">
            器阵有开炉备料可领{starter.starterEssence > 0 && ' · 器魄 ' + starter.starterEssence}
            {starter.starterReforge > 0 && ' · 洗练石 ' + starter.starterReforge}，尚未领取。
          </small>}
          <footer>
            <button type="button" ref={ledgerButton} className="ink-action" data-testid="return-ledger-open"
              onClick={() => setLedgerOpen(true)}>翻看这次所得</button>
            <button type="button" className="ink-action" data-testid="safe-exit" onClick={closeReceipt}>收起</button>
          </footer>
        </section> : <section className="return-ledger is-open" data-testid="return-ledger">
          <button type="button" className="ink-action" ref={closeButton} data-testid="return-ledger-close"
            onClick={() => setLedgerOpen(false)}>返回归山记录</button>
          <div className="return-ledger-rows">
            {net.map(({field, delta}) => <div key={field}><span>{names[field]}</span>
              <strong>{delta > 0 && '+'}{formatNumber(delta)}</strong></div>)}
            {events.map((e, i) => e.kind === 'relic-drop' && <div key={'drop' + i}>新得 · {RELIC_MAP[e.id]?.name ?? '法宝'}</div>)}
            {!!summary.overflowSec && <div>另有 {formatDuration(summary.overflowSec)} 凝作岁华，余时留至下次。</div>}
            {!!summary.longevityChestsGained && <div>岁华匣 +{summary.longevityChestsGained}</div>}
            {tower && <div>托管登塔 {tower.from} → {tower.to} 层</div>}
            {events.map((e,i)=>e.kind==='relic-spirit' && <div key={i}>{RELIC_MAP[e.id]?.name} · 温养 +{e.exp}，器灵 {e.from} → {e.to}</div>)}
            {!!garden?.used && <div>入炉消耗 {garden.used} 株</div>}
            {!!garden?.stopped && <div>停炉 · {garden.stopped}</div>}
            {!!garden?.remainingSec && <div>炉中再候 {formatDuration(Math.ceil(garden.remainingSec))}</div>}
            {!!summary.sweepRuns && <div><span>循迹寻宝</span><strong>从第 {summary.sweepBasisWave} 层起 · {summary.sweepRuns} 轮</strong></div>}
            {ledger.map(([label, stones, trace]) => (
              <div key={label}>
                <span>{label}{trace && <small>{trace}</small>}</span>
                <strong className="num-tabular">灵石 +{formatNumber(stones)}</strong>
              </div>
            ))}
            {!!summary.starPointsGained && <div><span>观星</span><strong className="num-tabular">悟道点 +{summary.starPointsGained}</strong></div>}
            {!!summary.travelMemoirsGained && <div><span>游历见闻</span><strong className="num-tabular">见闻 +{summary.travelMemoirsGained}</strong></div>}
            {!!summary.sweepRelicRemnants && <div><span>寻宝拾得残魂</span><strong className="num-tabular">{summary.sweepRelicRemnants} 份</strong></div>}
            {Object.entries(summary.herbsHarvested ?? {}).filter(([, amount]) => amount > 0).map(([id, amount]) => (
              <div key={id}><span><ItemMark kind="herb" id={id} size={20}/>{HERB_MAP[id].name}</span><strong className="num-tabular">+{amount}</strong></div>
            ))}
            {Object.entries(summary.pillsCrafted ?? {}).filter(([, amount]) => amount > 0).map(([id, amount]) => (
              <div key={id}><span><ItemMark kind="pill" id={id} size={20}/>{PILL_MAP[id].name}</span><strong className="num-tabular">+{amount}</strong></div>
            ))}
          </div>
        </section>}
      </div>
    </InkDialog>
  );
}
