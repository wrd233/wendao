import { useState } from 'react';
import { Compass, Gift, Sparkles, Target } from 'lucide-react';
import {
  GUARDIAN_FACTIONS,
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
import { factionEmblemAsset, starIconAsset, starPoolBannerAsset } from '../../../data/towerEcology';
import { readStarGuardians, starPoolUnlocked } from '../../../engine/starGuardians/engine';
import type { StarCallOutcome } from '../../../engine/starGuardians/types';
import { useWorldStore } from '../../../store/worldStore';
import { formatNumber } from '../../../utils/format';
import { InkDialog } from '../../modals/InkDialog';
import { InkSheet } from '../../modals/InkSheet';
import { useSceneUi } from '../../layout/SceneUi';
import { GuardianPortrait } from './GuardianPortrait';

interface StarCallAltarProps {
  onOpenRoster: (guardianId?: GuardianId) => void;
}

export function StarCallAltar({ onOpenRoster }: StarCallAltarProps) {
  const state = useWorldStore();
  const sg = readStarGuardians(state);
  const { sheet, openSheet, closeSheet } = useSceneUi();
  const [pool, setPool] = useState<GuardianPoolId>('standard');
  const [reveal, setReveal] = useState<{ outcomes: StarCallOutcome[]; pool: GuardianPoolId; count: 1 | 10 } | null>(null);

  const tide = STAR_TIDES[sg.tideIndex % STAR_TIDES.length];
  const poolCfg = STAR_CALL_POOLS[pool];
  const unlocked = starPoolUnlocked(state, pool);
  const currencyCount = pool === 'standard'
    ? state.immortalSeekTokens
    : pool === 'faction'
      ? sg.materials.factionTickets
      : sg.materials.starJade;

  const pityCur = pool === 'standard' ? sg.pity.standardPity : pool === 'faction' ? sg.pity.factionPity : sg.pity.venerablePity;
  const pityLeft = Math.max(1, poolCfg.pity - pityCur);

  function handleCall(count: 1 | 10) {
    const outcomes = state.performStarCall(pool, count);
    if (outcomes.length) setReveal({ outcomes, pool, count });
  }

  function handleExchange(id: GuardianId) {
    const out = state.exchangeGuardianShard(id);
    if (out) {
      closeSheet();
      setReveal({ outcomes: [out], pool: 'standard', count: 1 });
    }
  }

  return (
    <div className="sg-panel" data-local-scroll>
      {/* 筑基开盘首礼（20张请星令） */}
      {!sg.starterGiftClaimed && starPoolUnlocked(state, 'standard') && (
        <div className="sg-banner">
          <div>
            <strong>星道初开首礼 · 免费领 20 张请星令 + 20 凡阶精粹</strong>
            <p className="sg-sub">连抽两波十连，直接凑齐你的第一支《蛊真人》大能护道小队！</p>
          </div>
          <button type="button" className="ink-primary" data-star-call="starter-gift" onClick={() => state.claimStarterStarGift()}>
            <Gift size={15} aria-hidden />领取 20 连请星令
          </button>
        </div>
      )}

      {/* 观星星潮天时条 */}
      <div className="sg-banner is-tide">
        <div>
          <strong>当前天时：{tide.name}</strong>
          <p className="sg-sub">{tide.bonusText}</p>
        </div>
        <button type="button" className="ink-action" onClick={() => state.observeStarTide()}>
          <Compass size={14} aria-hidden />观星切潮
        </button>
      </div>

      {/* 三大请星卡池 */}
      <div className="sg-pool-tabs" role="tablist" aria-label="请星卡池">
        {(['standard', 'faction', 'venerable'] as const).map((pid) => {
          const cfg = STAR_CALL_POOLS[pid];
          const open = starPoolUnlocked(state, pid);
          const have = pid === 'standard' ? state.immortalSeekTokens
            : pid === 'faction' ? sg.materials.factionTickets : sg.materials.starJade;
          const iconId = pid === 'standard' ? 'star_talisman' : pid === 'faction' ? 'venerable_edict' : 'essence_stone';
          return (
            <button
              key={pid}
              type="button"
              role="tab"
              aria-selected={pool === pid}
              className={`sg-pool-tab ${open ? '' : 'is-locked'}`}
              onClick={() => setPool(pid)}
            >
              <span className="sg-inline-row">
                <img src={starIconAsset(iconId)} className="sg-inline-icon" alt="" aria-hidden="true" />
                <strong>{cfg.name}</strong>
              </span>
              <small className="num-tabular">
                {open ? `${cfg.currencyName}：${formatNumber(have)}` : `星道 ${cfg.unlockStarTier} 重或境界达标开启`}
              </small>
            </button>
          );
        })}
      </div>

      {/* 主请星祭坛卡片（配三池专属水墨横幅主视觉） */}
      <section className="sg-card sg-altar-card" aria-label={poolCfg.name}>
        <div
          className="sg-pool-banner"
          style={{ backgroundImage: `url("${starPoolBannerAsset(pool)}")` }}
        >
          <div className="sg-pool-banner-scrim">
            <div className="sg-card-head" style={{ marginBottom: 0 }}>
              <div>
                <h3>{poolCfg.name} · 累计已请 {formatNumber(sg.pity.totalCalls)} 次</h3>
                <p className="sg-sub">{poolCfg.desc}</p>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {pool === 'standard' && (
                  <button type="button" className="ink-action" data-star-call="wishlist" onClick={() => openSheet('talents:wishlist')}>
                    <Target size={14} aria-hidden />四阵营心愿单
                  </button>
                )}
                <button type="button" className="ink-action" data-star-call="shard-shop" onClick={() => openSheet('talents:shards')}>
                  <Sparkles size={14} aria-hidden />碎玉直换 ({sg.materials.starShards})
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* 阵营星池阵营与首选定轨切换 */}
        {pool === 'faction' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 10 }}>
            <div className="sg-filters">
              {REGULAR_FACTIONS.map((f) => (
                <button
                  key={f}
                  type="button"
                  className="sg-filter-pill sg-inline-row"
                  aria-pressed={sg.factionPool === f}
                  onClick={() => {
                    const first = STAR_GUARDIANS.find((g) => g.faction === f)?.id ?? null;
                    state.setFactionPoolConfig(f, first);
                  }}
                >
                  <img src={factionEmblemAsset(f)} className="sg-inline-icon is-sm" alt="" aria-hidden="true" />
                  <span>{GUARDIAN_FACTIONS[f].name}（道痕 {sg.materials.traces[f]}）</span>
                </button>
              ))}
            </div>
            <div className="sg-filters">
              <span style={{ fontSize: 12, color: '#a69f91' }}>首选定轨（65%命中，歪1次下次必中）：</span>
              {STAR_GUARDIANS.filter((g) => g.faction === sg.factionPool).map((g) => (
                <button
                  key={g.id}
                  type="button"
                  className="sg-filter-pill"
                  aria-pressed={sg.factionTarget === g.id}
                  onClick={() => state.setFactionPoolConfig(sg.factionPool, g.id)}
                >
                  {g.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 尊者占星台目标锁定 */}
        {pool === 'venerable' && (
          <div className="sg-banner" style={{ marginBottom: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <GuardianPortrait id={sg.venerableTarget} rank={sg.owned[sg.venerableTarget]?.rank ?? 2} size="sm" />
              <div>
                <strong>当前锁定：{STAR_GUARDIAN_MAP[sg.venerableTarget].name}</strong>
                <p className="sg-sub">{STAR_GUARDIAN_MAP[sg.venerableTarget].tagline}</p>
              </div>
            </div>
            <button type="button" className="ink-action" onClick={() => openSheet('talents:venerable-target')}>
              更换锁定目标
            </button>
          </div>
        )}

        {/* 保底进度条 */}
        <div className="sg-pity-row num-tabular">
          <div className="sg-pity-box">
            <div>
              {pool === 'venerable' ? '锁定目标绝对必中' : '核心大能硬保底'}：还差 <strong>{pityLeft}</strong> 抽
            </div>
            <div className="sg-pity-bar"><i style={{ width: `${(pityCur / poolCfg.pity) * 100}%` }} /></div>
          </div>
          {pool === 'standard' && (
            <div className="sg-pity-box">
              <div>十连保底高额道痕/大能：已累 <strong>{sg.pity.standardTenPity} / 10</strong></div>
              <div className="sg-pity-bar"><i style={{ width: `${(sg.pity.standardTenPity / 10) * 100}%` }} /></div>
            </div>
          )}
          <div className="sg-pity-box">
            <div>当前持有 {poolCfg.currencyName}：<strong>{formatNumber(currencyCount)}</strong></div>
            <div style={{ fontSize: 11, color: '#9c9588', marginTop: 4 }}>
              推塔每5/15层、破大境、8小时闭关稳定产出请星令
            </div>
          </div>
        </div>

        {/* 抽卡按钮 */}
        <div className="sg-draw-row">
          <button
            type="button"
            className="ink-action sg-draw-btn"
            data-star-call="draw-1"
            disabled={!unlocked || currencyCount < 1}
            onClick={() => handleCall(1)}
          >
            <img
              src={starIconAsset(pool === 'standard' ? 'star_talisman' : pool === 'faction' ? 'venerable_edict' : 'essence_stone')}
              className="sg-inline-icon is-lg"
              alt=""
              aria-hidden="true"
            />
            <span>
              <strong>单抽请星</strong>
              <small>消耗 1 {poolCfg.currencyName}</small>
            </span>
          </button>
          <button
            type="button"
            className="ink-primary sg-draw-btn"
            data-star-call="draw-10"
            disabled={!unlocked || currencyCount < 10}
            onClick={() => handleCall(10)}
          >
            <img
              src={starIconAsset(pool === 'venerable' ? 'venerable_edict' : 'star_talisman')}
              className="sg-inline-icon is-lg"
              alt=""
              aria-hidden="true"
            />
            <span>
              <strong>十连请星</strong>
              <small>消耗 10 {poolCfg.currencyName} · 顺星潮多送养成材</small>
            </span>
          </button>
        </div>
      </section>

      {/* 材料库存一览 */}
      <section className="sg-card">
        <div className="sg-card-head">
          <h3>星道资粮库</h3>
          <button type="button" className="ink-action" onClick={() => onOpenRoster()}>去配队与升转</button>
        </div>
        <div className="sg-mat-strip num-tabular">
          <span className="sg-mat-chip"><img src={starIconAsset('star_talisman')} className="sg-inline-icon is-sm" alt="" aria-hidden="true" />请星令 {state.immortalSeekTokens}</span>
          <span className="sg-mat-chip"><img src={starIconAsset('venerable_edict')} className="sg-inline-icon is-sm" alt="" aria-hidden="true" />阵营星帖 {sg.materials.factionTickets}</span>
          <span className="sg-mat-chip"><img src={starIconAsset('essence_stone')} className="sg-inline-icon is-sm" alt="" aria-hidden="true" />星陨玉 {sg.materials.starJade}</span>
          <span className="sg-mat-chip"><img src={factionEmblemAsset('court')} className="sg-inline-icon is-sm" alt="" aria-hidden="true" />天庭道痕 {sg.materials.traces.court}</span>
          <span className="sg-mat-chip"><img src={factionEmblemAsset('shadow')} className="sg-inline-icon is-sm" alt="" aria-hidden="true" />魔道道痕 {sg.materials.traces.shadow}</span>
          <span className="sg-mat-chip"><img src={factionEmblemAsset('domains')} className="sg-inline-icon is-sm" alt="" aria-hidden="true" />五域道痕 {sg.materials.traces.domains}</span>
          <span className="sg-mat-chip"><img src={factionEmblemAsset('rogue')} className="sg-inline-icon is-sm" alt="" aria-hidden="true" />散修道痕 {sg.materials.traces.rogue}</span>
          <span className="sg-mat-chip"><img src={starIconAsset('natal_gu_core')} className="sg-inline-icon is-sm" alt="" aria-hidden="true" />凡/仙/尊精粹 {sg.materials.guMortal}/{sg.materials.guImmortal}/{sg.materials.guVenerable}</span>
          <span className="sg-mat-chip"><img src={starIconAsset('aperture_seal')} className="sg-inline-icon is-sm" alt="" aria-hidden="true" />仙窍灵材 {sg.materials.apertureMat}</span>
          <span className="sg-mat-chip"><img src={starIconAsset('star_engrave_sand')} className="sg-inline-icon is-sm" alt="" aria-hidden="true" />青/紫星砂 {sg.materials.sandCyan}/{sg.materials.sandViolet}</span>
        </div>
      </section>

      {/* 四阵营心愿单抽屉 */}
      {sheet === 'talents:wishlist' && (
        <InkSheet id="talents:wishlist" title="四阵营心愿单（每阵营选 2 位）" eyebrow="常驻请星台 100% 命中已选心愿">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {REGULAR_FACTIONS.map((faction: GuardianRegularFaction) => {
              const chosen = sg.wishlist[faction];
              const list = STAR_GUARDIANS.filter((g) => g.faction === faction);
              return (
                <div key={faction} className="sg-card">
                  <div className="sg-card-head">
                    <h3>{GUARDIAN_FACTIONS[faction].name}（已选 {chosen.length}/2）</h3>
                  </div>
                  <div className="sg-filters">
                    {list.map((g) => {
                      const on = chosen.includes(g.id);
                      return (
                        <button
                          key={g.id}
                          type="button"
                          className="sg-filter-pill"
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
          <div className="sg-roster-grid">
            {STAR_GUARDIANS.map((g) => (
              <button
                key={g.id}
                type="button"
                className={`sg-slot-box ${sg.venerableTarget === g.id ? 'is-guest' : ''}`}
                onClick={() => { state.setVenerableTarget(g.id); closeSheet(); }}
              >
                <GuardianPortrait id={g.id} rank={sg.owned[g.id]?.rank ?? (g.rarity === 'venerable' ? 2 : 0)} size="sm" />
                <span className="sg-slot-meta">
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
          <p className="sg-sub" style={{ marginBottom: 10 }}>常规大能 60 碎玉直换本体，九转尊者 90 碎玉直换本体，绝不卡死升转！</p>
          <div className="sg-roster-grid">
            {STAR_GUARDIANS.map((g) => {
              const cost = SHARD_EXCHANGE_COST[g.rarity];
              return (
                <div key={g.id} className="sg-hero-card">
                  <div className="sg-hero-top">
                    <GuardianPortrait id={g.id} rank={sg.owned[g.id]?.rank ?? (g.rarity === 'venerable' ? 2 : 0)} size="sm" />
                    <div className="sg-hero-info">
                      <strong>{g.name}</strong>
                      <div className="sg-role-tag">{GUARDIAN_FACTIONS[g.faction].short} · 已有本体 {sg.owned[g.id]?.copies ?? 0}</div>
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

      {/* 请星翻牌结果弹窗 */}
      {reveal && (
        <InkDialog title="请星落成" eyebrow={`${STAR_CALL_POOLS[reveal.pool].name} · ${reveal.count} 连`} onClose={() => setReveal(null)}>
          <div style={{ padding: '4px 16px 16px' }}>
            <div className="sg-reveal-grid">
              {reveal.outcomes.map((o, i) => {
                if (o.kind === 'guardian' && o.guardianId) {
                  const cfg = STAR_GUARDIAN_MAP[o.guardianId];
                  return (
                    <div key={i} className={`sg-reveal-card is-guardian ${o.isVenerable ? 'is-venerable' : ''}`}>
                      <GuardianPortrait id={o.guardianId} rank={o.isVenerable ? 2 : 0} size="md" />
                      <strong>{cfg.name}</strong>
                      <small style={{ color: o.isNew ? '#4fd1c5' : '#f3c86b' }}>
                        {o.isNew ? '新得大能！' : o.convertedShards ? `满转→碎玉+${o.convertedShards}` : '本体魂印 +1'}
                      </small>
                    </div>
                  );
                }
                if (o.kind === 'traces' && o.tracesFaction) {
                  return (
                    <div key={i} className="sg-reveal-card">
                      <img src={factionEmblemAsset(o.tracesFaction)} className="sg-inline-icon is-lg" alt="" aria-hidden="true" />
                      <strong style={{ color: GUARDIAN_FACTIONS[o.tracesFaction].color }}>{GUARDIAN_FACTIONS[o.tracesFaction].short}道痕</strong>
                      <span className="num-tabular">×{o.tracesAmount}</span>
                      {o.bonusLabel && <small style={{ color: '#4fd1c5' }}>{o.bonusLabel}</small>}
                    </div>
                  );
                }
                return (
                  <div key={i} className="sg-reveal-card">
                    <img src={starIconAsset('essence_stone')} className="sg-inline-icon is-lg" alt="" aria-hidden="true" />
                    <strong>占星厚礼</strong>
                    <small>{o.bonusLabel}</small>
                  </div>
                );
              })}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="ink-action" onClick={() => {
                const firstHero = reveal.outcomes.find((o) => o.guardianId)?.guardianId;
                setReveal(null);
                onOpenRoster(firstHero);
              }}>
                查看护道与破转
              </button>
              <button type="button" className="ink-primary" onClick={() => setReveal(null)}>收下</button>
            </div>
          </div>
        </InkDialog>
      )}
    </div>
  );
}
