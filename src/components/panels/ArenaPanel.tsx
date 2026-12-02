import { useEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { Award, Flame, Gem, Heart, ShieldAlert, Sparkles, Swords, Trophy } from 'lucide-react';
import { SPIRIT_FIRES } from '../../data/alchemyDepth';
import {
  ARENA_GAUNTLET,
  ARENA_MASTERS,
  ARENA_MASTER_MAP,
  PRESTIGE_PER_MASTER,
  arenaGauntletOpponents,
  type MasterId,
} from '../../data/arena';
import { CAVE_BUILDING_MAP } from '../../data/buildings';
import { getRealmByIndex } from '../../data/realms';
import { RELIC_MAP, TECHNIQUE_MAP } from '../../data/relicsAndTechniques';
import { ARCHETYPE_LABEL } from '../../data/roguelike';
import { arenaStandings, gauntletPayout, type ArenaGauntlet } from '../../engine/arenaEngine';
import { calamityTokenReward, daoPressure, karmaBattleProfile } from '../../engine/karmaEngine';
import type { DuelPatternId } from '../../engine/combat/duelPatterns';
import { useGameStore } from '../../store/useGameStore';
import { formatNumber } from '../../utils/format';
import { DaoPressureBadge, DUEL_PATTERN_LABEL, DuelStage } from '../combat/DuelStage';
import { SceneFrame, useSceneUi } from '../layout/SceneUi';

type ArenaMasterEntry = (typeof ARENA_MASTERS)[number];

function prizeLabel(prize: ArenaMasterEntry['reward']['prize']): string | null {
  if (!prize) return null;
  if (prize.kind === 'blueprint') {
    const name = CAVE_BUILDING_MAP[prize.itemId]?.name ?? prize.itemId;
    return `图纸「${name}」`;
  }
  if (prize.kind === 'relic') {
    const name = RELIC_MAP[prize.itemId]?.name ?? prize.itemId;
    return `秘宝「${name}」`;
  }
  const name = TECHNIQUE_MAP[prize.itemId]?.name ?? prize.itemId;
  return `功法「${name}」`;
}

function specialRewards({ reward }: ArenaMasterEntry, firstEver: boolean) {
  const { prize, bonusBlueprint, spiritFire } = reward;
  return [
    firstEver || prize?.kind !== 'blueprint' ? prizeLabel(prize) : null,
    firstEver && bonusBlueprint && `${CAVE_BUILDING_MAP[bonusBlueprint].name}图`,
    firstEver && spiritFire && SPIRIT_FIRES[spiritFire].name,
  ].filter((entry): entry is string => !!entry);
}

function defeatAdvice(master: ArenaMasterEntry, playerRealm: number): string {
  if (master.realmIndex > playerRealm) {
    return '对手境界高于当前，可先归山破境淬体、调洞府阵法或寻宝升星后再来挑战。';
  }
  if (master.patterns.includes('golden_reflect')) {
    return '对手开启金钟反伤时宜走位暂避，也可先归山淬体、改洞府剑阵或寻宝升星后再战。';
  }
  if (master.patterns.includes('turret_summon')) {
    return '可先清掉两侧墨傀炮台再压血线，或归山淬体、强化法宝星阶后再战。';
  }
  return '可先归山淬体、改洞府剑阵或寻宝升星后再战，墨影闪避穿弹可触发「破绽」增伤。';
}

function patternTone(pattern: DuelPatternId): string {
  if (pattern === 'golden_reflect') return 'is-gold';
  if (pattern === 'blink_slash' || pattern === 'cross_grid') return 'is-crimson';
  if (pattern === 'hazard_zones' || pattern === 'turret_summon') return 'is-violet';
  return '';
}

interface ActiveDuelState {
  masterId: MasterId;
  runKey: number;
  wasFirstWin: boolean;
  wasFirstEver: boolean;
  rankBefore: number;
}

interface ActiveGauntletState {
  runKey: number;
  stage: number;
  wasFirstClear: boolean;
  payout: ReturnType<typeof gauntletPayout>;
  opponents: readonly ArenaMasterEntry[];
}

export function ArenaPanel() {
  const { openSheet } = useSceneUi();
  const realmIndex = useGameStore((s) => s.realmIndex);
  const defeatedMasters = useGameStore((s) => s.defeatedMasters);
  const lifeDefeatedMasters = useGameStore((s) => s.lifeDefeatedMasters);
  const gauntletWins = useGameStore((s) => s.lifeGauntletWins);
  const totalGauntletWins = useGameStore((s) => s.arenaGauntletWins);
  const karma = useGameStore(useShallow(karmaBattleProfile));
  const pendingPicks = useGameStore((s) => (s.pendingCuratedPick ? 1 + s.queuedCuratedPicks.length : 0));

  const standings = useMemo(() => arenaStandings({ defeatedMasters, lifeDefeatedMasters }), [defeatedMasters, lifeDefeatedMasters]);
  const rankById = useMemo(
    () => Object.fromEntries(standings.masters.map((m) => [m.id, m.rank])) as Record<MasterId, number>,
    [standings],
  );
  const defeatedSet = useMemo(() => new Set<MasterId>(lifeDefeatedMasters), [lifeDefeatedMasters]);
  const nextUndefeated = useMemo(
    () => ARENA_MASTERS.find((m) => !defeatedSet.has(m.id)) ?? ARENA_MASTERS[ARENA_MASTERS.length - 1],
    [defeatedSet],
  );

  const [mode, setMode] = useState<'ladder' | 'gauntlet'>('ladder');
  const [selectedId, setSelectedId] = useState<MasterId>(() => nextUndefeated.id);
  const [activeDuel, setActiveDuel] = useState<ActiveDuelState | null>(null);
  const [activeGauntlet, setActiveGauntlet] = useState<ActiveGauntletState | null>(null);
  const gauntletRef = useRef<ArenaGauntlet | null>(null);

  useEffect(() => () => { gauntletRef.current?.abandon(); }, []);

  const selectedMaster = ARENA_MASTER_MAP[selectedId] ?? nextUndefeated;
  const selectedDefeated = defeatedSet.has(selectedMaster.id);
  const selectedHistoricalVictory = defeatedMasters.includes(selectedMaster.id);
  const selectedRank = rankById[selectedMaster.id];
  const selectedPrizes = specialRewards(selectedMaster, !selectedHistoricalVictory);
  const selectedPressure = daoPressure(selectedMaster.daoPressureTier ?? 0, karma);
  const selectedRealm = getRealmByIndex(selectedMaster.realmIndex);
  const isOverRealm = selectedMaster.realmIndex > realmIndex;

  const gauntletUnlocked = realmIndex >= ARENA_GAUNTLET.unlockRealm;
  const nextPayout = gauntletPayout(realmIndex, gauntletWins, karma.calamityLevel);
  const gauntletLineup = useMemo(() => arenaGauntletOpponents(realmIndex), [realmIndex]);

  function startDuel(masterId: MasterId) {
    setSelectedId(masterId);
    setActiveDuel((prev) => ({
      masterId,
      runKey: (prev?.runKey ?? 0) + 1,
      wasFirstWin: !defeatedSet.has(masterId),
      wasFirstEver: !defeatedMasters.includes(masterId),
      rankBefore: standings.playerRank,
    }));
  }

  function exitDuel() {
    const nextTarget = ARENA_MASTERS.find((m) => !useGameStore.getState().lifeDefeatedMasters.includes(m.id));
    if (nextTarget) setSelectedId(nextTarget.id);
    setActiveDuel(null);
  }

  function startGauntlet() {
    gauntletRef.current?.abandon();
    const instance = useGameStore.getState().createArenaGauntlet();
    if (!instance) return;
    gauntletRef.current = instance;
    setActiveGauntlet((prev) => ({
      runKey: (prev?.runKey ?? 0) + 1,
      stage: 0,
      wasFirstClear: useGameStore.getState().arenaGauntletWins === 0,
      payout: nextPayout,
      opponents: arenaGauntletOpponents(useGameStore.getState().realmIndex),
    }));
  }

  function exitGauntlet() {
    gauntletRef.current?.abandon();
    gauntletRef.current = null;
    setActiveGauntlet(null);
  }

  const statusBar = (
    <>
      <span className={`ink-tag num-tabular ${standings.playerRank <= ARENA_MASTERS.length ? 'ink-tag-gold' : ''}`}>
        榜位 第 {standings.playerRank} 席
      </span>
      <span className="ink-tag num-tabular">威望 +{standings.prestige}</span>
      {pendingPicks > 0 && !activeDuel && !activeGauntlet && (
        <button
          type="button"
          className="ink-action talent-curated-btn num-tabular"
          onClick={() => openSheet('shell:curated')}
        >
          <Sparkles size={13} aria-hidden="true" />择宝 ×{pendingPicks}
        </button>
      )}
    </>
  );

  // Active 3-round Gauntlet fight
  if (activeGauntlet && gauntletRef.current) {
    const stage = activeGauntlet.stage;
    const total = activeGauntlet.opponents.length;
    const master = activeGauntlet.opponents[stage] ?? activeGauntlet.opponents[total - 1];
    const isFinalStage = stage >= total - 1;
    const nextOpponent = !isFinalStage ? activeGauntlet.opponents[stage + 1] : null;
    const clearBadges = [
      '灵石 +' + formatNumber(activeGauntlet.payout.stones), '寻仙令 +' + activeGauntlet.payout.tokens,
      '天机择宝 ×1', '星核 · 曙光星核', '奇珍 · 群英旧旗',
      ...(activeGauntlet.wasFirstClear ? ['悟道点 +3'] : []),
    ];

    return (
      <SceneFrame
        variant="arena"
        title={`群英连斩 · 第 ${stage + 1}/${total} 场`}
        status={
          <>
            <span className="ink-tag ink-tag-gold num-tabular">连战 {stage + 1}/{total}</span>
            <span className="ink-tag ink-tag-jade">胜回 30% 气血</span>
          </>
        }
      >
        <DuelStage
          battleKey={`gauntlet:${activeGauntlet.runKey}:${stage}`}
          createEngine={(options) => gauntletRef.current?.nextDuel(options) ?? null}
          opponentName={master.name}
          opponentTitle={master.title}
          opponentTag={`第 ${stage + 1} 阵`}
          victoryStamp={isFinalStage ? '连斩' : '过关'}
          victoryHeadline={isFinalStage ? '三战全捷 · 群英伏首' : `第 ${stage + 1} 阵告捷 · 气血回涌`}
          victorySubline={
            isFinalStage
              ? '连破三位当世高手，威震论道台。'
              : `已回复三成气血，下一阵对手：${nextOpponent?.name}。`
          }
          victoryBadges={isFinalStage ? clearBadges : ['气血 +30%', `下阵：${nextOpponent?.name}`]}
          defeatTip="车轮连战考验续航与爆发，可配回血星宿、护盾套装或亲传护法再来试刀。"
          primaryVictoryAction={
            nextOpponent
              ? {
                  label: `续战第 ${stage + 2} 阵 · ${nextOpponent.name}`,
                  onClick: () => setActiveGauntlet((prev) => (prev ? { ...prev, stage: prev.stage + 1 } : null)),
                }
              : { label: '开启天机择宝', onClick: () => { exitGauntlet(); openSheet('shell:curated'); } }
          }
          allowRematchOnVictory={isFinalStage}
          exitLabel="返回群英台"
          onRematch={startGauntlet}
          onExit={exitGauntlet}
        />
      </SceneFrame>
    );
  }

  // Active 1v1 Ladder fight
  if (activeDuel) {
    const master = ARENA_MASTER_MAP[activeDuel.masterId];
    const masterRealm = getRealmByIndex(master.realmIndex);
    const specialPrizes = specialRewards(master, activeDuel.wasFirstEver);
    const victoryBadges = activeDuel.wasFirstWin
      ? [
          `灵石 +${formatNumber(master.reward.stones)}`,
          `寻仙令 +${calamityTokenReward(master.reward.tokens, karma.calamityLevel)}`,
          ...(activeDuel.wasFirstEver ? [`永久威望 +${PRESTIGE_PER_MASTER}`] : []),
          '天机择宝 ×1',
          ...specialPrizes,
        ]
      : ['切磋得胜 · 剑心愈明'];

    const afterRank = standings.playerRank;
    const rankJumped = activeDuel.wasFirstWin && afterRank < activeDuel.rankBefore;
    const hasCuratedReady = pendingPicks > 0;
    const nextAfterWin = ARENA_MASTERS.find((m) => !defeatedSet.has(m.id) && m.id !== master.id);

    const primaryVictoryAction = hasCuratedReady
      ? {
          label: '开启天机择宝',
          onClick: () => {
            exitDuel();
            openSheet('shell:curated');
          },
        }
      : nextAfterWin
        ? {
            label: `续战 ${nextAfterWin.name}`,
            onClick: () => startDuel(nextAfterWin.id),
          }
        : undefined;

    return (
      <SceneFrame variant="arena" title="天骄论道台" status={statusBar}>
        <DuelStage
          battleKey={`${activeDuel.masterId}:${activeDuel.runKey}`}
          createEngine={(options) => useGameStore.getState().createMasterDuel(activeDuel.masterId, options)}
          opponentName={master.name}
          opponentTitle={master.title}
          opponentTag={masterRealm.name}
          victoryStamp={activeDuel.wasFirstWin ? '夺魁' : '大捷'}
          victoryHeadline={
            activeDuel.wasFirstWin
              ? rankJumped
                ? `斩落${master.name} · 跻身第 ${afterRank} 席`
                : `首胜 ${master.name} · 声震论道台`
              : `再胜 ${master.name}`
          }
          victorySubline={
            activeDuel.wasFirstWin
              ? activeDuel.wasFirstEver
                ? `永久论道威望增至 +${standings.prestige}，道体六维全面精进！`
                : '本世重战告捷！灵石、寻仙令与天机择宝已入囊（历世首胜威望此前已录）。'
              : '本世胜赏此前已领，此次对决磨砺剑意。'
          }
          victoryBadges={victoryBadges}
          defeatTip={defeatAdvice(master, realmIndex)}
          primaryVictoryAction={primaryVictoryAction}
          allowRematchOnVictory={!activeDuel.wasFirstWin}
          exitLabel="返回论道榜"
          onRematch={() => startDuel(activeDuel.masterId)}
          onExit={exitDuel}
        />
      </SceneFrame>
    );
  }

  return (
    <SceneFrame
      variant="arena"
      title="天骄论道台"
      status={statusBar}
      tools={
        <div className="arena-mode-tabs" role="group" aria-label="切换论道模式">
          <button type="button" className="ink-action" aria-pressed={mode === 'ladder'} onClick={() => setMode('ladder')}>
            天骄榜
          </button>
          <button type="button" className="ink-action" aria-pressed={mode === 'gauntlet'} onClick={() => setMode('gauntlet')}>
            <Swords size={13} aria-hidden="true" />群英连斩
          </button>
        </div>
      }
    >
      {mode === 'gauntlet' ? (
        <div className="arena-gauntlet-stage" data-local-scroll>
          <article className="arena-focus-card arena-gauntlet-card">
            <div className="arena-focus-head">
              <div className="arena-rank-seal" aria-hidden="true">
                <span>三</span>
                <strong className="num-tabular">连</strong>
                <span>斩</span>
              </div>
              <div className="arena-focus-title">
                <div className="arena-focus-badges">
                  <span className="ink-tag ink-tag-gold">{getRealmByIndex(ARENA_GAUNTLET.unlockRealm).name}开启</span>
                  <span className="ink-tag ink-tag-jade">
                    <Heart size={11} aria-hidden="true" /> 血量继承 · 胜回 30%
                  </span>
                  {gauntletWins > 0 && <span className="ink-tag num-tabular">本世已通 {gauntletWins} 轮</span>}
                  {totalGauntletWins > 0 && <span className="ink-tag">历世首通已录</span>}
                </div>
                <h3>
                  群英连斩车轮战
                  <small>一气连破三位当世高手，检验星盘与套装成色</small>
                </h3>
              </div>
            </div>

            <div className="gauntlet-lineup">
              {gauntletLineup.map((opp, idx) => (
                <div key={opp.id} className="gauntlet-step-card">
                  <span className="ink-tag ink-tag-gold">第 {idx + 1} 阵</span>
                  <strong>{opp.name}</strong>
                  <small>{opp.title} · {getRealmByIndex(opp.realmIndex).name}</small>
                  <div className="arena-pattern-tags">
                    {opp.patterns.map((p) => (
                      <span key={p} className={`arena-pattern-chip ${patternTone(p)}`}>{DUEL_PATTERN_LABEL[p]}</span>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="arena-section-block arena-prize-block">
              <span className="arena-block-label">
                <Trophy size={13} aria-hidden="true" />通关赏赐
              </span>
              <div className="arena-prize-grid num-tabular">
                <span className="arena-prize-pill is-featured">
                  <Sparkles size={13} aria-hidden="true" />星核 · 曙光星核
                </span>
                <span className="arena-prize-pill is-featured">
                  <Award size={13} aria-hidden="true" />奇珍 · 群英旧旗
                </span>
                <span className="arena-prize-pill">
                  <Flame size={13} aria-hidden="true" />寻仙令 +{nextPayout.tokens}
                </span>
                <span className="arena-prize-pill"><Gem size={13} aria-hidden="true" />灵石 +{formatNumber(nextPayout.stones)}</span>
                <span className="arena-prize-pill"><Trophy size={13} aria-hidden="true" />天机择宝 ×1</span>
                {totalGauntletWins === 0 && (
                  <span className="arena-prize-pill is-featured">
                    <Sparkles size={13} aria-hidden="true" />首通悟道点 +3
                  </span>
                )}
              </div>
            </div>

            <div className="arena-cta-bar">
              <button
                type="button"
                disabled={!gauntletUnlocked}
                className={`ink-primary arena-challenge-btn ${gauntletUnlocked ? 'glow-gold-ready' : ''}`}
                onClick={startGauntlet}
              >
                <Swords size={17} aria-hidden="true" />
                <span>{gauntletUnlocked ? '启阵连斩' : `修至${getRealmByIndex(ARENA_GAUNTLET.unlockRealm).name}开启`}</span>
              </button>
              <p className="arena-cta-hint">三阵连战血量继承，每胜一场自动回复三成气血；战备神丹在首阵生效。</p>
            </div>
          </article>
        </div>
      ) : (
        <div className="arena-hub-layout">
          <article className={`arena-focus-card ${selectedDefeated ? 'is-defeated' : 'is-target'}`}>
            <div className="arena-focus-head">
              <div className="arena-rank-seal" aria-hidden="true">
                <span>第</span>
                <strong className="num-tabular">{selectedRank}</strong>
                <span>席</span>
              </div>
              <div className="arena-focus-title">
                <div className="arena-focus-badges">
                  <span className="ink-tag ink-tag-gold">{selectedRealm.name}</span>
                  <span className="ink-tag">{ARCHETYPE_LABEL[selectedMaster.style]}</span>
                  {!selectedDefeated && (
                    <span className="ink-tag ink-tag-jade">
                      {selectedHistoricalVictory ? '本世待战 · 重战有赏' : '本世待战'}
                    </span>
                  )}
                  {selectedHistoricalVictory && <span className="ink-tag arena-history-tag">历世首胜已录</span>}
                  {selectedMaster.id === nextUndefeated.id && !selectedDefeated && (
                    <span className="arena-next-pill">下一战</span>
                  )}
                </div>
                <h3>
                  {selectedMaster.name}
                  <small>{selectedMaster.title}</small>
                </h3>
              </div>
              {selectedDefeated && <span className="arena-defeated-stamp" aria-label="本世已败">本世已败</span>}
            </div>

            {selectedPressure.tier > 0 && (
              <div className="arena-pressure-banner">
                <DaoPressureBadge pressure={selectedPressure} showHint />
              </div>
            )}

            <blockquote className="arena-taunt-quote">「{selectedPressure.taunt ?? selectedMaster.openingLine}」</blockquote>

            <div className="arena-section-block">
              <span className="arena-block-label">
                <ShieldAlert size={13} aria-hidden="true" />成名险招
              </span>
              <div className="arena-pattern-tags">
                {selectedMaster.patterns.map((pattern) => (
                  <span key={pattern} className={`arena-pattern-chip ${patternTone(pattern)}`}>
                    {DUEL_PATTERN_LABEL[pattern]}
                  </span>
                ))}
              </div>
            </div>

            <div className="arena-section-block arena-prize-block">
              <span className="arena-block-label">
                <Trophy size={13} aria-hidden="true" />
                {selectedDefeated
                  ? '本世战利已领'
                  : selectedHistoricalVictory
                    ? '本世重战赏赐（灵石 · 寻仙令 · 择宝可领）'
                    : '首胜全赏'}
              </span>
              <div className={`arena-prize-grid num-tabular ${selectedDefeated ? 'is-claimed' : ''}`}>
                <span className={`arena-prize-pill ${!selectedDefeated ? 'is-life-ready' : ''}`}>
                  <Gem size={13} aria-hidden="true" />灵石 +{formatNumber(selectedMaster.reward.stones)}
                </span>
                <span className={`arena-prize-pill ${!selectedDefeated ? 'is-life-ready' : ''}`}>
                  <Sparkles size={13} aria-hidden="true" />寻仙令 +{calamityTokenReward(selectedMaster.reward.tokens, karma.calamityLevel)}
                </span>
                <span className={`arena-prize-pill ${!selectedDefeated ? 'is-life-ready' : ''}`}>
                  <Flame size={13} aria-hidden="true" />天机择宝 ×1
                </span>
                <span className={`arena-prize-pill ${selectedHistoricalVictory ? 'is-archived' : ''}`}>
                  <Award size={13} aria-hidden="true" />{selectedHistoricalVictory ? '历世威望已录' : `永久威望 +${PRESTIGE_PER_MASTER}`}
                </span>
                {selectedPrizes.map((prize) => (
                  <span key={prize} className="arena-prize-pill is-featured">
                    <Sparkles size={13} aria-hidden="true" />{prize}
                  </span>
                ))}
              </div>
            </div>

            <div className="arena-cta-bar">
              <button
                type="button"
                className={`ink-primary arena-challenge-btn ${!selectedDefeated ? 'glow-gold-ready' : ''}`}
                onClick={() => startDuel(selectedMaster.id)}
              >
                <Swords size={17} aria-hidden="true" />
                <span>{selectedDefeated ? '再度切磋' : '登台论道'}</span>
              </button>
              <p className="arena-cta-hint">
                {isOverRealm
                  ? '此敌高出当前境界，若失利可先归山淬体升星再战。'
                  : '飞剑自动出击 · Q 战技 · E 弹反 · Shift 闪避 · 空格放神通'}
              </p>
            </div>
          </article>

          <aside className="arena-roster-pane" aria-label="天骄论道榜">
            <div className="arena-roster-head">
              <h4>论道榜 · 十五天骄</h4>
              <span className="num-tabular">本世已胜 {lifeDefeatedMasters.length} / {ARENA_MASTERS.length}</span>
            </div>
            <div className="arena-roster-list" data-local-scroll>
              {ARENA_MASTERS.map((master) => {
                const isDefeated = defeatedSet.has(master.id);
                const isSelected = master.id === selectedMaster.id;
                const isNext = master.id === nextUndefeated.id && !isDefeated;
                const historicalVictory = defeatedMasters.includes(master.id);
                const prize = historicalVictory && master.reward.prize?.kind === 'blueprint' ? null : prizeLabel(master.reward.prize);
                const realm = getRealmByIndex(master.realmIndex);
                const rank = rankById[master.id];
                const rowPressure = daoPressure(master.daoPressureTier ?? 0, karma);

                return (
                  <button
                    key={master.id}
                    type="button"
                    className={`arena-roster-row ${isSelected ? 'is-selected' : ''} ${isDefeated ? 'is-defeated' : ''} ${isNext ? 'is-next' : ''}`}
                    onClick={() => setSelectedId(master.id)}
                    aria-current={isSelected ? 'true' : undefined}
                  >
                    <span className="arena-roster-rank num-tabular">#{rank}</span>
                    <div className="arena-roster-copy">
                      <div className="arena-roster-name-line">
                        <strong>{master.name}</strong>
                        <small>{master.title}</small>
                        {rowPressure.tier > 0 && <DaoPressureBadge pressure={rowPressure} compact />}
                      </div>
                      <div className="arena-roster-meta">
                        <span>{realm.name}</span>
                        {prize && <em className="arena-roster-prize">赠 {prize}</em>}
                        {historicalVictory && <span className="arena-row-history">历世首胜已录</span>}
                      </div>
                    </div>
                    {isDefeated ? (
                      <span className="arena-row-stamp">已败</span>
                    ) : historicalVictory ? (
                      <span className="arena-row-rechallenge">本世待战</span>
                    ) : isNext ? (
                      <span className="arena-row-next">可战</span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </aside>
        </div>
      )}
    </SceneFrame>
  );
}
