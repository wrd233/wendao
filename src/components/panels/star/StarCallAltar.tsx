import { useMemo, useRef, useState } from 'react';
import { ChevronDown, Compass, Gift } from 'lucide-react';
import {
  GUARDIAN_FACTIONS,
  GUARDIAN_ROLES,
  REGULAR_FACTIONS,
  SHARD_EXCHANGE_COST,
  STAR_CALL_POOLS,
  STAR_GUARDIANS,
  STAR_GUARDIAN_MAP,
  STAR_TIDES,
  type GuardianId,
  type GuardianPoolId,
  type GuardianRegularFaction,
} from '../../../data/starGuardians';
import {
  factionEmblemAsset,
  guardianPortraitAsset,
  starIconAsset,
} from '../../../data/towerEcology';
import { readStarGuardians, starPoolUnlocked } from '../../../engine/starGuardians/engine';
import type { StarCallOutcome } from '../../../engine/starGuardians/types';
import { useWorldStore } from '../../../store/worldStore';
import { formatNumber } from '../../../utils/format';
import { useSceneUi } from '../../layout/SceneUi';
import { ResourceBook } from '../../shell/ResourceBook';
import { Action, ObjectSlot, SilkScroll } from '../../system';
import { REALMS } from '../../../data/realms';
import { ArrivalFigure, arrivals, MoonPool } from './GuardianArrival';
import { FirstBond } from './FirstBond';
import { StarCallRevealModal } from './StarCallRevealModal';
import '../../../styles/scenes/armory.css';
import '../../../styles/scenes/moonPool.css';

interface StarCallAltarProps {
  onOpenRoster: (guardianId?: GuardianId) => void;
}

const POOL_ORDER: readonly GuardianPoolId[] = ['standard', 'faction', 'venerable'];
const POOL_SHORT: Record<GuardianPoolId, string> = {
  standard: '常驻星台',
  faction: '阵营星池',
  venerable: '尊者占星',
};

export function StarCallAltar({ onOpenRoster }: StarCallAltarProps) {
  const state = useWorldStore();
  const sg = readStarGuardians(state);
  const { sheet, openSheet, closeSheet, navigateTo } = useSceneUi();
  const [pool, setPool] = useState<GuardianPoolId>('standard');
  const [previewId, setPreviewId] = useState<GuardianId | null>(null);
  const [reveal, setReveal] = useState<{
    outcomes: StarCallOutcome[]; pool: GuardianPoolId; count: 1 | 10; paid: number;
    exchange?: boolean; bonus?: string; key: number; epoch: number;
  } | null>(null);
  const receipt = useRef(0);
  const busy = useRef(false);
  const [failure, fail] = useState('');
  const [directory, showDirectory] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);

  const bondFilled = sg.firstBond?.filter((id) => sg.owned[id]).length ?? 0;
  const tide = STAR_TIDES[sg.tideIndex % STAR_TIDES.length];
  const poolCfg = STAR_CALL_POOLS[pool];
  const unlocked = starPoolUnlocked(state, pool);
  const currencyCount =
    pool === 'standard'
      ? state.immortalSeekTokens
      : pool === 'faction'
        ? sg.materials.factionTickets
        : sg.materials.starJade;

  const pityCur =
    pool === 'standard'
      ? sg.pity.standardPity
      : pool === 'faction'
        ? sg.pity.factionPity
        : sg.pity.venerablePity;
  const pityLeft = Math.max(1, poolCfg.pity - pityCur);

  const firstTenGiftReady =
    state.grandTowerScale === 600 &&
    !state.starterGuardianPicked &&
    (state.realmIndex >= 1 || state.bestTowerWave >= 10);
  const legacyGiftReady =
    state.grandTowerScale !== 600 && !sg.starterGiftClaimed && starPoolUnlocked(state, 'standard');

  const featuredIds = useMemo<GuardianId[]>(() => {
    if (pool === 'venerable') {
      const venerables = STAR_GUARDIANS.filter((g) => g.rarity === 'venerable').map((g) => g.id);
      return [sg.venerableTarget, ...venerables.filter((id) => id !== sg.venerableTarget)];
    }
    if (pool === 'faction') {
      const list = STAR_GUARDIANS.filter((g) => g.faction === sg.factionPool).map((g) => g.id);
      if (sg.factionTarget && list.includes(sg.factionTarget)) {
        return [sg.factionTarget, ...list.filter((id) => id !== sg.factionTarget)];
      }
      return list;
    }
    const wished = REGULAR_FACTIONS.flatMap((f) => sg.wishlist[f]).slice(0, 5);
    if (wished.length >= 3) return wished;
    return ['long_gong', 'wu_yong', 'bo_qing', 'feng_jiuge', 'bai_ningbing'];
  }, [pool, sg.venerableTarget, sg.factionPool, sg.factionTarget, sg.wishlist]);

  const spotlightId: GuardianId =
    previewId && featuredIds.includes(previewId) ? previewId : featuredIds[0] ?? 'long_gong';
  const spotlightCfg = STAR_GUARDIAN_MAP[spotlightId];
  const spotlightFaction = GUARDIAN_FACTIONS[spotlightCfg.faction];
  const spotlightOwned = sg.owned[spotlightId];
  const spotlightStatus = spotlightOwned ? '已持' : '未得';
  const currencyArt = pool === 'standard' ? '/art/unified/resource/immortalSeekTokens.webp'
    : pool === 'faction' ? starIconAsset('star_talisman') : starIconAsset('venerable_edict');
  const lock = `星道 ${poolCfg.unlockStarTier} 重或${REALMS[poolCfg.unlockRealm]?.name}开启`;

  // One receipt per live store commit. A stale callback cannot spend the next batch.
  function transact(count: 1 | 10, exchange?: GuardianId) {
    const live = useWorldStore.getState();
    if (busy.current || (reveal && reveal.key !== receipt.current)) return;
    if (state.saveEpoch !== live.saveEpoch || live.reincarnationCount !== state.reincarnationCount ||
        live.starGuardians !== state.starGuardians || live.immortalSeekTokens !== state.immortalSeekTokens) {
      fail('星台有变，先看一眼再定。');
      return;
    }
    busy.current = true;
    try {
      const before = readStarGuardians(live);
      const one = exchange ? live.exchangeGuardianShard(exchange) : null;
      const outcomes = exchange ? one ? [one] : [] : live.performStarCall(pool, count);
      const after = useWorldStore.getState();
      if (!outcomes.length || after.saveEpoch !== live.saveEpoch) {
        fail('这次未能办成，请核对余额和存档。');
        return;
      }
      const end = readStarGuardians(after);
      const paid = exchange ? before.materials.starShards - end.materials.starShards :
        pool === 'standard' ? live.immortalSeekTokens - after.immortalSeekTokens :
        pool === 'faction' ? before.materials.factionTickets - end.materials.factionTickets :
          before.materials.starJade - end.materials.starJade;
      const gu = end.materials.guMortal - before.materials.guMortal;
      const mat = end.materials.apertureMat - before.materials.apertureMat;
      const bonus = count === 10 && pool !== 'venerable' ?
        [gu && '凡阶精粹 ×' + gu, mat && '仙窍灵材 ×' + mat].filter(Boolean).join(' · ') : '';
      if (exchange) closeSheet();
      fail('');
      setReveal({ outcomes, pool, count, paid, bonus, exchange: !!exchange, key: ++receipt.current, epoch: live.saveEpoch });
    } finally {
      // Keep the latch through the event turn, including synchronous/re-entrant clicks.
      queueMicrotask(() => { busy.current = false; });
    }
  }

  const bondBtnLabel =
    bondFilled === 2 ? '心愿单' : bondFilled ? '初缘已锁' : sg.firstBond ? '初缘可换' : '双人初缘';

  const select = (pid: GuardianPoolId) => {
    setPool(pid);
    setPreviewId(null);
    showDirectory(false);
    fail('');
  };
  const pools = (
    <div className="wd-star-options" role="group" aria-label="切换星池">
      {POOL_ORDER.map(pid => <Action key={pid} tone="secondary" size="compact"
        verb={POOL_SHORT[pid]} pressed={pool === pid} onIntent={() => select(pid)}
        consequence={starPoolUnlocked(state, pid) ? STAR_CALL_POOLS[pid].currencyName : '未开'} />)}
    </div>
  );
  const tools = (
    <div className="wd-star-options">
      <Action tone="secondary" size="compact" verb="资粮与来源"
        onIntent={() => { showDirectory(false); openSheet('talents:materials'); }} />
      <Action tone="secondary" size="compact" verb={`碎玉 ${sg.materials.starShards}`}
        dataAttrs={{'data-star-call': 'shard-shop'}}
        onIntent={() => { showDirectory(false); openSheet('talents:shards'); }} />
      <Action tone="secondary" size="compact" verb="护道培养 · 布阵" onIntent={() => onOpenRoster(spotlightId)} />
    </div>
  );
  const preview = <div className="wd-star-options" aria-label="当池展示">
    {featuredIds.map(gid => <Action key={gid} tone="secondary" size="compact"
      verb={STAR_GUARDIAN_MAP[gid].name} pressed={gid === spotlightId} onIntent={() => {
        setPreviewId(gid);
        showDirectory(false);
      }} />)}
  </div>;
  const factions = pool === 'faction' && <div className="wd-star-options wd-star-factions" role="group" aria-label="选择阵营星池">
    {REGULAR_FACTIONS.map(f => <Action key={f} tone="secondary" size="compact"
      verb={GUARDIAN_FACTIONS[f].short} pressed={sg.factionPool === f} onIntent={() => {
        const first = STAR_GUARDIANS.find(g => g.faction === f)?.id ?? null;
        state.setFactionPoolConfig(f, first);
        setPreviewId(null);
      }} />)}
  </div>;
  const gift = (firstTenGiftReady || legacyGiftReady) && pool === 'standard';
  return (
    <div className="wd-scroll-layout wd-altar" data-ui="v16" data-scene="armory" data-pool={pool}>
      <MoonPool />
      <aside className="wd-scroll-left" data-local-scroll="" aria-label="请星目录">
        <h3>观星台</h3>{pools}{factions}
        <h3>星宫</h3>{tools}
      </aside>
      <div className="wd-scroll-center">
        <div className="wd-altar-scene">
          <ArrivalFigure id={spotlightId} key={spotlightId} />
          <div className="wd-pool-edge">
            <button type="button" className="wd-night-key" onClick={() => showDirectory(true)}>
              {POOL_SHORT[pool]} <ChevronDown size={16} />
            </button>
            <button type="button" className="wd-night-key" onClick={() => setRulesOpen(true)}>规则</button>
          </div>
          <div className="wd-altar-name">
            <h2>{spotlightCfg.name}</h2>
            <span>{spotlightFaction.short} · {GUARDIAN_ROLES[spotlightCfg.role].short}</span>
          </div>
          <div className="wd-star-foot">
            <span className="wd-star-sample">展示 · {spotlightStatus} · 非必中</span>
            {failure && !reveal && <span role="alert">{failure}</span>}
            {gift && <button type="button" className="wd-star-gift" data-guide="read-first-ten"
              data-star-call={firstTenGiftReady ? 'first-ten-gift' : 'starter-gift'}
              onClick={() => firstTenGiftReady ? state.claimFirstStarCallGift() : state.claimStarterStarGift()}>
              <Gift size={17} />
              {firstTenGiftReady ? <span>台上留了 10 枚请星令。<small>先收下，想请时再请。</small></span> : '收下首礼'}
            </button>}
            <span className="wd-star-funds">
              <img src={currencyArt} alt="" width="24" height="24" />
              {poolCfg.currencyName} {formatNumber(currencyCount)}　·　{unlocked ? `距保底 ${pityLeft} 抽` : lock}
            </span>
          </div>
        </div>
        <div className="wd-call-band">
          <Action tone="secondary" size="compact"
            verb={pool === 'standard' ? bondBtnLabel : pool === 'faction' ? GUARDIAN_FACTIONS[sg.factionPool].short : '换定轨'}
            dataAttrs={{'data-star-call': pool === 'standard' ? 'wishlist' : 'target'}}
            onIntent={() => pool === 'faction' ? showDirectory(true) :
              openSheet(pool === 'standard' ? 'talents:wishlist' : 'talents:venerable-target')} />
          {([1, 10] as const).map(n => (
            <Action key={n} tone={n === 1 ? 'rite' : 'secondary'} fullWidth
              verb={n === 1 ? '单抽请星' : '十连请星'}
              price={`${n} ${poolCfg.currencyName}`}
              state={unlocked && currencyCount >= n ? 'idle' : 'disabled'}
              dataAttrs={{'data-star-call': 'draw-' + n}} onIntent={() => transact(n)} />
          ))}
        </div>
      </div>
      <aside className="wd-scroll-right" data-local-scroll="" aria-label="本池展示">
        <h3>{spotlightCfg.name} · {spotlightCfg.ultimateName}</h3>
        <p>{arrivals[spotlightId].use}</p>
        {preview}
        <p>天时 · {tide.name}</p>
        <p>{tide.bonusText}</p>
        <Action tone="secondary" verb="概率与规则" onIntent={() => setRulesOpen(true)} />
      </aside>

      {directory && <SilkScroll title="观星台" eyebrow="选池 · 展示人物并非必中" onClose={() => showDirectory(false)}>
        {pools}{factions}
        <h3>当池展示 · {spotlightCfg.name}</h3>
        <p>{arrivals[spotlightId].use}</p>
        {preview}{tools}
      </SilkScroll>}

      {/* Rules & Tide SilkScroll */}
      {rulesOpen && (
        <SilkScroll
          title="星台规则与天时"
          eyebrow={poolCfg.name}
          purpose="brief"
          onClose={() => setRulesOpen(false)}
          actions={<Action tone="secondary" size="compact" verb="收起" onIntent={() => setRulesOpen(false)} />}
        >
          <div style={{ display: 'grid', gap: 'var(--wd-space-12)' }} className="wd-t2 wd-num">
            <p>
              普通大能基础概率 {(poolCfg.baseEliteRate * 100).toFixed(1)}% ·
              {pool === 'venerable' ? '定轨目标' : '尊者'}基础概率 {(poolCfg.baseVenerableRate * 100).toFixed(1)}%
            </p>
            <p>{pool === 'standard' ? '普通大能优先补足双人初缘。两席齐备后，回到四派心愿单。' : poolCfg.desc}</p>
            <p>
              当前持有：{formatNumber(currencyCount)} {poolCfg.currencyName} · 累计请星 {formatNumber(sg.pity.totalCalls)} 次
            </p>
            <p>
              {pool === 'venerable' ? '目标保底' : '高阶保底'}：已积 {pityCur}/{poolCfg.pity} 抽，再请至多 {pityLeft} 次保底。
            </p>
            <p>
              天时星潮：<strong>{tide.name}</strong> — {tide.bonusText}
            </p>
            <Action
              tone="secondary"
              size="compact"
              icon={<Compass size={14} aria-hidden="true" />}
              verb="观星切潮"
              onIntent={() => state.observeStarTide()}
            />
          </div>
        </SilkScroll>
      )}

      {/* 星道资粮库 SilkScroll */}
      {sheet === 'talents:materials' && (
        <SilkScroll
          sheetId="talents:materials"
          title="星道资粮库"
          eyebrow="推塔、破境与闭关所得"
          purpose="brief"
          onClose={closeSheet}
          actions={<Action tone="secondary" size="compact" verb="收起" onIntent={closeSheet} />}
        >
          <div data-ui="v15">
            <ResourceBook section="stars" />
          </div>
          <p className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>
            当前天时：<strong>{tide.name}</strong> — {tide.bonusText}
          </p>
        </SilkScroll>
      )}

      {/* 双人初缘与四派心愿单 Full-Height Roster SilkScroll (P06 purpose="roster") */}
      {sheet === 'talents:wishlist' && (
        <SilkScroll
          sheetId="talents:wishlist"
          title="双人初缘与心愿单"
          eyebrow="普通池 · 选齐两席显式确认，不会代抽"
          purpose="roster"
          wide
          onClose={closeSheet}
          actions={<Action tone="secondary" size="compact" verb="收起" onIntent={closeSheet} />}
        >
          <FirstBond />
          <div style={{ display: 'grid', gap: 'var(--wd-space-12)' }}>
            <h3 className="wd-t4">四派心愿单（每派选两位）</h3>
            {REGULAR_FACTIONS.map((faction: GuardianRegularFaction) => {
              const chosen = sg.wishlist[faction];
              const list = STAR_GUARDIANS.filter((g) => g.faction === faction);
              return (
                <div
                  key={faction}
                  style={{
                    display: 'grid',
                    gap: 'var(--wd-space-8)',
                    padding: 'var(--wd-space-12)',
                    borderRadius: 'var(--wd-radius-small)',
                    border: 'var(--wd-border) solid var(--wd-line-soft)',
                    background: 'var(--wd-silk)',
                  }}
                >
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--wd-space-8)' }}>
                    <img src={factionEmblemAsset(faction)} style={{ inlineSize: 18, blockSize: 18 }} alt="" aria-hidden="true" />
                    <strong className="wd-t3">
                      {GUARDIAN_FACTIONS[faction].name}（已选 {chosen.length}/2）
                    </strong>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--wd-space-8)' }}>
                    {list.map((g) => {
                      const on = chosen.includes(g.id);
                      return (
                        <Action
                          key={g.id}
                          tone="secondary"
                          size="compact"
                          verb={`${g.name} · ${g.path}`}
                          pressed={on}
                          onIntent={() => {
                            const next = on ? chosen.filter((id) => id !== g.id) : [...chosen.slice(-1), g.id];
                            state.setGuardianWishlist(faction, next);
                          }}
                        />
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </SilkScroll>
      )}

      {/* 尊者占星目标选择 SilkScroll */}
      {sheet === 'talents:venerable-target' && (
        <SilkScroll
          sheetId="talents:venerable-target"
          title="选择占星定轨目标"
          eyebrow="40 抽必出所选大能"
          purpose="roster"
          wide
          onClose={closeSheet}
          actions={<Action tone="secondary" size="compact" verb="收起" onIntent={closeSheet} />}
        >
          <div className="wd-bond-roster-grid">
            {STAR_GUARDIANS.map((g) => (
              <ObjectSlot
                key={g.id}
                id={g.id}
                name={`${g.name} · ${GUARDIAN_FACTIONS[g.faction].short}`}
                shortName={g.name}
                art={guardianPortraitAsset(g.id, g.rarity === 'venerable')}
                grade={g.rarity === 'venerable' ? 'mythic' : 'epic'}
                size={64}
                selected={sg.venerableTarget === g.id}
                state={sg.venerableTarget === g.id ? 'equipped' : 'owned'}
                stateLabel={sg.venerableTarget === g.id ? '已定轨' : undefined}
                onSelect={() => {
                  state.setVenerableTarget(g.id);
                  setPreviewId(g.id);
                  closeSheet();
                }}
              />
            ))}
          </div>
        </SilkScroll>
      )}

      {/* 天机碎玉直换商店 SilkScroll */}
      {sheet === 'talents:shards' && (
        <SilkScroll
          sheetId="talents:shards"
          title="天机碎玉直换本体"
          eyebrow={`持有碎玉：${sg.materials.starShards}`}
          purpose="roster"
          wide
          onClose={closeSheet}
          actions={<Action tone="secondary" size="compact" verb="收起" onIntent={closeSheet} />}
        >
          <p className="wd-t2" style={{ color: 'var(--wd-quiet)' }}>
            常规大能 60 碎玉直换本体，九转尊者 90 碎玉直换本体。
          </p>
          <div className="wd-roster-grid">
            {STAR_GUARDIANS.map((g) => {
              const cost = SHARD_EXCHANGE_COST[g.rarity];
              return (
                <div key={g.id} className="wd-roster-card">
                  <div className="wd-roster-card-head">
                    <img
                      src={guardianPortraitAsset(g.id, g.rarity === 'venerable')}
                      alt=""
                      style={{ inlineSize: 44, blockSize: 44, borderRadius: 'var(--wd-radius-small)', objectFit: 'cover' }}
                      draggable={false}
                    />
                    <div style={{ minWidth: 0 }}>
                      <strong className="wd-t2">{g.name}</strong>
                      <span className="wd-t1" style={{ display: 'block', color: 'var(--wd-quiet)' }}>
                        {GUARDIAN_FACTIONS[g.faction].short} · 魂印 {sg.owned[g.id]?.copies ?? 0}
                      </span>
                    </div>
                  </div>
                  <Action
                    tone={sg.materials.starShards >= cost ? 'battle' : 'secondary'}
                    size="compact"
                    fullWidth
                    verb={`${cost} 碎玉兑换`}
                    state={sg.materials.starShards < cost ? 'disabled' : 'idle'}
                    onIntent={() => transact(1, g.id)}
                  />
                </div>
              );
            })}
          </div>
        </SilkScroll>
      )}

      {/* 请星揭示落印 */}
      {reveal && reveal.epoch === state.saveEpoch && (
        <StarCallRevealModal
          key={reveal.key}
          paid={reveal.paid}
          bonus={reveal.bonus}
          exchange={reveal.exchange}
          failure={failure}
          outcomes={reveal.outcomes}
          pool={reveal.pool}
          count={reveal.count}
          currencyCount={reveal.exchange ? sg.materials.starShards : currencyCount}
          currencyName={reveal.exchange ? '天机碎玉' : STAR_CALL_POOLS[reveal.pool].currencyName}
          canDraw1={starPoolUnlocked(state, reveal.pool) && currencyCount >= 1}
          canDraw10={starPoolUnlocked(state, reveal.pool) && currencyCount >= 10}
          deployedIds={sg.activeSquad}
          onDrawAgain={(c) => transact(c)}
          onOpenRoster={onOpenRoster}
          onGoTower={() => navigateTo('combat')}
          onClose={() => setReveal(null)}
        />
      )}
    </div>
  );
}
