import { towerChallengeLabel } from '../../engine/towerAutoEngine';
import { COMBAT_FORMS, resolveCombatForm } from '../../engine/combat/combatForm';
import { TOWER_EVENT_BOON_LABELS } from '../../data/towerEvents';
import { memo, useEffect, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { Bot, MousePointer2, Play, ScrollText, Shield, Square, Stamp, Zap } from 'lucide-react';
import { ABYSS_START } from '../../data/abyss';
import { RELIC_MAP, TECHNIQUE_MAP } from '../../data/relicsAndTechniques';
import { ARCHETYPE_LABEL, getTowerSegment } from '../../data/roguelike';
import { ARENA_HEIGHT, ARENA_WIDTH, CombatEngine } from '../../engine/combat/CombatEngine';
import { checkpointUnlocked, encounterLock, latestTowerCheckpoint, openingBoonCount, towerCheckpoints } from '../../engine/combat/runRules';
import { immortalProtection } from '../../engine/ascensionEngine';
import { daoPressure, karmaBattleProfile, towerDaoPressureTier } from '../../engine/karmaEngine';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { phantomStage } from '../../engine/phantomEngine';
import { achievedTowerMilestone, towerMilestoneAt } from '../../engine/towerProgress';
import { relicSlots } from '../../engine/trialEngine';
import { useGameStore } from '../../store/useGameStore';
import { InkDialog } from '../modals/InkDialog';
import { InkSheet } from '../modals/InkSheet';
import { TowerMilestoneSheet } from '../modals/TowerMilestoneSheet';
import { TermText } from '../glossary/TermText';
import { SceneFrame, useSceneUi } from '../layout/SceneUi';
import { relicGlyph } from '../visuals/InkGlyph';
import { ItemTile, SheetItem } from '../visuals/ItemTile';
import type { GameState } from '../../types/game';
import type { CombatHudSnapshot, CombatProfile, BoonRarity } from '../../types/combat';
import { formatNumber } from '../../utils/format';
import { useMilestoneFlash } from '../layout/useMilestoneFlash';
import { DaoPressureBadge } from '../combat/DuelStage';

const RARITY_LABEL: Record<BoonRarity, string> = { common: '凡品', rare: '灵品', epic: '玄品', mythic: '天品' };

function combatProfile(state: GameState): CombatProfile {
  return {
    realmIndex: state.realmIndex,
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
  challenge: boolean;
  onChallengeStart: () => void;
}) {
  const { sheet, guide, openSheet } = useSceneUi();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<CombatEngine | null>(null);
  const [hud, setHud] = useState<CombatHudSnapshot>(INITIAL_HUD);
  const [openEvent, setOpenEvent] = useState<number | null>(null);
  const checkpoint = useGameStore((s) => s.towerStartWave);
  const chooseTowerStart = useGameStore((s) => s.chooseTowerStart);
  const bestTowerWave = useGameStore((s) => s.bestTowerWave);
  const { enabled, mode, currentWave, blockedBossWave } = useGameStore(useShallow(({ towerAuto }) => ({
    enabled: towerAuto.enabled, mode: towerAuto.mode, currentWave: towerAuto.currentWave, blockedBossWave: towerAuto.blockedBossWave,
  })));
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
  const karma = useGameStore(useShallow(karmaBattleProfile));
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
    const settle: ConstructorParameters<typeof CombatEngine>[1]['onWaveClear'] = (wave, loot) => {
      const state = useGameStore.getState();
      if (state.saveEpoch === epoch) state.recordCombatProgress(wave, loot);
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
      onBossDefeat: (wave) => {
        const state = useGameStore.getState();
        if (state.saveEpoch === epoch) state.recordTowerBossDefeat(wave);
      },
      onHudUpdate: (snap) => setHud(snap),
      onRunEnd: settle,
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
    if (blockedBossWave === null) return;
    engineRef.current?.setControlMode('manual_kite');
    engineRef.current?.startRun(blockedBossWave, true);
  }, [blockedBossWave, challenge, onChallengeStart, suspended]);

  const latest = latestTowerCheckpoint(bestTowerWave);
  const abyssGuided = guide?.anchor === 'abyss-enter' && checkpointUnlocked(ABYSS_START, bestTowerWave);
  const entry = abyssGuided ? ABYSS_START : checkpoint !== null && checkpointUnlocked(checkpoint, bestTowerWave) ? checkpoint : latest;
  const upcomingBossWave = Math.ceil(entry / 5) * 5;
  const upcomingPressure = daoPressure(towerDaoPressureTier(upcomingBossWave), karma);
  const availableEntries = towerCheckpoints(bestTowerWave, entry);
  const segment = getTowerSegment(hud.running ? hud.wave : entry);
  const entryGuide = abyssGuided ? 'abyss-enter' : 'tower-enter';

  useEffect(() => {
    if (!hud.running) engineRef.current?.setPreviewWave(entry);
  }, [entry, hud.running]);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || !engineRef.current) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * ARENA_WIDTH;
    const y = ((e.clientY - rect.top) / rect.height) * ARENA_HEIGHT;
    engineRef.current.setCursorTarget({ x, y });
  };

  const automated = hud.controlMode === 'auto_pilot';
  const relic = sheet?.startsWith('combat:relic:') ? RELIC_MAP[sheet.slice('combat:relic:'.length)] : undefined;
  const equipped = relic && equippedRelics.includes(relic.id);
  const eventBoons = hud.activeBoons.flatMap(({ id }) => TOWER_EVENT_BOON_LABELS[id] ?? []);
  const health = Math.round(hud.playerHp / Math.max(1, hud.playerMaxHp) * 100);
  const start = (floor: number, preferred: number | null) => {
    chooseTowerStart(preferred);
    setOpenEvent(null);
    engineRef.current?.startRun(floor);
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
          mode === 'farm' ? `挂机第 ${currentWave} 层收普通素材` : '后台推进'}
      </span>
    </>} tools={<>
      <button className="ink-action" aria-label={automated ? '切换到手动走位' : '开启全自动托管'} aria-pressed={automated}
        onClick={() => engineRef.current?.setControlMode(automated ? 'manual_kite' : 'auto_pilot')}>
        {automated ? <Bot size={15} aria-hidden="true" /> : <MousePointer2 size={15} aria-hidden="true" />}
        {automated ? '托管' : '手动'}
      </button>
      <button data-guide="tower-imprint" className={`ink-action ${canImprint ? 'glow-jade-action' : ''} ${imprintFlash}`}
        disabled={!canImprint} onClick={imprintBestWave} title={`已拓 ${imprintedSweepWave} 层，最高 ${bestTowerWave} 层`}>
        <Stamp size={15} aria-hidden="true" />拓印
      </button>
      <button className="ink-action" onClick={() => openSheet(hud.running ? 'combat:status' : 'combat:prepare')}>
        <ScrollText size={15} aria-hidden="true" />{hud.running ? '战况' : '选层与备战'}
      </button>
      {!hud.running && bestTowerWave >= 1 && <button className="ink-action" aria-pressed={enabled} onClick={toggleTowerAuto}>
        {enabled ? '关闭后台' : '开启后台'}
      </button>}
      {!hud.running && blockedBossWave !== null && <button className="ink-action" onClick={retryTowerAuto}>重试自动推塔</button>}
      {!hud.running && <button className={`ink-action ${rewardFlash}`} onClick={() => openSheet('combat:milestones')}>镇妖碑</button>}
      {hud.running && <button className="ink-action tower-retreat" onClick={() => engineRef.current?.stopRun()} aria-label="撤退结算战利品">
        <Square size={14} aria-hidden="true" />撤退
      </button>}
    </>}>
      <div className="combat-stage">
        <div className="arena-wrap" data-biome={segment.biome} data-guide={hud.running ? entryGuide : undefined}>
          <canvas ref={canvasRef} aria-label="锁妖塔战斗画布，空格释放老祖神通"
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
              {hud.boss.daoPressure && <DaoPressureBadge pressure={hud.boss.daoPressure} />}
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
              <Zap size={16} aria-hidden="true" /><span>{hud.ultimateCharge}%</span>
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
          </> : <div className="arena-opening">
            <div className="arena-entry-actions">
              {blockedBossWave !== null && <button className="ink-primary" onClick={() => {
                setOpenEvent(null);
                engineRef.current?.setControlMode('manual_kite');
                engineRef.current?.startRun(blockedBossWave, true);
              }}>{towerChallengeLabel(blockedBossWave)}</button>}
              <button data-guide={entryGuide} className={blockedBossWave === null ? 'ink-primary' : 'ink-action'} onClick={() => start(entry, abyssGuided ? entry : checkpoint)}>
                <Play size={16} aria-hidden="true" />{entryLabel}
              </button>
              {blockedBossWave === null && openingBoonCount(entry) > 0 && <span className="arena-entry-boons">前尘机缘 · {openingBoonCount(entry)} 次补抽</span>}
              {blockedBossWave === null && upcomingPressure.tier > 0 && upcomingPressure.gap > 0 && (
                <div className="arena-entry-pressure">
                  <DaoPressureBadge pressure={upcomingPressure} />
                  <small>第 {upcomingBossWave} 层劫主身负太古道压</small>
                </div>
              )}
              {blockedBossWave === null && latest > 1 && entry !== latest && <button className="ink-action" onClick={() => start(latest, null)}>{latestLabel}</button>}
              {blockedBossWave === null && entry > 1 && <button className="ink-action" onClick={() => start(1, 1)}>从第 1 层刷签</button>}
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
        {hud.encounterOutcome && <p role="status">{hud.encounterOutcome}</p>}
        <h3>本局机缘 · {hud.activeBoons.length}</h3>
        {hud.activeBoons.length ? <ul className="sheet-list">{hud.activeBoons.map((boon, index) => (
          <li key={`${boon.id}-${index}`}><strong>{boon.name}</strong><p><TermText text={boon.description} /></p></li>
        ))}</ul> : <p>击败妖王或通关祭坛后抽取机缘签。</p>}
      </InkSheet>}
      {sheet === 'combat:prepare' && <InkSheet id="combat:prepare" title="入塔准备">
        <label className="sheet-field">入塔起始层
          <select className="ink-select" value={checkpoint ?? ''} onChange={(event) => chooseTowerStart(event.target.value ? Number(event.target.value) : null)}>
            <option value="">自动续战 · 第 {latest} 层</option>
            {availableEntries.map((wave) => <option key={wave} value={wave}>从第 {wave} 层入塔</option>)}
          </select>
        </label>
        {bestTowerWave >= 100 && <form className="sheet-actions" onSubmit={(event) => {
          event.preventDefault();
          const floor = Number(new FormData(event.currentTarget).get('floor'));
          chooseTowerStart(floor);
        }}>
          <label className="sheet-field">指定已解锁段首
            <input name="floor" className="ink-select" inputMode="numeric" type="number" min={1} max={Math.floor(bestTowerWave / 5) * 5 + 1} step={5} required />
          </label>
          <button className="ink-action self-end" type="submit">选定层数</button>
        </form>}
        <button className="ink-action" onClick={() => openSheet('combat:milestones')}><Stamp size={15} aria-hidden="true" />查看镇妖碑秘宝</button>
        <p><TermText text={segment.description} /></p>
        <p>移动指针御风。躲开妖王的扇斩、落雷、妖环与冲锋可蓄积神通。妖王剩半血时会暴走。按空格或点按充满的神通可打断蓄势，并驱散近身妖弹。</p>
        <p>疾影妖狼从侧翼逼近，玄甲盾妖抵御剑伤。朱焰妖师停步发射慢弹，噬灵蛊母倒下后会放出小蛊。</p>
        <p><TermText text={`已拓 ${imprintedSweepWave} 层 · 最高 ${bestTowerWave} 层。拓印后，闭关可按新层数扫荡。`} /></p>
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
      </InkSheet>}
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
