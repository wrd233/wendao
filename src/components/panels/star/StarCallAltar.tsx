import { useMemo, useState } from 'react';
import { Compass, Gift, Package, Shield, Sparkles, Target } from 'lucide-react';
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
  starPoolBannerAsset,
} from '../../../data/towerEcology';
import { readStarGuardians, starPoolUnlocked } from '../../../engine/starGuardians/engine';
import type { StarCallOutcome } from '../../../engine/starGuardians/types';
import { useWorldStore } from '../../../store/worldStore';
import { formatNumber } from '../../../utils/format';
import { useSceneUi } from '../../layout/SceneUi';
import { ResourceBook } from '../../shell/ResourceBook';
import { Action, JadeLedger, ObjectSlot, OneLine, SilkScroll } from '../../system';
import { FirstBond } from './FirstBond';
import { StarCallRevealModal } from './StarCallRevealModal';
import '../../../styles/scenes/armory.css';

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
  const [reveal, setReveal] = useState<{ outcomes: StarCallOutcome[]; pool: GuardianPoolId; count: 1 | 10 } | null>(
    null,
  );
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
  const spotlightStatus = spotlightOwned ? `已持 · 魂印 ${spotlightOwned.copies}` : '未得 · 展示';

  function handleCall(count: 1 | 10, targetPool: GuardianPoolId = pool) {
    const outcomes = state.performStarCall(targetPool, count);
    if (outcomes.length) setReveal({ outcomes, pool: targetPool, count });
  }

  function handleExchange(id: GuardianId) {
    const out = state.exchangeGuardianShard(id);
    if (out) {
      closeSheet();
      setReveal({ outcomes: [out], pool: 'standard', count: 1 });
    }
  }

  const bondBtnLabel =
    bondFilled === 2 ? '心愿单' : bondFilled ? '初缘已锁' : sg.firstBond ? '初缘可换' : '双人初缘';

  return (
    <div className="wd-scroll-layout" data-ui="v16" data-scene="armory" data-pool={pool}>
      {/* Stargazing Morning/Sky Backdrop */}
      <div className="wd-star-backdrop" aria-hidden="true">
        <img
          src={starPoolBannerAsset(pool)}
          alt=""
          className="wd-star-backdrop-art"
          draggable={false}
        />
        <div className="wd-star-backdrop-veil" />
      </div>

      {/* Desktop Left Rail (256px): Pool Switcher & Faction Picker */}
      <aside className="wd-scroll-left" aria-label="请星卡池目录">
        <div className="wd-armory-rail-card">
          <span className="wd-t1" style={{ color: 'var(--wd-ochre)', fontWeight: 700 }}>
            星池选择
          </span>
          {POOL_ORDER.map((pid) => {
            const cfg = STAR_CALL_POOLS[pid];
            const open = starPoolUnlocked(state, pid);
            const have =
              pid === 'standard'
                ? state.immortalSeekTokens
                : pid === 'faction'
                  ? sg.materials.factionTickets
                  : sg.materials.starJade;
            return (
              <button
                key={pid}
                type="button"
                className="wd-armory-rail-btn wd-num"
                aria-current={pool === pid ? 'page' : undefined}
                onClick={() => {
                  setPool(pid);
                  setPreviewId(null);
                }}
              >
                <span>{POOL_SHORT[pid]}</span>
                <span className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>
                  {open ? `${formatNumber(have)} ${cfg.currencyName}` : `星道${cfg.unlockStarTier}重`}
                </span>
              </button>
            );
          })}
        </div>

        {pool === 'faction' && (
          <div className="wd-armory-rail-card">
            <span className="wd-t1" style={{ color: 'var(--wd-ochre)', fontWeight: 700 }}>
              阵营切换
            </span>
            {REGULAR_FACTIONS.map((f) => (
              <button
                key={f}
                type="button"
                className="wd-armory-rail-btn"
                aria-pressed={sg.factionPool === f}
                onClick={() => {
                  const first = STAR_GUARDIANS.find((g) => g.faction === f)?.id ?? null;
                  state.setFactionPoolConfig(f, first);
                  setPreviewId(null);
                }}
              >
                <span>{GUARDIAN_FACTIONS[f].name}</span>
              </button>
            ))}
          </div>
        )}

        <div className="wd-armory-rail-card">
          <span className="wd-t1" style={{ color: 'var(--wd-ochre)', fontWeight: 700 }}>
            星宫工具
          </span>
          <Action
            tone="secondary"
            size="compact"
            icon={<Package size={14} aria-hidden="true" />}
            verb="星道资粮"
            onIntent={() => openSheet('talents:materials')}
          />
          <Action
            tone="secondary"
            size="compact"
            icon={<Sparkles size={14} aria-hidden="true" />}
            verb={`碎玉直换 (${sg.materials.starShards})`}
            onIntent={() => openSheet('talents:shards')}
          />
          <Action
            tone="secondary"
            size="compact"
            icon={<Shield size={14} aria-hidden="true" />}
            verb={`护道布阵 (${Object.keys(sg.owned).length}/15)`}
            onIntent={() => onOpenRoster(spotlightId)}
          />
        </div>
      </aside>

      {/* Center Single-Hero Stargazing Stage */}
      <div className="wd-scroll-center">
        <div className="wd-star-core" data-local-scroll="">
          {/* Lightweight Edge Controls: Pool Pills + Materials/Bond/Roster */}
          <div className="wd-star-edge-bar">
            <div className="wd-star-pool-pills" role="tablist" aria-label="请星卡池">
              {POOL_ORDER.map((pid) => {
                const open = starPoolUnlocked(state, pid);
                return (
                  <Action
                    key={pid}
                    tone="secondary"
                    size="compact"
                    verb={POOL_SHORT[pid]}
                    pressed={pool === pid}
                    ariaLabel={`${POOL_SHORT[pid]}${open ? '' : '，未开启'}`}
                    onIntent={() => {
                      setPool(pid);
                      setPreviewId(null);
                    }}
                  />
                );
              })}
            </div>

            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--wd-space-4)', flexWrap: 'wrap' }}>
              {pool === 'standard' && (
                <Action
                  tone="secondary"
                  size="compact"
                  icon={<Target size={14} aria-hidden="true" />}
                  verb={bondBtnLabel}
                  dataAttrs={{ 'data-star-call': 'wishlist' }}
                  onIntent={() => openSheet('talents:wishlist')}
                />
              )}
              {pool === 'venerable' && (
                <Action
                  tone="secondary"
                  size="compact"
                  icon={<Target size={14} aria-hidden="true" />}
                  verb="换定轨"
                  onIntent={() => openSheet('talents:venerable-target')}
                />
              )}
              <Action
                tone="secondary"
                size="compact"
                icon={<Package size={14} aria-hidden="true" />}
                verb="资粮"
                onIntent={() => openSheet('talents:materials')}
              />
              <Action
                tone="secondary"
                size="compact"
                icon={<Shield size={14} aria-hidden="true" />}
                verb="布阵"
                onIntent={() => onOpenRoster(spotlightId)}
              />
            </div>
          </div>

          {pool === 'faction' && (
            <div style={{ display: 'flex', justifyContent: 'center', gap: 'var(--wd-space-4)', flexWrap: 'wrap' }} role="group" aria-label="选择阵营星池">
              {REGULAR_FACTIONS.map((f) => (
                <Action
                  key={f}
                  tone="secondary"
                  size="compact"
                  verb={GUARDIAN_FACTIONS[f].short}
                  pressed={sg.factionPool === f}
                  onIntent={() => {
                    const first = STAR_GUARDIANS.find((g) => g.faction === f)?.id ?? null;
                    state.setFactionPoolConfig(f, first);
                    setPreviewId(null);
                  }}
                />
              ))}
            </div>
          )}

          {/* Single Hero Centerpiece */}
          <div className="wd-star-hero-stage">
            <div className="wd-star-portrait-frame">
              <img
                src={guardianPortraitAsset(
                  spotlightId,
                  spotlightCfg.rarity === 'venerable' || (spotlightOwned?.rank ?? 0) >= 4,
                )}
                alt={spotlightCfg.name}
                className="wd-star-portrait-img"
                draggable={false}
              />
              <span className="wd-star-portrait-tag">{spotlightStatus}</span>
            </div>

            <div className="wd-star-hero-caption">
              <span className="wd-t1" style={{ color: 'var(--wd-ochre)', fontWeight: 700 }}>
                {spotlightFaction.short} · {GUARDIAN_ROLES[spotlightCfg.role].short} · {spotlightCfg.path}
              </span>
              <h2 className="wd-t4">{spotlightCfg.name}</h2>
              <p className="wd-t2" style={{ color: 'var(--wd-quiet)' }}>
                「{spotlightCfg.tagline}」 · {spotlightCfg.ultimateName}
              </p>
            </div>

            {/* Compact ObjectSlot Preview Strip */}
            <div className="wd-star-featured-row" role="group" aria-label="本池焦点大能预览">
              {featuredIds.map((gid) => {
                const g = STAR_GUARDIAN_MAP[gid];
                const active = gid === spotlightId;
                return (
                  <ObjectSlot
                    key={gid}
                    id={gid}
                    name={g.name}
                    shortName={g.name}
                    art={guardianPortraitAsset(gid, g.rarity === 'venerable')}
                    grade={g.rarity === 'venerable' ? 'mythic' : 'epic'}
                    size={48}
                    selected={active}
                    state={sg.owned[gid] ? 'owned' : 'unowned'}
                    stateLabel={sg.owned[gid] ? '已持' : undefined}
                    onSelect={() => {
                      setPreviewId(gid);
                      if (pool === 'faction') state.setFactionPoolConfig(sg.factionPool, gid);
                    }}
                  />
                );
              })}
            </div>
          </div>

          {/* 600-Stage First 10-Token Gift (02 §3 #26) — Strictly separated from summoning */}
          {firstTenGiftReady && (
            <div className="wd-star-gift-card" data-guide="read-first-ten" tabIndex={-1}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--wd-space-8)' }}>
                <Gift size={16} aria-hidden="true" style={{ color: 'var(--wd-ochre)' }} />
                <strong className="wd-t2">台上留了 10 枚请星令。先收下，想请时再请。</strong>
              </div>
              <Action
                tone="rite"
                size="compact"
                verb="收下 10 枚请星令"
                dataAttrs={{ 'data-star-call': 'first-ten-gift' }}
                onIntent={() => state.claimFirstStarCallGift()}
              />
            </div>
          )}

          {legacyGiftReady && (
            <div className="wd-star-gift-card">
              <strong className="wd-t2">星道初开首礼 · 可领 20 枚请星令与 20 凡阶精粹</strong>
              <Action
                tone="rite"
                size="compact"
                verb="收下首礼"
                dataAttrs={{ 'data-star-call': 'starter-gift' }}
                onIntent={() => state.claimStarterStarGift()}
              />
            </div>
          )}

          {/* Single P04 OneLine Status: Pool Currency & Pity Countdown + Rules */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 'var(--wd-space-8)', flexWrap: 'wrap' }}>
            <OneLine
              kind={unlocked ? 'progress' : 'blocker'}
              value={
                unlocked
                  ? `${poolCfg.currencyName} ${formatNumber(currencyCount)} · 距保底还差 ${pityLeft} 抽`
                  : `${POOL_SHORT[pool]} 需星道 ${poolCfg.unlockStarTier} 重开启`
              }
              reason={pool === 'standard' ? `累计 ${formatNumber(sg.pity.totalCalls)} 抽` : tide.name}
              inspect={() => setRulesOpen(true)}
              inspectLabel="查看请星规则、天时与保底明细"
            />
          </div>
        </div>

        {/* Bottom 80px Summon Action Band (<= 3 actions, single primary + ten secondary) */}
        <div className="wd-armory-action-band">
          <Action
            tone="secondary"
            size="compact"
            icon={<Sparkles size={14} aria-hidden="true" />}
            verb={`碎玉 ${sg.materials.starShards}`}
            dataAttrs={{ 'data-star-call': 'shard-shop' }}
            onIntent={() => openSheet('talents:shards')}
          />
          <Action
            tone="battle"
            fullWidth
            verb="单抽请星"
            price={unlocked ? `用 1 ${poolCfg.currencyName}` : `星道${poolCfg.unlockStarTier}重`}
            state={!unlocked || currencyCount < 1 ? 'disabled' : 'idle'}
            dataAttrs={{ 'data-star-call': 'draw-1' }}
            onIntent={() => handleCall(1)}
          />
          <Action
            tone={unlocked && currencyCount >= 10 && !firstTenGiftReady ? 'rite' : 'secondary'}
            size="compact"
            verb="十连请星"
            price={unlocked ? `10 ${poolCfg.currencyName}` : '未开启'}
            state={!unlocked || currencyCount < 10 ? 'disabled' : 'idle'}
            dataAttrs={{ 'data-star-call': 'draw-10' }}
            onIntent={() => handleCall(10)}
          />
        </div>
      </div>

      {/* Desktop Right Desk (320-384px): Pool Rules, Tide, FirstBond Summary */}
      <aside className="wd-scroll-right" aria-label="请星台玉简">
        <JadeLedger
          mode="inline"
          subject={`${poolCfg.name}`}
          snapshot={`${poolCfg.currencyName} ${formatNumber(currencyCount)} · 还差 ${pityLeft} 抽保底`}
          sections={[
            {
              id: 'spotlight',
              title: `${spotlightCfg.name} · 招牌神通`,
              content: (
                <div style={{ display: 'grid', gap: 'var(--wd-space-4)' }} className="wd-t2">
                  <strong>{spotlightCfg.ultimateName}</strong>
                  <p style={{ color: 'var(--wd-quiet)' }}>{spotlightCfg.ultimateDesc}</p>
                </div>
              ),
            },
            {
              id: 'tide',
              title: `天时星潮 · ${tide.name}`,
              content: (
                <div style={{ display: 'grid', gap: 'var(--wd-space-8)' }}>
                  <p className="wd-t2" style={{ color: 'var(--wd-quiet)' }}>{tide.bonusText}</p>
                  <Action
                    tone="secondary"
                    size="compact"
                    icon={<Compass size={14} aria-hidden="true" />}
                    verb="观星切潮"
                    onIntent={() => state.observeStarTide()}
                  />
                </div>
              ),
            },
            ...(pool === 'standard'
              ? [
                  {
                    id: 'bond',
                    title: '双人初缘与心愿单',
                    content: (
                      <div style={{ display: 'grid', gap: 'var(--wd-space-8)' }}>
                        <p className="wd-t2">
                          {bondFilled === 2
                            ? '两席初缘已齐备，现走四派心愿单。'
                            : sg.firstBond
                              ? `已定：${sg.firstBond.map((id) => STAR_GUARDIAN_MAP[id].name).join('、')}`
                              : '可自选两位未持有的普通大能作为初缘。'}
                        </p>
                        <Action
                          tone="secondary"
                          size="compact"
                          verb="打开初缘名册"
                          onIntent={() => openSheet('talents:wishlist')}
                        />
                      </div>
                    ),
                  },
                ]
              : []),
          ]}
        />
      </aside>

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
              当前持有：{formatNumber(currencyCount)} {poolCfg.currencyName} · 累计请星 {formatNumber(sg.pity.totalCalls)} 次
            </p>
            <p>
              {pool === 'venerable' ? '尊者保底' : '高阶保底'}：已积 {pityCur}/{poolCfg.pity} 抽，还差 {pityLeft} 抽必出高阶。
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
                    onIntent={() => handleExchange(g.id)}
                  />
                </div>
              );
            })}
          </div>
        </SilkScroll>
      )}

      {/* 请星揭示落印 */}
      {reveal && (
        <StarCallRevealModal
          outcomes={reveal.outcomes}
          pool={reveal.pool}
          count={reveal.count}
          currencyCount={currencyCount}
          currencyName={STAR_CALL_POOLS[reveal.pool].currencyName}
          canDraw1={starPoolUnlocked(state, reveal.pool) && currencyCount >= 1}
          canDraw10={starPoolUnlocked(state, reveal.pool) && currencyCount >= 10}
          deployedIds={sg.activeSquad}
          onDrawAgain={(c) => handleCall(c, reveal.pool)}
          onOpenRoster={onOpenRoster}
          onGoTower={() => navigateTo('combat')}
          onClose={() => setReveal(null)}
        />
      )}
    </div>
  );
}
