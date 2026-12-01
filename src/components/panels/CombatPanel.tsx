import { memo, useEffect, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { Bot, MousePointer2, Play, ScrollText, Shield, Square, Stamp, Zap } from 'lucide-react';
import { ABYSS_START } from '../../data/abyss';
import { RELIC_MAP, TECHNIQUE_MAP } from '../../data/relicsAndTechniques';
import { ARCHETYPE_LABEL, getTowerSegment } from '../../data/roguelike';
import { ARENA_HEIGHT, ARENA_WIDTH, CombatEngine } from '../../engine/combat/CombatEngine';
import { checkpointUnlocked, encounterLock, towerCheckpoints } from '../../engine/combat/runRules';
import { immortalProtection } from '../../engine/ascensionEngine';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { relicSlots } from '../../engine/trialEngine';
import { useGameStore } from '../../store/useGameStore';
import { InkDialog } from '../modals/InkDialog';
import { InkSheet } from '../modals/InkSheet';
import { SceneFrame, useSceneUi } from '../layout/SceneUi';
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
    spirit: state.spirit,
    spiritStones: state.spiritStones,
    ascended: state.ascensionCount > 0,
    immortalHpMultiplier: immortalProtection(state),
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
  encounter: null,
  encounterOutcome: null,
  autoChoiceTimeLeft: null,
  runLoot: { spiritStones: 0, herbs: {}, newCodexIds: [] },
};

export const CombatPanel = memo(function CombatPanel({ suspended }: { suspended: boolean }) {
  const { sheet, guide, openSheet } = useSceneUi();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<CombatEngine | null>(null);
  const [hud, setHud] = useState<CombatHudSnapshot>(INITIAL_HUD);
  const [checkpoint, setCheckpoint] = useState(() => {
    const state = useGameStore.getState();
    return state.ascensionCount > 0 && state.bestTowerWave >= ABYSS_START - 1 ? ABYSS_START : 1;
  });
  const bestTowerWave = useGameStore((s) => s.bestTowerWave);
  const imprintedSweepWave = useGameStore((s) => s.imprintedSweepWave);
  const imprintBestWave = useGameStore((s) => s.imprintBestWave);
  const canImprint = bestTowerWave > imprintedSweepWave;
  const imprintFlash = useMilestoneFlash(canImprint ? bestTowerWave : null);
  const ownedRelics = useGameStore((s) => s.ownedRelics);
  const relicLimit = useGameStore(relicSlots);
  const equippedRelics = useGameStore((s) => s.equippedRelics);
  const encounter = hud.encounter;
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
      screenShakeEnabled: () => useGameStore.getState().screenShakeEnabled,
      getToxicity: () => useGameStore.getState().pillToxicity,
      getProfile: () => combatProfile(useGameStore.getState()),
      spendEncounterStones: (cost) => useGameStore.getState().spendEncounterStones(cost),
      onWaveClear: settle,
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

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || !engineRef.current) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * ARENA_WIDTH;
    const y = ((e.clientY - rect.top) / rect.height) * ARENA_HEIGHT;
    engineRef.current.setCursorTarget({ x, y });
  };

  const abyssGuided = guide?.anchor === 'abyss-enter' && checkpointUnlocked(ABYSS_START, bestTowerWave);
  const entry = abyssGuided ? ABYSS_START : checkpointUnlocked(checkpoint, bestTowerWave) ? checkpoint : 1;
  const availableEntries = towerCheckpoints(bestTowerWave, entry);
  const segment = getTowerSegment(hud.running ? hud.wave : entry);
  const entryGuide = abyssGuided ? 'abyss-enter' : 'tower-enter';

  const automated = hud.controlMode === 'auto_pilot';
  const relic = sheet?.startsWith('combat:relic:') ? RELIC_MAP[sheet.slice('combat:relic:'.length)] : undefined;
  const equipped = relic && equippedRelics.includes(relic.id);
  const health = Math.round(hud.playerHp / Math.max(1, hud.playerMaxHp) * 100);

  return (
    <SceneFrame variant="combat" title={segment.abyss ? '无尽混沌深渊' : '锁妖塔'} status={<>
      <span className="ink-tag">{segment.title}</span>
      <span className="ink-tag ink-tag-gold">第 {hud.running ? hud.wave : entry} 层</span>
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
      <button className="ink-action" onClick={() => {
        if (!hud.running) setCheckpoint(entry);
        openSheet(hud.running ? 'combat:status' : 'combat:prepare');
      }}>
        <ScrollText size={15} aria-hidden="true" />{hud.running ? '战况' : '备战'}
      </button>
      {hud.running && <button className="ink-action tower-retreat" onClick={() => engineRef.current?.stopRun()} aria-label="撤退结算战利品">
        <Square size={14} aria-hidden="true" />撤退
      </button>}
    </>}>
      <div className="combat-stage">
        <div className="arena-wrap" data-guide={hud.running ? entryGuide : undefined}>
          <canvas ref={canvasRef} width={ARENA_WIDTH} height={ARENA_HEIGHT} aria-label="锁妖塔战斗画布，空格释放老祖神通"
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
            <button className="ink-primary arena-ultimate" disabled={hud.pausedForBoon || hud.ultimateCharge < 100}
              onClick={() => engineRef.current?.castUltimate()} aria-label={`老祖神通 ${hud.ultimateCharge}%`} aria-keyshortcuts="Space">
              <Zap size={16} aria-hidden="true" /><span>{hud.ultimateCharge}%</span>
            </button>
          </> : <div className="arena-opening">
            <button data-guide={entryGuide} className="ink-primary" onClick={() => {
              setCheckpoint(entry);
              engineRef.current?.startRun(entry);
            }}>
              <Play size={16} aria-hidden="true" />{segment.abyss ? '踏入混沌深渊' : '进入锁妖塔'}
            </button>
          </div>}
        </div>
      </div>
      {hud.pausedForBoon && (
          <InkDialog eyebrow={`锁妖塔第 ${hud.wave} 层`} title={encounter?.name ?? '神通机缘三选一'}>
            <div className="ink-dialog-body space-y-4">
              {encounter && <p className="text-sm text-[#cfc6b4]">{encounter.description}</p>}
              {hud.autoChoiceTimeLeft !== null && (
                <p className="text-xs text-[#c4aa78] num-tabular">托管将在 {Math.ceil(hud.autoChoiceTimeLeft)} 秒后选择第一项。</p>
              )}
              <div className="run-choices">
                {encounter ? encounter.choices.map((choice, index) => {
                  const locked = encounterLocks[index];
                  return (
                    <button key={choice.id} className="run-choice" disabled={!!locked} onClick={() => engineRef.current?.pickEncounter(choice.id)}>
                      <strong>{choice.name}</strong>
                      <span>{choice.description}</span>
                      {locked && <small>{locked}</small>}
                    </button>
                  );
                }) : hud.pendingBoonChoices.map((boon) => (
                  <button key={boon.id} className={`run-choice rarity-${boon.rarity}`} onClick={() => engineRef.current?.pickBoon(boon.id)}>
                    <small>{ARCHETYPE_LABEL[boon.archetype]} · {RARITY_LABEL[boon.rarity]}</small>
                    <strong>{boon.name}</strong>
                    <span>{boon.description}</span>
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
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
          <div><dt>实时 DPS</dt><dd>{formatNumber(hud.dpsEstimate)}</dd></div>
          <div><dt>剑意</dt><dd>{hud.swordIntentStacks} / 8</dd></div>
          <div><dt>本局斩妖</dt><dd>{hud.kills}</dd></div>
          <div><dt>待结算灵石</dt><dd>{formatNumber(hud.runLoot.spiritStones)}</dd></div>
        </dl>
        {hud.encounterOutcome && <p role="status">{hud.encounterOutcome}</p>}
        <h3>本局机缘 · {hud.activeBoons.length}</h3>
        {hud.activeBoons.length ? <ul className="sheet-list">{hud.activeBoons.map((boon, index) => (
          <li key={`${boon.id}-${index}`}><strong>{boon.name}</strong><p>{boon.description}</p></li>
        ))}</ul> : <p>每破 2 层抽取一枚机缘签。</p>}
      </InkSheet>}
      {sheet === 'combat:prepare' && <InkSheet id="combat:prepare" title="入塔准备">
        <p>{segment.description}</p>
        <p>移动指针御风。躲开扇斩、落雷与扩散妖环可回复气血。按空格或触碰神通按钮可释放充满的老祖神通。</p>
        <label className="sheet-field">入塔起始层
          <select className="ink-select" value={entry} onChange={(event) => setCheckpoint(Number(event.target.value))}>
            {availableEntries.map((wave) => <option key={wave} value={wave}>从第 {wave} 层入塔</option>)}
          </select>
        </label>
        {bestTowerWave >= 100 && <form className="sheet-actions" onSubmit={(event) => {
          event.preventDefault();
          const floor = Number(new FormData(event.currentTarget).get('floor'));
          if (checkpointUnlocked(floor, bestTowerWave)) setCheckpoint(floor);
        }}>
          <label className="sheet-field">指定已解锁段首
            <input name="floor" className="ink-select" inputMode="numeric" type="number" min={1} max={Math.floor(bestTowerWave / 5) * 5 + 1} step={5} required />
          </label>
          <button className="ink-action self-end" type="submit">选定层数</button>
        </form>}
        <p>已拓 {imprintedSweepWave} 层 · 最高 {bestTowerWave} 层。拓印后，闭关可按新层数扫荡。</p>
        <h3>入塔法宝 · {equippedRelics.length}/{relicLimit}</h3>
        <div className="tile-grid">
          {ownedRelics.map((id) => {
            const item = RELIC_MAP[id];
            const has = equippedRelics.includes(id);
            return <ItemTile key={id} name={item.name} glyph={relicGlyph(item)} rank={item.rarity} marked={has ? 'active' : undefined}
              onClick={() => openSheet(`combat:relic:${id}`)} />;
          })}
        </div>
      </InkSheet>}
      {sheet && relic && <InkSheet id={sheet} title={relic.name} eyebrow="入塔法宝">
        <SheetItem glyph={relicGlyph(relic)}><p>{relic.description}</p></SheetItem>
        <div className="sheet-actions">
          <button className="ink-primary" disabled={hud.running || (!equipped && equippedRelics.length >= relicLimit)}
            onClick={() => useGameStore.getState().toggleEquipRelic(relic.id)}>{equipped ? '卸下法宝' : '穿戴法宝'}</button>
          <button className="ink-action" onClick={() => openSheet('combat:prepare')}>回到备战</button>
        </div>
      </InkSheet>}
    </SceneFrame>
  );
});
