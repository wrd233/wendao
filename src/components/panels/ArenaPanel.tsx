import { getItemIdentity } from '../../engine/itemCatalog';
import { ItemMark } from '../ItemMark';
import { lessons, mountLesson } from '../layout/lessonProof';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { Flame, Heart, Lock, ShieldAlert, Sparkles, Swords, Trophy } from 'lucide-react';
import { readArenaEntry, startArenaEncounter } from '../../store/firstJourney/arena';
import { headOrigin, creditedLines, rewardLines, type Receipt } from '../arenaRewards';
import {
  ARENA_GAUNTLET,
  ARENA_MASTERS,
  ARENA_MASTER_MAP,
  ARENA_PACTS,
  ARENA_TIERS,
  MORTAL_MASTERS,
  arenaGauntletOpponents,
  type ArenaPactId,
  type ArenaTierId,
  type GauntletBoon,
  type GauntletBoonId,
  type MasterId,
} from '../../data/arena';
import { CAVE_BUILDING_MAP } from '../../data/buildings';
import { getRealmByIndex } from '../../data/realms';
import { RELIC_MAP, TECHNIQUE_MAP } from '../../data/relicsAndTechniques';
import { ARCHETYPE_LABEL } from '../../data/roguelike';
import { marketTokenMultiplier } from '../../data/singularities';
import {
  activeArenaPacts,
  arenaMasterUnlocked,
  arenaStandings,
  arenaTierUnlocked,
  gauntletPayout,
  pactRewardPreview, arenaVictoryTerms, canUseArenaPacts, requiresCrownPact,
  type ArenaGauntlet,
  type GauntletMode,
} from '../../engine/arenaEngine';
import { daoPressure, karmaBattleProfile } from '../../engine/karmaEngine';
import type { DuelPatternId } from '../../engine/combat/duelPatterns';
import { useGameStore } from '../../store/useGameStore';
import { formatNumber } from '../../utils/format';
import { DaoPressureBadge, DUEL_PATTERN_LABEL, DuelStage } from '../combat/DuelStage';
import { useSceneUi } from '../layout/SceneUi';
import { battlePower } from '../../engine/arenaRules';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { Action, JadeControl, JadeLedger, OneLine, SceneSeal, SilkScroll, type SceneSealRoute } from '../system';
import '../../styles/scenes/world.css';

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

function defeatAdvice(master: ArenaMasterEntry, playerRealm: number): string {
  if (master.realmIndex > playerRealm) return '对手境界高于当前，可先归山破境淬体、调洞府阵法或寻宝升星后再来挑战。';
  if (master.patterns.includes('golden_reflect')) return '对手开启金钟反伤时宜走位暂避，用战技与弹反破定。';
  if (master.patterns.includes('turret_summon')) return '先清两侧阵眼傀儡再压本体血线，墨影闪避可触发「破绽」增伤。';
  return '可调整本命祭炼与功法大成秘诀，用弹反和闪避寻找破绽。';
}

const counters: Record<DuelPatternId, string> = {
  golden_reflect: '金钟亮起会反伤，先停手避开。', turret_summon: '两侧傀儡会开火，先拆阵眼。',
  blink_slash: '瞬身后接连出刀，别停在原地。', cross_grid: '雷线交叉时，移到格子中间。',
  spiral_barrage: '沿弹幕的空隙绕行。', hazard_zones: '毒火留在地上，绕开再攻。',
  safe_eye: '找准阵眼，尽快移进去。', mirror_clones: '分身会扰乱视线，留意本体。', orbit_blades: '剑轮还会回转，别急着贴身。',
  expanding_rings: '灵环向外扩散，留一次闪避。', vortex_pull: '漩涡会把你拉近，提前往外走。',
  quake_slam: '地裂连落三次，躲过第一下还要走。', sword_rain: '看清落剑的空隙再移步。', thunder_pillars: '远离引雷的石柱。',
  toxic_tide: '避开毒潮，别在毒区停留。', star_beams: '星束扫过时，留意下一道光。',
};

function Danger({ patterns }: { patterns: readonly DuelPatternId[] }) {
  const risk = patterns.find(p => p === 'golden_reflect' || p === 'turret_summon' || p === 'blink_slash') ?? patterns[0];
  return risk ? (
    <OneLine kind="risk" value={`当心${DUEL_PATTERN_LABEL[risk]}`} reason={counters[risk]} />
  ) : null;
}

function patternTone(pattern: DuelPatternId): 'gold' | 'loss' | 'aster' | undefined {
  if (pattern === 'golden_reflect') return 'gold';
  if (pattern === 'blink_slash' || pattern === 'cross_grid') return 'loss';
  if (pattern === 'hazard_zones' || pattern === 'turret_summon') return 'aster';
  return undefined;
}

interface ActiveDuelState {
  masterId: MasterId;
  pacts: ArenaPactId[];
  runKey: number;
  rankBefore: number;
  terms: ReturnType<typeof arenaVictoryTerms>;
}

interface ActiveGauntletState {
  mode: GauntletMode;
  runKey: number;
  stage: number;
  wasFirstClear: boolean;
  activeBoons: readonly GauntletBoon[];
  pendingBoons: readonly GauntletBoon[];
  finished: 'victory' | 'defeat' | null;
}

export function ArenaPanel({ opponentId }: { opponentId?: MasterId }) {
  const { sheet, guide, openSheet, closeSheet, returnToHub } = useSceneUi();
  const realmIndex = useGameStore((s) => s.realmIndex);
  const ascensionCount = useGameStore((s) => s.ascensionCount);
  const defeatedMasters = useGameStore((s) => s.defeatedMasters);
  const lifeDefeatedMasters = useGameStore((s) => s.lifeDefeatedMasters);
  const arenaPactClears = useGameStore((s) => s.arenaPactClears);
  const gauntletWins = useGameStore((s) => s.lifeGauntletWins);
  const totalGauntletWins = useGameStore((s) => s.arenaGauntletWins);
  const karma = useGameStore(useShallow(karmaBattleProfile));
  const tokenMultiplier = useGameStore(marketTokenMultiplier);
  const pendingPicks = useGameStore((s) => (s.pendingCuratedPick ? 1 + s.queuedCuratedPicks.length : 0));

  const tierState = useMemo(
    () => ({ realmIndex, ascensionCount, defeatedMasters, lifeDefeatedMasters }),
    [realmIndex, ascensionCount, defeatedMasters, lifeDefeatedMasters],
  );
  const daoEvidence = useGameStore((state) => state.daoEvidence);
  const standings = useMemo(() => arenaStandings({ defeatedMasters, lifeDefeatedMasters, daoEvidence }), [defeatedMasters, lifeDefeatedMasters, daoEvidence]);
  const rankById = useMemo(
    () => Object.fromEntries([...standings.masters, ...standings.xianMasters].map((m) => [m.id, m.rank])) as Record<MasterId, number>,
    [standings],
  );
  const defeatedSet = useMemo(() => new Set<MasterId>(lifeDefeatedMasters), [lifeDefeatedMasters]);
  const nextUndefeated = useMemo(
    () => ARENA_MASTERS.find((m) => arenaMasterUnlocked(tierState, m.id) && !defeatedSet.has(m.id)) ?? MORTAL_MASTERS[0],
    [defeatedSet, tierState],
  );

  const invitation = (opponentId && ARENA_MASTER_MAP[opponentId]) || nextUndefeated;
  const [mode, setMode] = useState<'ladder' | 'gauntlet'>('ladder');
  const [tierTab, setTierTab] = useState<ArenaTierId>(() => invitation.tier);
  const [gauntletMode, setGauntletMode] = useState<GauntletMode>('five');
  const [selectedId, setSelectedId] = useState<MasterId>(() => invitation.id);
  const [selectedPacts, setSelectedPacts] = useState<ArenaPactId[]>([]);
  const [activeDuel, setActiveDuel] = useState<ActiveDuelState | null>(null);
  const [activeGauntlet, setActiveGauntlet] = useState<ActiveGauntletState | null>(null);
  const gauntletRef = useRef<ArenaGauntlet | null>(null);

  useEffect(() => () => { gauntletRef.current?.abandon(); }, []);

  useEffect(() => {
    if (guide?.anchor === 'arena-gauntlet') setMode('gauntlet');
    else if (guide?.anchor === 'arena-ladder') setMode('ladder');
  }, [guide]);

  const tierMasters = useMemo(() => ARENA_MASTERS.filter((m) => m.tier === tierTab), [tierTab]);
  const selectedMaster = ARENA_MASTER_MAP[selectedId] ?? tierMasters[0] ?? nextUndefeated;
  const selectedTierInfo = ARENA_TIERS.find((t) => t.id === selectedMaster.tier)!;
  const selectedUnlocked = arenaMasterUnlocked(tierState, selectedMaster.id);
  const selectedDefeated = defeatedSet.has(selectedMaster.id);
  const crownRequired = requiresCrownPact(selectedMaster.id);
  const crowned = daoEvidence.crownedMasters?.includes(selectedMaster.id);
  const canUsePacts = canUseArenaPacts(tierState, selectedMaster.id);
  const pactBest = arenaPactClears?.[selectedMaster.id] ?? 0;
  const activePacts = activeArenaPacts(tierState, selectedMaster.id, selectedPacts);
  const pactPreview = pactRewardPreview(selectedMaster.id, activePacts.length, karma.calamityLevel, activePacts.length > pactBest);

  const selectedRank = rankById[selectedMaster.id];
  const forecast = activeDuel ? null : readArenaEntry(selectedMaster.id, activePacts);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const watch = useRef<(() => string) | undefined>(undefined);
  const [lessonVerdict, verdict] = useState('');
  const encounter = useRef<ReturnType<typeof startArenaEncounter>>(null);
  useEffect(() => () => encounter.current?.close(), []);
  function readResult() {
    if (watch.current) { verdict(watch.current()); watch.current = undefined; }
    const result = encounter.current?.read();
    if (result?.state !== 'credited') return;
    const paid = result.receipt;
    const head = useGameStore.getState().pendingCuratedPick;
    if (paid.entry.openNewChoice && head) {
      headOrigin.set(head, '胜过' + ARENA_MASTER_MAP[paid.detail.source].name + ' · 本场新匣');
    }
    setReceipt(paid);
  }
  const selectedPressure = daoPressure(selectedMaster.daoPressureTier ?? 0, karma);
  const selectedRealm = getRealmByIndex(selectedMaster.realmIndex);
  const isOverRealm = selectedMaster.realmIndex > realmIndex;

  const gauntletUnlocked = realmIndex >= ARENA_GAUNTLET.unlockRealm;
  const nextPayout = gauntletPayout(realmIndex, gauntletWins, karma.calamityLevel, ARENA_GAUNTLET.length);
  const gauntletLineup = useMemo(() => arenaGauntletOpponents(realmIndex), [realmIndex]);

  function selectTier(nextTier: ArenaTierId) {
    setTierTab(nextTier);
    const list = ARENA_MASTERS.filter((m) => m.tier === nextTier);
    if (list.length && !list.some((m) => m.id === selectedId)) {
      const target = list.find((m) => !defeatedSet.has(m.id)) ?? list[0];
      setSelectedId(target.id);
      setSelectedPacts([]);
    }
  }

  function startDuel(masterId: MasterId, pacts: ArenaPactId[] = []) {
    const state = useGameStore.getState();
    verdict('');
    const signed = activeArenaPacts(state, masterId, pacts);
    setSelectedId(masterId);
    setTierTab(ARENA_MASTER_MAP[masterId].tier);
    setSelectedPacts(signed);
    setReceipt(null);
    setActiveDuel((prev) => ({
      terms: arenaVictoryTerms(state, masterId, signed.length),
      masterId,
      pacts: signed,
      runKey: (prev?.runKey ?? 0) + 1,
      rankBefore: standings.playerRank,
    }));
  }

  function exitDuel() {
    encounter.current?.close();
    encounter.current = null;
    setActiveDuel(null);
  }

  function startGauntlet(chosenMode: GauntletMode) {
    gauntletRef.current?.abandon();
    const instance = useGameStore.getState().createArenaGauntlet(chosenMode);
    if (!instance) return;
    gauntletRef.current = instance;
    setActiveGauntlet((prev) => ({
      mode: chosenMode,
      runKey: (prev?.runKey ?? 0) + 1,
      stage: 0,
      wasFirstClear: useGameStore.getState().arenaGauntletWins === 0,
      activeBoons: [],
      pendingBoons: [],
      finished: null,
    }));
  }

  function pickGauntletBoon(boonId: GauntletBoonId) {
    const inst = gauntletRef.current;
    if (!inst || !inst.pickBoon(boonId)) return;
    const view = inst.getView();
    setActiveGauntlet((prev) => prev ? {
      ...prev,
      stage: view.stage,
      activeBoons: view.activeBoons,
      pendingBoons: view.pendingBoons,
    } : null);
  }

  function exitGauntlet() {
    gauntletRef.current?.abandon();
    gauntletRef.current = null;
    setActiveGauntlet(null);
  }

  const sealRoutes: SceneSealRoute[] = [
    { id: 'ladder', label: '论道榜挑战', subtitle: '江湖三榜与仙榜群雄切磋' },
    { id: 'gauntlet', label: '连斩闯关', subtitle: '五轮定鼎与无尽攀榜' },
  ];

  // Active Roguelike Gauntlet (5-round or Endless)
  if (activeGauntlet && gauntletRef.current) {
    const view = gauntletRef.current.getView();
    const isEndless = activeGauntlet.mode === 'endless';
    const stage = activeGauntlet.stage;
    const total = view.total;
    const master = view.opponent ?? gauntletLineup[0];
    const hasPendingBoons = activeGauntlet.pendingBoons.length > 0;
    const settledRounds = Math.max(stage, view.stage);
    const payout = gauntletPayout(realmIndex, gauntletWins, karma.calamityLevel, Math.max(1, settledRounds));
    const clearBadges = [
      `灵石 +${formatNumber(payout.stones)}`,
      `请星令 +${payout.tokens}`,
      `洗练石 +${payout.reforgeStones}`,
      ...(settledRounds >= 5 ? ['天机择宝 ×1', '曙光星核', '群英旧旗'] : []),
      ...(activeGauntlet.wasFirstClear && settledRounds >= 5 ? ['悟道点 +3'] : []),
    ];

    return (
      <section className="wd-arena-scene" data-ui="v16" data-scene="arena" aria-label="连斩闯关">
        <SceneSeal
          title={isEndless ? `无尽连斩 · 第 ${stage + 1} 轮` : `五轮定鼎 · ${stage + 1}/${total}`}
          back={{ label: '退榜', onBack: exitGauntlet }}
          trailing={
            <span className="wd-scene-tag wd-num" data-tone="gold">
              {isEndless ? `已斩 ${view.stage} 轮` : `连战 ${stage + 1}/${total}`}
            </span>
          }
        />
        <div className="wd-arena-duel-host">
          {hasPendingBoons ? (
            <SilkScroll
              title={`第 ${view.stage} 轮告捷`}
              eyebrow="择一临场悟道签"
              purpose="choice"
              closePolicy={isEndless ? 'dismissible' : 'locked'}
              onClose={isEndless ? exitGauntlet : undefined}
              actions={
                isEndless ? (
                  <Action tone="secondary" size="compact" verb={`收剑领第 ${view.stage} 轮赏`} onIntent={exitGauntlet} />
                ) : undefined
              }
            >
              <div style={{ display: 'grid', gap: 'var(--wd-space-12)' }}>
                <p className="wd-t2 wd-num" style={{ color: 'var(--wd-quiet)', margin: 0 }}>
                  气血已回 22%（当前 {Math.ceil(view.playerHp)}/{Math.ceil(view.playerMaxHp)}）· 神通怒气 {Math.floor(view.rage)}%
                </p>
                <div style={{ display: 'grid', gap: 'var(--wd-space-8)' }}>
                  {activeGauntlet.pendingBoons.map((boon) => (
                    <Action
                      key={boon.id}
                      tone="secondary"
                      fullWidth
                      verb={`${boon.name} · ${boon.tag}`}
                      consequence={boon.desc}
                      onIntent={() => pickGauntletBoon(boon.id)}
                    />
                  ))}
                </div>
              </div>
            </SilkScroll>
          ) : (
            <DuelStage
              battleKey={`gauntlet:${activeGauntlet.runKey}:${stage}`}
              createEngine={(options) => gauntletRef.current?.nextDuel(options) ?? null}
              opponentName={master.name}
              opponentTitle={'title' in master ? (master as ArenaMasterEntry).title : '擂台强敌'}
              opponentTag={`第 ${stage + 1} 轮`}
              victoryStamp={view.result === 'victory' ? '定鼎' : '过关'}
              victoryHeadline={view.result === 'victory' ? '五战定鼎 · 群英伏首' : `第 ${stage + 1} 轮告捷`}
              victorySubline={view.result === 'victory' ? '连破五位当世天骄，独占擂首！' : '气血与神通怒气已承接。'}
              victoryBadges={clearBadges}
              defeatTip={isEndless && view.stage > 0 ? `无尽攀榜止步第 ${view.stage + 1} 轮，前 ${view.stage} 轮悬赏已收好。` : '连战不易，不妨先择护体、回春之签。'}
              primaryVictoryAction={
                view.result === 'victory'
                  ? { label: '开启天机择宝', onClick: () => { exitGauntlet(); openSheet('shell:curated'); } }
                  : undefined
              }
              allowRematchOnVictory={view.result === 'victory'}
              exitLabel="返回群英台"
              onRematch={() => startGauntlet(activeGauntlet.mode)}
              onExit={exitGauntlet}
              onResult={(outcome) => {
                const nextView = gauntletRef.current?.getView();
                if (!nextView) return;
                if (outcome === 'victory' && nextView.pendingBoons.length > 0) {
                  setActiveGauntlet((prev) => prev ? {
                    ...prev,
                    activeBoons: nextView.activeBoons,
                    pendingBoons: nextView.pendingBoons,
                  } : null);
                } else {
                  setActiveGauntlet((prev) => prev ? { ...prev, finished: outcome } : null);
                }
              }}
            />
          )}
        </div>
      </section>
    );
  }

  // Active 1v1 / Pact Ladder fight
  if (activeDuel) {
    const master = ARENA_MASTER_MAP[activeDuel.masterId];
    const masterRealm = getRealmByIndex(master.realmIndex);
    const { firstWin, crownRequired: duelCrownReq, fullReward, newCrown } = activeDuel.terms;
    const victoryBadges = receipt ? [
      ...creditedLines(receipt),
      ...(newCrown ? ['问鼎称雄印'] : []),
    ] : [];

    const afterRank = standings.playerRank;
    const rankJumped = (firstWin || newCrown) && afterRank < activeDuel.rankBefore;
    const hasCuratedReady = receipt?.entry.openNewChoice;
    const nextAfterWin = ARENA_MASTERS.find((m) => arenaMasterUnlocked(useGameStore.getState(), m.id) && !defeatedSet.has(m.id) && m.id !== master.id);

    const awaitingCrown = duelCrownReq && !activeDuel.pacts.length && !daoEvidence.crownedMasters?.includes(master.id);
    const primaryVictoryAction = awaitingCrown
      ? { label: '选血契再战', onClick: () => { exitDuel(); openSheet('arena:pacts'); } }
      : hasCuratedReady
        ? { label: '开启天机择宝', onClick: () => { exitDuel(); openSheet('shell:curated'); } }
        : nextAfterWin
          ? { label: `续战 ${nextAfterWin.name}`, onClick: () => startDuel(nextAfterWin.id) }
          : undefined;

    return (
      <section className="wd-arena-scene" data-ui="v16" data-scene="arena" aria-label="天骄论道台对决">
        <SceneSeal
          title="天骄论道台"
          location={master.name}
          back={{ label: '论道榜', onBack: exitDuel }}
        />
        {lessonVerdict && (
          <span role="status" className="wd-sr-only" data-arena-verdict={lessonVerdict}>
            {lessonVerdict === 'confirmed' ? '首战已胜，战果已收好。' : '回榜单调整，再来一场。'}
          </span>
        )}
        <div className="wd-arena-duel-host">
          <DuelStage
            battleKey={`${activeDuel.masterId}:${activeDuel.pacts.join(',')}:${activeDuel.runKey}`}
            createEngine={(options) => {
              encounter.current = startArenaEncounter(activeDuel.masterId, { ...options, receipts: true }, activeDuel.pacts);
              const ticket = guide?.course === 'arena' ? mountLesson('arena', activeDuel.masterId) : undefined;
              watch.current = ticket && encounter.current ? lessons.watchArena(ticket, activeDuel.masterId, encounter.current) : undefined;
              return encounter.current?.duel ?? null;
            }}
            opponentName={master.name}
            opponentTitle={master.title}
            opponentTag={activeDuel.pacts.length > 0 ? `${masterRealm.name} · ${activeDuel.pacts.length}血契` : masterRealm.name}
            victoryStamp={newCrown ? '称雄' : activeDuel.pacts.length > 0 ? '破契' : '胜'}
            victoryHeadline={
              activeDuel.pacts.length > 0
                ? `血契 ×${activeDuel.pacts.length} 斩落 ${master.name}！`
                : firstWin
                  ? rankJumped ? `斩落${master.name} · 跻身第 ${afterRank} 席` : `首胜 ${master.name} · 声震论道台`
                  : `再胜 ${master.name}`
            }
            victorySubline={
              !receipt ? '本场明细未能核对，请查看行囊。' : awaitingCrown
                ? '携至少一条论道血契再胜，即可夺印领厚赏。'
                : activeDuel.terms.newPactRecord ? '血契金印已点亮。'
                  : activeDuel.pacts.length ? '破契加赏已收好。'
                    : fullReward ? '本世胜赏已收好。' : '可携论道血契再战，另取破契加赏。'
            }
            victoryBadges={victoryBadges}
            newCuratedBoxes={receipt?.newBoxes}
            onResult={readResult}
            defeatTip={defeatAdvice(master, realmIndex)}
            primaryVictoryAction={primaryVictoryAction}
            allowRematchOnVictory={duelCrownReq || !firstWin || activeDuel.pacts.length > 0}
            exitLabel="返回论道榜"
            onRematch={() => startDuel(activeDuel.masterId, activeDuel.pacts)}
            onExit={exitDuel}
          />
        </div>
      </section>
    );
  }

  const rosterSection = (
    <div style={{ display: 'grid', gap: 'var(--wd-space-8)' }}>
      <JadeControl
        kind="single"
        label="江湖榜单"
        hint={`已胜 ${tierMasters.filter(({ id }) => defeatedSet.has(id)).length}/${tierMasters.length}`}
        value={tierTab}
        options={ARENA_TIERS.map((tier) => ({
          value: tier.id,
          label: tier.name,
          subLabel: arenaTierUnlocked(tierState, tier.id) ? undefined : '未揭榜',
        }))}
        onDraft={selectTier}
      />
      {!arenaTierUnlocked(tierState, tierTab) && (
        <OneLine kind="info" value={ARENA_TIERS.find((t) => t.id === tierTab)?.unlockHint ?? ''} />
      )}
      <div className="wd-arena-roster-list">
        {tierMasters.map((master) => {
          const isDefeated = defeatedSet.has(master.id);
          const isSelected = master.id === selectedMaster.id;
          const unlocked = arenaMasterUnlocked(tierState, master.id);
          const hasCrown = daoEvidence.crownedMasters?.includes(master.id);
          const needsCrown = requiresCrownPact(master.id);
          const bestPact = arenaPactClears?.[master.id] ?? 0;
          const prize = !needsCrown && !isDefeated ? prizeLabel(master.reward.prize) : null;
          const realm = getRealmByIndex(master.realmIndex);
          const rank = rankById[master.id];
          return (
            <button
              key={master.id}
              data-arena-id={master.id}
              type="button"
              className={`wd-arena-roster-row${isDefeated ? ' is-defeated' : ''}`}
              onClick={() => { setSelectedId(master.id); setSelectedPacts([]); }}
              aria-current={isSelected ? 'true' : undefined}
            >
              <div style={{ display: 'grid', gap: 2, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span className="wd-scene-tag wd-num">{master.tier === 'xian' ? `仙${rank}` : `第${rank}`}</span>
                  <strong className="wd-t2">{master.name}</strong>
                  <span className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>{realm.name}</span>
                  {bestPact > 0 && <span className="wd-scene-tag wd-num" data-tone="gold">契{bestPact}</span>}
                </div>
                {prize && <span className="wd-t1" style={{ color: 'var(--wd-ochre)' }}>赠 {prize}</span>}
              </div>
              <span className="wd-scene-tag" data-tone={!unlocked ? undefined : isDefeated ? 'jade' : 'gold'}>
                {!unlocked ? <Lock size={11} aria-hidden="true" /> : isDefeated ? (hasCrown ? '称雄' : needsCrown ? '试胜' : '已胜') : '可战'}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );

  const playerPower = battlePower(computeDerivedStats(useGameStore.getState()));

  return (
    <section className="wd-arena-scene" data-ui="v16" data-scene="arena" aria-label="天骄论道台">
      <SceneSeal
        title="论道擂台"
        location={mode === 'ladder' ? '排行' : '连斩'}
        routes={sealRoutes}
        currentRouteId={mode}
        onSelectRoute={(id) => setMode(id as 'ladder' | 'gauntlet')}
        back={{ label: '山河', onBack: returnToHub }}
        trailing={
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--wd-space-4)' }}>
            <span className="wd-scene-tag wd-num" data-tone={standings.playerRank <= MORTAL_MASTERS.length ? 'gold' : undefined}>
              第{standings.playerRank}席 · 威望 {standings.prestige}
            </span>
            {pendingPicks > 0 && (
              <Action
                tone="rite"
                size="compact"
                icon={<Sparkles size={14} aria-hidden="true" />}
                verb={`待领 ×${pendingPicks}`}
                onIntent={() => openSheet('shell:curated')}
              />
            )}
          </div>
        }
      />

      <div className="wd-scroll-layout">
        <div className="wd-world-backdrop" aria-hidden="true">
          <img className="wd-world-backdrop-art" src="/art/scene-sanctuary.webp" alt="" />
          <div className="wd-world-backdrop-veil" />
        </div>

        <aside className="wd-scroll-left wd-scene-rail-offset" data-local-scroll="" aria-label="江湖三榜与仙榜">
          <div className="wd-scene-card">
            <JadeControl
              kind="single"
              label="擂台模式"
              value={mode}
              options={[
                { value: 'ladder', label: '排行榜' },
                { value: 'gauntlet', label: '连斩赛' },
              ]}
              onDraft={setMode}
            />
            {mode === 'ladder' && rosterSection}
          </div>
        </aside>

        <div className="wd-scroll-center">
          <div className="wd-scene-scroll-stage" data-local-scroll="">
            {mode === 'gauntlet' ? (
              <article className="wd-scene-card">
                <div className="wd-arena-focus-head">
                  <div className="wd-arena-rank-seal" aria-hidden="true">
                    <strong className="wd-t4">{gauntletMode === 'five' ? '五轮' : '无尽'}</strong>
                  </div>
                  <div style={{ display: 'grid', gap: 4 }}>
                    <div className="wd-arena-badges">
                      <span className="wd-scene-tag" data-tone="gold">{getRealmByIndex(ARENA_GAUNTLET.unlockRealm).name}开启</span>
                      <span className="wd-scene-tag" data-tone="jade"><Heart size={11} aria-hidden="true" />每胜选签</span>
                      {gauntletWins > 0 && <span className="wd-scene-tag wd-num">本世定鼎 {gauntletWins} 轮</span>}
                    </div>
                    <h3 className="wd-t4" style={{ margin: 0 }}>
                      {gauntletMode === 'five' ? '群英五轮定鼎赛' : '无尽攀榜'}
                    </h3>
                  </div>
                </div>

                <JadeControl
                  kind="single"
                  label="连斩赛制"
                  value={gauntletMode}
                  options={[
                    { value: 'five', label: '五轮定鼎', subLabel: '首通重赏' },
                    { value: 'endless', label: '无尽攀榜', subLabel: '逐轮领赏' },
                  ]}
                  onDraft={setGauntletMode}
                />

                <div className="wd-arena-gauntlet-grid">
                  {gauntletLineup.map((opp, idx) => (
                    <div key={opp.id} className="wd-arena-step-card">
                      <span className="wd-scene-tag" data-tone="gold">第 {idx + 1} 轮</span>
                      <strong className="wd-t3">{opp.name}</strong>
                      <span className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>
                        {opp.title} · {getRealmByIndex(opp.realmIndex).name}
                      </span>
                      <div className="wd-arena-badges">
                        {opp.patterns.slice(0, 2).map((p) => (
                          <span key={p} className="wd-scene-tag" data-tone={patternTone(p)}>{DUEL_PATTERN_LABEL[p]}</span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--wd-space-8)' }} className="wd-num">
                  <span className="wd-scene-tag" data-tone="gold"><Trophy size={12} aria-hidden="true" />曙光星核 · 群英旧旗</span>
                  <span className="wd-scene-tag"><ItemMark id="immortalSeekTokens" size={16} />请星令 +{nextPayout.tokens}</span>
                  <span className="wd-scene-tag"><ItemMark id="spiritStones" size={16} />灵石 +{formatNumber(nextPayout.stones)}</span>
                  <span className="wd-scene-tag"><ItemMark id="reforgeStones" size={16} />洗练石 +{nextPayout.reforgeStones}</span>
                  {totalGauntletWins === 0 && <span className="wd-scene-tag" data-tone="gold">首通悟道点 +3</span>}
                </div>

                <Action
                  tone={gauntletUnlocked ? 'rite' : 'battle'}
                  fullWidth
                  icon={<Swords size={17} aria-hidden="true" />}
                  verb={gauntletUnlocked ? (gauntletMode === 'five' ? '启五轮定鼎' : '启无尽攀榜') : `需${getRealmByIndex(ARENA_GAUNTLET.unlockRealm).name}`}
                  state={gauntletUnlocked ? 'idle' : 'disabled'}
                  dataAttrs={{ 'data-guide': 'arena-gauntlet' }}
                  onIntent={() => startGauntlet(gauntletMode)}
                />
              </article>
            ) : (
              <>
                <article className="wd-scene-card" key={selectedMaster.id}>
                  <div className="wd-arena-focus-head">
                    <div className="wd-arena-rank-seal" aria-hidden="true">
                      <span className="wd-t1">{selectedMaster.tier === 'xian' ? '仙' : '第'}</span>
                      <strong className="wd-t4 wd-num">{selectedRank}</strong>
                    </div>
                    <div style={{ display: 'grid', gap: 4, minWidth: 0 }}>
                      <div className="wd-arena-badges">
                        <span className="wd-scene-tag" data-tone="gold">{selectedTierInfo.name} · {selectedRealm.name}</span>
                        <span className="wd-scene-tag">{ARCHETYPE_LABEL[selectedMaster.style]}</span>
                        {selectedDefeated && <span className="wd-scene-tag" data-tone="jade">{crownRequired && !crowned ? '切磋已胜' : '本世已胜'}</span>}
                        {selectedMaster.forceAwakening && <span className="wd-scene-tag" data-tone="gold">二阶真身</span>}
                        {crowned && <span className="wd-scene-tag" data-tone="gold">问鼎称雄印</span>}
                        {pactBest > 0 && <span className="wd-scene-tag wd-num" data-tone="gold">血契金印 {pactBest}/4</span>}
                      </div>
                      <h3 className="wd-t4" style={{ margin: 0 }}>
                        {selectedMaster.name}{' '}
                        <small className="wd-t2" style={{ color: 'var(--wd-quiet)' }}>{selectedMaster.title}</small>
                      </h3>
                    </div>
                  </div>

                  {selectedPressure.tier > 0 && <DaoPressureBadge pressure={selectedPressure} showHint />}

                  <Danger patterns={selectedMaster.patterns} />

                  <JadeControl kind="disclosure" label={`与${selectedMaster.name}闲谈`}>
                    <p className="wd-t2" style={{ margin: 0 }}>「{selectedPressure.taunt ?? selectedMaster.openingLine}」</p>
                  </JadeControl>

                  {forecast && (forecast.terms.fullReward || activePacts.length > 0 ? (
                    <JadeControl
                      kind="disclosure"
                      label={forecast.terms.newCrown ? '问鼎封赏' : forecast.terms.fullReward ? '首胜可得' : '破契可得'}
                      summary={
                        Object.entries(forecast.fixed.resources)
                          .filter(([, n]) => n > 0)
                          .slice(0, 2)
                          .map(([id, n]) => (getItemIdentity('resource', id)?.name ?? '洗练石') + ' +' + n)
                          .join(' · ') || '看详情'
                      }
                    >
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--wd-space-8)' }} className="wd-num">
                        {Object.entries(forecast.fixed.resources).filter(([, n]) => n > 0).map(([id, n]) => (
                          <span key={id} className="wd-scene-tag">
                            <ItemMark id={id} size={16} />{getItemIdentity('resource', id)?.name ?? '洗练石'} +{n}
                          </span>
                        ))}
                        {rewardLines(forecast.fixed, false).map((line) => (
                          <span key={line} className="wd-scene-tag">{line}</span>
                        ))}
                        {forecast.opportunity !== 'none' && (
                          <span className="wd-scene-tag">
                            {forecast.opportunity === 'material' ? '器魄' : forecast.opportunity === 'check-linked-relic' ? '可能得同流派法宝' : '另有机缘'}
                          </span>
                        )}
                      </div>
                    </JadeControl>
                  ) : (
                    <p className="wd-t2" style={{ color: 'var(--wd-quiet)', margin: 0 }}>
                      本世首胜赏已领。{pendingPicks > 0 && '旧匣仍在。'}
                    </p>
                  ))}

                  <JadeControl kind="disclosure" label="看全部招式" summary={`${selectedMaster.patterns.length} 式`}>
                    <div className="wd-arena-badges">
                      {selectedMaster.patterns.map((pattern) => (
                        <span key={pattern} className="wd-scene-tag" data-tone={patternTone(pattern)}>
                          <ShieldAlert size={12} aria-hidden="true" />{DUEL_PATTERN_LABEL[pattern]}
                        </span>
                      ))}
                    </div>
                  </JadeControl>

                  {crownRequired && !crowned && (
                    <OneLine kind="info" value="携至少一条论道血契取胜，可落问鼎称雄印并领厚赏。" />
                  )}

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--wd-space-8)', alignItems: 'center' }}>
                    {canUsePacts && selectedUnlocked && (
                      <Action
                        tone="secondary"
                        size="compact"
                        icon={<Flame size={15} aria-hidden="true" />}
                        verb={`论道血契 · ${activePacts.length}`}
                        onIntent={() => openSheet('arena:pacts')}
                      />
                    )}
                    <Action
                      tone="battle"
                      fullWidth={!canUsePacts || !selectedUnlocked}
                      icon={selectedUnlocked ? <Swords size={17} aria-hidden="true" /> : <Lock size={15} aria-hidden="true" />}
                      verb={
                        !selectedUnlocked
                          ? `未揭榜 · ${selectedTierInfo.name}`
                          : activePacts.length > 0
                            ? `签 ${activePacts.length} 契登台`
                            : selectedDefeated ? '再度切磋' : '登台论道'
                      }
                      state={selectedUnlocked ? 'idle' : 'disabled'}
                      dataAttrs={{ 'data-guide': 'arena-ladder' }}
                      onIntent={() => startDuel(selectedMaster.id, activePacts)}
                    />
                  </div>
                  <p className="wd-t1" style={{ color: 'var(--wd-quiet)', margin: 0 }}>
                    {!selectedUnlocked
                      ? selectedTierInfo.unlockHint
                      : isOverRealm
                        ? '此敌高出当前境界，可先归山淬体升星再战。'
                        : '拖动走位、看准敌招弹反，也可开启托管。'}
                  </p>
                </article>

                <div className="wd-arena-mobile-roster wd-scene-card">
                  {rosterSection}
                </div>
              </>
            )}
          </div>
        </div>

        <aside className="wd-scroll-right wd-scene-rail-offset" data-local-scroll="" aria-label="论道台记要">
          <JadeLedger
            mode="inline"
            subject="天骄论道"
            snapshot={`本尊战力 ${formatNumber(playerPower)} · 第 ${standings.playerRank} 席`}
            sections={[
              {
                id: 'arena-summary',
                title: '当前对手',
                content: (
                  <div style={{ display: 'grid', gap: 'var(--wd-space-8)' }}>
                    <p className="wd-t2" style={{ margin: 0 }}>
                      <strong>{selectedMaster.name}</strong> · {selectedRealm.name} · {ARCHETYPE_LABEL[selectedMaster.style]}
                    </p>
                    <p className="wd-t1" style={{ color: 'var(--wd-quiet)', margin: 0 }}>
                      {defeatAdvice(selectedMaster, realmIndex)}
                    </p>
                  </div>
                ),
              },
            ]}
          />
        </aside>
      </div>

      {sheet === 'arena:pacts' && canUsePacts && selectedUnlocked && (
        <SilkScroll
          sheetId="arena:pacts"
          title="自选论道血契"
          eyebrow={selectedMaster.name}
          purpose="choice"
          onClose={closeSheet}
          actions={
            <Action
              tone="battle"
              size="compact"
              verb={activePacts.length ? `带 ${activePacts.length} 契返回` : '返回论道榜'}
              onIntent={closeSheet}
            />
          }
        >
          <div style={{ display: 'grid', gap: 'var(--wd-space-12)' }}>
            <JadeControl
              kind="multi"
              label="勾选血契"
              hint="可多选，破契享额外封赏"
              value={activePacts}
              options={ARENA_PACTS.map((pact) => ({
                value: pact.id,
                label: pact.name,
                subLabel: pact.desc,
              }))}
              onDraft={(next) => setSelectedPacts(next as ArenaPactId[])}
            />
            {activePacts.length > 0 && (
              <p className="wd-t2 wd-num" style={{ margin: 0 }}>
                破契加赏 · 请星令 {pactPreview.tokens * tokenMultiplier} 枚 · 洗练石 {pactPreview.reforgeStones} 枚 · 灵石 {formatNumber(pactPreview.stones)}
              </p>
            )}
          </div>
        </SilkScroll>
      )}
    </section>
  );
}
