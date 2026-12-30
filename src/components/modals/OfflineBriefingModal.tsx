import { grandCultivationGoal } from '../../engine/tribulationEngine';
import { readFrontierRushView } from '../../engine/frontierRushEngine';
import { ItemMark } from '../ItemMark';
import './offlineBriefing.css';
import {journey} from '../journeySession';
import { useState, type CSSProperties } from 'react';
import { ArrowUpRight, ChevronDown, Gift } from 'lucide-react';
import { readReturnLedger } from '../../engine/returnLedger';
import { currentReturn, dismissSeenReturn } from '../../store/firstJourney/returned';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { useOpening } from '../opening';
import { useSceneUi } from '../layout/SceneUi';
import { destination, titleFor, guideFor } from '../nextStep';
import type { QuestRoute } from '../../engine/questEngine';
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

export function OfflineBriefingModal({ onNavigate, onGuide, summary, dismiss }: {
  summary: OfflineSummary;
  onGuide?: (route:QuestRoute)=>void;
  dismiss: () => void;
  onNavigate: (system: SystemId, anchor?: string, wave?: number) => void;
}) {
  const state = useGameStore();
  const {openSheet,tracking,followGuide} = useSceneUi();
  const opening=useOpening();
  const {journal:live, ticket} = currentReturn({tracking,onboarding:opening});
  const replay = ticket.receipt !== summary;
  const goal = !replay && state.grandTowerScale === 600 ? grandCultivationGoal(state) : null;
  const gaps = goal?.gates.filter(g=>g.current < g.required) ?? [];
  const nextStep = goal?.ready ? '所需积累已齐，可' + (goal.requiresAscension ? '准备飞升' : '立即冲关')
    : gaps.length === 1 ? '冲关只差 ' + formatNumber(Math.ceil(gaps[0].required-gaps[0].current)) + ' ' + gaps[0].label
    : goal && readFrontierRushView(state).ready ? '余粮已够蓄势，可抵消一重道压' : null;
  const journal = replay ? readReturnLedger(state, summary) : live;
  const advice=journey.read({source:'offline',tracking,opening,summary:ticket.receipt});
  const primary = advice.nextAfterDismiss ?? advice.primary ?? live.action;
  const direct = goal?.ready && (!primary || primary.status === 'complete' || primary.status === 'wait');
  function closeReceipt() {
    if (replay ? useGameStore.getState().saveEpoch !== ticket.epoch : !dismissSeenReturn(ticket).ok) return false;
    dismiss();
    return true;
  }
  const chests = state.longevityChests;
  const events = journal.important ?? [];
  const tower = events.find(e=>e.kind==='tower-record');
  const treasure = events.find(e=>e.kind==='relic-drop');
  const openChests = useGameStore((state) => state.openLongevityChest);
  const [focus, setFocus] = useState<ChestFocus>('balanced');
  const [opened, setOpened] = useState(0);
  const [ledgerOpen, setLedgerOpen] = useState(false);


  const { diagnosis, garden } = summary;
  const hours = summary.elapsedSec / 3600;
  const duration = Number.isInteger(hours) ? hours + ' 小时' : formatDuration(summary.elapsedSec);
  const poem = summary.elapsedSec ? '闭关所得' : '归山';
  const count = totalLongevityChests(chests);
  const choices = CHEST_FOCUS.filter(([id]) => id !== 'dao' || Object.entries(chests).some(([realm, amount]) => Number(realm) >= 8 && !!amount));
  function resume() {
    if (!closeReceipt()) return;
    if (direct) {
      if (goal.requiresAscension) onNavigate('prestige', 'ascend-start');
      else onNavigate('meridian', 'breakthrough');
      return;
    }
    if (!primary || primary.status==='complete') return;
    if (primary.sheet==='combat:prepare' && primary.entityId) (onGuide ?? followGuide)(guideFor(primary));
    else if (primary.sheet) openSheet(primary.sheet);
    else if (!primary.system || primary.status==='wait') openSheet('shell:story');
    else if (primary.anchor) (onGuide ?? followGuide)(guideFor(primary));
    else onNavigate(primary.system);
  }
  const income = summary.spiritStonesBreakdown;
  const figures = [
    ['灵气', summary.qiGained], ['灵石', summary.spiritStonesGained],
    ['器魄', summary.relicEssenceGained], ['神识', summary.spiritGained],
  ] as const;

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

  const delta = ledgerOpen && primary?.status !== 'claim' && primary?.target.kind !== 'chapter' && diagnosis?.goalDelta && diagnosis.goalDelta.beforePct !== diagnosis.goalDelta.afterPct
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
    <InkSheet id="shell:offline" title="离线收益" eyebrow={journal.duration?.elapsed == null ? '挂机收益' : '离线了 '+duration} onClose={closeReceipt}>
      <div className="return-briefing mountain-letter">
        <section className="letter-landscape" aria-label="闭关所得">
          <svg viewBox="0 0 340 100" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
            <circle cx="281" cy="35" r="21" fill="#f4cc80" />
            <path d="M158 81 216 42 236 53 269 29 315 58 340 44V100H140Z" fill="#447266" />
            <path d="M99 94 193 63 230 76Q244 71 286 43L308 58 340 23V100H99Z" fill="#28534b" />
            <path d="M198 93 268 63 296 76 340 52V100H143Z" fill="#172f2e" />
            <path d="M212 47q33-9 76-6m-57 15q42-8 77-4m-136 23q42-11 99-8" stroke="#d4e5c5" opacity=".34" fill="none" />
          </svg>
          <h3>{treasure?.kind === 'relic-drop' ? '新得 · '+(RELIC_MAP[treasure.id]?.name ?? '法宝') : tower ? '登塔 · '+tower.from+' → '+tower.to+' 层' : garden?.stopped || poem}</h3>
          <dl className="letter-gains num-tabular">
            {figures.filter(([, value]) => Math.abs(value) >= .05).map(([label, value]) => (
              <div key={label}><dt><ItemMark interactive size={20} id={{灵气:'qi',灵石:'spiritStones',器魄:'relicEssence',神识:'spirit'}[label]}/>{label}</dt><dd>{value > 0 && '+'}{formatNumber(value)}</dd></div>
            ))}
          </dl>
        </section>
        {ledgerOpen && !!summary.overflowSec && <p>另有 {formatDuration(summary.overflowSec)} 凝作岁华{summary.longevityChestsGained > 0 && '，得 ' + summary.longevityChestsGained + ' 匣'}，余时留至下次。</p>}
        <section className="return-verdict" aria-label="此刻可往">
          <header><h3>{direct ? '出关正当时' : primary ? titleFor(primary) : '自由修行'}</h3></header>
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
          {nextStep && <small className="num-tabular" data-homecoming="">{nextStep}</small>}
          <div className="letter-actions">
            <button type="button" className="afk-btn-gem return-main" style={{gridColumn:'1/-1'}} onClick={resume}>
              {direct ? goal.requiresAscension ? '准备飞升' : '前往冲关' : primary && primary.status!=='complete' ? destination(primary) : '收下奖励'} <ArrowUpRight size={16} aria-hidden="true" />
            </button>
          </div>
        </section>

        {ledgerOpen && !!diagnosis?.highlights.length && <ul className="return-highlights" aria-label="闭关亮点" data-local-scroll>
          {diagnosis.highlights.map(({ label, value }) => (
            <li key={label} data-tone={highlightTone(label)}>
              <small>{label}</small>
              <strong>{value}</strong>
            </li>
          ))}
        </ul>}

        {ledgerOpen && count > 0 && <section className="return-chests" aria-label="岁华匣">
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
            <strong>收支明细{count>0?' · 待开 '+count+' 匣':''}</strong>
            <span>
              {ledgerOpen ? '收起所得' : '展开所得'}
              <ChevronDown size={15} aria-hidden="true" className="return-ledger-chevron" />
            </span>
          </button>
          {ledgerOpen && (
            <div id="return-ledger-rows" className="return-ledger-rows">
              {journal.net?.filter(row=>row.delta!==0).map(({field,delta})=><div key={field}>
                <span>{{qiGained:'灵气',spiritGained:'神识',spiritStonesGained:'灵石',relicEssenceGained:'器魄',timeDewGained:'凝露',daoEssenceGained:'道韵',immortalSeekTokensGained:'寻仙令',bodyTemperGained:'淬体',starDustGained:'星辉'}[field]}</span>
                <strong>{delta>0 && '+'}{formatNumber(delta)}</strong></div>)}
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
                <div key={id}><span><ItemMark kind="herb" id={id} size={20} interactive/>{HERB_MAP[id].name}</span><strong className="num-tabular">+{amount}</strong></div>
              ))}
              {Object.entries(summary.pillsCrafted ?? {}).filter(([, amount]) => amount > 0).map(([id, amount]) => (
                <div key={id}><span><ItemMark kind="pill" id={id} size={20} interactive/>{PILL_MAP[id].name}</span><strong className="num-tabular">+{amount}</strong></div>
              ))}
            </div>
          )}
        </section>

      </div>
    </InkSheet>
  );
}
