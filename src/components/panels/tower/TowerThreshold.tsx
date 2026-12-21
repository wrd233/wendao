import { lazy, useState, memo, Suspense, useEffect, useRef } from 'react';
import './towerThreshold.css';
import { ChevronRight, Compass, Feather, Gem, Hand, Mountain, ScrollText, Sparkles, Stamp, Swords, Wind } from 'lucide-react';
import { ABYSS_START } from '../../../data/abyss';
import { inkMedicine, towerRegion, type TowerPlan } from '../../../engine/towerFusion';
import { towerWorldLimitHint } from '../../../engine/combat/runRules';
import { useWorldStore as useGameStore } from '../../../store/worldStore';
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
      <Stamp size={16} aria-hidden="true" />镇妖碑
    </button>
    {best > imprinted && <button type="button" className="vt-imprint" data-guide="tower-imprint" onClick={imprint}>
      拓印 {best} 层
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
  const { floor, plan, report, start, sprint, openKit, limit } = props;
  const region = towerRegion(floor);
  const last = Math.min(limit, Math.ceil(floor / 5) * 5);
  const { guide, openSheet, dismissGuide } = useSceneUi();
  const best = useGameStore(s => s.bestTowerWave);
  const momentum = useGameStore(s => Math.floor(s.towerInk.momentum));
  const encountered = useGameStore(s => s.towerInk.seen.includes(floor));
  const change = useGameStore(s => s.setPlan);
  const familiar = useGameStore(s => !report && s.towerInk.conquered.includes(floor));
  const [practice,drill]=useState(0);
  const [expanded, toggle] = useState(false);
  const first = useGameStore(s=>!s.realmIndex && !s.reincarnationCount && !s.ascensionCount && !s.bestTowerWave && !s.towerInk.bouts);
  const show = expanded || guide?.anchor === 'tower-imprint';
  const heading = floor >= ABYSS_START ? '深渊' : region.gate && !encountered ? '初见' : floor <= best ? '旧地' : region.boss ? '王关' : '前路';
  if(practice && !report)return <section className="vt-rehearse" onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();drill(0)}}}>
    <small>塔前拆招 · 不入战，不耗丹</small>
    <svg viewBox="0 0 220 88" aria-hidden="true">
      <circle cx="110" cy="60" r="9" fill="#80dbc0"/>
      {practice===1?<path d="M101 32a30 30 0 1 0 18 0" fill="none" stroke="#ef9678" strokeWidth="4"/>:
       practice===2?<path d="M110 49 101 22 110 27 119 22Z" fill="ivory"/>:
       <path d="M90 44L109 63 137 30" fill="none" stroke="#e9c984" strokeWidth="4"/>}
    </svg>
    <strong aria-live="polite">{practice===1?'红弧将合，极闪出圈':practice===2?'白尖临身，化解来势':'记住两招，入塔试试'}</strong>
    {practice<3&&<div>{['化解','极闪'].map((label,i)=><button key={label} autoFocus={i===2-practice}
      disabled={i!==2-practice} onClick={()=>drill(practice+1)}>{label}</button>)}</div>}
    <button onClick={()=>drill(0)}>{practice===3?'回塔前':'跳过'}</button>
  </section>;
  return <div className="vt-gate ink-enter"  data-tower-floor={floor} data-king={region.boss} data-return={!!report}>
    <TowerSky domain={region.domainId} />
    {report ? <Report {...props} report={report} /> : <>
      <div className="vt-scape">
        <button type="button" className="vt-place" disabled={first} aria-label={'查看塔图 · ' + region.domain} onClick={() => openSheet('combat:atlas')}>
          <strong>{region.domain}</strong><i>{heading}</i>
        </button>
        <button type="button" className="vt-level" disabled={first} data-tower="floor" onClick={() => openSheet('combat:atlas')}>
          <span>第</span><b>{floor}</b><span>层</span>
        </button>
        <div className="vt-foe">
          {!show&&<button type="button" className="vt-study" onClick={()=>{dismissGuide();drill(1)}}>拆招演练</button>}
          <strong>{region.enemy}</strong>
          <span>{region.boss ? (floor === 5 ? '白尖临身时化解，红弧合拢前极闪' : region.phase) :
            '一气登至第 ' + last + ' 层 · ' + towerRegion(last).enemy}</span>
        </div>
        {momentum > 0 && <span className="vt-credit">乘势 {momentum} 息</span>}
        {familiar && <button type="button" className="vt-shortcut" data-tower="sprint" onClick={sprint}>
          <Wind size={17} aria-hidden="true" />熟路速行
        </button>}
      </div>
      {show && <Discipline plan={plan} />}
      <div className="vt-actions">
        {!first && <button type="button" className="vt-side" data-tower="options" aria-expanded={show}
          onClick={() => toggle(!expanded)}>{show ? '收起' : '备战'}</button>}
        {show && <button type="button" className="vt-side" data-tower="auto" aria-pressed={plan.auto}
          onClick={() => change({...plan, auto: !plan.auto})}>
          {plan.auto ? <Wind size={17} aria-hidden="true" /> : <Hand size={17} aria-hidden="true" />}
          {plan.auto ? '神识托管' : '本人亲控'}
        </button>}
        <button type="button" className="vt-enter" data-guide={guide?.anchor === 'abyss-enter' ? 'abyss-enter' : 'tower-enter'}
          onClick={() => start(floor)}>
          <Swords size={17} aria-hidden="true" />
          <span>{floor <= best ? '再战此关' : floor === 1 ? '进入锁妖塔' : floor === ABYSS_START ? '踏入深渊' : '登第 ' + floor + ' 层'}
            <small>{plan.auto ? '托管' : '亲控'}</small><Dose floor={floor} /></span>
        </button>
        {show && <button type="button" className="vt-side" data-tower="prepare" onClick={openKit}>
          <ScrollText size={17} aria-hidden="true" />调装
        </button>}
      </div>
      {best >= limit && <span className="vt-limit">此境已至顶层</span>}
    </>}
    {(report || show) && <Footer {...props} />}
  </div>;
}
