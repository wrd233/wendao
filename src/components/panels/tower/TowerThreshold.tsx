import { PracticeEntry } from './PracticeEntry';
import { TowerBadge } from '../../visuals/Badges';
import { lazy, useState, Suspense } from 'react';
import { ChevronRight, Compass, Feather, Gem, Hand, Mountain, ScrollText, Sparkles, Stamp, Swords, Wind } from 'lucide-react';
import { grandEcologyFor } from '../../../data/towerEcology';
import { MOUNTAIN_ART_PATHS } from '../../../data/fiveDomainsContract';
import { ABYSS_START } from '../../../data/abyss';
import { GRAND_DOMAINS, grandIdleStonesPerMin } from '../../../data/grandTower';
import { GRAND_ABYSS_START, toGrandStageRef } from '../../../data/grandTowerContract';
import { cultivationGoal } from '../../../engine/attentionEngine';
import { evaluateGameCave } from '../../../engine/caveGrid';
import { readCofferEvolutionView } from '../../../engine/cofferEvolutionEngine';
import { readNextDisclosureMilestones } from '../../../engine/disclosureEngine';
import { readFrontierRushView } from '../../../engine/frontierRushEngine';
import { evaluateRealmSuppression } from '../../../engine/realmSuppression';
import { CofferEvolutionSheet, FrontierRushSheet } from './CofferAndRushSheets';
import { readArtifactAggregateBonuses } from '../../../engine/reincarnationArtifactEngine';
import { mortalBarrier } from '../../../engine/towerInk/mortalBarrier';
import { formatNumber } from '../../../utils/format';
import { HeartDemonBar } from './GrandTowerWidgets';
import { inkMedicine, towerRegion, type TowerPlan } from '../../../engine/towerFusion';
import { DAO_ATTACH_META, effectiveAttachStage, resolveAttachedDao } from '../../../data/daoAttachment';
import { daoTier } from '../../../engine/daoLadderEngine';
import { towerWorldLimitHint } from '../../../engine/combat/runRules';
import { useWorldStore as useGameStore } from '../../../store/worldStore';
import { battlePower } from '../../../engine/arenaRules';
import { computeDerivedStats } from '../../../engine/modifierEngine';
import { useSceneUi } from '../../layout/SceneUi';
import { Action, JadeLedger, LootTray, OneLine, RiteStamp, SilkScroll } from '../../system';
import { ARTS, STANCES, type Passage } from './approach';

// A lost slip of paper must not bar the way into the tower.
const ExplorationSign = lazy(() => import('./exploration/ExplorationSign').catch(() => ({ default: () => null })));

const ROUTES = [
  { id: 'climb', name: '登塔', subtitle: '青林外域至深渊逐关推进', Icon: Mountain },
  { id: 'suppress', name: '镇妖', subtitle: '驻守已破妖窟，稳收灵石', Icon: Stamp },
  { id: 'explore', name: '探幽', subtitle: '步入返照潭与秘境寻缘', Icon: Compass },
  { id: 'dream', name: '幻境', subtitle: '梦中问道，试炼心性', Icon: Sparkles },
] as const;
export type TowerRoute = typeof ROUTES[number]['id'];

export function TowerWays({ current, onChoose }: { current: TowerRoute; onChoose: (route: TowerRoute) => void }) {
  const guarding = useGameStore((s) => s.towerInk.suppression);
  return (
    <nav className="wd-rail-card" aria-label="锁妖塔去处">
      <span className="wd-t1" style={{ color: 'var(--wd-ochre)', fontWeight: 700 }}>演武路径</span>
      {ROUTES.map(({ id, name, Icon }) => (
        <button
          type="button"
          key={id}
          className="wd-rail-btn"
          data-route={id}
          aria-current={current === id ? 'page' : undefined}
          onClick={() => onChoose(id)}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--wd-space-8)' }}>
            <Icon aria-hidden="true" size={16} />
            <span>{name}</span>
          </span>
          {id === 'suppress' && guarding && <span className="wd-t1" aria-label="驻守中">守</span>}
          {id === 'explore' && <Suspense fallback={null}><ExplorationSign /></Suspense>}
        </button>
      ))}
    </nav>
  );
}

const DOMAIN_SKY_ART = [
  'pine', 'pine', 'spring', 'spring', 'tide', 'tide',
  'tide', 'tide', 'void', 'void', 'storm', 'heaven',
] as const;

function TowerMorningSky({ domain }: { domain: number }) {
  const idx = Math.max(0, Math.min(DOMAIN_SKY_ART.length - 1, domain - 1));
  const sky = DOMAIN_SKY_ART[idx];
  return (
    <div className="wd-tower-backdrop" aria-hidden="true">
      <picture>
        {sky === 'pine' && <source media="(max-aspect-ratio: 2/3)" srcSet="/art/summit/pine-portrait.webp" />}
        <img className="wd-tower-sky-img" fetchPriority="high" src={`/art/summit/${sky}.webp`} alt="" draggable={false} />
      </picture>
      <img className="wd-tower-cloud wd-ambient-motion" data-bank="far" src="/art/summit/cloud.webp" alt="" draggable={false} />
      <img className="wd-tower-cloud wd-ambient-motion" data-bank="near" src="/art/summit/cloud.webp" alt="" draggable={false} />
      <div className="wd-tower-mist-top" />
      <div className="wd-tower-mist-bottom" />
    </div>
  );
}

const Forms = lazy(() => import('../../swordDeck/TowerForms'));

export function Discipline({ plan }: { plan: TowerPlan }) {
  return (
    <Suspense fallback={<div className="wd-t2" role="status">候剑鸣…</div>}>
      <Forms plan={plan} />
    </Suspense>
  );
}

function doseCountFor(floor: number): number {
  return useGameStore((s) => (s.battlePillSlots.some(Boolean) ? inkMedicine(s, floor).spent.length : 0));
}

interface ThresholdProps {
  plan: TowerPlan;
  floor: number;
  limit: number;
  report: Passage | null;
  route?: TowerRoute;
  start: (floor: number) => void;
  lobby: (floor: number | null) => void;
  sprint: () => void;
  openKit: () => void;
  onRoute: (route: TowerRoute) => void;
  onOpenBoxes?: () => void;
}

function Report({ report, start, lobby, limit, onRoute }: Omit<ThresholdProps, 'report'> & { report: Passage }) {
  const { setup, spoils: { gains, milestone } } = report;
  const floor = setup.floor;
  const atLimit = floor >= limit;
  const best = useGameStore((s) => s.bestTowerWave);
  const doseNext = doseCountFor(atLimit ? floor : floor + 1);
  const { openSheet, navigateTo } = useSceneUi();
  const canAscend = useGameStore((s) => s.unlockedSystems.includes('prestige'));

  return (
    <div className="wd-report-overlay">
      <div className="wd-report-sheet" data-local-scroll="">
        <RiteStamp
          outcome="win"
          sealText="循迹"
          title="循迹而过"
          evidence={`第 ${floor} 层 · ${setup.enemy.name} · 未动战备丹`}
          dataAttrs={{ 'data-outcome': 'sprint' }}
          gains={
            <LootTray
              receiptKey={`sprint-${floor}`}
              title="此行所得"
              settled={gains.map((text, idx) => ({ id: `g-${idx}`, label: '战利', amount: text }))}
              emptyText="已循迹穿过此地"
              reveal="instant"
            />
          }
          next={
            <>
              <Action tone="secondary" size="compact" verb="回塔前" dataAttrs={{ 'data-tower': 'lobby' }} onIntent={() => lobby(null)} />
              <Action
                tone="secondary"
                size="compact"
                verb={floor < best ? '再临旧地' : '原敌试招'}
                dataAttrs={{ 'data-tower': 'rematch' }}
                onIntent={() => lobby(floor)}
              />
              {atLimit && canAscend ? (
                <Action tone="rite" size="compact" verb="前往飞升" dataAttrs={{ 'data-tower': 'ascend' }} onIntent={() => navigateTo('prestige')} />
              ) : (
                <Action
                  tone="battle"
                  size="compact"
                  verb={atLimit ? '再战此关' : `续战第 ${floor + 1} 层`}
                  price={doseNext > 0 ? `起手耗丹 ${doseNext} 枚` : undefined}
                  dataAttrs={{ 'data-tower': atLimit ? 'retry' : 'next' }}
                  onIntent={() => start(atLimit ? floor : floor + 1)}
                />
              )}
            </>
          }
        >
          {milestone && (
            <Action
              tone="secondary"
              size="compact"
              icon={<Gem size={15} aria-hidden="true" />}
              verb={`首破秘宝 · ${milestone.title}`}
              onIntent={() => openSheet('combat:milestones')}
            />
          )}
          {floor === 5 && (
            <Action
              tone="secondary"
              size="compact"
              icon={<Feather size={15} aria-hidden="true" />}
              verb="潭心有异光 · 去探幽"
              onIntent={() => onRoute('explore')}
            />
          )}
          {atLimit && <p className="wd-t2">{towerWorldLimitHint(limit)}</p>}
        </RiteStamp>
      </div>
    </div>
  );
}

export function TowerThreshold(props: ThresholdProps) {
  const { floor, plan, report, start, sprint, openKit, limit, onOpenBoxes, route = 'climb', onRoute, lobby } = props;
  const grandScale = useGameStore((s) => s.grandTowerScale === 600);
  const grandRef = grandScale ? toGrandStageRef(floor) : null;
  const grandDomain = grandRef ? GRAND_DOMAINS[grandRef.domain - 1] : null;
  const region = towerRegion(floor);
  const { guide, openSheet, navigateTo } = useSceneUi();
  const fullState = useGameStore();
  const best = fullState.bestTowerWave;
  const imprinted = fullState.imprintedSweepWave;
  const imprint = fullState.imprintBestWave;
  const { requested, trusted } = fullState.towerInk;
  const trust = fullState.setTrust;
  const autoPushEnabled = fullState.towerAuto.enabled;
  const toggleAutoPush = fullState.toggleTowerAuto;
  const idleRate = grandScale ? grandIdleStonesPerMin(best) * readArtifactAggregateBonuses(fullState).idleStonesMult : 0;
  const barrierHint = grandScale ? mortalBarrier(fullState, floor).hint : null;
  const suppression = grandScale ? evaluateRealmSuppression(fullState, floor) : null;
  const cofferView = grandScale ? readCofferEvolutionView(fullState) : null;
  const rushView = grandScale ? readFrontierRushView(fullState) : null;
  const [cofferSheetOpen, setCofferSheetOpen] = useState(false);
  const [rushSheetOpen, setRushSheetOpen] = useState(false);
  const [kitSheetOpen, setKitSheetOpen] = useState(false);
  const nextUnlock = grandScale ? readNextDisclosureMilestones(fullState, 1)[0] : null;
  const pendingBoxes = fullState.heartDemonPool?.pendingBoxes.length ?? 0;
  const cofferHasStarter = Boolean(cofferView && (cofferView.starterEssence > 0 || cofferView.starterReforge > 0));
  const goalReady = (() => {
    const cave = evaluateGameCave(fullState);
    const stats = computeDerivedStats(fullState, cave);
    return cultivationGoal(fullState, stats.caveQiPerSec, cave).ready;
  })();
  const prioritizeBreakthrough = Boolean(suppression && suppression.majorGap >= 1 && goalReady);
  const momentum = useGameStore((s) => Math.floor(s.towerInk.momentum));
  const encountered = useGameStore((s) => s.towerInk.seen.includes(floor));
  const change = useGameStore((s) => s.setPlan);
  const familiar = useGameStore((s) => !report && s.towerInk.conquered.includes(floor));
  const first = useGameStore((s) => !s.realmIndex && !s.reincarnationCount && !s.ascensionCount && !s.bestTowerWave && !s.towerInk.bouts);
  const attachDao = useGameStore((s) => resolveAttachedDao(s, plan.attachedDao));
  const attachTier = useGameStore((s) => (attachDao ? daoTier(s, attachDao) : 0));
  const attachMeta = attachDao ? DAO_ATTACH_META[attachDao] : null;
  const attachTitle = attachDao && attachMeta ? attachMeta.stages[effectiveAttachStage(attachDao, attachTier) - 1].title : '';
  const showKitDrawer = kitSheetOpen || guide?.anchor === 'tower-imprint';
  const power = useGameStore((s) => battlePower(computeDerivedStats(s)));
  const dose = doseCountFor(floor);

  const roleNames: Record<string, string> = {
    blitz: '常规',
    formation: '阵型',
    elite: '精英',
    anomaly: '机缘',
    miniboss: '头目',
    hardwall: '强敌',
    domain_boss: '镇域妖王',
  };
  const heading = grandRef
    ? roleNames[grandRef.role] ?? '常规'
    : floor >= ABYSS_START
      ? '深渊'
      : region.gate && !encountered
        ? '初见'
        : floor <= best
          ? '旧关'
          : region.boss
            ? '首领'
            : '常规';
  const domainLabel = grandDomain ? grandDomain.name : grandRef?.abyss ? `深渊第 ${grandRef.domain - 12} 域` : region.domain;
  const foeName = grandRef ? grandEcologyFor(grandRef).title : region.enemy;
  const isBossStage = grandRef ? (grandRef.isMiniBoss || grandRef.isHardWall || grandRef.isDomainBoss) : region.boss;
  const stageText = grandRef ? grandRef.label : String(floor);

  const primaryVerb = grandRef
    ? floor <= best
      ? `重闯 ${grandRef.label}`
      : floor === GRAND_ABYSS_START
        ? '直闯深渊'
        : '无缝连闯'
    : floor <= best
      ? '再次挑战'
      : floor === 1
        ? '挑战锁妖塔'
        : `挑战第 ${floor} 层`;

  const primaryConsequence = [
    grandRef && floor > best && floor !== GRAND_ABYSS_START ? grandRef.label : undefined,
    !first ? (plan.auto ? '托管' : '亲控') : undefined,
    dose > 0 ? `耗丹 ${dose} 枚` : undefined,
  ].filter(Boolean).join(' · ');

  // Single priority micro-status line (05 §4.1: blocker > risk/suppression > progress > unlock)
  const renderMicroStatus = () => {
    if (barrierHint) {
      return (
        <OneLine
          kind="blocker"
          value={barrierHint}
          dataAttrs={{ 'data-v11': 'mortal-barrier' }}
          action={
            <Action
              tone="secondary"
              size="compact"
              verb="镇世碑"
              onIntent={() => openSheet('shell:world-boss')}
            />
          }
        />
      );
    }
    if (suppression) {
      const kind = suppression.majorGap >= 1 ? 'risk' : suppression.tone === 'jade' ? 'progress' : 'info';
      return (
        <OneLine
          kind={kind}
          value={suppression.majorGap >= 1 ? `敌 · ${suppression.enemyRealmLabel}` : suppression.badgeText}
          reason={rushView && rushView.remaining > 0 ? `蓄势余 ${rushView.remaining} 关` : undefined}
          dataAttrs={{ 'data-v12': 'realm-suppression', 'data-suppression-kind': suppression.kind }}
          action={
            <>
              {rushView && rushView.crossing && rushView.remaining <= 0 && (
                <Action
                  tone="secondary"
                  size="compact"
                  verb={rushView.ready ? '蓄势就绪' : '越境蓄势'}
                  dataAttrs={{ 'data-v13': 'open-frontier-rush' }}
                  onIntent={() => setRushSheetOpen(true)}
                />
              )}
              {suppression.majorGap >= 1 && (
                <Action
                  tone={prioritizeBreakthrough ? 'rite' : 'secondary'}
                  size="compact"
                  verb={prioritizeBreakthrough ? '破境消压' : '去修行'}
                  onIntent={() => navigateTo('meridian')}
                />
              )}
            </>
          }
        />
      );
    }
    if (best >= limit) {
      return <OneLine kind="info" value="此境已至顶层" />;
    }
    if (momentum > 0 && !grandScale) {
      return <OneLine kind="progress" value={`剑势 +${momentum}`} />;
    }
    return null;
  };

  return (
    <div
      className="wd-scroll-layout"
      data-ui="v16"
      data-scene="combat"
      data-tower-floor={floor}
      data-king={isBossStage}
      data-return={!!report}
    >
      <TowerMorningSky domain={grandRef ? Math.min(12, grandRef.domain) : region.domainId} />

      {/* Desktop Left Rail (256px): Routes & Atlas shortcuts */}
      <aside data-local-scroll="" className="wd-scroll-left" aria-label="演武目录">
        {!first && <TowerWays current={route} onChoose={onRoute} />}
        <div className="wd-rail-card">
          <span className="wd-t1" style={{ color: 'var(--wd-ochre)', fontWeight: 700 }}>塔中卷录</span>
          {!first && (
            <button type="button" className="wd-rail-btn" data-tower="atlas" onClick={() => openSheet('combat:atlas')}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--wd-space-8)' }}>
                <Compass size={16} aria-hidden="true" />
                <span>塔图选关</span>
              </span>
              <ChevronRight size={15} aria-hidden="true" />
            </button>
          )}
          <button type="button" className="wd-rail-btn" data-tower="milestones" onClick={() => openSheet('combat:milestones')}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--wd-space-8)' }}>
              <Stamp size={16} aria-hidden="true" />
              <span>首通封赏</span>
            </span>
            <ChevronRight size={15} aria-hidden="true" />
          </button>
          {nextUnlock && (
            <button
              type="button"
              className="wd-rail-btn"
              data-v12="next-unlock-strip"
              onClick={() => openSheet('shell:future-horizon')}
            >
              <span>
                <span style={{ display: 'block' }}>{nextUnlock.spec.name}</span>
                <span className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>{nextUnlock.progressHint}</span>
              </span>
              <ChevronRight size={15} aria-hidden="true" />
            </button>
          )}
        </div>
      </aside>

      {/* Center Stage (Mobile 100% / Desktop 704px) */}
      <div className="wd-scroll-center">
        {report ? (
          <Report {...props} report={report} />
        ) : (
          <>
            <div className="wd-tower-stage-core">
              <div />
              <div className="wd-tower-centerpiece">
                <div className="wd-tower-island" aria-hidden="true">
                  <div className="wd-tower-sun-halo" />
                  <img
                    src={(() => {
                      const d = Math.max(1, Math.min(14, grandRef ? grandRef.domain : region.domainId));
                      return d === 1 ? '/art/summit/combat.webp' : `/art/summit/combat-${String(d).padStart(2, '0')}.webp`;
                    })()}
                    alt=""
                    className="wd-tower-island-art"
                    draggable={false}
                  />
                </div>

                <button
                  type="button"
                  className="wd-tower-gate-plaque"
                  data-tower="floor"
                  aria-label={`${domainLabel}，第 ${stageText} 关，对手 ${foeName}${first ? '，入塔' : '，点开塔图'}`}
                  onClick={() => first ? start(floor) : openSheet('combat:atlas')}
                >
                  <span className="wd-tower-domain-row">
                    <TowerBadge floor={floor} size={20} />
                    <span>{domainLabel}</span>
                    <span className="wd-tower-role-tag" data-boss={isBossStage ? 'true' : undefined}>
                      {heading}
                    </span>
                  </span>
                  <strong className="wd-tower-floor-num wd-num">{stageText}</strong>
                  <span className="wd-tower-foe-row">
                    <span>{foeName}</span>

                  </span>
                </button>

                <div className="wd-tower-flanks">
                  <div>
                    {!first && grandScale && best > 0 && (
                      <button
                        type="button"
                        className="wd-flank-seal"
                        data-v12="tower-coffer"
                        onClick={() => setCofferSheetOpen(true)}
                        aria-label={`${cofferView?.name ?? '聚宝盆'}，每分产 ${formatNumber(idleRate)} 灵石`}
                      >
                        <img src={MOUNTAIN_ART_PATHS.cofferVessel} alt="" aria-hidden="true" draggable={false} />
                        <span className="wd-t1 wd-num" data-v9="idle-rate">{formatNumber(idleRate)}/分</span>
                        {(pendingBoxes > 0 || cofferHasStarter) && (
                          <span className="wd-signal-pip" data-signal="gold" aria-hidden="true" />
                        )}
                      </button>
                    )}
                  </div>

                  <div>
                    {grandScale && floor <= Math.min(best + 1, limit) && (
                      <PracticeEntry floor={floor} plan={plan} flank />
                    )}
                  </div>
                </div>
              </div>

              <div className="wd-tower-status-slot">
                {renderMicroStatus()}
              </div>
            </div>

            {/* Bottom 80px Action Band (<= 3 targets) */}
            <div className="wd-tower-action-band" data-solo={first ? 'true' : undefined}>
              {!first && (
                <Action
                  tone="secondary"
                  size="compact"
                  verb="配置"
                  ariaExpanded={showKitDrawer}
                  dataAttrs={{ 'data-tower': 'options' }}
                  onIntent={() => setKitSheetOpen(true)}
                />
              )}

              {prioritizeBreakthrough ? (
                <Action
                  tone="rite"
                  fullWidth
                  verb="去修行"
                  consequence="破境可消道压"
                  onIntent={() => navigateTo('meridian')}
                />
              ) : (
                <Action
                  tone="battle"
                  fullWidth
                  icon={<Swords size={18} aria-hidden="true" />}
                  verb={primaryVerb}
                  consequence={primaryConsequence || undefined}
                  dataAttrs={{
                    'data-tutorial': 'challenge',
                    'data-guide': guide?.anchor === 'abyss-enter' ? 'abyss-enter' : 'tower-enter',
                  }}
                  onIntent={() => start(floor)}
                />
              )}

              {!first && (
                prioritizeBreakthrough ? (
                  <Action
                    tone="secondary"
                    size="compact"
                    verb="仍连闯" price={dose ? `耗丹 ${dose} 枚` : undefined}
                    dataAttrs={{ 'data-tutorial': 'challenge', 'data-guide': 'tower-enter' }}
                    onIntent={() => start(floor)}
                  />
                ) : (
                  <Action
                    tone="secondary"
                    size="compact"
                    icon={<ScrollText size={16} aria-hidden="true" />}
                    verb="整备"
                    dataAttrs={{ 'data-tower': 'prepare' }}
                    onIntent={openKit}
                  />
                )
              )}
            </div>
          </>
        )}
      </div>

      {/* Desktop Right Desk (320-384px): Live build & tower ledger */}
      <aside data-local-scroll="" className="wd-scroll-right" aria-label="塔前配置玉简">
        <JadeLedger
          mode="inline"
          subject="当前战阵"
          snapshot={`战力 ${formatNumber(power)} · 第 ${stageText} 关`}
          sections={[
            {
              id: 'kit',
              title: '兵形与操控',
              content: (
                <div style={{ display: 'grid', gap: 'var(--wd-space-8)' }}>
                  <p className="wd-t2">
                    {ARTS[plan.form].name} · {STANCES[plan.stance]}式 · {plan.auto ? '托管' : '亲控'}
                  </p>
                  {attachMeta && (
                    <p className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>
                      附身：{attachMeta.shortName} {attachTier}重【{attachTitle}】
                    </p>
                  )}
                  {!first && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--wd-space-8)' }}>
                      <Action
                        tone="secondary"
                        size="compact"
                        icon={plan.auto ? <Wind size={15} aria-hidden="true" /> : <Hand size={15} aria-hidden="true" />}
                        verb={plan.auto ? '切亲控' : '切托管'}
                        pressed={plan.auto}
                        dataAttrs={{ 'data-tower': 'auto' }}
                        onIntent={() => change({ ...plan, auto: !plan.auto })}
                      />
                      <Action
                        tone="secondary"
                        size="compact"
                        verb="调招与附身"
                        onIntent={() => setKitSheetOpen(true)}
                      />
                    </div>
                  )}
                </div>
              ),
            },
            ...(best > 0
              ? [{
                  id: 'progress',
                  title: '已破与产速',
                  content: (
                    <div style={{ display: 'grid', gap: 'var(--wd-space-8)' }} className="wd-t2 wd-num">
                      <p>已破至 {grandScale ? toGrandStageRef(best).label : `第 ${best} 层`}</p>
                      {grandScale && <p>挂机灵石：{formatNumber(idleRate)} / 分</p>}
                      {best > imprinted && (
                        <Action
                          tone="rite"
                          size="compact"
                          verb={`拓印第 ${best} 层`}
                          dataAttrs={{ 'data-guide': 'tower-imprint' }}
                          onIntent={imprint}
                        />
                      )}
                      {familiar && !grandScale && (
                        <Action
                          tone="secondary"
                          size="compact"
                          verb="快速扫过"
                          dataAttrs={{ 'data-tower': 'sprint' }}
                          onIntent={sprint}
                        />
                      )}
                    </div>
                  ),
                }]
              : []),
          ]}
        >
          {grandScale && <HeartDemonBar onOpenBoxes={onOpenBoxes} />}
        </JadeLedger>
      </aside>

      {/* Mobile / Explicit Kit SilkScroll (P06) */}
      {showKitDrawer && (
        <SilkScroll
          title="塔前配置"
          eyebrow={`${domainLabel} · 第 ${stageText} 关`}
          purpose="brief"
          onClose={() => setKitSheetOpen(false)}
          actions={
            <>
              <Action tone="secondary" size="compact" verb="换装整备" onIntent={() => { setKitSheetOpen(false); openKit(); }} />
              <Action tone="battle" size="compact" verb="收起" onIntent={() => setKitSheetOpen(false)} />
            </>
          }
        >
          <Discipline plan={plan} />

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--wd-space-8)' }}>
            <Action
              tone="secondary"
              size="compact"
              icon={plan.auto ? <Wind size={15} aria-hidden="true" /> : <Hand size={15} aria-hidden="true" />}
              verb={plan.auto ? '托管中' : '亲控中'}
              pressed={plan.auto}
              dataAttrs={{ 'data-tower': 'auto' }}
              onIntent={() => change({ ...plan, auto: !plan.auto })}
            />
            {attachMeta && (
              <Action
                tone="secondary"
                size="compact"
                verb={`附身 · ${attachMeta.shortName} ${attachTier}重`}
                dataAttrs={{ 'data-tower': 'dao-attach' }}
                onIntent={() => { setKitSheetOpen(false); openKit(); }}
              />
            )}
            <Action
              tone="secondary"
              size="compact"
              icon={<Stamp size={15} aria-hidden="true" />}
              verb="首通封赏"
              dataAttrs={{ 'data-tower': 'milestones' }}
              onIntent={() => { setKitSheetOpen(false); openSheet('combat:milestones'); }}
            />
            {!first && (
              <Action
                tone="secondary"
                size="compact"
                icon={<Compass size={15} aria-hidden="true" />}
                verb="塔图"
                dataAttrs={{ 'data-tower': 'atlas' }}
                onIntent={() => { setKitSheetOpen(false); openSheet('combat:atlas'); }}
              />
            )}
            {best > imprinted && (
              <Action
                tone="rite"
                size="compact"
                verb={`拓印第 ${best} 层`}
                dataAttrs={{ 'data-guide': 'tower-imprint' }}
                onIntent={imprint}
              />
            )}
            {requested === floor && (
              <Action
                tone="secondary"
                size="compact"
                pressed={trusted === floor}
                verb={trusted === floor ? '已托此关' : '托战此关'}
                dataAttrs={{ 'data-tower': 'trust' }}
                onIntent={() => trust(floor, trusted !== floor)}
              />
            )}
            {floor <= best ? (
              <Action
                tone="secondary"
                size="compact"
                verb="回前沿"
                dataAttrs={{ 'data-tower': 'frontier' }}
                onIntent={() => { setKitSheetOpen(false); lobby(null); }}
              />
            ) : best > 0 ? (
              <Action
                tone="secondary"
                size="compact"
                pressed={autoPushEnabled}
                verb={autoPushEnabled ? '离塔续行' : '离塔暂歇'}
                dataAttrs={{ 'data-tower': 'progress' }}
                onIntent={toggleAutoPush}
              />
            ) : null}
          </div>

          {grandScale && <HeartDemonBar onOpenBoxes={() => { setKitSheetOpen(false); onOpenBoxes?.(); }} />}
        </SilkScroll>
      )}

      {cofferSheetOpen && (
        <CofferEvolutionSheet
          onClose={() => setCofferSheetOpen(false)}
          onOpenBoxes={onOpenBoxes}
          onOpenChests={() => openSheet('shell:chests')}
        />
      )}
      {rushSheetOpen && (
        <FrontierRushSheet
          onClose={() => setRushSheetOpen(false)}
          onJumpCultivation={() => navigateTo('meridian')}
        />
      )}
    </div>
  );
}
