import { useState } from 'react';
import { Bookmark, Coins, RotateCcw, Shield, Sparkles, Swords, Users } from 'lucide-react';
import {
  APERTURE_CRAFT_COST,
  ENGRAVE_RESPEC_STONES,
  GUARDIAN_FACTIONS,
  GUARDIAN_PRESET_LIMIT,
  GUARDIAN_RANKS,
  GUARDIAN_ROLES,
  MAX_APERTURE_COUNT,
  MAX_ENGRAVE_LEVEL,
  MAX_GUARDIAN_RANK,
  MAX_NATAL_GU_LEVEL,
  MERCHANT_GUEST_COST,
  STAR_GUARDIANS,
  STAR_GUARDIAN_MAP,
  engraveStepCost,
  natalGuStepCost,
  type GuardianFaction,
  type GuardianId,
} from '../../../data/starGuardians';
import {
  canClaimStarterGuardian,
  computeSquadAura,
  effectiveGuardianProgression,
  readStarGuardians,
  unlockedGuardianSlots,
} from '../../../engine/starGuardians/engine';
import { getEffectiveCapsWithDao } from '../../../engine/realmCapEngine';
import { CapOverrideBadge } from '../../playerLoop/CapOverrideBadge';
import { factionEmblemAsset, guardianUltAsset, starIconAsset } from '../../../data/towerEcology';
import { useWorldStore } from '../../../store/worldStore';
import { InkSheet } from '../../modals/InkSheet';
import { useSceneUi } from '../../layout/SceneUi';
import { GuardianPortrait } from './GuardianPortrait';

interface StarGuardianRosterProps {
  initialGuardianId?: GuardianId | null;
  onGoCall: () => void;
}

type DetailTab = 'rank' | 'gu' | 'aperture' | 'engrave';

export function StarGuardianRoster({ initialGuardianId, onGoCall }: StarGuardianRosterProps) {
  const state = useWorldStore();
  const sg = readStarGuardians(state);
  const { sheet, openSheet, closeSheet } = useSceneUi();
  const [filter, setFilter] = useState<'all' | GuardianFaction>('all');
  const [detailTab, setDetailTab] = useState<DetailTab>('rank');
  const [selectedId, setSelectedId] = useState<GuardianId | null>(initialGuardianId ?? null);
  const [previewAwakened, setPreviewAwakened] = useState<boolean | null>(null);

  const slotCap = unlockedGuardianSlots(state);
  const aura = computeSquadAura(
    sg.activeSquad.map((id) => ({ faction: STAR_GUARDIAN_MAP[id].faction })),
    sg.activeReflections,
  );
  const merchantActive = sg.activeReflections.includes('merchant');
  const loneActive = sg.activeReflections.includes('sword_lone');

  const activeId = sheet?.startsWith('talents:guardian:')
    ? (sheet.slice('talents:guardian:'.length) as GuardianId)
    : selectedId && sheet === 'talents:guardian-detail' ? selectedId : null;

  function openDetail(id: GuardianId) {
    setSelectedId(id);
    setDetailTab('rank');
    setPreviewAwakened(null);
    openSheet(`talents:guardian:${id}`);
  }

  function toggleDeploy(id: GuardianId) {
    if (!sg.owned[id]) return;
    if (sg.activeSquad.includes(id)) {
      state.setActiveGuardians(sg.activeSquad.filter((x) => x !== id));
    } else {
      const next = sg.activeSquad.length >= slotCap ? [...sg.activeSquad.slice(1), id] : [...sg.activeSquad, id];
      state.setActiveGuardians(next);
    }
  }

  function canPromote(id: GuardianId): boolean {
    const owned = sg.owned[id];
    if (!owned || owned.rank >= MAX_GUARDIAN_RANK) return false;
    const cfg = STAR_GUARDIAN_MAP[id];
    const next = GUARDIAN_RANKS[owned.rank + 1];
    const cost = cfg.rarity === 'venerable' ? next.venerableCost : next.eliteCost;
    if (owned.copies < cost.copies) return false;
    if (cost.traces > 0 && cfg.faction !== 'venerable' && sg.materials.traces[cfg.faction] < cost.traces) return false;
    return true;
  }

  const visibleList = STAR_GUARDIANS.filter((g) => filter === 'all' || g.faction === filter);
  const activeCfg = activeId ? STAR_GUARDIAN_MAP[activeId] : null;
  const activeOwned = activeId ? sg.owned[activeId] : undefined;
  const activeEff = activeOwned ? effectiveGuardianProgression(state, activeOwned) : null;

  return (
    <div className="sg-panel" data-local-scroll>
      {/* 出战小队与星台共鸣栏 */}
      <section className="sg-card">
        <div className="sg-card-head">
          <div>
            <h3>护道出战小队（{sg.activeSquad.length} / {slotCap} 席） · {aura.label}</h3>
            <p className="sg-sub">
              星台共鸣生效中：所有护道人基础修为自动同步主角当世境界，抽到当天即可直接上锁妖塔！
              {loneActive && ` 当前「孤星破军」空出 ${Math.max(0, slotCap - sg.activeSquad.length)} 席，主角增伤 +${Math.max(0, slotCap - sg.activeSquad.length) * 32}%！`}
            </p>
            <div style={{ marginTop: 6, display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              {(() => {
                const caps = getEffectiveCapsWithDao(state);
                return (
                  <CapOverrideBadge
                    line={caps.lines.guardian}
                    realmName={caps.realm.realmName}
                    compact
                    theme="ink"
                  />
                );
              })()}
              {canClaimStarterGuardian(state) && (
                <button
                  type="button"
                  className="ink-primary glow-gold-ready"
                  onClick={() => openSheet('shell:starter-guardian')}
                >
                  免费 3 选 1 领首发护道人 + 10 抽
                </button>
              )}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {Array.from({ length: GUARDIAN_PRESET_LIMIT }, (_, idx) => {
              const preset = sg.presets[idx];
              return (
                <button
                  key={idx}
                  type="button"
                  className="ink-action"
                  style={{ fontSize: 12, padding: '4px 8px' }}
                  onClick={() => (preset ? state.applyGuardianPreset(idx) : state.saveGuardianPreset(idx, `阵型${idx + 1}`))}
                  onContextMenu={(e) => { e.preventDefault(); state.saveGuardianPreset(idx, `阵型${idx + 1}`); }}
                  title={preset ? '点击切换，右键覆写保存当前小队' : '点击保存当前小队为预设'}
                >
                  <Bookmark size={12} aria-hidden />{preset ? preset.name : `存阵${idx + 1}`}
                </button>
              );
            })}
            {merchantActive && (
              <button type="button" className="ink-action" onClick={() => openSheet('talents:merchant-guest')}>
                <Coins size={13} aria-hidden />{sg.merchantGuestId ? `客卿:${STAR_GUARDIAN_MAP[sg.merchantGuestId].name}` : '雇满配客卿'}
              </button>
            )}
          </div>
        </div>

        <div className="sg-squad-strip">
          {Array.from({ length: slotCap }, (_, i) => {
            const gid = sg.activeSquad[i];
            if (!gid) {
              return (
                <button key={i} type="button" className="sg-slot-box is-empty" onClick={onGoCall}>
                  第 {i + 1} 席空闲 · 点击去请星或下方点上阵
                </button>
              );
            }
            const cfg = STAR_GUARDIAN_MAP[gid];
            const owned = sg.owned[gid]!;
            const eff = effectiveGuardianProgression(state, owned);
            return (
              <button key={gid} type="button" className="sg-slot-box" onClick={() => openDetail(gid)}>
                <GuardianPortrait id={gid} rank={owned.rank} size="sm" />
                <span className="sg-slot-meta">
                  <strong>{cfg.name}</strong>
                  <small>{GUARDIAN_RANKS[eff.rank].short}{eff.guLevel > 0 ? ` · 蛊+${eff.guLevel}` : ''}</small>
                </span>
              </button>
            );
          })}
          {merchantActive && sg.merchantGuestId && (
            <button type="button" className="sg-slot-box is-guest" onClick={() => openSheet('talents:merchant-guest')}>
              <GuardianPortrait id={sg.merchantGuestId} rank={4} size="sm" />
              <span className="sg-slot-meta">
                <strong>{STAR_GUARDIAN_MAP[sg.merchantGuestId].name}（客卿）</strong>
                <small>七转 · 仙蛊20级</small>
              </span>
            </button>
          )}
        </div>
      </section>

      {/* 阵营筛选 */}
      <div className="sg-filters" role="group" aria-label="阵营筛选">
        <button type="button" className="sg-filter-pill" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>
          全部大能 ({Object.keys(sg.owned).length}/15)
        </button>
        {(['court', 'shadow', 'domains', 'rogue', 'venerable'] as const).map((f) => (
          <button key={f} type="button" className="sg-filter-pill sg-inline-row" aria-pressed={filter === f} onClick={() => setFilter(f)}>
            <img src={factionEmblemAsset(f)} className="sg-inline-icon is-sm" alt="" aria-hidden="true" />
            <span>{GUARDIAN_FACTIONS[f].name}</span>
          </button>
        ))}
      </div>

      {/* 15 位护道人名录卡片 */}
      <div className="sg-roster-grid">
        {visibleList.map((cfg) => {
          const owned = sg.owned[cfg.id];
          const deployed = sg.activeSquad.includes(cfg.id);
          const readyUp = canPromote(cfg.id);
          const rankDef = owned ? GUARDIAN_RANKS[owned.rank] : null;
          return (
            <article key={cfg.id} className={`sg-hero-card ${deployed ? 'is-deployed' : ''} ${owned ? '' : 'is-unowned'}`}>
              <div className="sg-hero-top" onClick={() => openDetail(cfg.id)}>
                <GuardianPortrait id={cfg.id} rank={owned?.rank ?? (cfg.rarity === 'venerable' ? 2 : 0)} size="md" owned={!!owned} />
                <div className="sg-hero-info">
                  <div className="sg-hero-name-row">
                    <strong>{cfg.name}</strong>
                    <span className="sg-rank-badge">{rankDef ? rankDef.short : '未请星'}</span>
                    {readyUp && <span className="star-tab-dot" title="可破转升阶" />}
                  </div>
                  <div className="sg-role-tag sg-inline-row">
                    <img src={factionEmblemAsset(cfg.faction)} className="sg-inline-icon is-xs" alt="" aria-hidden="true" />
                    <span>{GUARDIAN_FACTIONS[cfg.faction].short} · {GUARDIAN_ROLES[cfg.role].short} · {cfg.path}</span>
                  </div>
                  <div className="sg-hero-stats num-tabular" style={{ marginTop: 4 }}>
                    {owned ? (
                      <>
                        <span>本体 {owned.copies}</span>
                        {owned.rank >= 4 && <span>仙蛊 {owned.natalGuLevel}/30</span>}
                        {owned.rank >= 6 && <span>仙窍 {owned.apertureCount}/9</span>}
                        {owned.rank >= 7 && <span>道痕 {owned.engraveLevel}/60</span>}
                      </>
                    ) : (
                      <span>{cfg.ultimateName}</span>
                    )}
                  </div>
                </div>
              </div>
              <p className="sg-sub" style={{ margin: 0 }}>{cfg.tagline}</p>
              <div className="sg-hero-actions">
                <button type="button" className="ink-action" onClick={() => openDetail(cfg.id)}>
                  {readyUp ? '破转 / 养成' : '详情'}
                </button>
                {owned ? (
                  <button
                    type="button"
                    className={deployed ? 'ink-action' : 'ink-primary'}
                    onClick={() => toggleDeploy(cfg.id)}
                  >
                    {deployed ? '撤下' : '上阵'}
                  </button>
                ) : (
                  <button type="button" className="ink-action" onClick={onGoCall}>去请星</button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {/* 商道雇客卿抽屉 */}
      {sheet === 'talents:merchant-guest' && (
        <InkSheet id="talents:merchant-guest" title="财星照命 · 重金聘请满配客卿" eyebrow={`单场 ${MERCHANT_GUEST_COST} 灵石 · 七转 20 级本命仙蛊体验`}>
          <p className="sg-sub" style={{ marginBottom: 10 }}>哪怕卡池还没抽到，也能花灵石临时租来打下一场锁妖塔试玩破关！</p>
          {sg.merchantGuestId && (
            <button type="button" className="ink-action" style={{ marginBottom: 10 }} onClick={() => { state.hireMerchantGuest(null); closeSheet(); }}>
              辞退当前客卿（{STAR_GUARDIAN_MAP[sg.merchantGuestId].name}）
            </button>
          )}
          <div className="sg-roster-grid">
            {STAR_GUARDIANS.filter((g) => !sg.activeSquad.includes(g.id)).map((g) => (
              <button
                key={g.id}
                type="button"
                className="sg-slot-box"
                disabled={state.spiritStones < MERCHANT_GUEST_COST}
                onClick={() => { if (state.hireMerchantGuest(g.id)) closeSheet(); }}
              >
                <GuardianPortrait id={g.id} rank={4} size="sm" />
                <span className="sg-slot-meta">
                  <strong>{g.name}</strong>
                  <small>{GUARDIAN_ROLES[g.role].short} · {g.ultimateName}</small>
                </span>
              </button>
            ))}
          </div>
        </InkSheet>
      )}

      {/* 护道人详情与四层质变养成抽屉 */}
      {activeCfg && sheet === `talents:guardian:${activeCfg.id}` && (
        <InkSheet
          id={sheet}
          title={`${activeCfg.name} · ${activeCfg.title}`}
          eyebrow={`${GUARDIAN_FACTIONS[activeCfg.faction].name} · ${GUARDIAN_ROLES[activeCfg.role].name} · ${activeCfg.path}`}
          wide
        >
          <div
            className="sg-detail-ult-banner"
            style={{ backgroundImage: `url("${guardianUltAsset(activeCfg.id)}")` }}
          >
            <div className="sg-detail-ult-scrim">
              <span className="sg-inline-row">
                <img src={factionEmblemAsset(activeCfg.faction)} className="sg-inline-icon" alt="" aria-hidden="true" />
                <strong>招牌大招 · {activeCfg.ultimateName}</strong>
              </span>
              <small>{activeCfg.title} · {activeCfg.path}</small>
            </div>
          </div>

          <div className="sg-detail-head">
            <div className="sg-detail-portrait-col">
              <GuardianPortrait
                id={activeCfg.id}
                rank={activeOwned?.rank ?? (activeCfg.rarity === 'venerable' ? 2 : 0)}
                awakened={previewAwakened ?? ((activeOwned?.rank ?? 0) >= 4)}
                size="lg"
                owned={!!activeOwned}
              />
              <button
                type="button"
                className="sg-portrait-toggle"
                onClick={() => setPreviewAwakened((cur) => !(cur ?? ((activeOwned?.rank ?? 0) >= 4)))}
              >
                {(previewAwakened ?? ((activeOwned?.rank ?? 0) >= 4)) ? '看常态相' : '赏七转觉醒'}
              </button>
            </div>
            <div style={{ flex: 1 }}>
              <p style={{ margin: '0 0 6px', fontSize: 13, lineHeight: 1.55 }}>{activeCfg.tagline}</p>
              <p className="sg-sub" style={{ margin: 0 }}>AI 特点：{activeCfg.aiStyle}</p>
              {activeOwned && activeEff && (
                <div className="sg-hero-stats num-tabular" style={{ marginTop: 8 }}>
                  <span>完整转数：{GUARDIAN_RANKS[activeOwned.rank].label}</span>
                  <span>本世生效：{GUARDIAN_RANKS[activeEff.rank].label}{activeEff.sealed ? '（随境界逐段解封）' : '（全开）'}</span>
                  <span>持有本体：{activeOwned.copies}</span>
                </div>
              )}
            </div>
          </div>

          <div className="sg-detail-tabs" role="tablist">
            {([
              ['rank', 'L1 转数突破', null],
              ['gu', 'L2 本命仙蛊', 'natal_gu_core'],
              ['aperture', 'L3 仙窍联动', 'aperture_seal'],
              ['engrave', 'L4 道痕铭刻', 'star_engrave_sand'],
            ] as const).map(([id, label, iconId]) => (
              <button key={id} type="button" role="tab" aria-selected={detailTab === id} className="sg-inline-row is-center" onClick={() => setDetailTab(id)}>
                {iconId && <img src={starIconAsset(iconId)} className="sg-inline-icon is-sm" alt="" aria-hidden="true" />}
                <span>{label}</span>
              </button>
            ))}
          </div>

          {/* L1 转数突破 */}
          {detailTab === 'rank' && (
            <div>
              <div className="sg-milestone-list">
                <div className="sg-milestone is-lit">
                  <strong>招牌大招 · {activeCfg.ultimateName}</strong>
                  <p>{activeCfg.ultimateDesc}</p>
                </div>
                <div className={`sg-milestone ${(activeOwned?.rank ?? -1) >= 1 ? 'is-lit' : ''}`}>
                  <strong>五转巅峰解锁 · {activeCfg.skill2Name}</strong>
                  <p>{activeCfg.skill2Desc}</p>
                </div>
                <div className={`sg-milestone ${(activeOwned?.rank ?? -1) >= 2 ? 'is-lit' : ''}`}>
                  <strong>六转升仙解锁 · {activeCfg.passive3Name}</strong>
                  <p>{activeCfg.passive3Desc}</p>
                </div>
              </div>
              {activeOwned && activeOwned.rank < MAX_GUARDIAN_RANK ? (() => {
                const next = GUARDIAN_RANKS[activeOwned.rank + 1];
                const cost = activeCfg.rarity === 'venerable' ? next.venerableCost : next.eliteCost;
                const tracesHave = activeCfg.faction === 'venerable' ? 0 : sg.materials.traces[activeCfg.faction];
                const ok = canPromote(activeCfg.id);
                return (
                  <div className="sg-card">
                    <div className="sg-card-head">
                      <div>
                        <h3>下一转：{next.label}（战力倍率 ×{next.powerMult.toFixed(2)}）</h3>
                        <p className="sg-sub">{next.unlockNote}</p>
                      </div>
                      <button
                        type="button"
                        className={ok ? 'ink-primary' : 'ink-action'}
                        disabled={!ok}
                        data-star-action="promote"
                        onClick={() => state.promoteGuardianRank(activeCfg.id)}
                      >
                        <Sparkles size={14} aria-hidden />破转升至 {next.short}
                      </button>
                    </div>
                    <div className="sg-mat-strip num-tabular">
                      {cost.copies > 0 && <span className="sg-mat-chip">同本体 {activeOwned.copies}/{cost.copies}</span>}
                      {cost.traces > 0 && <span className="sg-mat-chip">{GUARDIAN_FACTIONS[activeCfg.faction].short}道痕 {tracesHave}/{cost.traces}</span>}
                    </div>
                  </div>
                );
              })() : (
                <p className="sg-sub">{activeOwned ? '已修至九转圆满无缺！' : '请先在「请星台」请下这位大能。'}</p>
              )}
            </div>
          )}

          {/* L2 本命仙蛊 */}
          {detailTab === 'gu' && (
            <div>
              <div className="sg-card-head">
                <h3>{activeCfg.natalGu.name}（{activeOwned?.natalGuLevel ?? 0} / {MAX_NATAL_GU_LEVEL} 级）</h3>
                {activeOwned && activeOwned.rank >= 4 && activeOwned.natalGuLevel < MAX_NATAL_GU_LEVEL && (() => {
                  const step = natalGuStepCost(activeOwned.natalGuLevel);
                  const have = step?.tier === 'mortal' ? sg.materials.guMortal
                    : step?.tier === 'immortal' ? sg.materials.guImmortal : sg.materials.guVenerable;
                  const label = step?.tier === 'mortal' ? '凡阶精粹' : step?.tier === 'immortal' ? '仙阶精粹' : '尊阶精粹';
                  return (
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button type="button" className="ink-primary" disabled={!step || have < step.amount}
                        onClick={() => state.upgradeGuardianGu(activeCfg.id, 1)}>
                        升 1 级（{step?.amount} {label}）
                      </button>
                      <button type="button" className="ink-action" disabled={!step || have < step.amount}
                        onClick={() => state.upgradeGuardianGu(activeCfg.id, 5)}>
                        连升 5 级
                      </button>
                    </div>
                  );
                })()}
              </div>
              {(!activeOwned || activeOwned.rank < 4) && <p className="sg-sub">护道人晋升至【七转大成】后解锁本命仙蛊。</p>}
              <div className="sg-milestone-list">
                {activeCfg.natalGu.milestones.map((m) => (
                  <div key={m.level} className={`sg-milestone ${(activeOwned?.natalGuLevel ?? 0) >= m.level ? 'is-lit' : ''}`}>
                    <strong>+{m.level} 级质变 · {m.title}</strong>
                    <p>{m.summary}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* L3 仙窍联动 */}
          {detailTab === 'aperture' && (
            <div>
              <div className="sg-card-head">
                <h3>{activeCfg.aperture.name}（{activeOwned?.apertureCount ?? 0} / {MAX_APERTURE_COUNT} 格）</h3>
                {activeOwned && activeOwned.rank >= 6 && activeOwned.apertureCount < MAX_APERTURE_COUNT && (
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button type="button" className="ink-primary" disabled={sg.materials.apertureMat < APERTURE_CRAFT_COST}
                      onClick={() => state.craftGuardianAperture(activeCfg.id, false)}>
                      开启 1 格（{sg.materials.apertureMat}/{APERTURE_CRAFT_COST} 仙窍灵材）
                    </button>
                    {sg.materials.apertureSelectScrolls > 0 && (
                      <button type="button" className="ink-action" onClick={() => state.craftGuardianAperture(activeCfg.id, true)}>
                        用自选秘卷 ({sg.materials.apertureSelectScrolls})
                      </button>
                    )}
                  </div>
                )}
              </div>
              {(!activeOwned || activeOwned.rank < 6) && <p className="sg-sub">护道人晋升至【八转大能】后解锁仙窍联动（材料产自洞府与闭关）。</p>}
              <div className="sg-milestone-list">
                <div className={`sg-milestone ${(activeOwned?.apertureCount ?? 0) >= 3 ? 'is-lit' : ''}`}>
                  <strong>3 格联动 · {activeCfg.aperture.tier3.title}</strong>
                  <p>{activeCfg.aperture.tier3.summary}</p>
                </div>
                <div className={`sg-milestone ${(activeOwned?.apertureCount ?? 0) >= 9 ? 'is-lit' : ''}`}>
                  <strong>9 格圆满 · {activeCfg.aperture.tier9.title}</strong>
                  <p>{activeCfg.aperture.tier9.summary}</p>
                </div>
              </div>
            </div>
          )}

          {/* L4 道痕铭刻 */}
          {detailTab === 'engrave' && (
            <div>
              <div className="sg-card-head">
                <h3>道痕铭刻（{activeOwned?.engraveLevel ?? 0} / {MAX_ENGRAVE_LEVEL} 刻）</h3>
                {activeOwned && activeOwned.rank >= 7 && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {activeOwned.engraveLevel < MAX_ENGRAVE_LEVEL && (() => {
                      const step = engraveStepCost(activeOwned.engraveLevel);
                      const have = step?.tier === 'cyan' ? sg.materials.sandCyan : sg.materials.sandViolet;
                      const label = step?.tier === 'cyan' ? '青星砂' : '紫星砂';
                      return (
                        <>
                          <button type="button" className="ink-primary" disabled={!step || have < step.amount}
                            onClick={() => state.engraveGuardian(activeCfg.id, 1)}>
                            铭刻 +1（{step?.amount} {label}）
                          </button>
                          <button type="button" className="ink-action" disabled={!step || have < step.amount}
                            onClick={() => state.engraveGuardian(activeCfg.id, 5)}>
                            +5 刻
                          </button>
                        </>
                      );
                    })()}
                    {activeOwned.engraveLevel > 0 && (
                      <button type="button" className="ink-action" disabled={state.spiritStones < ENGRAVE_RESPEC_STONES}
                        onClick={() => state.resetGuardianEngrave(activeCfg.id)}>
                        <RotateCcw size={13} aria-hidden />无损洗点（{ENGRAVE_RESPEC_STONES}灵石全返星砂）
                      </button>
                    )}
                  </div>
                )}
              </div>
              {(!activeOwned || activeOwned.rank < 7) && <p className="sg-sub">护道人晋升至【九转一重】后解锁道痕铭刻，支持 100% 无损洗点。</p>}
              <div className="sg-milestone-list">
                <div className={`sg-milestone ${(activeOwned?.engraveLevel ?? 0) >= 30 ? 'is-lit' : ''}`}>
                  <strong>30 刻强化 · {activeCfg.engrave.e30.title}</strong>
                  <p>{activeCfg.engrave.e30.summary}</p>
                </div>
                <div className={`sg-milestone ${(activeOwned?.engraveLevel ?? 0) >= 60 ? 'is-lit' : ''}`}>
                  <strong>60 刻终极 · {activeCfg.engrave.e60.title}</strong>
                  <p>{activeCfg.engrave.e60.summary}</p>
                </div>
              </div>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
            {activeOwned && (
              <button type="button" className="ink-primary" onClick={() => { toggleDeploy(activeCfg.id); closeSheet(); }}>
                {sg.activeSquad.includes(activeCfg.id) ? <><Users size={14} aria-hidden /> 撤下护道席</> : <><Swords size={14} aria-hidden /> 编入出战小队</>}
              </button>
            )}
            {!activeOwned && (
              <button type="button" className="ink-primary" onClick={() => { closeSheet(); onGoCall(); }}>
                <Shield size={14} aria-hidden />前往请星
              </button>
            )}
          </div>
        </InkSheet>
      )}
    </div>
  );
}
