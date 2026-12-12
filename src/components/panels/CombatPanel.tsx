import { BossInsight } from '../layout/RetreatActions';
import { towerChallengeLabel, towerPowerBlock } from '../../engine/towerAutoEngine';
import { COMBAT_FORMS, resolveCombatForm } from '../../engine/combat/combatForm';
import { TOWER_EVENT_BOON_LABELS } from '../../data/towerEvents';
import { memo, useEffect, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { Bot, MousePointer2, Play, ScrollText, Shield, Square, Stamp, Zap } from 'lucide-react';
import { ABYSS_START } from '../../data/abyss';
import { RELIC_MAP, TECHNIQUE_MAP } from '../../data/relicsAndTechniques';
import { ARCHETYPE_LABEL, getTowerSegment } from '../../data/roguelike';
import './towerStage.css';
import { arenaView } from '../../engine/combat/arenaView';
import { CombatEngine, type TowerReport } from '../../engine/combat/CombatEngine';
import { checkpointUnlocked, encounterLock, latestTowerCheckpoint, openingBoonCount, towerCheckpoints, towerWorldLimit, towerWorldLimitHint } from '../../engine/combat/runRules';
import { immortalProtection } from '../../engine/ascensionEngine';
import { karmaBattleProfile } from '../../engine/karmaEngine';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { phantomStage } from '../../engine/phantomEngine';
import { achievedTowerMilestone, towerMilestoneAt } from '../../engine/towerProgress';
import { relicSlots } from '../../engine/trialEngine';
import { useGameStore } from '../../store/useGameStore';
import { InkDialog } from '../modals/InkDialog';
import { InkSheet } from '../modals/InkSheet';
import { TowerMilestoneSheet } from '../modals/TowerMilestoneSheet';
import { TermText } from '../glossary/TermText';
import { SceneFrame, useSceneUi, useViewSelection } from '../layout/SceneUi';
import { relicGlyph } from '../visuals/InkGlyph';
import { ItemTile, SheetItem } from '../visuals/ItemTile';
import type { GameState } from '../../types/game';
import type { CombatHudSnapshot, CombatProfile, BoonRarity } from '../../types/combat';
import { formatNumber } from '../../utils/format';
import { useMilestoneFlash } from '../layout/useMilestoneFlash';

const RARITY_LABEL: Record<BoonRarity, string> = { common: '凡品', rare: '灵品', epic: '玄品', mythic: '天品' };

function combatProfile(state: GameState): CombatProfile {
  return {
    realmIndex: state.realmIndex,
    manualFirstClears: state.towerManualFirstClears,
    bossInsightLevels: state.bossInsightLevels,
    bossBreakStacks: state.bossBreakStacks,
    intentWave: state.towerAuto.blockedBossWave,
    maxWave: towerWorldLimit(state.ascensionCount > 0, state.immortalRank),
    spirit: state.spirit,
    spiritStones: state.spiritStones,
    ascended: state.ascensionCount > 0,
    immortalHpMultiplier: immortalProtection(state),
    karma: karmaBattleProfile(state),
    boonRerolls: achievedTowerMilestone(state) >= 10 ? 1 : 0,
    wishArchetype: state.wishArchetype,
    archetypes: [
      ...state.equippedTechniques.map((id) => TECHNIQUE_MAP[id]?.archetype),
      ...state.equippedRelics.map((id) => RELIC_MAP[id]?.archetype),
    ].filter((tag) => tag !== undefined),
  };
}

const INITIAL_HUD: CombatHudSnapshot = {
  running: false,
  pausedForBoon: false,
  realmId: 'tower',
  wave: 1,
  maxWaveReachedInRun: 0,
  playerHp: 140,
  playerMaxHp: 140,
  ultimateCharge: 0,
  swordIntentStacks: 0,
  kills: 0,
  dpsEstimate: 0,
  controlMode: 'manual_kite',
  activeBoons: [],
  pendingBoonChoices: [],
  openingPicksLeft: 0,
  boonRerollsLeft: 0,
  boss: null,
  encounter: null,
  encounterOutcome: null,
  autoChoiceTimeLeft: null,
  runLoot: { spiritStones: 0, herbs: {}, newCodexIds: [] },
};

export const CombatPanel = memo(function CombatPanel({ suspended, challenge, onChallengeStart }: {
  suspended: boolean;
  challenge: boolean | number;
  onChallengeStart: () => void;
}) {
  const { sheet, guide, openSheet, navigateTo } = useSceneUi();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<CombatEngine | null>(null);
  const [report, setReport] = useViewSelection<(TowerReport & { stones: number; herbs: number; essence: number; relics: string[] }) | null>('tower-report', null);
  const canEquip = useGameStore(s => s.unlockedSystems.includes('gear'));
  const canBrew = useGameStore(s => s.unlockedSystems.includes('alchemy'));
  const [hud, setHud] = useState<CombatHudSnapshot>(INITIAL_HUD);
  const [openEvent, setOpenEvent] = useState<number | null>(null);
  const [customFloorOpen, setCustomFloorOpen] = useState(false);
  const checkpoint = useGameStore((s) => s.towerStartWave);
  const chooseTowerStart = useGameStore((s) => s.chooseTowerStart);
  const bestTowerWave = useGameStore((s) => s.bestTowerWave);
  const worldLimit = useGameStore((state) => towerWorldLimit(state.ascensionCount > 0, state.immortalRank));
  const towerAuto = useGameStore(useShallow(({ towerAuto }) => ({
    enabled: towerAuto.enabled, mode: towerAuto.mode, currentWave: towerAuto.currentWave,
    blockedBossWave: towerAuto.blockedBossWave, blockedPowerRatio: towerAuto.blockedPowerRatio,
  })));
  const { enabled, mode, currentWave } = towerAuto;
  const powerBlock = towerPowerBlock(towerAuto, bestTowerWave, worldLimit);
  const challengeWave = powerBlock?.wave;
  const atWorldLimit = bestTowerWave >= worldLimit || (hud.reachedWorldLimit && hud.wave === worldLimit);
  const canVisitPrestige = useGameStore((state) => state.unlockedSystems.includes('prestige'));
  const toggleTowerAuto = useGameStore((s) => s.toggleTowerAuto);
  const retryTowerAuto = useGameStore((s) => s.retryTowerAuto);
  const imprintedSweepWave = useGameStore((s) => s.imprintedSweepWave);
  const paidThrough = useGameStore((s) => s.towerRewardWave);
  const imprintBestWave = useGameStore((s) => s.imprintBestWave);
  const canImprint = bestTowerWave > imprintedSweepWave;
  const imprintFlash = useMilestoneFlash(canImprint ? bestTowerWave : null);
  const rewardFlash = useMilestoneFlash(paidThrough || null);
  const ownedRelics = useGameStore((s) => s.ownedRelics);
  const phantomRelicIds = useGameStore((s) => s.phantomRelicIds);
  const relicLimit = useGameStore(relicSlots);
  const equippedRelics = useGameStore((s) => s.equippedRelics);
  const formName = useGameStore((s) => COMBAT_FORMS[resolveCombatForm(s).id].name);
  const encounter = hud.encounter;
  const eventOffer = hud.pausedForBoon ? null : hud.towerEvent;
  const eventFlash = useMilestoneFlash(hud.encounterOutcome);
  const encounterLocks = useGameStore(useShallow((state) =>
    encounter?.choices.map((choice) => encounterLock(choice, state)) ?? []));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const epoch = useGameStore.getState().saveEpoch;
    let earnings = { stones: 0, herbs: 0, essence: 0, relics: [] as string[] };
    const settle: ConstructorParameters<typeof CombatEngine>[1]['onWaveClear'] = (wave, loot, manual) => {
      const state = useGameStore.getState();
      if (state.saveEpoch !== epoch) return;
      state.recordCombatProgress(wave, loot, manual);
      const paid = useGameStore.getState();
      earnings.stones += paid.spiritStones - state.spiritStones;
      earnings.essence += paid.daoEssence - state.daoEssence;
      for (const id of Object.keys(loot.herbs)) earnings.herbs += (paid.herbs[id] ?? 0) - (state.herbs[id] ?? 0);
      earnings.relics.push(...paid.ownedRelics.filter(id => !state.ownedRelics.includes(id)).map(id => RELIC_MAP[id].name));
    };
    let stats = computeDerivedStats(useGameStore.getState());
    let sampledAt = -Infinity;
    const engine = new CombatEngine(canvas, {
      getStats: () => {
        const now = performance.now();
        if (now - sampledAt >= 150) {
          stats = computeDerivedStats(useGameStore.getState());
          sampledAt = now;
        }
        return stats;
      },
      consumeBattlePills: () => useGameStore.getState().consumeBattlePills(),
      screenShakeEnabled: () => useGameStore.getState().screenShakeEnabled,
      getToxicity: () => useGameStore.getState().pillToxicity,
      getProfile: () => combatProfile(useGameStore.getState()),
      spendEncounterStones: (cost) => useGameStore.getState().spendEncounterStones(cost),
      onWaveClear: settle,
      onTowerEventReward: (reward, outcome, event) => {
        const state = useGameStore.getState();
        if (state.saveEpoch === epoch) state.takeTowerEventReward(reward, outcome, event);
      },
      onTalentSwordRain: (qi, spirit) => {
        const state = useGameStore.getState();
        if (state.saveEpoch === epoch) useGameStore.setState({ qi: state.qi + qi, spirit: state.spirit + spirit });
      },
      onDaoMoment: (moment) => {
        const state = useGameStore.getState();
        if (state.saveEpoch === epoch) state.recordDaoCombat(moment);
      },
      onLawWitness: (id) => {
        const state = useGameStore.getState();
        if (state.saveEpoch === epoch) state.attestLaw(id);
      },
      onDaoForm: (form, combo) => {
        const state = useGameStore.getState();
        return state.saveEpoch === epoch ? state.recordWeaponForm(form, combo) : undefined;
      },
      onDaoPoisonBurst: () => {
        const state = useGameStore.getState();
        if (state.saveEpoch === epoch) state.recordPoisonBurst();
      },
      onTechniqueMastery: (exp) => {
        const state = useGameStore.getState();
        if (state.saveEpoch === epoch) state.gainTechniqueMastery(exp);
      },
      onSpendBossIntent: (stacks) => {
        const state = useGameStore.getState();
        if (state.saveEpoch === epoch) state.spendBossBreakStacks(stacks);
      },
      onBossDefeat: (wave, manual, doubleBreak) => {
        const state = useGameStore.getState();
        if (state.saveEpoch === epoch) state.recordTowerBossDefeat(wave, manual, doubleBreak);
      },
      onHudUpdate: (snap) => setHud(snap),
      onRunEnd: (wave, loot) => {
        if (loot.spiritStones || Object.keys(loot.herbs).length || loot.newCodexIds.length || loot.daoEssence) settle(wave, loot, false);
        else if (useGameStore.getState().saveEpoch === epoch) useGameStore.getState().saveNow();
      },
      onReport: result => {
        if (useGameStore.getState().saveEpoch === epoch) setReport({ ...result, ...earnings });
        earnings = { stones: 0, herbs: 0, essence: 0, relics: [] };
      },
    });
    engineRef.current = engine;
    let shakeEnabled = useGameStore.getState().screenShakeEnabled;
    const unsubscribe = useGameStore.subscribe((state) => {
      if (state.screenShakeEnabled === shakeEnabled) return;
      shakeEnabled = state.screenShakeEnabled;
      engine.setScreenShakeEnabled(shakeEnabled);
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && engine.isFighting() &&
        !(e.target instanceof HTMLElement && e.target.closest('button, input, select, textarea, dialog, [contenteditable]'))) {
        e.preventDefault();
        engine.castUltimate();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      unsubscribe();
      window.removeEventListener('keydown', handleKeyDown);
      engine.stopRun(false);
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setSuspended(suspended);
  }, [suspended]);

  useEffect(() => {
    if (!challenge || suspended) return;
    onChallengeStart();
    const wave = typeof challenge === 'number' ? challenge : challengeWave;
    if (wave === undefined || wave > worldLimit) return;
    engineRef.current?.setControlMode('manual_kite');
    engineRef.current?.startRun(wave);
  }, [challengeWave, challenge, onChallengeStart, suspended, worldLimit]);

  const latest = latestTowerCheckpoint(bestTowerWave, worldLimit);
  const abyssGuided = guide?.anchor === 'abyss-enter' && checkpointUnlocked(ABYSS_START, bestTowerWave, worldLimit);
  const selectedCheckpoint = checkpoint !== null && checkpointUnlocked(checkpoint, bestTowerWave, worldLimit) ? checkpoint : null;
  const entry = abyssGuided ? ABYSS_START : selectedCheckpoint ?? latest;
  const upcomingBossWave = Math.ceil(entry / 5) * 5;
  const availableEntries = towerCheckpoints(bestTowerWave, entry, worldLimit);
  const segment = getTowerSegment(hud.running ? hud.wave : entry);
  const entryGuide = abyssGuided ? 'abyss-enter' : 'tower-enter';

  useEffect(() => {
    if (!hud.running) engineRef.current?.setPreviewWave(entry);
  }, [entry, hud.running]);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || !engineRef.current) return;
    const rect = canvas.getBoundingClientRect();
    const view = arenaView(rect.height > rect.width);
    engineRef.current.setCursorTarget(view.unproject((e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height));
  };

  const automated = hud.controlMode === 'auto_pilot';
  const relic = sheet?.startsWith('combat:relic:') ? RELIC_MAP[sheet.slice('combat:relic:'.length)] : undefined;
  const equipped = relic && equippedRelics.includes(relic.id);
  const eventBoons = hud.activeBoons.flatMap(({ id }) => TOWER_EVENT_BOON_LABELS[id] ?? []);
  const health = Math.round(hud.playerHp / Math.max(1, hud.playerMaxHp) * 100);
  const start = (floor: number, preferred: number | null) => {
    setReport(null);
    chooseTowerStart(preferred);
    setOpenEvent(null);
    engineRef.current?.startRun(floor);
    canvasRef.current?.focus({ preventScroll: true });
  };
  const latestLabel = `从最新段首（第 ${latest} 层）续战`;
  const entryLabel = abyssGuided ? '踏入混沌深渊' : entry === latest && latest > 1 ? latestLabel :
    entry === 1 ? (latest > 1 ? '从第 1 层刷签' : '进入锁妖塔') : `从第 ${entry} 层入塔`;

  function chooseEvent(wave: number, choice: 0 | 1 | null) {
    engineRef.current?.pickTowerEvent(wave, choice);
    setOpenEvent(null);
    canvasRef.current?.focus({ preventScroll: true });
  }

  return (
    <SceneFrame variant="combat" title={segment.abyss ? '无尽混沌深渊' : '锁妖塔'} status={<>
      <span className="ink-tag ink-tag-gold" title={segment.title}>第 {hud.running ? hud.wave : entry} 层</span>
      <span className="ink-tag ink-tag-jade">兵形 · {formName}</span>
      <span className="ink-tag ink-tag-jade" title={eventBoons.length ? `本趟奇遇增益：${eventBoons.join('、')}` : undefined}>
        {bestTowerWave < 1 ? '首层通关后开启后台' : !enabled ? '后台已关闭' : hud.running ? '后台暂停' :
          atWorldLimit ? '界域封顶' : mode === 'farm' ? `挂机第 ${currentWave} 层收普通素材` : '后台推进'}
      </span>
    </>} tools={<>
      <button className="ink-action" aria-label={automated ? '切换到手动走位' : '开启全自动托管'} aria-pressed={automated}
        onClick={() => engineRef.current?.setControlMode(automated ? 'manual_kite' : 'auto_pilot')}>
        {automated ? <Bot size={15} aria-hidden="true" /> : <MousePointer2 size={15} aria-hidden="true" />}
        {automated ? '本局托管' : '本局手动'}
      </button>
      {!hud.running && canImprint && <button data-guide="tower-imprint" className={`ink-action ${canImprint ? 'glow-jade-action' : ''} ${imprintFlash}`}
        disabled={!canImprint} onClick={imprintBestWave} title={`已拓 ${imprintedSweepWave} 层，最高 ${bestTowerWave} 层`}>
        <Stamp size={15} aria-hidden="true" />拓印 {bestTowerWave} 层
      </button>}
      <button className="ink-action" onClick={() => openSheet(hud.running ? 'combat:status' : 'combat:prepare')}>
        <ScrollText size={15} aria-hidden="true" />{hud.running ? '战况' : '选层与备战'}
      </button>
      {!hud.running && bestTowerWave >= 1 && <button className="ink-action" aria-pressed={enabled} onClick={toggleTowerAuto}>
        {enabled ? '离塔续推 · 开' : '离塔续推 · 关'}
      </button>}
      {!hud.running && powerBlock && <button className="ink-action" onClick={retryTowerAuto}>重试自动推塔</button>}
      {!hud.running && <button className={`ink-action ${rewardFlash}`} onClick={() => openSheet('combat:milestones')}>镇妖碑</button>}
      {hud.running && <button className="ink-action tower-retreat" onClick={() => engineRef.current?.stopRun()} aria-label="撤退结算战利品">
        <Square size={14} aria-hidden="true" />撤退
      </button>}
    </>}>
      <div className="combat-stage">
        {hud.running && <div className="battle-strip">
          <span>斩妖 <b>{hud.kills}</b></span><span>{hud.boss ? `${hud.boss.name} · ${hud.boss.health}%` : hud.maxWaveReachedInRun ? `已过 ${hud.maxWaveReachedInRun} 层` : '首战试剑'}</span>
          <span>{hud.playerHp} / {hud.playerMaxHp}</span>
        </div>}
        <div className="arena-wrap" data-biome={segment.biome} data-guide={hud.running ? entryGuide : undefined}>
          <canvas ref={canvasRef} aria-label="拖动走位，点神通或按空格释放"
            tabIndex={0} onPointerDown={handlePointerMove} onPointerMove={handlePointerMove}
            onPointerLeave={() => engineRef.current?.setCursorTarget(null)} className="tower-canvas" />
          {segment.abyss && <div className="arena-affixes" aria-label="当前深渊词缀">
            <span className="ink-tag ink-tag-violet">{segment.abyss.ward.name}</span>
            <span className="ink-tag ink-tag-violet">{segment.abyss.threat.name}</span>
          </div>}
          {hud.running ? <>
            <div className="arena-health" aria-label={`护体气血 ${hud.playerHp} / ${hud.playerMaxHp}`}>
              <Shield size={15} aria-hidden="true" />
              <div className="ink-meter" role="progressbar" aria-label="护体气血" aria-valuenow={health}><div style={{ width: `${health}%` }} /></div>
            </div>
            {hud.boss && <div className="arena-boss" data-enraged={hud.boss.enraged}>
              <div className="arena-boss-name"><strong>{hud.boss.name}</strong>{hud.boss.enraged && <span>妖相暴走</span>}</div>
              <div className="arena-boss-meter" role="progressbar" aria-label={`${hud.boss.name}气血`} aria-valuenow={hud.boss.health}>
                <div style={{ width: `${hud.boss.health}%` }} /><i aria-hidden="true" />
              </div>
            </div>}
            {hud.boss?.entering && <div className="arena-boss-banner" role="status">
              <span className="ink-seal" aria-hidden="true">镇妖</span>
              <div><strong>{hud.boss.name}</strong><p>{hud.boss.verse}</p></div>
            </div>}
            <button className="ink-primary arena-ultimate" disabled={hud.pausedForBoon || hud.ultimateCharge < 100}
              onClick={() => engineRef.current?.castUltimate()} aria-label={`老祖神通 ${hud.ultimateCharge}%`} aria-keyshortcuts="Space">
              <Zap size={16} aria-hidden="true" /><span>神通 {hud.ultimateCharge}%</span>
            </button>
            {eventOffer && (
              <div className="tower-event" data-local-scroll>
                <button type="button" className="ink-action tower-event-toggle"
                  aria-expanded={openEvent === eventOffer.wave} aria-controls={openEvent === eventOffer.wave ? 'tower-event-choices' : undefined}
                  onClick={() => setOpenEvent(openEvent === eventOffer.wave ? null : eventOffer.wave)}>
                  <ScrollText size={15} aria-hidden="true" />奇遇 · {eventOffer.event.name}
                </button>
                {openEvent === eventOffer.wave && (
                  <div className="tower-event-card ink-panel" id="tower-event-choices">
                    <p>{eventOffer.event.scene}</p>
                    <p className="tower-event-note">推塔不中断，点选即结算。</p>
                    {eventOffer.event.choices.map(({ label, result, risk }, index) => (
                      <button type="button" key={label} className="ink-action tower-event-choice" onClick={() => chooseEvent(eventOffer.wave, index === 0 ? 0 : 1)}>
                        <strong>{label}</strong>
                        <span>{risk ? `${Math.round(risk.chance * 100)}% 成功 · ${result}，失手损失 ${Math.round(risk.hurt * 100)}% 气血` : result}</span>
                      </button>
                    ))}
                    <button type="button" className="ink-action" onClick={() => chooseEvent(eventOffer.wave, null)}>继续登塔</button>
                  </div>
                )}
              </div>
            )}
            {eventFlash && !eventOffer && hud.encounterOutcome && <p className="arena-treasure ink-tag ink-tag-jade" role="status">
              {hud.encounterOutcome}
            </p>}
            {!eventFlash && rewardFlash && towerMilestoneAt(paidThrough) && <p className="arena-treasure ink-tag ink-tag-gold" role="status">
              首通秘宝「{towerMilestoneAt(paidThrough)?.title}」已入库
            </p>}
          </> : report ? <div className="arena-opening">
            <div className="tower-report" data-local-scroll>
              <small>锁妖塔 · 第 {report.wave} 层</small>
              <h3>{report.reason === 'victory' ? '界域已破' : report.reason === 'retreat' ? '收剑归阵' : '气血耗尽'}</h3>
              {report.reason === 'defeat' && <p>最后受击 · {report.cause}</p>}
              {report.bosses.map((boss, i) => <p key={i}>{boss.name} · 余血 {boss.health}%</p>)}
              <p>{report.cleared ? `通至第 ${report.cleared} 层` : '本局未过层'} · 斩妖 {report.kills} · 神通 {report.casts} · 破防 {report.breaks}</p>
              <strong>拾取已入囊 · 灵石 +{report.stones} · 灵草 +{report.herbs}{report.essence > 0 && ` · 道韵 +${report.essence}`}</strong>
              {report.relics.length > 0 && <p>新得 · {report.relics.join('、')}</p>}
              {report.lastEvent && <p>{report.lastEvent}</p>}
              <p>{report.reason === 'defeat' ? report.cause === '近身碰撞' ? '拖动身法，别让群妖围住退路。' :
                report.cause === '远程妖弹' ? '横移避开妖弹，再回身引剑。' : '留意朱砂预警，提前离开落点。'
                : canImprint ? '首次拓印后，闭关扫荡会跟随新纪录。' : '战利品已结清，可随时离塔。'}</p>
              <button className="ink-primary" onClick={() => start(report.start, selectedCheckpoint)}>再战第 {report.start} 层</button>
              <div className="sheet-actions">
                {canEquip && <button className="ink-action" onClick={() => navigateTo('gear')}>调整装备</button>}
                {canBrew && <button className="ink-action" onClick={() => navigateTo('alchemy')}>备丹</button>}
                <button className="ink-action" onClick={() => setReport(null)}>回到备战</button>
              </div>
            </div>
          </div> : <div className="arena-opening">
            <div className="arena-entry-actions">
              <strong className="tower-script">{segment.title}</strong>
              <span className="arena-entry-boons">{automated ? '本局自动走位、施术与选签' : '拖动走位 · 蓄满后点神通'}</span>
              <span className="arena-entry-boons">{bestTowerWave < 1 ? '过首层开启离塔挂机' : enabled ? '离塔后继续挂机' : '离塔挂机已关'} · {imprintedSweepWave ? `闭关扫荡 ${imprintedSweepWave} 层` : '未拓印'}</span>
              {atWorldLimit && <p className="arena-entry-boons text-center" role="status">{towerWorldLimitHint(worldLimit)}</p>}
              {atWorldLimit && canVisitPrestige && <button className="ink-action" onClick={() => navigateTo('prestige')}>前往兵解与飞升</button>}
              {powerBlock && <button className="ink-primary" onClick={() => {
                setOpenEvent(null);
                engineRef.current?.setControlMode('manual_kite');
                engineRef.current?.startRun(powerBlock.wave);
              }}>{towerChallengeLabel(powerBlock.wave, powerBlock.ratio)}</button>}
              <button data-guide={entryGuide} className={!powerBlock ? 'ink-primary' : 'ink-action'} onClick={() => start(entry, abyssGuided ? entry : selectedCheckpoint)}>
                <Play size={16} aria-hidden="true" />{entryLabel}
              </button>
              {!powerBlock && !atWorldLimit && openingBoonCount(entry) > 0 && <span className="arena-entry-boons">前尘机缘 · {openingBoonCount(entry)} 次补抽</span>}
              {!powerBlock && latest > 1 && entry !== latest && <button className="ink-action" onClick={() => start(latest, null)}>{latestLabel}</button>}
              {!powerBlock && entry > 1 && <button className="ink-action" onClick={() => start(1, 1)}>从第 1 层刷签</button>}
            </div>
          </div>}
        </div>
      </div>
      {hud.pausedForBoon && (
          <InkDialog eyebrow={`锁妖塔第 ${hud.wave} 层`} title={encounter?.name ?? (hud.openingPicksLeft ? '前尘机缘补抽' : '神通机缘三选一')}>
            <div className="ink-dialog-body space-y-4">
              {encounter && <p className="text-sm text-[#cfc6b4]"><TermText text={encounter.description} /></p>}
              {hud.openingPicksLeft > 0 && <p className="text-sm text-[#cfc6b4]">尚有 {hud.openingPicksLeft} 次补抽。择签后从第 {hud.wave} 层开战。</p>}
              {hud.autoChoiceTimeLeft !== null && (
                <p className="text-xs text-[#c4aa78] num-tabular">托管将在 {Math.ceil(hud.autoChoiceTimeLeft)} 秒后抉择。</p>
              )}
              <div className="run-choices">
                {encounter ? encounter.choices.map((choice, index) => {
                  const locked = encounterLocks[index];
                  const pick = () => { if (!locked) engineRef.current?.pickEncounter(choice.id); };
                  return (
                    <div
                      key={choice.id}
                      role="button"
                      tabIndex={locked ? -1 : 0}
                      aria-disabled={!!locked}
                      className={`run-choice ${locked ? 'is-disabled' : ''}`}
                      onClick={(event) => {
                        if ((event.target as HTMLElement).closest('[data-glossary-term]')) return;
                        pick();
                      }}
                      onKeyDown={(event) => {
                        if ((event.target as HTMLElement).closest('[data-glossary-term]')) return;
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          pick();
                        }
                      }}
                    >
                      <strong>{choice.name}</strong>
                      <span><TermText text={choice.description} interactiveParent /></span>
                      {locked && <small>{locked}</small>}
                    </div>
                  );
                }) : hud.pendingBoonChoices.map((boon) => {
                  const pick = () => engineRef.current?.pickBoon(boon.id);
                  return (
                    <div
                      key={boon.id}
                      role="button"
                      tabIndex={0}
                      className={`run-choice rarity-${boon.rarity}`}
                      onClick={(event) => {
                        if ((event.target as HTMLElement).closest('[data-glossary-term]')) return;
                        pick();
                      }}
                      onKeyDown={(event) => {
                        if ((event.target as HTMLElement).closest('[data-glossary-term]')) return;
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          pick();
                        }
                      }}
                    >
                      <small className="run-choice-heading">{ARCHETYPE_LABEL[boon.archetype]} · {RARITY_LABEL[boon.rarity]}
                        {hud.autoBoonId === boon.id && <span className="auto-boon-seal">托管拟选</span>}
                      </small>
                      <strong>{boon.name}</strong>
                      <span><TermText text={boon.description} interactiveParent /></span>
                    </div>
                  );
                })}
              </div>
              <div className="flex flex-wrap gap-2">
                {!encounter && hud.boonRerollsLeft > 0 && <button className="ink-action" onClick={() => engineRef.current?.rerollBoons()}>
                  换签 · 余 {hud.boonRerollsLeft} 次
                </button>}
                {hud.controlMode === 'auto_pilot' && <button className="ink-action" onClick={() => engineRef.current?.setControlMode('manual_kite')}>暂停托管，自己选</button>}
                <button className="ink-action" onClick={() => engineRef.current?.stopRun()}>撤退</button>
              </div>
            </div>
          </InkDialog>
        )}
      {sheet === 'combat:status' && <InkSheet id="combat:status" title="锁妖塔战况">
        <dl className="sheet-metrics num-tabular">
          <div><dt>当前层数</dt><dd>{hud.wave}</dd></div>
          <div><dt>护体气血</dt><dd>{hud.playerHp} / {hud.playerMaxHp}</dd></div>
          <div><dt>每秒伤害</dt><dd>{formatNumber(hud.dpsEstimate)}</dd></div>
          <div><dt>剑意</dt><dd>{hud.swordIntentStacks} / 8</dd></div>
          <div><dt>本局斩妖</dt><dd>{hud.kills}</dd></div>
          <div><dt>待结算灵石</dt><dd>{formatNumber(hud.runLoot.spiritStones)}</dd></div>
        </dl>
        {!hud.running && atWorldLimit && <p role="status">{towerWorldLimitHint(worldLimit)}</p>}
        {hud.encounterOutcome && <p role="status">{hud.encounterOutcome}</p>}
        <h3>本局机缘 · {hud.activeBoons.length}</h3>
        {hud.activeBoons.length ? <ul className="sheet-list">{hud.activeBoons.map((boon, index) => (
          <li key={`${boon.id}-${index}`}><strong>{boon.name}</strong><p><TermText text={boon.description} /></p></li>
        ))}</ul> : <p>击败妖王或通关祭坛后抽取机缘签。</p>}
      </InkSheet>}
      {sheet === 'combat:prepare' && (() => {
        const ruleTone = segment.abyss ? 'violet' : segment.armorReduction >= 0.3 ? 'crimson' : segment.poisonResist >= 0.4 ? 'gold' : 'jade';
        return (
          <InkSheet id="combat:prepare" title="入塔准备">
            <div className="combat-prep-stack">
              <BossInsight target="tower" index={challengeWave !== undefined && challengeWave % 5 === 0 ? challengeWave : upcomingBossWave} />

              <div className="tower-entry-section">
                <span className="tower-entry-label">入塔起始层</span>
                <div className="tower-entry-strip" role="group" aria-label="选择入塔起始层" data-local-scroll>
                  <button
                    type="button"
                    className="tower-entry-seal is-auto"
                    aria-pressed={selectedCheckpoint === null}
                    onClick={() => {
                      chooseTowerStart(null);
                      setCustomFloorOpen(false);
                    }}
                  >
                    自动续战 · 第 {latest} 层
                  </button>
                  {availableEntries.map((wave) => (
                    <button
                      key={wave}
                      type="button"
                      className="tower-entry-seal num-tabular"
                      aria-pressed={selectedCheckpoint === wave}
                      onClick={() => {
                        chooseTowerStart(wave);
                        setCustomFloorOpen(false);
                      }}
                    >
                      第 {wave} 层
                    </button>
                  ))}
                  {bestTowerWave >= 100 && (
                    <button
                      type="button"
                      className="tower-entry-seal is-custom"
                      aria-expanded={customFloorOpen}
                      onClick={() => setCustomFloorOpen((prev) => !prev)}
                    >
                      自定层数
                    </button>
                  )}
                </div>
                {bestTowerWave >= 100 && customFloorOpen && (
                  <form className="tower-custom-floor" onSubmit={(event) => {
                    event.preventDefault();
                    const floor = Number(new FormData(event.currentTarget).get('floor'));
                    chooseTowerStart(floor);
                    setCustomFloorOpen(false);
                  }}>
                    <input
                      name="floor"
                      aria-label="指定已解锁段首层数"
                      className="ink-select"
                      inputMode="numeric"
                      type="number"
                      min={1}
                      max={latest}
                      step={5}
                      placeholder={`1–${latest}`}
                      required
                    />
                    <button className="ink-action" type="submit">选定</button>
                  </form>
                )}
              </div>

              <div className="tower-rule-chip" data-tone={ruleTone}>
                <strong>{segment.title}</strong>
                <span>{segment.description}</span>
              </div>

              <div className="tower-imprint-row">
                <span className="num-tabular">
                  已拓 <strong>{imprintedSweepWave}</strong> / 最高 <strong>{bestTowerWave}</strong> 层
                </span>
                <button type="button" className="ink-action" onClick={() => openSheet('combat:milestones')}>
                  <Stamp size={15} aria-hidden="true" />查看镇妖碑
                </button>
              </div>

              <section className="tower-relic-section" aria-label="入塔法宝">
                <h3>入塔法宝 · {equippedRelics.length}/{relicLimit}</h3>
                <div className="tile-grid">
                  {ownedRelics.map((id) => {
                    const item = RELIC_MAP[id];
                    const has = equippedRelics.includes(id);
                    const isPhantom = phantomRelicIds.includes(id);
                    return <ItemTile key={id} name={item.name} glyph={relicGlyph(item)} rank={item.rarity}
                      phantom={isPhantom}
                      badge={isPhantom ? `虚影 ${phantomStage(useGameStore.getState(), id)}/4` : undefined}
                      marked={has ? 'active' : undefined}
                      onClick={() => openSheet(`combat:relic:${id}`)} />;
                  })}
                </div>
              </section>

              <details className="tower-prep-notes">
                <summary>战前须知（妖王暴走与敌阵特性）</summary>
                <div className="tower-prep-notes-body">
                  <p>移动指针御风。躲开妖王的扇斩、落雷、妖环与冲锋可蓄积神通。妖王剩半血时会暴走。按空格或点按充满的神通可打断蓄势，并驱散近身妖弹。</p>
                  <p>疾影妖狼从侧翼逼近，玄甲盾妖抵御剑伤。朱焰妖师停步发射慢弹，噬灵蛊母倒下后会放出小蛊。</p>
                  <p>拓印新层数后，闭关将按已拓层数自动扫荡灵石与秘宝。</p>
                </div>
              </details>
            </div>
          </InkSheet>
        );
      })()}
      {sheet === 'combat:milestones' && <TowerMilestoneSheet />}
      {sheet && relic && <InkSheet id={sheet} title={relic.name} eyebrow="入塔法宝">
        <SheetItem glyph={relicGlyph(relic)}><p><TermText text={relic.description} /></p></SheetItem>
        <div className="sheet-actions">
          <button className="ink-primary" disabled={hud.running || (!equipped && equippedRelics.length >= relicLimit)}
            onClick={() => useGameStore.getState().toggleEquipRelic(relic.id)}>{equipped ? '卸下法宝' : '穿戴法宝'}</button>
          <button className="ink-action" onClick={() => openSheet('combat:prepare')}>回到备战</button>
        </div>
      </InkSheet>}
    </SceneFrame>
  );
});
