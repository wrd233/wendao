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
import { guardianPortraitAsset } from '../../../data/towerEcology';
import {
  computeSquadAura,
  effectiveGuardianProgression,
  readStarGuardians,
  unlockedGuardianSlots,
} from '../../../engine/starGuardians/engine';
import { useWorldStore } from '../../../store/worldStore';
import { useSceneUi } from '../../layout/SceneUi';
import { Action, JadeControl, ObjectSlot, SilkScroll } from '../../system';
import '../../../styles/scenes/armory.css';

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
  const fullSquad = sg.activeSquad.length >= slotCap && slotCap > 0;
  const leadName = sg.activeSquad[0] ? STAR_GUARDIAN_MAP[sg.activeSquad[0]]?.name : undefined;

  const activeId = sheet?.startsWith('talents:guardian:')
    ? (sheet.slice('talents:guardian:'.length) as GuardianId)
    : selectedId && sheet === 'talents:guardian-detail'
      ? selectedId
      : null;

  function openDetail(id: GuardianId) {
    setSelectedId(id);
    setDetailTab('rank');
    setPreviewAwakened(null);
    openSheet(`talents:guardian:${id}`);
  }

  function toggleDeploy(id: GuardianId) {
    const live = useWorldStore.getState();
    if (!sg.owned[id] || live.saveEpoch !== state.saveEpoch || unlockedGuardianSlots(live) !== slotCap ||
        readStarGuardians(live).activeSquad.join('|') !== sg.activeSquad.join('|')) return;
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
  const activeDeployed = activeCfg ? sg.activeSquad.includes(activeCfg.id) : false;

  return (
    <div className="wd-roster-stage" data-ui="v16" data-scene="armory" data-local-scroll="">
      {/* Deployed Squad Strip */}
      <section className="wd-roster-squad-card" aria-label="护道出战小队">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--wd-space-8)', flexWrap: 'wrap' }}>
          <div>
            <h3 className="wd-t4 wd-num">
              护道出战小队（{sg.activeSquad.length} / {slotCap} 席） · {aura.label}
            </h3>
            <p className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>
              星台共鸣生效中：基础修为随主角当世境界同步。点任一护道人可破转、养仙蛊、开仙窍与铭刻。
              {loneActive && `「孤星破军」空出 ${Math.max(0, slotCap - sg.activeSquad.length)} 席。`}
            </p>
          </div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--wd-space-4)', flexWrap: 'wrap' }}>
            {Array.from({ length: GUARDIAN_PRESET_LIMIT }, (_, idx) => {
              const preset = sg.presets[idx];
              return (
                <Action
                  key={idx}
                  tone="secondary"
                  size="compact"
                  icon={<Bookmark size={12} aria-hidden="true" />}
                  verb={preset ? preset.name : `存阵${idx + 1}`}
                  onIntent={() =>
                    preset ? state.applyGuardianPreset(idx) : state.saveGuardianPreset(idx, `阵型${idx + 1}`)
                  }
                />
              );
            })}
            {merchantActive && (
              <Action
                tone="secondary"
                size="compact"
                icon={<Coins size={13} aria-hidden="true" />}
                verb={sg.merchantGuestId ? `客卿:${STAR_GUARDIAN_MAP[sg.merchantGuestId].name}` : '聘客卿'}
                onIntent={() => openSheet('talents:merchant-guest')}
              />
            )}
          </div>
        </div>

        <div className="wd-roster-slots">
          {Array.from({ length: slotCap }, (_, i) => {
            const gid = sg.activeSquad[i];
            if (!gid) {
              return (
                <ObjectSlot
                  key={`empty-${i}`}
                  id={`empty-seat-${i}`}
                  name={`第 ${i + 1} 席空闲`}
                  shortName={`第${i + 1}席`}
                  size={64}
                  state="empty"
                  stateLabel="空席"
                  onSelect={onGoCall}
                />
              );
            }
            const cfg = STAR_GUARDIAN_MAP[gid];
            const owned = sg.owned[gid]!;
            const eff = effectiveGuardianProgression(state, owned);
            return (
              <ObjectSlot
                key={gid}
                id={gid}
                name={`${cfg.name}，${GUARDIAN_RANKS[eff.rank].short}`}
                shortName={cfg.name}
                art={guardianPortraitAsset(gid, owned.rank >= 4)}
                grade={cfg.rarity === 'venerable' ? 'mythic' : 'epic'}
                size={64}
                state="equipped"
                stateLabel={GUARDIAN_RANKS[eff.rank].short}
                onSelect={() => openDetail(gid)}
              />
            );
          })}
          {Object.keys(sg.owned).length === 0 && (
            <Action tone="rite" size="compact" verb="去请星台" onIntent={onGoCall} />
          )}
        </div>
      </section>

      {/* Faction Filter via P09 JadeControl */}
      <JadeControl
        kind="single"
        label={`护道名录（已持 ${Object.keys(sg.owned).length}/15）`}
        value={filter}
        options={[
          { value: 'all', label: '全部' },
          { value: 'court', label: GUARDIAN_FACTIONS.court.short },
          { value: 'shadow', label: GUARDIAN_FACTIONS.shadow.short },
          { value: 'domains', label: GUARDIAN_FACTIONS.domains.short },
          { value: 'rogue', label: GUARDIAN_FACTIONS.rogue.short },
          { value: 'venerable', label: GUARDIAN_FACTIONS.venerable.short },
        ]}
        onDraft={setFilter}
      />

      {/* 15-Guardian Cards */}
      <div className="wd-roster-grid">
        {visibleList.map((cfg) => {
          const owned = sg.owned[cfg.id];
          const deployed = sg.activeSquad.includes(cfg.id);
          const readyUp = canPromote(cfg.id);
          const rankDef = owned ? GUARDIAN_RANKS[owned.rank] : null;
          return (
            <article key={cfg.id} className="wd-roster-card" data-deployed={deployed ? 'true' : undefined}>
              <div className="wd-roster-card-head">
                <ObjectSlot
                  id={`roster-${cfg.id}`}
                  name={cfg.name}
                  shortName=""
                  art={guardianPortraitAsset(cfg.id, (owned?.rank ?? 0) >= 4 || cfg.rarity === 'venerable')}
                  grade={cfg.rarity === 'venerable' ? 'mythic' : 'epic'}
                  size={48}
                  state={deployed ? 'equipped' : owned ? 'owned' : 'unowned'}
                  stateLabel={rankDef ? rankDef.short : '未得'}
                  onSelect={() => openDetail(cfg.id)}
                />
                <div style={{ minWidth: 0, display: 'grid', gap: '2px' }}>
                  <strong className="wd-t2">{cfg.name}</strong>
                  <span className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>
                    {GUARDIAN_FACTIONS[cfg.faction].short} · {GUARDIAN_ROLES[cfg.role].short}
                  </span>
                  <span className="wd-t1 wd-num" style={{ color: 'var(--wd-ochre)' }}>
                    {owned ? `本体 ${owned.copies}` : cfg.ultimateName}
                  </span>
                </div>
              </div>

              {owned && !deployed && fullSquad && leadName && (
                <span className="wd-t1" style={{ color: 'var(--wd-loss)' }}>
                  将换下 {leadName}
                </span>
              )}

              <div className="wd-roster-card-actions">
                <Action
                  tone={readyUp ? 'rite' : 'secondary'}
                  size="compact"
                  verb={readyUp ? '破转培养' : owned ? '培养' : '图鉴'}
                  onIntent={() => openDetail(cfg.id)}
                />
                {owned ? (
                  <Action
                    tone={deployed ? 'secondary' : 'battle'}
                    size="compact"
                    verb={deployed ? '撤下' : '上阵'}
                    ariaLabel={
                      deployed
                        ? `撤下${cfg.name}`
                        : fullSquad && leadName
                          ? `${cfg.name}上阵，将换下${leadName}`
                          : `${cfg.name}上阵`
                    }
                    onIntent={() => toggleDeploy(cfg.id)}
                  />
                ) : (
                  <Action tone="link" size="compact" verb="去请星" onIntent={onGoCall} />
                )}
              </div>
            </article>
          );
        })}
      </div>

      {/* Merchant Guest SilkScroll */}
      {sheet === 'talents:merchant-guest' && (
        <SilkScroll
          sheetId="talents:merchant-guest"
          title="聘请客卿"
          eyebrow={`单场 ${MERCHANT_GUEST_COST} 灵石`}
          purpose="roster"
          onClose={closeSheet}
          actions={<Action tone="secondary" size="compact" verb="收起" onIntent={closeSheet} />}
        >
          {sg.merchantGuestId && (
            <Action
              tone="secondary"
              size="compact"
              verb={`辞退 ${STAR_GUARDIAN_MAP[sg.merchantGuestId].name}`}
              onIntent={() => {
                state.hireMerchantGuest(null);
                closeSheet();
              }}
            />
          )}
          <div className="wd-bond-roster-grid">
            {STAR_GUARDIANS.filter((g) => !sg.activeSquad.includes(g.id)).map((g) => (
              <ObjectSlot
                key={g.id}
                id={`guest-${g.id}`}
                name={g.name}
                shortName={g.name}
                art={guardianPortraitAsset(g.id, true)}
                grade="legendary"
                size={64}
                disabled={state.spiritStones < MERCHANT_GUEST_COST}
                onSelect={() => {
                  if (state.hireMerchantGuest(g.id)) closeSheet();
                }}
              />
            ))}
          </div>
        </SilkScroll>
      )}

      {/* Guardian Detail SilkScroll */}
      {activeCfg && sheet === `talents:guardian:${activeCfg.id}` && (
        <SilkScroll
          sheetId={sheet}
          title={`${activeCfg.name} · ${activeCfg.title}`}
          eyebrow={`${GUARDIAN_FACTIONS[activeCfg.faction].name} · ${GUARDIAN_ROLES[activeCfg.role].name}`}
          purpose="roster"
          wide
          onClose={closeSheet}
          actions={
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--wd-space-8)', flexWrap: 'wrap' }}>
              <Action tone="secondary" size="compact" verb="收起" onIntent={closeSheet} />
              {activeOwned ? (
                <Action
                  tone={activeDeployed ? 'secondary' : 'battle'}
                  size="compact"
                  icon={activeDeployed ? <Users size={14} aria-hidden="true" /> : <Swords size={14} aria-hidden="true" />}
                  verb={
                    activeDeployed
                      ? '撤下护道席'
                      : fullSquad && leadName
                        ? `上阵（将换下 ${leadName}）`
                        : '编入出战小队'
                  }
                  onIntent={() => {
                    toggleDeploy(activeCfg.id);
                    closeSheet();
                  }}
                />
              ) : (
                <Action
                  tone="battle"
                  size="compact"
                  icon={<Shield size={14} aria-hidden="true" />}
                  verb="前往请星"
                  onIntent={() => {
                    closeSheet();
                    onGoCall();
                  }}
                />
              )}
            </div>
          }
        >
          <div style={{ display: 'flex', gap: 'var(--wd-space-12)', alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ display: 'grid', gap: 'var(--wd-space-4)', justifyItems: 'center' }}>
              <img
                src={guardianPortraitAsset(activeCfg.id, previewAwakened ?? (activeOwned?.rank ?? 0) >= 4)}
                alt={activeCfg.name}
                style={{ inlineSize: 96, blockSize: 96, borderRadius: 'var(--wd-radius-small)', objectFit: 'cover' }}
                draggable={false}
              />
              <Action
                tone="link"
                size="compact"
                verb={(previewAwakened ?? (activeOwned?.rank ?? 0) >= 4) ? '看常态相' : '赏七转觉醒'}
                onIntent={() => setPreviewAwakened((cur) => !(cur ?? (activeOwned?.rank ?? 0) >= 4))}
              />
            </div>
            <div style={{ flex: 1, minWidth: 180, display: 'grid', gap: 'var(--wd-space-4)' }}>
              <p className="wd-t2">「{activeCfg.tagline}」</p>
              <p className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>
                招牌大招：{activeCfg.ultimateName} — {activeCfg.ultimateDesc}
              </p>
              {activeOwned && activeEff && (
                <p className="wd-t1 wd-num" style={{ color: 'var(--wd-jade)' }}>
                  转数：{GUARDIAN_RANKS[activeOwned.rank].label} · 本世生效：{GUARDIAN_RANKS[activeEff.rank].label} · 本体 {activeOwned.copies}
                </p>
              )}
            </div>
          </div>

          <JadeControl
            kind="single"
            label="养成路径"
            value={detailTab}
            options={[
              { value: 'rank', label: '转数突破' },
              { value: 'gu', label: '本命仙蛊' },
              { value: 'aperture', label: '仙窍联动' },
              { value: 'engrave', label: '道痕铭刻' },
            ]}
            onDraft={setDetailTab}
          />

          {detailTab === 'rank' && (
            <div style={{ display: 'grid', gap: 'var(--wd-space-8)' }}>
              <p className="wd-t2">
                <strong>五转巅峰 · {activeCfg.skill2Name}</strong>：{activeCfg.skill2Desc}
              </p>
              <p className="wd-t2">
                <strong>六转升仙 · {activeCfg.passive3Name}</strong>：{activeCfg.passive3Desc}
              </p>
              {activeOwned && activeOwned.rank < MAX_GUARDIAN_RANK ? (() => {
                const next = GUARDIAN_RANKS[activeOwned.rank + 1];
                const cost = activeCfg.rarity === 'venerable' ? next.venerableCost : next.eliteCost;
                const tracesHave = activeCfg.faction === 'venerable' ? 0 : sg.materials.traces[activeCfg.faction];
                const ok = canPromote(activeCfg.id);
                return (
                  <div className="wd-armory-rail-card">
                    <strong className="wd-t3 wd-num">
                      下一转：{next.label}（×{next.powerMult.toFixed(2)}）
                    </strong>
                    <p className="wd-t1 wd-num" style={{ color: 'var(--wd-quiet)' }}>
                      {cost.copies > 0 ? `同本体 ${activeOwned.copies}/${cost.copies}` : ''}
                      {cost.traces > 0 ? ` · ${GUARDIAN_FACTIONS[activeCfg.faction].short}道痕 ${tracesHave}/${cost.traces}` : ''}
                    </p>
                    <Action
                      tone="rite"
                      size="compact"
                      icon={<Sparkles size={14} aria-hidden="true" />}
                      verb={`破转升至 ${next.short}`}
                      state={ok ? 'idle' : 'disabled'}
                      dataAttrs={{ 'data-star-action': 'promote' }}
                      onIntent={() => state.promoteGuardianRank(activeCfg.id)}
                    />
                  </div>
                );
              })() : (
                <p className="wd-t2" style={{ color: 'var(--wd-quiet)' }}>
                  {activeOwned ? '已修至九转圆满。' : '请先在请星台请下这位大能。'}
                </p>
              )}
            </div>
          )}

          {detailTab === 'gu' && (
            <div style={{ display: 'grid', gap: 'var(--wd-space-8)' }}>
              <strong className="wd-t3 wd-num">
                {activeCfg.natalGu.name}（{activeOwned?.natalGuLevel ?? 0} / {MAX_NATAL_GU_LEVEL} 级）
              </strong>
              {activeOwned && activeOwned.rank >= 4 && activeOwned.natalGuLevel < MAX_NATAL_GU_LEVEL && (() => {
                const step = natalGuStepCost(activeOwned.natalGuLevel);
                const have =
                  step?.tier === 'mortal'
                    ? sg.materials.guMortal
                    : step?.tier === 'immortal'
                      ? sg.materials.guImmortal
                      : sg.materials.guVenerable;
                const label = step?.tier === 'mortal' ? '凡阶精粹' : step?.tier === 'immortal' ? '仙阶精粹' : '尊阶精粹';
                return (
                  <div style={{ display: 'flex', gap: 'var(--wd-space-8)', flexWrap: 'wrap' }}>
                    <Action
                      tone="battle"
                      size="compact"
                      verb="升 1 级"
                      price={`${step?.amount ?? 0} ${label}`}
                      state={!step || have < step.amount ? 'disabled' : 'idle'}
                      onIntent={() => state.upgradeGuardianGu(activeCfg.id, 1)}
                    />
                    <Action
                      tone="secondary"
                      size="compact"
                      verb="连升 5 级"
                      state={!step || have < step.amount ? 'disabled' : 'idle'}
                      onIntent={() => state.upgradeGuardianGu(activeCfg.id, 5)}
                    />
                  </div>
                );
              })()}
              {(!activeOwned || activeOwned.rank < 4) && (
                <p className="wd-t2" style={{ color: 'var(--wd-quiet)' }}>七转大成后开启本命仙蛊。</p>
              )}
            </div>
          )}

          {detailTab === 'aperture' && (
            <div style={{ display: 'grid', gap: 'var(--wd-space-8)' }}>
              <strong className="wd-t3 wd-num">
                {activeCfg.aperture.name}（{activeOwned?.apertureCount ?? 0} / {MAX_APERTURE_COUNT} 格）
              </strong>
              {activeOwned && activeOwned.rank >= 6 && activeOwned.apertureCount < MAX_APERTURE_COUNT && (
                <div style={{ display: 'flex', gap: 'var(--wd-space-8)', flexWrap: 'wrap' }}>
                  <Action
                    tone="battle"
                    size="compact"
                    verb="开启 1 格"
                    price={`${sg.materials.apertureMat}/${APERTURE_CRAFT_COST} 仙窍灵材`}
                    state={sg.materials.apertureMat < APERTURE_CRAFT_COST ? 'disabled' : 'idle'}
                    onIntent={() => state.craftGuardianAperture(activeCfg.id, false)}
                  />
                  {sg.materials.apertureSelectScrolls > 0 && (
                    <Action
                      tone="secondary"
                      size="compact"
                      verb={`用自选秘卷 (${sg.materials.apertureSelectScrolls})`}
                      onIntent={() => state.craftGuardianAperture(activeCfg.id, true)}
                    />
                  )}
                </div>
              )}
              {(!activeOwned || activeOwned.rank < 6) && (
                <p className="wd-t2" style={{ color: 'var(--wd-quiet)' }}>八转大能后开启仙窍联动。</p>
              )}
            </div>
          )}

          {detailTab === 'engrave' && (
            <div style={{ display: 'grid', gap: 'var(--wd-space-8)' }}>
              <strong className="wd-t3 wd-num">
                道痕铭刻（{activeOwned?.engraveLevel ?? 0} / {MAX_ENGRAVE_LEVEL} 刻）
              </strong>
              {activeOwned && activeOwned.rank >= 7 && (
                <div style={{ display: 'flex', gap: 'var(--wd-space-8)', flexWrap: 'wrap' }}>
                  {activeOwned.engraveLevel < MAX_ENGRAVE_LEVEL && (() => {
                    const step = engraveStepCost(activeOwned.engraveLevel);
                    const have = step?.tier === 'cyan' ? sg.materials.sandCyan : sg.materials.sandViolet;
                    const label = step?.tier === 'cyan' ? '青星砂' : '紫星砂';
                    return (
                      <>
                        <Action
                          tone="battle"
                          size="compact"
                          verb="铭刻 +1"
                          price={`${step?.amount ?? 0} ${label}`}
                          state={!step || have < step.amount ? 'disabled' : 'idle'}
                          onIntent={() => state.engraveGuardian(activeCfg.id, 1)}
                        />
                        <Action
                          tone="secondary"
                          size="compact"
                          verb="+5 刻"
                          state={!step || have < step.amount ? 'disabled' : 'idle'}
                          onIntent={() => state.engraveGuardian(activeCfg.id, 5)}
                        />
                      </>
                    );
                  })()}
                  {activeOwned.engraveLevel > 0 && (
                    <Action
                      tone="secondary"
                      size="compact"
                      icon={<RotateCcw size={13} aria-hidden="true" />}
                      verb={`洗点 (${ENGRAVE_RESPEC_STONES}石)`}
                      state={state.spiritStones < ENGRAVE_RESPEC_STONES ? 'disabled' : 'idle'}
                      onIntent={() => state.resetGuardianEngrave(activeCfg.id)}
                    />
                  )}
                </div>
              )}
              {(!activeOwned || activeOwned.rank < 7) && (
                <p className="wd-t2" style={{ color: 'var(--wd-quiet)' }}>九转一重后开启道痕铭刻。</p>
              )}
            </div>
          )}
        </SilkScroll>
      )}
    </div>
  );
}
