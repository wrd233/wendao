import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Gem, Lock, Sparkles, Unlock, Zap } from 'lucide-react';
import { REALMS } from '../../data/realms';
import { INSCRIPTIONS, INSCRIPTION_MAP, REFINING_TIERS, REFINING_TIER_MAP } from '../../data/refining';
import { REFORGE_AFFIXES, REFORGE_GRADES, affixValue } from '../../data/gearDepth';
import { SWORD_SPIRITS, type SwordSpiritId } from '../../data/swordDao';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { inscriptionMechanism } from '../../engine/gearMechanisms';
import { InscriptionSignature } from './tower/BuildRibbon';
import { canLockAffix, immortalReforgeQuote, reforgeCost } from '../../engine/gearDepthEngine';
import { gearReforgeUnlocked } from '../../engine/progressionUnlocks';
import { relicSpiritLevel } from '../../engine/progressionEngine';
import { canBeginRefining, refiningCosts, type RefiningPayment } from '../../engine/refiningEngine';
import { CURRENCY_LOOPS } from '../../engine/equipmentDisclosure';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import { formatNumber } from '../../utils/format';
import { TermText } from '../glossary/TermText';
import { useSceneUi } from '../layout/SceneUi';
import { StoryRichText } from '../gameUi';
import { resolveUnifiedAsset, resolveUnifiedItemArt } from '../../data/unifiedArtManifest';
import { Action, JadeControl, JadeLedger, ObjectSlot, OneLine, SceneSeal, SilkScroll } from '../system';
import '../../styles/scenes/armory.css';

function unifiedSrc(path: string): string {
  return `${import.meta.env.BASE_URL}${path.replace(/^\//, '')}`;
}

function refiningHeroImage(relicId: string): string {
  return unifiedSrc(resolveUnifiedItemArt('relic', relicId).src);
}

function refiningRingImage(tierId: string): string {
  return unifiedSrc(resolveUnifiedAsset('refining', tierId).src);
}

export function RefiningPanel() {
  const state = useGameStore();
  const { sheet, openSheet, closeSheet, embeddedInDomain, returnToHub } = useSceneUi();
  const [hallTab, setHallTab] = useState<'inscribe' | 'reforge' | 'spirit'>('inscribe');
  const [forge, setForge] = useState<typeof import('../swordDeck/refiningEmber')>();
  const [lostSlip, setLostSlip] = useState(false);
  const [selected, setSelected] = useState('');
  const [tierId, setTierId] = useState(REFINING_TIERS[0].id);
  const tier = REFINING_TIER_MAP[tierId];
  const relicId = state.ownedRelics.includes(selected) ? selected : state.equippedRelics[0] ?? state.ownedRelics[0] ?? '';
  const relic = RELIC_MAP[relicId];
  const original = state.relicInscriptions[relicId];
  const spiritLevel = relicSpiritLevel(state.relicSpiritExp[relicId] ?? 0);
  const cost = refiningCosts(state, tier);
  const affixes = state.relicAffixes[relicId];
  const pendingRoll = state.pendingRelicRoll?.relicId === relicId ? state.pendingRelicRoll.affixes : null;
  const reforgeUnlocked = !!relic && gearReforgeUnlocked(state, relicId);
  const washPrice = relic && reforgeUnlocked ? reforgeCost(relicId, state) : null;
  const immortalWash = washPrice ? immortalReforgeQuote(state) : null;
  const lockAllowed = !!relic && canLockAffix(state, relicId);
  const lockedIdx = state.relicLockedAffix[relicId];
  const boundSpirit = state.boundSwordSpirits[relicId];

  useEffect(() => {
    let present = true;
    import('../swordDeck/refiningEmber').then(
      (api) => { if (present) setForge(api); },
      () => { if (present) setLostSlip(true); },
    );
    return () => { present = false; };
  }, []);

  const embers = useMemo(
    () => forge?.readEmbers(state) ?? 0,
    [forge, state.refiningResult, !!state.refiningTrial, state.saveStatus, state.saveEpoch],
  );

  function begin(payment: RefiningPayment) {
    const latest = useGameStore.getState();
    if ((!forge && tier.id !== 'silver') || latest.saveEpoch !== state.saveEpoch || latest.saveStatus !== 'ready' ||
      !canBeginRefining(latest, relicId, tier, payment)) return;
    forge?.settlePending(latest);
    latest.beginRefinement(relicId, tier.id, payment);
    if (useGameStore.getState().refiningTrial) {
      if (forge) setLostSlip(!forge.observeHighRefining());
      closeSheet();
    }
  }

  return (
    <section className="wd-subhall-stage" data-ui="v16" data-scene="armory" data-subhall="refining" aria-label="铭纹殿">
      {!embeddedInDomain && (
        <SceneSeal title="铭纹殿" back={{ label: '返回', onBack: returnToHub }} />
      )}

      <div className="wd-scroll-layout">
        <div className="wd-subhall-backdrop" aria-hidden="true">
          <picture>
            <source media="(max-aspect-ratio: 1/1)" srcSet="/art/scene-alchemy-p.webp" />
            <img className="wd-subhall-backdrop-art" src="/art/scene-alchemy.webp" alt="" />
          </picture>
          <div className="wd-subhall-backdrop-veil" />
        </div>

        <aside className="wd-scroll-left wd-subhall-rail-offset" data-local-scroll="" aria-label="引雷工具">
          <div className="wd-subhall-card">
            <span className="wd-t1" style={{ color: 'var(--wd-ochre)', fontWeight: 700 }}>铭纹殿工具</span>
            <Action
              tone="secondary"
              size="compact"
              fullWidth
              icon={<Zap size={15} aria-hidden="true" />}
              verb={`雷劫：${tier.name}`}
              onIntent={() => openSheet('refining:tiers')}
            />
            <Action
              tone="secondary"
              size="compact"
              fullWidth
              icon={<BookOpen size={15} aria-hidden="true" />}
              verb="十二铭文图谱"
              onIntent={() => openSheet('refining:affixes')}
            />
            <Action
              tone="secondary"
              size="compact"
              fullWidth
              verb="换一件法宝"
              onIntent={() => openSheet('refining:relics')}
            />
          </div>
        </aside>

        <div className="wd-scroll-center">
          <div className="wd-subhall-scroll" data-local-scroll="">
            <div className="wd-subhall-card">
              <div className="wd-subhall-card-head">
                <span className="wd-subhall-tag wd-num" data-tone="aster">
                  <Zap size={13} aria-hidden="true" />已淬 {Object.keys(state.relicInscriptions).length}
                  {lostSlip ? ' · 剑匣未能留印' : embers > 0 ? ` · 劫雷余烬 ${embers}` : ''}
                </span>
                <div style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap' }}>
                  <Action tone="secondary" size="compact" verb={`雷劫·${tier.name}`} onIntent={() => openSheet('refining:tiers')} />
                  <Action tone="secondary" size="compact" verb="十二铭文图谱" onIntent={() => openSheet('refining:affixes')} />
                </div>
              </div>

              <JadeControl
                kind="single"
                label="铭纹殿三重玄法"
                value={hallTab}
                options={[
                  { value: 'inscribe', label: '引雷淬纹' },
                  { value: 'reforge', label: '词条洗练', subLabel: pendingRoll ? '待择新词' : undefined },
                  { value: 'spirit', label: '器灵共鸣' },
                ]}
                onDraft={setHallTab}
              />
            </div>

            {hallTab === 'inscribe' && (
              <div className="wd-subhall-card">
                {relic ? (
                  <>
                    <div className="wd-subhall-hero-box">
                      <button
                        type="button"
                        className="wd-subhall-altar-btn"
                        data-gear="altar"
                        onClick={() => openSheet('refining:relics')}
                        aria-label={`选择承雷法宝，当前 ${relic.name}`}
                      >
                        <img className="wd-subhall-altar-ring" src={refiningRingImage(tier.id)} alt="" aria-hidden="true" />
                        <img className="wd-subhall-altar-art" src={refiningHeroImage(relicId)} alt={relic.name} />
                      </button>
                      <h3 className="wd-t4" style={{ margin: 0 }}>{relic.name}</h3>
                      <span className="wd-subhall-tag wd-num" data-tone="aster">
                        {tier.name} · 铭文 ×{tier.strength} · 器灵 {spiritLevel} 阶
                      </span>
                      {original && <InscriptionSignature state={state} id={relicId} />}
                    </div>

                    <p className="wd-t2" style={{ margin: 0 }}>
                      <StoryRichText
                        text={
                          original
                            ? `当前法宝 **器灵 ${spiritLevel} 阶**，已携雷火铭文。再次发起 [[${tier.name}]] 承雷可重刻更高倍率（++铭文 ×${tier.strength}++），${
                                state.spirit < cost.minSpirit
                                  ? `当前还 --缺 ${Math.ceil(cost.minSpirit - state.spirit)} 神识--。`
                                  : `需耗 --${formatNumber(cost.stones)} 灵石-- 或 --${cost.karma} 业障--。`
                              }`
                            : `当前法宝 **器灵 ${spiritLevel} 阶**，初次承雷即可铭刻一枚改变战斗机制的 **专属天雷铭文**（++倍率 ×${tier.strength}++）。${
                                state.spirit < cost.minSpirit
                                  ? `眼下 --缺 ${Math.ceil(cost.minSpirit - state.spirit)} 神识--，恢复神识后再引雷。`
                                  : `本次引雷消耗 --${formatNumber(cost.stones)} 灵石-- 或 --${cost.karma} 业障--。`
                              }`
                        }
                      />
                    </p>

                    {!!embers && !state.refiningTrial && (
                      <OneLine
                        kind="info"
                        value={`剑匣尚余 ${embers === 1 ? '一' : '两'}枚劫雷余烬，入古剑冢可继续温养成剑。`}
                      />
                    )}

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--wd-space-8)' }}>
                      <Action tone="secondary" size="compact" verb="换一件承雷" onIntent={() => openSheet('refining:relics')} />
                      <Action
                        tone="battle"
                        fullWidth
                        icon={<Zap size={16} aria-hidden="true" />}
                        verb="引雷淬宝"
                        price={`${formatNumber(cost.stones)} 灵石 / ${cost.karma} 业障`}
                        onIntent={() => openSheet('refining:payment')}
                      />
                    </div>
                  </>
                ) : (
                  <p className="wd-t2" style={{ color: 'var(--wd-quiet)', margin: 0 }}>尚无承雷法宝。</p>
                )}
              </div>
            )}

            {hallTab === 'reforge' && (
              <div className="wd-subhall-card">
                {relic ? (
                  <>
                    <div className="wd-subhall-card-head">
                      <h4 className="wd-t4" style={{ margin: 0 }}>{relic.name} · 双词条洗练</h4>
                      <Action tone="secondary" size="compact" verb="换一件法宝" onIntent={() => openSheet('refining:relics')} />
                    </div>
                    {!reforgeUnlocked ? (
                      <p className="wd-t2" style={{ color: 'var(--wd-quiet)', margin: 0 }}>
                        需踏入金丹期或将法宝立为本命，方可开启词条洗练。
                      </p>
                    ) : (
                      <>
                        <div className="wd-subhall-grid-2">
                          {(affixes ?? []).map((affix, idx) => {
                            const def = REFORGE_AFFIXES[affix.id];
                            const isLocked = lockedIdx === idx;
                            return (
                              <div key={idx} className="wd-subhall-row">
                                <div className="wd-subhall-row-meta">
                                  <strong className="wd-t2">{def.name} · {REFORGE_GRADES[affix.grade].name}</strong>
                                  <span className="wd-t1" style={{ color: 'var(--wd-jade)' }}>{affixValue(affix)}</span>
                                </div>
                                {lockAllowed && (
                                  <Action
                                    tone="secondary"
                                    size="icon"
                                    ariaLabel={isLocked ? '解锁词条' : '锁定词条'}
                                    icon={isLocked ? <Lock size={14} aria-hidden="true" /> : <Unlock size={14} aria-hidden="true" />}
                                    verb=""
                                    pressed={isLocked}
                                    onIntent={() => state.toggleLockAffix(relicId, idx as 0 | 1)}
                                  />
                                )}
                              </div>
                            );
                          })}
                          {!affixes && <p className="wd-t2" style={{ color: 'var(--wd-quiet)', margin: 0 }}>尚未洗练词条，首次洗练可随机觉醒两条词条。</p>}
                        </div>

                        {pendingRoll ? (
                          <div className="wd-subhall-card" style={{ background: 'var(--wd-silk)' }}>
                            <strong className="wd-t3">新词条预览（尚未覆盖）</strong>
                            <div className="wd-subhall-grid-2">
                              {pendingRoll.map((a, idx) => (
                                <div key={idx} className="wd-subhall-row">
                                  <div className="wd-subhall-row-meta">
                                    <strong className="wd-t2">{REFORGE_AFFIXES[a.id].name} · {REFORGE_GRADES[a.grade].name}</strong>
                                    <span className="wd-t1" style={{ color: 'var(--wd-jade)' }}>{affixValue(a)}</span>
                                  </div>
                                </div>
                              ))}
                            </div>
                            <div style={{ display: 'flex', gap: 'var(--wd-space-8)', flexWrap: 'wrap' }}>
                              <Action tone="secondary" size="compact" verb="保留原词条" onIntent={() => state.settleRelicReforge(false)} />
                              <Action tone="battle" size="compact" verb="采用新词条" onIntent={() => state.settleRelicReforge(true)} />
                            </div>
                          </div>
                        ) : washPrice && (
                          <div style={{ display: 'flex', gap: 'var(--wd-space-8)', flexWrap: 'wrap' }}>
                            <Action
                              tone="battle"
                              size="compact"
                              verb="普通洗练"
                              price={`灵石 ${formatNumber(washPrice.stones)} · 神识 ${formatNumber(washPrice.spirit)}`}
                              state={state.spiritStones < washPrice.stones || state.spirit < washPrice.spirit ? 'disabled' : 'idle'}
                              onIntent={() => state.rollRelicReforge(relicId, false)}
                            />
                            {(state.reforgeStones ?? 0) > 0 && (
                              <Action
                                tone="secondary"
                                size="compact"
                                verb="洗练石精洗"
                                price="洗练石 ×1"
                                state={state.spiritStones < washPrice.stones || state.spirit < washPrice.spirit ? 'disabled' : 'idle'}
                                onIntent={() => state.rollRelicReforge(relicId, true)}
                              />
                            )}
                            {immortalWash && immortalWash.left > 0 && (
                              <Action
                                tone="rite"
                                size="compact"
                                verb="仙品洗练"
                                onIntent={() => state.rollRelicReforge(relicId, 'immortal')}
                              />
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </>
                ) : (
                  <p className="wd-t2" style={{ color: 'var(--wd-quiet)', margin: 0 }}>尚无可洗练法宝。</p>
                )}
              </div>
            )}

            {hallTab === 'spirit' && (
              <div className="wd-subhall-card">
                {relic ? (
                  <>
                    <div className="wd-subhall-card-head">
                      <h4 className="wd-t4" style={{ margin: 0 }}>{relic.name} · 器灵共鸣</h4>
                      <span className="wd-subhall-tag wd-num" data-tone="jade">
                        器灵 {spiritLevel} 阶 · 修为 {formatNumber(state.relicSpiritExp[relicId] ?? 0)}
                      </span>
                    </div>
                    <p className="wd-t2" style={{ color: 'var(--wd-quiet)', margin: 0 }}>
                      携法宝入塔出战，器灵修为随之增长，并可在此为法宝结契剑灵激活专属战技共鸣。
                    </p>
                    <div className="wd-subhall-list">
                      {(Object.keys(SWORD_SPIRITS) as SwordSpiritId[]).map((sid) => {
                        const sp = SWORD_SPIRITS[sid];
                        const tamed = state.tamedSwordSpirits.includes(sid);
                        const active = boundSpirit === sid;
                        return (
                          <div key={sid} className="wd-subhall-row">
                            <div className="wd-subhall-row-meta">
                              <strong className="wd-t2">{sp.name}{active ? ' · 已共鸣' : ''}</strong>
                              <span className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>{sp.description}</span>
                            </div>
                            <Action
                              tone={active ? 'battle' : 'secondary'}
                              size="compact"
                              verb={active ? '解契' : tamed ? '共鸣' : '未驯服'}
                              state={!tamed && !active ? 'disabled' : 'idle'}
                              onIntent={() => state.bindSwordSpirit(relicId, active ? null : sid)}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <p className="wd-t2" style={{ color: 'var(--wd-quiet)', margin: 0 }}>尚无法宝。</p>
                )}
              </div>
            )}
          </div>
        </div>

        <aside className="wd-scroll-right wd-subhall-rail-offset" data-local-scroll="" aria-label="铭纹概要">
          <JadeLedger
            mode="inline"
            subject="铭纹资粮"
            snapshot={`神识 ${formatNumber(state.spirit)} · 洗练石 ${formatNumber(state.reforgeStones ?? 0)}`}
            sections={[
              {
                id: 'refining-info',
                title: '洗练与引雷',
                content: (
                  <div style={{ display: 'grid', gap: 'var(--wd-space-8)' }} className="wd-t2">
                    <p style={{ margin: 0, color: 'var(--wd-quiet)' }}>{CURRENCY_LOOPS.reforgeStones?.oneLiner}</p>
                    <p style={{ margin: 0, color: 'var(--wd-quiet)' }}>穿戴后铭文生效。选作护道法宝时，器灵与铭文一同传承。</p>
                  </div>
                ),
              },
            ]}
          />
        </aside>
      </div>

      {sheet === 'refining:relics' && (
        <SilkScroll sheetId="refining:relics" title="承雷法宝" purpose="choice" onClose={closeSheet}>
          <div className="wd-subhall-tile-grid">
            {state.ownedRelics.map((id) => {
              const item = RELIC_MAP[id];
              const insc = state.relicInscriptions[id];
              return (
                <ObjectSlot
                  key={id}
                  id={id}
                  name={item.name}
                  shortName={item.name}
                  art={refiningHeroImage(id)}
                  grade={item.rarity}
                  size={64}
                  selected={id === relicId}
                  state={id === relicId ? 'equipped' : 'owned'}
                  stateLabel={insc ? (insc.id === 'set_wildcard' ? '万象' : INSCRIPTION_MAP[insc.id].name.slice(0, 2)) : undefined}
                  onSelect={() => { setSelected(id); closeSheet(); }}
                />
              );
            })}
          </div>
        </SilkScroll>
      )}

      {sheet === 'refining:tiers' && (
        <SilkScroll sheetId="refining:tiers" title="雷劫强度" purpose="choice" onClose={closeSheet}>
          <div className="wd-subhall-list">
            {REFINING_TIERS.map((option) => {
              const optCost = refiningCosts(state, option);
              const active = tierId === option.id;
              return (
                <div key={option.id} className="wd-subhall-row">
                  <div className="wd-subhall-row-meta">
                    <strong className="wd-t2">{option.name} · 铭文 ×{option.strength}</strong>
                    <span className="wd-t1 wd-num" style={{ color: 'var(--wd-quiet)' }}>
                      {REALMS[option.realmIndex].name} · 神识 {optCost.minSpirit}
                    </span>
                  </div>
                  <Action
                    tone={active ? 'battle' : 'secondary'}
                    size="compact"
                    verb={active ? '当前' : '选用'}
                    onIntent={() => { setTierId(option.id); closeSheet(); }}
                  />
                </div>
              );
            })}
          </div>
        </SilkScroll>
      )}

      {sheet === 'refining:payment' && (
        <SilkScroll
          sheetId="refining:payment"
          title="引雷淬宝"
          eyebrow={tier.name}
          purpose="confirm"
          onClose={closeSheet}
          actions={
            <div style={{ display: 'flex', gap: 'var(--wd-space-8)', flexWrap: 'wrap' }} data-guide="refine-start">
              <Action
                tone="battle"
                size="compact"
                icon={<Gem size={15} aria-hidden="true" />}
                verb="灵石引雷"
                price={formatNumber(cost.stones)}
                state={(!forge && tier.id !== 'silver') || !canBeginRefining(state, relicId, tier, 'stones') ? 'disabled' : 'idle'}
                onIntent={() => begin('stones')}
              />
              <Action
                tone="secondary"
                size="compact"
                verb="借业障引雷"
                price={`${cost.karma} 业障`}
                state={(!forge && tier.id !== 'silver') || !canBeginRefining(state, relicId, tier, 'karma') ? 'disabled' : 'idle'}
                onIntent={() => begin('karma')}
              />
            </div>
          }
        >
          <div style={{ display: 'grid', gap: 'var(--wd-space-12)' }} className="wd-t2">
            {relic && (
              <div className="wd-subhall-row">
                <div className="wd-subhall-row-meta">
                  <strong className="wd-t3">{relic.name}</strong>
                  <InscriptionSignature state={state} id={relicId} />
                  <span className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>
                    器灵 {spiritLevel} 阶。温养提升承雷气血与祭宝次数。
                    {original ? ` 上次承${REFINING_TIER_MAP[original.tierId].name}，本次成功后换下旧铭。` : ''}
                  </span>
                </div>
              </div>
            )}
            <div className="wd-subhall-grid-2 wd-num">
              <span className="wd-subhall-tag">神识需求 {cost.minSpirit}</span>
              <span className="wd-subhall-tag">可借业障 {formatNumber(state.heartDemon)}</span>
              <span className="wd-subhall-tag" data-tone="aster">铭文增益 ×{tier.strength}</span>
            </div>
            <p style={{ margin: 0, color: 'var(--wd-quiet)' }}>借业障会增强每道雷。离场后雷劫照常结算。</p>
            {tier.id !== 'silver' && (
              <p style={{ margin: 0, color: 'var(--wd-quiet)' }}>
                此劫若失手，剑匣可收一枚劫雷余烬，至多两枚。带入古剑冢，温养可成「百炼破劫斩」。
              </p>
            )}
          </div>
        </SilkScroll>
      )}

      {sheet === 'refining:affixes' && (
        <SilkScroll
          sheetId="refining:affixes"
          title="十二天劫铭文"
          eyebrow={`共 ${INSCRIPTIONS.length} 种`}
          purpose="roster"
          wide
          onClose={closeSheet}
          actions={<Action tone="secondary" size="compact" verb="收起" onIntent={closeSheet} />}
        >
          <div className="wd-subhall-list">
            {[...INSCRIPTIONS]
              .sort((a, b) => Number(b.id === original?.id) - Number(a.id === original?.id))
              .map((affix) => {
                const isWildcard = affix.id === 'set_wildcard';
                return (
                  <div key={affix.id} className="wd-subhall-row">
                    <div className="wd-subhall-row-meta">
                      <strong className="wd-t2" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        {isWildcard && <Sparkles size={13} aria-hidden="true" />}
                        {affix.name}
                        {original?.id === affix.id && <span className="wd-subhall-tag" data-tone="jade">本器</span>}
                      </strong>
                      <span className="wd-t1" style={{ color: 'var(--wd-jade)' }}>
                        {inscriptionMechanism(affix.id, state, relicId)}
                      </span>
                      <span className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>
                        <TermText text={affix.description} />
                      </span>
                    </div>
                  </div>
                );
              })}
            <p className="wd-t1" style={{ color: 'var(--wd-quiet)', margin: 0 }}>
              穿戴后铭文生效。选作护道法宝时，器灵与铭文一同传承。
            </p>
          </div>
        </SilkScroll>
      )}
    </section>
  );
}
