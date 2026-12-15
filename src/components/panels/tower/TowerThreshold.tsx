import { memo, useEffect, useRef } from 'react';
import { ChevronRight, Compass, Feather, Gem, Hand, Mountain, ScrollText, Sparkles, Stamp, Swords, Wind } from 'lucide-react';
import { ABYSS_START } from '../../../data/abyss';
import { inkMedicine, towerRegion, type TowerPlan } from '../../../engine/towerFusion';
import { towerWorldLimitHint } from '../../../engine/combat/runRules';
import { useGameStore } from '../../../store/useGameStore';
import { formatNumber } from '../../../utils/format';
import { useSceneUi } from '../../layout/SceneUi';
import { washLandscape } from '../../towerInk/landscape';
import { ARTS, FORMS, STANCES, artName, encounterNote, opposite, type Passage } from './approach';

const ROUTES = [
  { id: 'climb', name: '登塔', Icon: Mountain },
  { id: 'suppress', name: '镇妖', Icon: Stamp },
  { id: 'explore', name: '探幽', Icon: Compass },
  { id: 'dream', name: '幻境', Icon: Sparkles },
] as const;
export type TowerRoute = typeof ROUTES[number]['id'];

export function TowerWays({ current, onChoose }: {current: TowerRoute; onChoose: (route: TowerRoute) => void}) {
  const guarding = useGameStore(s => s.towerInk.suppression);
  const ready = useGameStore(s => s.bestTowerWave >= 5 && s.towerInk.discoveries.length === 0);
  return <nav className="vt-ways" aria-label="锁妖塔去处">
    {ROUTES.map(({id, name, Icon}) => <button type="button" key={id} data-route={id}
      aria-current={current === id ? 'page' : undefined} onClick={() => onChoose(id)}>
      <Icon aria-hidden="true" size={17} />{name}
      {id === 'suppress' && guarding && <i aria-label="驻守中">守</i>}
      {id === 'explore' && ready && <i aria-label="有新迹">新</i>}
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

const strokes = {
  sword: 'M8 32L13 27M8 21L20 33M13 24L28 7L35 5L33 12L16 27ZM17 24L29 12',
  blade: 'M7 33L15 25M8 20L19 31M12 23Q24 13 31 4L35 16Q24 26 17 28ZM18 23Q25 20 31 14',
  thunder: 'M22 4C9 3 5 15 7 21M29 9Q39 17 32 27M25 6L10 23L19 22L15 36L31 16L22 17Z',
  gu: 'M20 10C10 1 2 8 6 15Q9 21 17 20Q6 23 9 32Q16 35 20 25Q24 35 31 32Q34 23 23 20Q31 21 34 15C38 8 30 1 20 10ZM20 10V27M18 6L16 3M22 6L24 3',
  star: 'M20 6C36 6 41 27 24 34C10 39 1 21 7 15M8 12L28 27L28 9L8 25ZM20 13L22 18L27 20L22 22L20 27L18 22L13 20L18 18Z',
};

function ArtMark({ form }: {form: TowerPlan['form']}) {
  return <svg viewBox="0 0 40 40" aria-hidden="true" className="vt-mark">
    <path d={strokes[form]} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
  </svg>;
}

function Discipline({ plan }: {plan: TowerPlan}) {
  const change = useGameStore(s => s.setPlan);
  const art = ARTS[plan.form];
  return <div className="vt-discipline">
    <div className="vt-forms" role="group" aria-label="兵形">
      {FORMS.map(form => <button type="button" key={form} data-form={form}
        aria-pressed={plan.form === form} onClick={() => change({...plan, form})}>
        <ArtMark form={form} /><span>{ARTS[form].name}</span>
      </button>)}
    </div>
    <div className="vt-stances" role="group" aria-label="甲乙定式">
      {(['A', 'B'] as const).map(stance => <button type="button" key={stance} data-stance={stance}
        aria-pressed={plan.stance === stance} onClick={() => change({...plan, stance})}>
        <strong><i>{STANCES[stance]}</i>{artName({...plan, stance})}</strong>
        <span>{art[stance]}</span>
      </button>)}
    </div>
  </div>;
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
  adapt: (plan: TowerPlan) => void;
  lobby: (floor: number | null) => void;
  sprint: () => void;
  openKit: () => void;
  onRoute: (route: TowerRoute) => void;
}

function Report({ report, start, adapt, lobby, limit, onRoute }: Omit<ThresholdProps, 'report'> & {report: Passage}) {
  const { setup, result, spoils: { gains, milestone, newlyCleared } } = report;
  const floor = setup.floor;
  const won = result?.won ?? true;
  const atLimit = floor >= limit;
  const best = useGameStore(s => s.bestTowerWave);
  const { openSheet, navigateTo } = useSceneUi();
  const canAscend = useGameStore(s => s.unlockedSystems.includes('prestige'));
  const change: TowerPlan = opposite({ form: setup.form, stance: setup.stance, auto: setup.auto });
  const next = floor + 1;
  const art = ARTS[setup.form];
  const again = !won || atLimit;
  return <section className="vt-report" data-outcome={!result ? 'sprint' : won ? 'win' : 'loss'} aria-label="此战所见"
    data-remaining-hp={result?.hp} data-remaining-enemy-hp={result?.enemyHp} data-ticks={result?.ticks}>
    <div className="vt-story" aria-live="polite" data-local-scroll>
      <p className="vt-kicker">第 {floor} 层 · {setup.enemy.name}</p>
      <h3>{!result ? '循迹而过' : won ? newlyCleared ? '长风破关' : '故地重游' : '暂退半步'}</h3>
      {result && <>
        <div className="vt-echo">
          <span>{art.name} · {artName(setup)}</span>
          <span>{(result.ticks / 120).toFixed(1)} 息</span>
          <span>{won ? '余血 ' + formatNumber(Math.ceil(result.hp)) : '敌余 ' + Math.ceil(100 * result.enemyHp / setup.enemy.hp) + '%'}</span>
        </div>
        <p>{encounterNote(result, setup.enemy.hp, setup)}</p>
      </>}
      {!result && <p>依旧日招式穿过此地，未动战备丹。</p>}
      {gains.length > 0 && <p className="vt-gains">{gains.join('　')}</p>}
      {milestone && <button type="button" className="vt-prize" onClick={() => openSheet('combat:milestones')}>
        <Gem aria-hidden="true" size={17} />首破秘宝 · {milestone.title} <ChevronRight aria-hidden="true" size={15}/>
      </button>}
      {won && floor === 5 && <button type="button" className="vt-prize" onClick={() => onRoute('explore')}>
        <Feather aria-hidden="true" size={17}/> 潭心有异光 · 去探幽 <ChevronRight size={15} aria-hidden="true" />
      </button>}
      {won && atLimit && <p>{towerWorldLimitHint(limit)}</p>}
    </div>
    <div className="vt-actions">
      <button type="button" className="vt-side" data-tower="lobby" onClick={() => lobby(won ? null : floor)}>回塔前</button>
      {won && atLimit && canAscend
        ? <button type="button" className="vt-enter" data-tower="ascend" onClick={() => navigateTo('prestige')}>前往飞升</button>
        : <button type="button" className="vt-enter" data-tower={again ? 'retry' : 'next'} onClick={() => start(again ? floor : next)}>
          <span>{again ? '再战此关' : '续战 · 第 ' + next + ' 层'}<Dose floor={again ? floor : next} /></span>
          <ChevronRight size={17} aria-hidden="true" />
        </button>}
      {!won ? <button type="button" className="vt-side" data-tower="adapt" onClick={() => adapt(change)}>
        换{STANCES[change.stance]}·{artName(change)}
      </button> : <button type="button" className="vt-side" data-tower="rematch" onClick={() => lobby(floor)}>
        {floor < best ? '再临旧地' : '原敌试招'}
      </button>}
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
  const { guide, openSheet } = useSceneUi();
  const best = useGameStore(s => s.bestTowerWave);
  const momentum = useGameStore(s => Math.floor(s.towerInk.momentum));
  const encountered = useGameStore(s => s.towerInk.seen.includes(floor));
  const change = useGameStore(s => s.setPlan);
  const familiar = useGameStore(s => !report && s.towerInk.conquered.includes(floor));
  const heading = floor >= ABYSS_START ? '深渊' : region.gate && !encountered ? '初见' : floor <= best ? '旧地' : region.boss ? '王关' : '前路';
  return <div className="vt-gate" data-tower-floor={floor} data-king={region.boss} data-return={!!report}>
    <TowerSky domain={region.domainId} />
    {report ? <Report {...props} report={report} /> : <>
      <div className="vt-scape">
        <button type="button" className="vt-place" aria-label={'查看塔图 · ' + region.domain} onClick={() => openSheet('combat:atlas')}>
          <strong>{region.domain}</strong><i>{heading}</i>
        </button>
        <button type="button" className="vt-level" data-tower="floor" onClick={() => openSheet('combat:atlas')}>
          <span>第</span><b>{floor}</b><span>层</span>
        </button>
        <div className="vt-foe">
          <strong>{region.enemy}</strong>
          <span>{region.phase}{region.affix && ' · ' + region.affix}</span>
        </div>
        {momentum > 0 && <span className="vt-credit">乘势 {momentum} 息</span>}
        {familiar && <button type="button" className="vt-shortcut" data-tower="sprint" onClick={sprint}>
          <Wind size={17} aria-hidden="true" />熟路速行
        </button>}
      </div>
      <Discipline plan={plan} />
      <div className="vt-actions">
        <button type="button" className="vt-side" data-tower="auto" aria-pressed={plan.auto}
          onClick={() => change({...plan, auto: !plan.auto})}>
          {plan.auto ? <Wind size={17} aria-hidden="true" /> : <Hand size={17} aria-hidden="true" />}
          {plan.auto ? '神识托管' : '本人亲控'}
        </button>
        <button type="button" className="vt-enter" data-guide={guide?.anchor === 'abyss-enter' ? 'abyss-enter' : 'tower-enter'}
          onClick={() => start(floor)}>
          <Swords size={17} aria-hidden="true" />
          <span>{floor <= best ? '再战此关' : floor === 1 ? '进入锁妖塔' : floor === ABYSS_START ? '踏入深渊' : '登第 ' + floor + ' 层'}
            <Dose floor={floor} /></span>
        </button>
        <button type="button" className="vt-side" data-tower="prepare" onClick={openKit}>
          <ScrollText size={17} aria-hidden="true" />备战
        </button>
      </div>
      {best >= limit && <span className="vt-limit">此境已至顶层</span>}
    </>}
    <Footer {...props} />
  </div>;
}
