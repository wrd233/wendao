import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { MOUNTAIN_ART_PATHS } from '../../data/fiveDomainsContract';
import { HERB_MAP } from '../../data/herbs';
import { PILL_MAP } from '../../data/pills';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { hasLivesMail } from '../../engine/chronicle/livesClock';
import { shouldLightTiandao } from '../../engine/chronicle/tiandaoRead';
import { readCofferEvolutionView } from '../../engine/cofferEvolutionEngine';
import { readReturnLedger } from '../../engine/returnLedger';
import { dismissSeenReturn } from '../../store/firstJourney/returned';
import { buildHomecomingSingleAction, useWorldStore as store } from '../../store/worldStore';
import type { OfflineSummary, SystemId } from '../../types/game';
import { formatDuration, formatNumber } from '../../utils/format';
import { portraitFile } from '../chronicle/InkAvgBlocking';
import { ItemMark } from '../ItemMark';
import {
  Action,
  JadeLedger,
  LootTray,
  RiteStamp,
  SilkScroll,
  VoiceStrip,
  type JadeLedgerSection,
  type LootTrayEntry,
} from '../system';
import {
  BreakthroughBoltIcon,
  CuratedStarIcon,
  QiOrbIcon,
  SpiritStoneIcon,
  SwordIcon,
  TimeDewIcon,
} from '../visuals/GameIcons';
import '../../styles/scenes/homecoming.css';

function GainIcon({ field }: { field: keyof typeof names }) {
  if (field === 'spiritStonesGained') return <SpiritStoneIcon size={16} />;
  if (field === 'relicEssenceGained') return <SwordIcon size={16} />;
  if (field === 'timeDewGained') return <TimeDewIcon size={15} />;
  if (field === 'daoEssenceGained') return <BreakthroughBoltIcon size={15} />;
  if (field === 'immortalSeekTokensGained' || field === 'starDustGained') return <CuratedStarIcon size={15} />;
  return <QiOrbIcon size={16} />;
}

type HomecomingAction = ReturnType<typeof buildHomecomingSingleAction>;
const names = {
  qiGained: '灵气',
  spiritGained: '神识',
  spiritStonesGained: '灵石',
  relicEssenceGained: '器魄',
  timeDewGained: '凝露',
  daoEssenceGained: '道韵',
  immortalSeekTokensGained: '寻仙令',
  bodyTemperGained: '淬体',
  starDustGained: '星辉',
};

function explain(action: Exclude<HomecomingAction, { kind: 'wait' }>) {
  switch (action.kind) {
    case 'ascension':
      return '仙门已开。先看留下什么、如何应劫，你点了头再动身。';
    case 'breakthrough':
      return '火候够了。去修行处看看，何时破境由你。';
    case 'meridian':
      return '这处穴位需 ' + action.cost.toLocaleString('zh-CN') + ' 灵气，已备足。';
    case 'investment':
      return '留足破境所需的 ' + action.reserve.toLocaleString('zh-CN') + ' 灵石，仍够花 ' +
        action.cost.toLocaleString('zh-CN') + ' 灵石试升至 ' + action.to + ' 级。第 ' + action.floor +
        ' 关预计每秒伤害增加 ' + (action.gain * 100).toFixed(2) + '%。';
  }
}

export function OfflineBriefingModal({ onNavigate, summary, dismiss }: {
  summary: OfflineSummary;
  dismiss: () => void;
  onNavigate: (system: SystemId, anchor: string) => void;
}) {
  const epoch = store((s) => s.saveEpoch);
  const replay = store((s) => s.pendingOfflineSummary !== summary);
  const [revision, recheck] = useState(0);
  const [skippedUnseal, setSkippedUnseal] = useState(false);

  // A quotation belongs to one receipt. Do not re-run combat valuation on idle ticks.
  const { action, journal, starter, life, mailClue } = useMemo(() => {
    const s = store.getState();
    return {
      action: replay ? null : buildHomecomingSingleAction(s, summary),
      journal: readReturnLedger(s, summary),
      starter: replay ? null : readCofferEvolutionView(s),
      life: s.reincarnationCount,
      mailClue: !replay && (hasLivesMail(s) || shouldLightTiandao(s)),
    };
  }, [summary, epoch, replay, revision]);

  const [ledgerOpen, setLedgerOpen] = useState(false);
  const ledgerButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const moved = useRef(false);

  useLayoutEffect(() => {
    if (ledgerOpen || moved.current) {
      (ledgerOpen ? closeButton : ledgerButton).current?.focus();
    }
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
      recheck((n) => n + 1);
      return;
    }
    if (closeReceipt()) {
      onNavigate(
        action.kind === 'investment' ? 'gear' : action.kind === 'ascension' ? 'prestige' : 'meridian',
        action.guide,
      );
    }
  }

  const events = journal.important ?? [];
  const tower = events.find((e) => e.kind === 'tower-record');
  const firstDrop = events.find((e) => e.kind === 'relic-drop');
  const net = journal.net?.filter((row) => row.delta !== 0) ?? [];
  const mainGains = net
    .slice()
    .sort((a, b) => Number(b.field === 'spiritStonesGained') - Number(a.field === 'spiritStonesGained'))
    .slice(0, 2);

  const settledEntries: LootTrayEntry[] = mainGains.map(({ field, delta }) => ({
    id: field,
    label: names[field],
    amount: `${delta > 0 ? '+' : ''}${formatNumber(delta)}`,
    negative: delta < 0,
    bucket: 'settled',
    icon: <GainIcon field={field} />,
    note: delta < 0 ? '实耗' : '已收好',
  }));

  const { garden } = summary;
  const hours = summary.elapsedSec / 3600;
  const duration = Number.isInteger(hours) ? `${hours} 小时` : formatDuration(summary.elapsedSec);
  const income = summary.spiritStonesBreakdown;
  const cloneSectParts = !income
    ? ''
    : [
        income.clones > 0 ? `分身 ${formatNumber(income.clones)}` : '',
        income.sect > 0 ? `宗门 ${formatNumber(income.sect)}` : '',
      ].filter(Boolean).join(' · ');

  const ledgerBreakdown = !income
    ? []
    : ([
        ['循迹寻宝', income.sweep, `${summary.sweepRuns} 轮`],
        ['塔中历练', income.towerAuto, `探至 ${summary.towerAutoToWave} 层`],
        ['洞府丹房', income.cave, ''],
        ['分身与宗门', income.clones + income.sect, cloneSectParts],
      ] as const).filter(([, stones]) => stones > 0);

  const herbs = Object.entries(summary.herbsHarvested ?? {}).filter(([, amount]) => amount > 0);
  const pills = Object.entries(summary.pillsCrafted ?? {}).filter(([, amount]) => amount > 0);
  const receiptKey = `return-${epoch}-${summary.elapsedSec}-${summary.spiritStonesGained}-${summary.qiGained}`;
  const keeperPortrait = portraitFile('keeper') ? `${import.meta.env.BASE_URL}${portraitFile('keeper')}` : undefined;

  // Real clue only: never fabricate letters or unearned events
  const voiceLine = mailClue
    ? '你闭关这段时日，门房压了一封山中来信。回头闲了，再展开看。'
    : tower
      ? `闭关间，托付的剑路往前探到了第 ${tower.to} 层。`
      : firstDrop?.kind === 'relic-drop' && RELIC_MAP[firstDrop.id]
        ? `聚宝盆底落着一件 ${RELIC_MAP[firstDrop.id].name}，已经替你收好。`
        : null;

  const hasStarter = Boolean(starter && (starter.starterEssence > 0 || starter.starterReforge > 0));
  const revealMode = replay || skippedUnseal ? 'instant' : 'animated';

  const ledgerSections: JadeLedgerSection[] = [
    {
      id: 'net',
      title: '净变动（已收好）',
      content: (
        <div className="wd-homecoming-ledger-rows">
          {net.length === 0 ? (
            <p className="wd-t2" style={{ color: 'var(--wd-quiet)' }}>此番无净变。</p>
          ) : (
            net.map(({ field, delta }) => (
              <div
                key={field}
                className="wd-homecoming-ledger-row wd-num"
                data-negative={delta < 0 ? 'true' : undefined}
              >
                <span className="wd-homecoming-ledger-label">
                  <GainIcon field={field} />
                  <span>{names[field]}</span>
                </span>
                <strong>{delta > 0 ? '+' : ''}{formatNumber(delta)}</strong>
              </div>
            ))
          )}
        </div>
      ),
    },
    ...(ledgerBreakdown.length > 0 || summary.sweepRuns > 0 || tower || summary.starPointsGained || summary.travelMemoirsGained || summary.sweepRelicRemnants
      ? [{
          id: 'sources',
          title: '各处来路',
          content: (
            <div className="wd-homecoming-ledger-rows">
              {tower && (
                <div className="wd-homecoming-ledger-row wd-num">
                  <span>托管登塔</span>
                  <strong>{tower.from} → {tower.to} 层</strong>
                </div>
              )}
              {!!summary.sweepRuns && (
                <div className="wd-homecoming-ledger-row wd-num">
                  <span>循迹寻宝</span>
                  <strong>从第 {summary.sweepBasisWave} 层起 · {summary.sweepRuns} 轮</strong>
                </div>
              )}
              {ledgerBreakdown.map(([label, stones, trace]) => (
                <div key={label} className="wd-homecoming-ledger-row wd-num">
                  <span>
                    {label}
                    {trace && <small className="wd-homecoming-ledger-trace">{trace}</small>}
                  </span>
                  <strong>灵石 +{formatNumber(stones)}</strong>
                </div>
              ))}
              {!!summary.starPointsGained && (
                <div className="wd-homecoming-ledger-row wd-num">
                  <span>观星</span>
                  <strong>悟道点 +{summary.starPointsGained}</strong>
                </div>
              )}
              {!!summary.travelMemoirsGained && (
                <div className="wd-homecoming-ledger-row wd-num">
                  <span>游历见闻</span>
                  <strong>见闻 +{summary.travelMemoirsGained}</strong>
                </div>
              )}
              {!!summary.sweepRelicRemnants && (
                <div className="wd-homecoming-ledger-row wd-num">
                  <span>寻宝拾得残魂</span>
                  <strong>{summary.sweepRelicRemnants} 份</strong>
                </div>
              )}
            </div>
          ),
        }]
      : []),
    ...(garden?.used || garden?.stopped || garden?.remainingSec || herbs.length > 0 || pills.length > 0 || events.some((e) => e.kind === 'relic-drop' || e.kind === 'relic-spirit') || summary.overflowSec || summary.longevityChestsGained
      ? [{
          id: 'events',
          title: '田炉、器灵与见闻',
          content: (
            <div className="wd-homecoming-ledger-rows">
              {events.map((e, i) =>
                e.kind === 'relic-drop' ? (
                  <div key={`drop-${i}`} className="wd-homecoming-ledger-row">
                    <span>新得法宝</span>
                    <strong>{RELIC_MAP[e.id]?.name ?? '法宝'}</strong>
                  </div>
                ) : e.kind === 'relic-spirit' ? (
                  <div key={`spirit-${i}`} className="wd-homecoming-ledger-row wd-num">
                    <span>{RELIC_MAP[e.id]?.name} · 温养 +{e.exp}</span>
                    <strong>器灵 {e.from} → {e.to}</strong>
                  </div>
                ) : null,
              )}
              {!!summary.overflowSec && (
                <div className="wd-homecoming-ledger-row">
                  <span>另有 {formatDuration(summary.overflowSec)} 凝作岁华，余时留至下次。</span>
                </div>
              )}
              {!!summary.longevityChestsGained && (
                <div className="wd-homecoming-ledger-row wd-num">
                  <span>岁华匣</span>
                  <strong>+{summary.longevityChestsGained}</strong>
                </div>
              )}
              {!!garden?.used && (
                <div className="wd-homecoming-ledger-row wd-num">
                  <span>入炉消耗</span>
                  <strong>{garden.used} 株</strong>
                </div>
              )}
              {!!garden?.stopped && (
                <div className="wd-homecoming-ledger-row">
                  <span>停炉缘由</span>
                  <strong>{garden.stopped}</strong>
                </div>
              )}
              {!!garden?.remainingSec && (
                <div className="wd-homecoming-ledger-row wd-num">
                  <span>炉中再候</span>
                  <strong>{formatDuration(Math.ceil(garden.remainingSec))}</strong>
                </div>
              )}
              {herbs.map(([id, amount]) => (
                <div key={id} className="wd-homecoming-ledger-row wd-num">
                  <span className="wd-homecoming-ledger-label">
                    <ItemMark kind="herb" id={id} size={20} />
                    <span>{HERB_MAP[id]?.name ?? id}</span>
                  </span>
                  <strong>+{amount}</strong>
                </div>
              ))}
              {pills.map(([id, amount]) => (
                <div key={id} className="wd-homecoming-ledger-row wd-num">
                  <span className="wd-homecoming-ledger-label">
                    <ItemMark kind="pill" id={id} size={20} />
                    <span>{PILL_MAP[id]?.name ?? id}</span>
                  </span>
                  <strong>+{amount}</strong>
                </div>
              ))}
            </div>
          ),
        }]
      : []),
  ];

  const mainFooter = !ledgerOpen ? (
    <div className="wd-homecoming-footer">
      <div className="wd-homecoming-footer-pair">
        <Action
          buttonRef={ledgerButton}
          tone="secondary"
          size="compact"
          verb="逐笔看"
          ariaLabel="翻看这次所得"
          testId="return-ledger-open"
          onIntent={() => setLedgerOpen(true)}
        />
        {action && action.kind !== 'wait' ? (
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--wd-space-8)' }}>
            <Action
              tone="secondary"
              size="compact"
              verb="收起"
              testId="safe-exit"
              onIntent={closeReceipt}
            />
            <Action
              tone="battle"
              size="compact"
              verb={action.kind === 'investment' ? '去看推演' : '去看看'}
              icon={<ArrowUpRight size={16} aria-hidden="true" />}
              testId="return-go"
              onIntent={resume}
            />
          </div>
        ) : (
          <Action
            tone="secondary"
            size="compact"
            verb="收起"
            testId="safe-exit"
            onIntent={closeReceipt}
          />
        )}
      </div>
    </div>
  ) : undefined;

  return (
    <SilkScroll
      sheetId="shell:offline"
      title={ledgerOpen ? '归山账簿' : replay ? '回看归山记录' : '归山'}
      eyebrow={`闭关 · ${duration}`}
      purpose="brief"
      wide
      className="wd-homecoming-dialog"
      onClose={ledgerOpen ? () => setLedgerOpen(false) : closeReceipt}
      actions={mainFooter}
    >
      {!ledgerOpen ? (
        <section
          data-testid={replay ? 'return-replay' : 'return-card'}
          className="wd-homecoming-stage"
        >
          <div className="wd-homecoming-vessel" data-reveal={revealMode}>
            <div className="wd-homecoming-vessel-art" aria-hidden="true">
              <div className="wd-homecoming-vessel-halo" />
              <img
                src={MOUNTAIN_ART_PATHS.cofferVessel}
                alt=""
                className="wd-homecoming-vessel-img"
                draggable={false}
              />
            </div>
            <div className="wd-homecoming-vessel-copy">
              <RiteStamp
                outcome="unseal"
                sealText={replay ? '旧录' : '归山'}
                title="出关所得，已收好"
                evidence={
                  <span>
                    闭关 {duration} · 收益已在归来前收好，无需另行领取。
                  </span>
                }
                onSkip={!replay && !skippedUnseal ? () => setSkippedUnseal(true) : undefined}
              />
            </div>
          </div>

          <LootTray
            receiptKey={receiptKey}
            title={replay ? '当次所得（只读回看）' : '出关所得（已收好）'}
            settled={settledEntries}
            emptyText="此番无净变"
            reveal={revealMode}
            onSkip={!replay && !skippedUnseal ? () => setSkippedUnseal(true) : undefined}
            onInspectMore={net.length > 2 ? () => setLedgerOpen(true) : undefined}
          />

          {voiceLine && (
            <VoiceStrip
              speaker="老陈"
              portrait={keeperPortrait}
              eventKey={`${receiptKey}-voice`}
              line={voiceLine}
            />
          )}

          {action && (
            <section className="wd-homecoming-verdict" aria-label="今日一事">
              <span className="wd-homecoming-verdict-kicker">今日可亲手兑现的一件事</span>
              {revision > 0 && (
                <p role="status" className="wd-t2" style={{ color: 'var(--wd-ochre)' }}>
                  条件有变，请再看一眼。
                </p>
              )}
              {action.kind === 'wait' ? (
                <p data-testid="return-wait-reason" className="wd-t2">
                  {action.reason}
                </p>
              ) : (
                <>
                  <h3 className="wd-t4">{action.title}</h3>
                  <p className="wd-t2" style={{ color: 'var(--wd-quiet)' }}>{explain(action)}</p>
                </>
              )}
            </section>
          )}

          {hasStarter && starter && (
            <p className="wd-homecoming-starter wd-num">
              器阵有开炉备料可领
              {starter.starterEssence > 0 ? ` · 器魄 ${starter.starterEssence}` : ''}
              {starter.starterReforge > 0 ? ` · 洗练石 ${starter.starterReforge}` : ''}
              ，尚未领取（未计入本次出关净得）。
            </p>
          )}
        </section>
      ) : (
        <section className="wd-homecoming-ledger-shell" data-testid="return-ledger">
          <div className="wd-homecoming-ledger-back">
            <Action
              buttonRef={closeButton}
              tone="secondary"
              size="compact"
              verb="返回归山记录"
              testId="return-ledger-close"
              onIntent={() => setLedgerOpen(false)}
            />
          </div>
          <div className="wd-homecoming-ledger-body">
            <JadeLedger
              mode="inline"
              subject={replay ? '旧录明细' : '本次归山账簿'}
              snapshot={`闭关 ${duration}${summary.overflowSec ? ` · 余 ${formatDuration(summary.overflowSec)} 凝作岁华` : ''}`}
              sections={ledgerSections}
            />
          </div>
        </section>
      )}
    </SilkScroll>
  );
}
