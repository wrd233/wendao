import { PracticeEntry } from './PracticeEntry';
import { TowerBadge } from '../../visuals/Badges';
import { lazy, useState, memo, Suspense, useEffect, useRef } from 'react';
import './towerThreshold.css';
import { ChevronRight, Compass, Feather, Gem, Hand, Mountain, ScrollText, Sparkles, Stamp, Swords, Wind } from 'lucide-react';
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
import { PowerBadge, RedDotBadge } from '../../gameUi';
import { battlePower } from '../../../engine/arenaRules';
import { computeDerivedStats } from '../../../engine/modifierEngine';
import { useSceneUi } from '../../layout/SceneUi';
import { washLandscape } from '../../towerInk/landscape';
import type { Passage } from './approach';

// A lost slip of paper must not bar the way into the tower.
const ExplorationSign = lazy(() => import('./exploration/ExplorationSign').catch(() => ({ default: () => null })));

const ROUTES = [
  { id: 'climb', name: '登塔', Icon: Mountain },
  { id: 'suppress', name: '镇妖', Icon: Stamp },
  { id: 'explore', name: '探幽', Icon: Compass },
  { id: 'dream', name: '幻境', Icon: Sparkles },
] as const;
export type TowerRoute = typeof ROUTES[number]['id'];

export function TowerWays({ current, onChoose }: {current: TowerRoute; onChoose: (route: TowerRoute) => void}) {
  const guarding = useGameStore(s => s.towerInk.suppression);
  return <nav className="vt-ways" aria-label="锁妖塔去处">
    {ROUTES.map(({id, name, Icon}) => <button type="button" key={id} data-route={id}
      aria-current={current === id ? 'page' : undefined} onClick={() => onChoose(id)}>
      <Icon aria-hidden="true" size={17} />{name}
      {id === 'suppress' && guarding && <i aria-label="驻守中">守</i>}
      {id === 'explore' && <Suspense fallback={null}><ExplorationSign /></Suspense>}
    </button>)}
  </nav>;
}

/** The same pigments as the duel. The still landscape is painted once, not on each store tick. */
const TowerSky = memo(function TowerSky({ domain }: {domain: number}) {
  const sky = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (sky.current) washLandscape(sky.current, domain);
  }, [domain]);
  return <div className="vt-sky" aria-hidden="true">
    <canvas ref={sky} width={1920} height={1152} />
    <div className="vt-halo">
      <svg viewBox="0 0 300 300" fill="none" stroke="currentColor">
        <circle cx="150" cy="150" r="148" opacity=".26"/>
        <circle cx="150" cy="150" r="142" strokeDasharray="1 7.26" strokeWidth="4"/>
        <circle cx="150" cy="150" r="136" strokeWidth=".7"/>
        {[0, 60, 120, 180, 240, 300].map(a => <path key={a} d="M144 13L150 3L156 13L150 23Z"
          transform={'rotate(' + a + ' 150 150)'} fill="#192826"/>)}
      </svg>
      <img src="/art/summit/combat.webp" alt="" draggable={false} />
    </div>
    <div className="vt-veil" />
  </div>;
});

const Forms = lazy(() => import('../../swordDeck/TowerForms'));

export function Discipline({ plan }: {plan: TowerPlan}) {
  return <Suspense fallback={<div className="vt-await" role="status">候剑鸣…</div>}>
    <Forms plan={plan} />
  </Suspense>;
}

function Dose({ floor }: {floor: number}) {
  const count = useGameStore(s => s.battlePillSlots.some(Boolean) ? inkMedicine(s, floor).spent.length : 0);
  return count > 0 ? <small>起手耗丹 {count} 枚</small> : null;
}

interface ThresholdProps {
  plan: TowerPlan;
  floor: number;
  limit: number;
  report: Passage | null;
  start: (floor: number) => void;
  lobby: (floor: number | null) => void;
  sprint: () => void;
  openKit: () => void;
  onRoute: (route: TowerRoute) => void;
  onOpenBoxes?: () => void;
}

function Report({ report, start, lobby, limit, onRoute }: Omit<ThresholdProps, 'report'> & {report: Passage}) {
  const { setup, spoils: { gains, milestone } } = report;
  const floor = setup.floor;
  const atLimit = floor >= limit;
  const best = useGameStore(s => s.bestTowerWave);
  const { openSheet, navigateTo } = useSceneUi();
  const canAscend = useGameStore(s => s.unlockedSystems.includes('prestige'));
  return <section className="vt-report ink-enter" data-outcome="sprint" aria-label="此行所见">
    <div className="vt-story" aria-live="polite" data-local-scroll>
      <p className="vt-kicker">第 {floor} 层 · {setup.enemy.name}</p>
      <h3>循迹而过</h3>
      <p>依旧日招式穿过此地，未动战备丹。</p>
      {gains.length > 0 && <p className="vt-gains">{gains.join('　')}</p>}
      {milestone && <button type="button" className="vt-prize" onClick={() => openSheet('combat:milestones')}>
        <Gem aria-hidden="true" size={17} />首破秘宝 · {milestone.title} <ChevronRight aria-hidden="true" size={15}/>
      </button>}
      {floor === 5 && <button type="button" className="vt-prize" onClick={() => onRoute('explore')}>
        <Feather aria-hidden="true" size={17}/> 潭心有异光 · 去探幽 <ChevronRight size={15} aria-hidden="true" />
      </button>}
      {atLimit && <p>{towerWorldLimitHint(limit)}</p>}
    </div>
    <div className="vt-actions">
      <button type="button" className="vt-side" data-tower="lobby" onClick={() => lobby(null)}>回塔前</button>
      {atLimit && canAscend
        ? <button type="button" className="vt-enter" data-tower="ascend" onClick={() => navigateTo('prestige')}>前往飞升</button>
        : <button type="button" className="vt-enter" data-tower={atLimit ? 'retry' : 'next'} onClick={() => start(atLimit ? floor : floor + 1)}>
          <span>{atLimit ? '再战此关' : '续战 · 第 ' + (floor + 1) + ' 层'}<Dose floor={atLimit ? floor : floor + 1} /></span>
          <ChevronRight size={17} aria-hidden="true" />
        </button>}
      <button type="button" className="vt-side" data-tower="rematch" onClick={() => lobby(floor)}>
        {floor < best ? '再临旧地' : '原敌试招'}
      </button>
    </div>
  </section>;
}

function Footer({ floor, report, openKit, lobby }: ThresholdProps) {
  const { openSheet } = useSceneUi();
  const best = useGameStore(s => s.bestTowerWave);
  const imprinted = useGameStore(s => s.imprintedSweepWave);
  const imprint = useGameStore(s => s.imprintBestWave);
  const {requested, trusted} = useGameStore(s => s.towerInk);
  const trust = useGameStore(s => s.setTrust);
  const enabled = useGameStore(s => s.towerAuto.enabled);
  const toggle = useGameStore(s => s.toggleTowerAuto);
  return <div className="vt-footer">
    <button type="button" data-tower="milestones" onClick={() => openSheet('combat:milestones')}>
      <Stamp size={16} aria-hidden="true" />首通奖励
    </button>
    {best > imprinted && <button type="button" className="vt-imprint" style={{ position: 'relative' }} data-guide="tower-imprint" onClick={imprint}>
      拓印第 {best} 层
      <RedDotBadge />
    </button>}
    {requested === floor && <button type="button" data-tower="trust" aria-pressed={trusted === floor}
      onClick={() => trust(floor, trusted !== floor)}>{trusted === floor ? '已托此关' : '托战此关'}</button>}
    {report && <button type="button" data-tower="prepare" onClick={openKit}><ScrollText size={16} aria-hidden="true"/>调装</button>}
    {!report && (floor <= best
      ? <button type="button" data-tower="frontier" onClick={() => lobby(null)}>回前沿</button>
      : best > 0 ? <button type="button" data-tower="progress" aria-pressed={enabled}
        onClick={toggle}>{enabled ? '离塔续行' : '离塔暂歇'}</button> : null)}
    {!report && <button type="button" data-tower="atlas" onClick={() => openSheet('combat:atlas')}>
      <Compass size={16} aria-hidden="true" />塔图
    </button>}
  </div>;
}

export function TowerThreshold(props: ThresholdProps) {
  const { floor, plan, report, start, sprint, openKit, limit, onOpenBoxes } = props;
  const grandScale = useGameStore(s => s.grandTowerScale === 600);
  const grandRef = grandScale ? toGrandStageRef(floor) : null;
  const grandDomain = grandRef ? GRAND_DOMAINS[grandRef.domain - 1] : null;
  const region = towerRegion(floor);
  const last = Math.min(limit, Math.ceil(floor / 5) * 5);
  const { guide, openSheet, navigateTo } = useSceneUi();
  const fullState = useGameStore();
  const best = fullState.bestTowerWave;
  const idleRate = grandScale ? grandIdleStonesPerMin(best) * readArtifactAggregateBonuses(fullState).idleStonesMult : 0;
  const barrierHint = grandScale ? mortalBarrier(fullState, floor).hint : null;
  const suppression = grandScale ? evaluateRealmSuppression(fullState, floor) : null;
  const cofferView = grandScale ? readCofferEvolutionView(fullState) : null;
  const rushView = grandScale ? readFrontierRushView(fullState) : null;
  const [cofferSheetOpen, setCofferSheetOpen] = useState(false);
  const [rushSheetOpen, setRushSheetOpen] = useState(false);
  const nextUnlock = grandScale ? readNextDisclosureMilestones(fullState, 1)[0] : null;
  const pendingBoxes = fullState.heartDemonPool?.pendingBoxes.length ?? 0;
  const cofferHasStarter = Boolean(cofferView && (cofferView.starterEssence > 0 || cofferView.starterReforge > 0));
  const goalReady = (() => {
    const cave = evaluateGameCave(fullState);
    const stats = computeDerivedStats(fullState, cave);
    return cultivationGoal(fullState, stats.caveQiPerSec, cave).ready;
  })();
  const prioritizeBreakthrough = Boolean(suppression && suppression.majorGap >= 1 && goalReady);
  const momentum = useGameStore(s => Math.floor(s.towerInk.momentum));
  const encountered = useGameStore(s => s.towerInk.seen.includes(floor));
  const change = useGameStore(s => s.setPlan);
  const familiar = useGameStore(s => !report && s.towerInk.conquered.includes(floor));
  const [expanded, toggle] = useState(false);
  const first = useGameStore(s=>!s.realmIndex && !s.reincarnationCount && !s.ascensionCount && !s.bestTowerWave && !s.towerInk.bouts);
  const attachDao = useGameStore(s => resolveAttachedDao(s, plan.attachedDao));
  const attachTier = useGameStore(s => attachDao ? daoTier(s, attachDao) : 0);
  const attachMeta = attachDao ? DAO_ATTACH_META[attachDao] : null;
  const attachTitle = attachDao && attachMeta ? attachMeta.stages[effectiveAttachStage(attachDao, attachTier) - 1].title : '';
  const show = expanded || guide?.anchor === 'tower-imprint';
  const power = useGameStore(s => battlePower(computeDerivedStats(s)));
  const roleNames: Record<string, string> = {
    blitz: '割草疾行', formation: '阵型对抗', elite: '精英突袭', anomaly: '机缘变数',
    miniboss: '镇阶头目', hardwall: '硬墙试炼', domain_boss: '镇域大妖王',
  };
  const heading = grandRef
    ? roleNames[grandRef.role] ?? '下一关'
    : floor >= ABYSS_START ? '深渊' : region.gate && !encountered ? '初见' : floor <= best ? '已通关' : region.boss ? '首领关' : '下一关';
  const domainLabel = grandDomain ? grandDomain.name : grandRef?.abyss ? `深渊第 ${grandRef.domain - 12} 域` : region.domain;
  const foeName = grandRef?.isDomainBoss && grandDomain ? grandDomain.bossName : region.enemy;
  const isBossStage = grandRef ? (grandRef.isMiniBoss || grandRef.isHardWall || grandRef.isDomainBoss) : region.boss;
  return <div className="vt-gate ink-enter" data-tower-floor={floor} data-king={isBossStage} data-return={!!report}>
    <TowerSky domain={grandRef ? Math.min(14, grandRef.domain) : region.domainId} />
    {report ? <Report {...props} report={report} /> : <>
      <div className="vt-scape">
        <button type="button" className="vt-place" disabled={first} aria-label={'查看塔图 · ' + domainLabel} onClick={() => openSheet('combat:atlas')}>
          <TowerBadge floor={floor} size={38} /><strong>{domainLabel}</strong><i>{heading}</i>
        </button>
        <div className="gt-scape-top-pills">
          <PowerBadge power={power} compact />
          {grandScale && best > 0 && (
            <span className="ink-tag ink-tag-jade" data-v9="idle-rate">挂机 {formatNumber(idleRate)} 石/分</span>
          )}
        </div>
        <button type="button" className="vt-level" disabled={first} data-tower="floor" onClick={() => openSheet('combat:atlas')}>
          <span>第</span><b>{grandRef ? grandRef.label : floor}</b><span>{grandRef ? '关' : '层'}</span>
        </button>
        <div className="vt-foe">
          <strong>{foeName}</strong>
          <span>{grandRef
            ? (grandRef.isDomainBoss ? '镇域守门大妖王 · 破境后返场可享境界威压' : `不停顿无缝连闯 · 通关即刻抬升挂机产速`)
            : region.boss ? (floor === 5 ? '白光闪过时格挡，红圈合拢前闪避' : region.phase) :
            '连闯至第 ' + last + ' 层首领 · ' + towerRegion(last).enemy}</span>
        </div>
        {momentum > 0 && !grandScale && <span className="vt-credit">剑势 +{momentum}</span>}
        {familiar && !grandScale && <button type="button" className="vt-shortcut" data-tower="sprint" onClick={sprint}>
          <Wind size={17} aria-hidden="true" />快速扫过
        </button>}
      </div>
      {grandScale && !show && (
        <div className="gt-threshold-dock">
          {nextUnlock && (
            <button
              type="button"
              className="fd-tower-disclosure-strip"
              data-v12="next-unlock-strip"
              onClick={() => openSheet('shell:future-horizon')}
            >
              <span>下一解锁 · <strong>{nextUnlock.spec.name}</strong></span>
              <small>{nextUnlock.progressHint}</small>
              <em aria-hidden="true">▸</em>
            </button>
          )}
          {suppression && (
            <div
              className={`fd-suppression-pill is-${suppression.tone}`}
              data-v12="realm-suppression"
              data-suppression-kind={suppression.kind}
              title={suppression.detailText}
              role="status"
            >
              <span>敌境：{suppression.enemyRealmLabel}</span>
              <span>·</span>
              <strong>{suppression.badgeText}</strong>
              {rushView && rushView.remaining > 0 ? (
                <span className="fd-rush-active-tag" data-v13="rush-active">
                  蓄势余 {rushView.remaining} 关
                </span>
              ) : rushView && rushView.crossing ? (
                <button
                  type="button"
                  className="fd-suppression-jump"
                  data-v13="open-frontier-rush"
                  onClick={() => setRushSheetOpen(true)}
                >
                  {rushView.ready ? '越境蓄势·就绪' : '越境蓄势'}
                </button>
              ) : null}
              {suppression.majorGap >= 1 && (
                <button
                  type="button"
                  className={`fd-suppression-jump${prioritizeBreakthrough ? ' glow-gold-ready' : ''}`}
                  onClick={() => navigateTo('meridian')}
                >
                  {prioritizeBreakthrough ? '破境消压' : '去修行'}
                </button>
              )}
            </div>
          )}
          {barrierHint && (
            <div className="vt-mortal-barrier" data-v11="mortal-barrier" role="status">
              <span className="vt-mortal-barrier-text">{barrierHint}</span>
              <button
                type="button"
                className="vt-mortal-barrier-btn"
                onClick={() => openSheet('shell:world-boss')}
              >
                前往镇世碑
              </button>
            </div>
          )}
          <HeartDemonBar onOpenBoxes={onOpenBoxes} />
        </div>
      )}
      {show && <Discipline plan={plan} />}
      {show && attachMeta && (
        <button type="button" className="vt-dao-pill" data-tower="dao-attach" onClick={openKit}>
          <span>当前附身 · <strong>{attachMeta.shortName} {attachTier}重</strong>【{attachTitle}】</span>
          <small>点击切换</small>
        </button>
      )}
      {grandScale && floor <= Math.min(best+1,limit) && <PracticeEntry floor={floor} plan={plan}/>}
      <div className="vt-actions">
        {!first && grandScale && best > 0 && !show && (
          <button
            type="button"
            className="fd-tower-coffer-btn"
            data-v12="tower-coffer"
            onClick={() => setCofferSheetOpen(true)}
            aria-label={`${cofferView?.name ?? '聚宝盆'}，每分产 ${formatNumber(idleRate)} 灵石`}
          >
            <img src={MOUNTAIN_ART_PATHS.cofferVessel} alt="" aria-hidden="true" draggable={false} />
            <span>
              <strong>{cofferView?.name ?? '聚宝盆'}</strong>
              <small className="num-tabular">{formatNumber(idleRate)}/分</small>
            </span>
            {(pendingBoxes > 0 || cofferHasStarter) && (
              <RedDotBadge show count={pendingBoxes > 0 ? pendingBoxes : undefined} />
            )}
          </button>
        )}
        {!first && <button type="button" className="vt-side" data-tower="options" aria-expanded={show}
          onClick={() => toggle(!expanded)}>{show ? '收起' : '配置'}</button>}
        {show && <button type="button" className="vt-side" data-tower="auto" aria-pressed={plan.auto}
          onClick={() => change({...plan, auto: !plan.auto})}>
          {plan.auto ? <Wind size={17} aria-hidden="true" /> : <Hand size={17} aria-hidden="true" />}
          {plan.auto ? '自动战斗' : '手动操作'}
        </button>}
        <button type="button" className={`vt-enter afk-btn-gem${!prioritizeBreakthrough ? ' glow-gold-ready' : ''}`} data-tutorial="challenge" data-guide={guide?.anchor === 'abyss-enter' ? 'abyss-enter' : 'tower-enter'}
          onClick={() => start(floor)}>
          <Swords size={18} aria-hidden="true" />
          <span>{grandRef
            ? (floor <= best ? `重闯第 ${grandRef.label} 关` : floor === 1 ? '无缝连闯 · 1-1' : floor === GRAND_ABYSS_START ? '直闯混沌深渊' : `无缝连闯 · ${grandRef.label}`)
            : (floor <= best ? '再次挑战' : floor === 1 ? '挑战锁妖塔' : floor === ABYSS_START ? '挑战深渊' : '挑战第 ' + floor + ' 层')}
            <small>{first ? '' : plan.auto ? '自动' : '手动'}</small><Dose floor={floor} /></span>
        </button>
        {show && <button type="button" className="vt-side" data-tower="prepare" onClick={openKit}>
          <ScrollText size={17} aria-hidden="true" />换装
        </button>}
      </div>
      {best >= limit && <span className="vt-limit">此境已至顶层</span>}
    </>}
    {(report || show) && <Footer {...props} />}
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
  </div>;
}
