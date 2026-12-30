import { useMemo, useState, type CSSProperties } from 'react';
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
  guardianUltAsset,
  starIconAsset,
  starPoolBannerAsset,
} from '../../../data/towerEcology';
import { readStarGuardians, starPoolUnlocked } from '../../../engine/starGuardians/engine';
import type { StarCallOutcome } from '../../../engine/starGuardians/types';
import { useWorldStore } from '../../../store/worldStore';
import { formatNumber } from '../../../utils/format';
import { InkSheet } from '../../modals/InkSheet';
import { useSceneUi } from '../../layout/SceneUi';
import { GuardianPortrait } from './GuardianPortrait';
import { StarCallRevealModal } from './StarCallRevealModal';

interface StarCallAltarProps {
  onOpenRoster: (guardianId?: GuardianId) => void;
}

const POOL_ORDER: readonly GuardianPoolId[] = ['standard', 'faction', 'venerable'];

export function StarCallAltar({ onOpenRoster }: StarCallAltarProps) {
  const state = useWorldStore();
  const sg = readStarGuardians(state);
  const { sheet, openSheet, closeSheet, navigateTo } = useSceneUi();
  const [pool, setPool] = useState<GuardianPoolId>('standard');
  const [previewId, setPreviewId] = useState<GuardianId | null>(null);
  const [reveal, setReveal] = useState<{ outcomes: StarCallOutcome[]; pool: GuardianPoolId; count: 1 | 10 } | null>(null);

  const tide = STAR_TIDES[sg.tideIndex % STAR_TIDES.length];
  const poolCfg = STAR_CALL_POOLS[pool];
  const unlocked = starPoolUnlocked(state, pool);
  const currencyCount = pool === 'standard'
    ? state.immortalSeekTokens
    : pool === 'faction'
      ? sg.materials.factionTickets
      : sg.materials.starJade;
  const currencyIcon = pool === 'standard' ? 'star_talisman' : pool === 'faction' ? 'venerable_edict' : 'essence_stone';

  const pityCur = pool === 'standard'
    ? sg.pity.standardPity
    : pool === 'faction'
      ? sg.pity.factionPity
      : sg.pity.venerablePity;
  const pityLeft = Math.max(1, poolCfg.pity - pityCur);
  const pityPct = Math.min(100, Math.round((pityCur / poolCfg.pity) * 100));

  // 当前卡池主舞台焦点大能列表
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

  return (
    <div className="sg-gacha-shell" data-pool={pool}>
      {/* 顶栏：三池横排紧凑切换 + 货币与资粮袋 */}
      <header className="sg-gacha-topbar">
        <div className="sg-gacha-pool-rail" role="tablist" aria-label="请星卡池">
          {POOL_ORDER.map((pid) => {
            const cfg = STAR_CALL_POOLS[pid];
            const open = starPoolUnlocked(state, pid);
            const have = pid === 'standard'
              ? state.immortalSeekTokens
              : pid === 'faction'
                ? sg.materials.factionTickets
                : sg.materials.starJade;
            const iconId = pid === 'standard' ? 'star_talisman' : pid === 'faction' ? 'venerable_edict' : 'essence_stone';
            const shortLabel = pid === 'standard' ? '常驻星台' : pid === 'faction' ? '阵营星池' : '尊者占星';
            return (
              <button
                key={pid}
                type="button"
                role="tab"
                aria-selected={pool === pid}
                className={`sg-gacha-pool-btn ${open ? '' : 'is-locked'}`}
                onClick={() => {
                  setPool(pid);
                  setPreviewId(null);
                }}
              >
                <img src={starIconAsset(iconId)} className="sg-inline-icon is-sm" alt="" aria-hidden="true" />
                <span className="sg-gacha-pool-text">
                  <strong>{shortLabel}</strong>
                  <small className="num-tabular">{open ? formatNumber(have) : `${cfg.unlockStarTier}重启`}</small>
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          className="sg-gacha-bag-seal"
          onClick={() => openSheet('talents:materials')}
          aria-label="查看星道资粮库"
        >
          <Package size={14} aria-hidden="true" />
          <span>资粮</span>
        </button>
      </header>

      {/* 核心沉浸式星台主舞台（满幅卡池星图 + 焦点大能全彩立绘 + 浮动秘印） */}
      <section
        className="sg-gacha-stage"
        aria-label={poolCfg.name}
        style={{
          '--sg-stage-accent': spotlightCfg.combat.color,
          '--sg-stage-glow': spotlightCfg.combat.accent,
        } as CSSProperties}
      >
        {/* 背景星图与大招氛围底图 */}
        <div
          className="sg-gacha-bg"
          style={{ backgroundImage: `url("${starPoolBannerAsset(pool)}")` }}
          aria-hidden="true"
        />
        <div
          className="sg-gacha-ult-wash"
          style={{ backgroundImage: `url("${guardianUltAsset(spotlightId)}")` }}
          aria-hidden="true"
        />
        <div className="sg-gacha-orbit-ring" aria-hidden="true" />

        {/* 舞台顶部浮动快捷秘印（天时星潮 / 心愿单 / 碎玉直换 / 布阵） */}
        <div className="sg-gacha-float-bar">
          <button
            type="button"
            className="sg-float-seal is-tide"
            onClick={() => state.observeStarTide()}
            title={`${tide.name}：${tide.bonusText}（点击切潮）`}
          >
            <Compass size={13} aria-hidden="true" />
            <span>{tide.name}</span>
          </button>

          <div className="sg-float-right">
            {pool === 'standard' && (
              <button
                type="button"
                className="sg-float-seal"
                data-star-call="wishlist"
                onClick={() => openSheet('talents:wishlist')}
              >
                <Target size={13} aria-hidden="true" />
                <span>心愿单</span>
              </button>
            )}
            {pool === 'venerable' && (
              <button
                type="button"
                className="sg-float-seal is-gold"
                onClick={() => openSheet('talents:venerable-target')}
              >
                <Target size={13} aria-hidden="true" />
                <span>换定轨</span>
              </button>
            )}
            <button
              type="button"
              className="sg-float-seal"
              data-star-call="shard-shop"
              onClick={() => openSheet('talents:shards')}
            >
              <Sparkles size={13} aria-hidden="true" />
              <span className="num-tabular">碎玉 {sg.materials.starShards}</span>
            </button>
            <button
              type="button"
              className="sg-float-seal"
              onClick={() => onOpenRoster(spotlightId)}
            >
              <Shield size={13} aria-hidden="true" />
              <span>布阵</span>
            </button>
          </div>
        </div>

        {/* 阵营池内联阵营切条 */}
        {pool === 'faction' && (
          <div className="sg-gacha-faction-bar" role="group" aria-label="选择阵营星池">
            {REGULAR_FACTIONS.map((f) => (
              <button
                key={f}
                type="button"
                className="sg-faction-chip"
                aria-pressed={sg.factionPool === f}
                onClick={() => {
                  const first = STAR_GUARDIANS.find((g) => g.faction === f)?.id ?? null;
                  state.setFactionPoolConfig(f, first);
                  setPreviewId(null);
                }}
              >
                <img src={factionEmblemAsset(f)} className="sg-inline-icon is-xs" alt="" aria-hidden="true" />
                <span>{GUARDIAN_FACTIONS[f].short}</span>
              </button>
            ))}
          </div>
        )}

        {/* 舞台中央：UP 大能沉浸式主视觉（上下分层：立绘+名号 / 招牌大招 / 全员5头像速览，460px壳内零裁切） */}
        <div className="sg-gacha-showcase">
          <div className="sg-gacha-hero-top">
            <div className="sg-gacha-hero-art">
              <img
                src={guardianPortraitAsset(spotlightId, spotlightCfg.rarity === 'venerable' || (spotlightOwned?.rank ?? 0) >= 4)}
                alt={spotlightCfg.name}
                className="sg-gacha-portrait-img"
                draggable={false}
              />
              <span className="sg-gacha-rarity-tag">
                {spotlightCfg.rarity === 'venerable' ? '九转尊者 UP' : pool === 'faction' ? '定轨 65% UP' : '心愿必中 UP'}
              </span>
            </div>

            <div className="sg-gacha-hero-copy">
              <div className="sg-gacha-hero-meta">
                <span className="sg-gacha-faction-tag" style={{ borderColor: spotlightFaction.color, color: spotlightFaction.color }}>
                  <img src={factionEmblemAsset(spotlightCfg.faction)} className="sg-inline-icon is-xs" alt="" aria-hidden="true" />
                  {spotlightFaction.short}
                </span>
                <span className="sg-gacha-role-tag">{GUARDIAN_ROLES[spotlightCfg.role].short}</span>
                {spotlightOwned && (
                  <span className="sg-gacha-owned-tag num-tabular">魂印 {spotlightOwned.copies}</span>
                )}
              </div>

              <h2 className="sg-gacha-hero-name">{spotlightCfg.name}</h2>
              <p className="sg-gacha-hero-tagline">「{spotlightCfg.tagline}」</p>
              <div className="sg-gacha-hero-ult">
                <strong>招牌大招 · {spotlightCfg.ultimateName}</strong>
                <span>{spotlightCfg.ultimateDesc}</span>
              </div>
            </div>
          </div>

          {/* 同池 UP 大能全宽快速切换头像列（全部 5 位同屏完整呈现，零裁切！） */}
          <div className="sg-gacha-featured-strip" role="group" aria-label="本池焦点大能预览">
            {featuredIds.map((gid) => {
              const g = STAR_GUARDIAN_MAP[gid];
              const active = gid === spotlightId;
              const isTarget =
                (pool === 'faction' && sg.factionTarget === gid) ||
                (pool === 'venerable' && sg.venerableTarget === gid);
              return (
                <button
                  key={gid}
                  type="button"
                  className={`sg-featured-avatar ${active ? 'is-active' : ''} ${isTarget ? 'is-target' : ''}`}
                  title={pool === 'faction' ? `预览并定轨 ${g.name}` : `预览 ${g.name}`}
                  onClick={() => {
                    setPreviewId(gid);
                    if (pool === 'faction') state.setFactionPoolConfig(sg.factionPool, gid);
                  }}
                >
                  <GuardianPortrait id={gid} rank={g.rarity === 'venerable' ? 2 : 0} size="sm" />
                  <span>{g.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 600 关开盘首礼：免费领 10 张请星令亲手首十连（不再白送固定角色） */}
        {state.grandTowerScale === 600 && !state.starterGuardianPicked && (state.realmIndex >= 1 || state.bestTowerWave >= 10) && (
          <div className="sg-gacha-gift-strip">
            <div className="sg-gacha-gift-copy">
              <Gift size={15} aria-hidden="true" />
              <strong>星盘初开首礼 · 领 10 张请星令（首十连必出随机核心五转大能）</strong>
            </div>
            <button
              type="button"
              className="sg-gift-claim-btn glow-gold-ready"
              data-star-call="first-ten-gift"
              onClick={() => state.claimFirstStarCallGift()}
            >
              领取 10 请星令
            </button>
          </div>
        )}

        {/* 首十连保底醒目提示（尚无护道人时） */}
        {state.grandTowerScale === 600 && Object.keys(sg.owned).length === 0 && state.starterGuardianPicked && pool === 'standard' && (
          <div className="sg-gacha-gift-strip" role="note">
            <div className="sg-gacha-gift-copy">
              <Sparkles size={15} aria-hidden="true" />
              <strong>首十连天命保底：必出 1 位随机五转核心护道人，抽中自动编入出战席！</strong>
            </div>
          </div>
        )}

        {/* 旧版 100 层筑基开盘首礼：免费领 20 张请星令 */}
        {state.grandTowerScale !== 600 && !sg.starterGiftClaimed && starPoolUnlocked(state, 'standard') && (
          <div className="sg-gacha-gift-strip">
            <div className="sg-gacha-gift-copy">
              <Gift size={15} aria-hidden="true" />
              <strong>星道初开首礼 · 免费领 20 连请星令 + 20 凡阶精粹</strong>
            </div>
            <button
              type="button"
              className="sg-gift-claim-btn glow-gold-ready"
              data-star-call="starter-gift"
              onClick={() => state.claimStarterStarGift()}
            >
              立即领取
            </button>
          </div>
        )}

        {/* 底部锚定：保底进度光轨 + 锻造质感单抽 / 十连大按钮 */}
        <footer className="sg-gacha-dock">
          <div className="sg-gacha-pity-strip num-tabular">
            <div className="sg-gacha-pity-meta">
              <span>
                {pool === 'venerable' ? '尊者必中保底' : '核心大能保底'} · 还差 <strong>{pityLeft}</strong> 抽
              </span>
              <span className="sg-gacha-pity-sub">
                {pool === 'standard'
                  ? `十连保底 ${sg.pity.standardTenPity}/10 · 累计 ${formatNumber(sg.pity.totalCalls)} 抽`
                  : `累计已请 ${formatNumber(sg.pity.totalCalls)} 次`}
              </span>
            </div>
            <div className="sg-gacha-pity-track" aria-hidden="true">
              <i style={{ width: `${pityPct}%` }} />
            </div>
          </div>

          <div className="sg-gacha-cta-row">
            <button
              type="button"
              className="sg-summon-btn is-single"
              data-star-call="draw-1"
              disabled={!unlocked || currencyCount < 1}
              onClick={() => handleCall(1)}
            >
              <img src={starIconAsset(currencyIcon)} className="sg-inline-icon is-lg" alt="" aria-hidden="true" />
              <span>
                <strong>单抽请星</strong>
                <small className="num-tabular">
                  {unlocked ? `消耗 1 ${poolCfg.currencyName}` : `星道 ${poolCfg.unlockStarTier} 重开启`}
                </small>
              </span>
            </button>

            <button
              type="button"
              className={`sg-summon-btn is-ten ${unlocked && currencyCount >= 10 ? 'glow-gold-ready' : ''}`}
              data-star-call="draw-10"
              disabled={!unlocked || currencyCount < 10}
              onClick={() => handleCall(10)}
            >
              <img
                src={starIconAsset(pool === 'venerable' ? 'venerable_edict' : currencyIcon)}
                className="sg-inline-icon is-lg"
                alt=""
                aria-hidden="true"
              />
              <span>
                <strong>十连请星</strong>
                <small className="num-tabular">
                  {unlocked ? `10 ${poolCfg.currencyName} · 必出高阶` : '未开启'}
                </small>
              </span>
            </button>
          </div>
        </footer>
      </section>

      {/* 星道资粮库抽屉（把原 10 枚零碎芯片收进玉简，保持主抽卡舞台纯净！） */}
      {sheet === 'talents:materials' && (
        <InkSheet id="talents:materials" title="星道资粮库" eyebrow="推塔每 5/15 层、破大境、8 小时闭关稳定产出">
          <div className="sg-mat-sheet-grid num-tabular">
            <span className="sg-mat-tile"><img src={starIconAsset('star_talisman')} className="sg-inline-icon is-sm" alt="" aria-hidden="true" />请星令 <strong>{state.immortalSeekTokens}</strong></span>
            <span className="sg-mat-tile"><img src={starIconAsset('venerable_edict')} className="sg-inline-icon is-sm" alt="" aria-hidden="true" />阵营星帖 <strong>{sg.materials.factionTickets}</strong></span>
            <span className="sg-mat-tile"><img src={starIconAsset('essence_stone')} className="sg-inline-icon is-sm" alt="" aria-hidden="true" />星陨玉 <strong>{sg.materials.starJade}</strong></span>
            <span className="sg-mat-tile"><img src={factionEmblemAsset('court')} className="sg-inline-icon is-sm" alt="" aria-hidden="true" />天庭道痕 <strong>{sg.materials.traces.court}</strong></span>
            <span className="sg-mat-tile"><img src={factionEmblemAsset('shadow')} className="sg-inline-icon is-sm" alt="" aria-hidden="true" />魔道道痕 <strong>{sg.materials.traces.shadow}</strong></span>
            <span className="sg-mat-tile"><img src={factionEmblemAsset('domains')} className="sg-inline-icon is-sm" alt="" aria-hidden="true" />五域道痕 <strong>{sg.materials.traces.domains}</strong></span>
            <span className="sg-mat-tile"><img src={factionEmblemAsset('rogue')} className="sg-inline-icon is-sm" alt="" aria-hidden="true" />散修道痕 <strong>{sg.materials.traces.rogue}</strong></span>
            <span className="sg-mat-tile"><img src={starIconAsset('natal_gu_core')} className="sg-inline-icon is-sm" alt="" aria-hidden="true" />凡/仙/尊精粹 <strong>{sg.materials.guMortal}/{sg.materials.guImmortal}/{sg.materials.guVenerable}</strong></span>
            <span className="sg-mat-tile"><img src={starIconAsset('aperture_seal')} className="sg-inline-icon is-sm" alt="" aria-hidden="true" />仙窍灵材 <strong>{sg.materials.apertureMat}</strong></span>
            <span className="sg-mat-tile"><img src={starIconAsset('star_engrave_sand')} className="sg-inline-icon is-sm" alt="" aria-hidden="true" />青/紫星砂 <strong>{sg.materials.sandCyan}/{sg.materials.sandViolet}</strong></span>
          </div>
          <p className="sg-mat-note">当前天时：<strong>{tide.name}</strong> — {tide.bonusText}</p>
        </InkSheet>
      )}

      {/* 四阵营心愿单抽屉 */}
      {sheet === 'talents:wishlist' && (
        <InkSheet id="talents:wishlist" title="四阵营心愿单（每阵营选 2 位）" eyebrow="常驻请星台 100% 命中已选心愿">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {REGULAR_FACTIONS.map((faction: GuardianRegularFaction) => {
              const chosen = sg.wishlist[faction];
              const list = STAR_GUARDIANS.filter((g) => g.faction === faction);
              return (
                <div key={faction} className="sg-sheet-group">
                  <div className="sg-sheet-group-head">
                    <img src={factionEmblemAsset(faction)} className="sg-inline-icon is-sm" alt="" aria-hidden="true" />
                    <strong>{GUARDIAN_FACTIONS[faction].name}（已选 {chosen.length}/2）</strong>
                  </div>
                  <div className="sg-sheet-pills">
                    {list.map((g) => {
                      const on = chosen.includes(g.id);
                      return (
                        <button
                          key={g.id}
                          type="button"
                          className="sg-sheet-pill"
                          aria-pressed={on}
                          onClick={() => {
                            const next = on ? chosen.filter((id) => id !== g.id) : [...chosen.slice(-1), g.id];
                            state.setGuardianWishlist(faction, next);
                          }}
                        >
                          {g.name} · {g.path}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </InkSheet>
      )}

      {/* 尊者占星目标选择抽屉 */}
      {sheet === 'talents:venerable-target' && (
        <InkSheet id="talents:venerable-target" title="选择占星锁定目标" eyebrow="40 抽绝对必中">
          <div className="sg-sheet-grid">
            {STAR_GUARDIANS.map((g) => (
              <button
                key={g.id}
                type="button"
                className={`sg-sheet-hero-btn ${sg.venerableTarget === g.id ? 'is-selected' : ''}`}
                onClick={() => {
                  state.setVenerableTarget(g.id);
                  setPreviewId(g.id);
                  closeSheet();
                }}
              >
                <GuardianPortrait id={g.id} rank={sg.owned[g.id]?.rank ?? (g.rarity === 'venerable' ? 2 : 0)} size="sm" />
                <span className="sg-sheet-hero-meta">
                  <strong>{g.name}</strong>
                  <small>{GUARDIAN_FACTIONS[g.faction].short} · {g.path}</small>
                </span>
              </button>
            ))}
          </div>
        </InkSheet>
      )}

      {/* 天机碎玉直换商店 */}
      {sheet === 'talents:shards' && (
        <InkSheet id="talents:shards" title="天机碎玉直换本体" eyebrow={`当前持有碎玉：${sg.materials.starShards}`}>
          <p className="sg-mat-note" style={{ marginBottom: 10 }}>
            常规大能 60 碎玉直换本体，九转尊者 90 碎玉直换本体，绝不卡死升转！
          </p>
          <div className="sg-sheet-grid">
            {STAR_GUARDIANS.map((g) => {
              const cost = SHARD_EXCHANGE_COST[g.rarity];
              return (
                <div key={g.id} className="sg-sheet-shard-card">
                  <div className="sg-sheet-shard-top">
                    <GuardianPortrait id={g.id} rank={sg.owned[g.id]?.rank ?? (g.rarity === 'venerable' ? 2 : 0)} size="sm" />
                    <div className="sg-sheet-hero-meta">
                      <strong>{g.name}</strong>
                      <small>{GUARDIAN_FACTIONS[g.faction].short} · 魂印 {sg.owned[g.id]?.copies ?? 0}</small>
                    </div>
                  </div>
                  <button
                    type="button"
                    className={sg.materials.starShards >= cost ? 'ink-primary' : 'ink-action'}
                    disabled={sg.materials.starShards < cost}
                    onClick={() => handleExchange(g.id)}
                  >
                    {cost} 碎玉兑换
                  </button>
                </div>
              );
            })}
          </div>
        </InkSheet>
      )}

      {/* 抽卡沉浸式演出弹层 */}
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
